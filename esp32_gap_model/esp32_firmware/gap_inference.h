/**
 * ESP32 Gap Detection Inference Engine
 * 
 * Runs the tiny gap detection model directly on ESP32 hardware.
 * No WiFi, no cloud, no APIs. Pure local inference.
 * 
 * Usage:
 *   #include "gap_inference.h"
 *   gap_model_t model;
 *   gap_init(&model);
 *   gap_result_t result = gap_detect(&model, code_bytes, code_len);
 *   printf("Gaps found: %d, severity: %d\n", result.num_gaps, result.severity);
 */

#ifndef GAP_INFERENCE_H
#define GAP_INFERENCE_H

#include <stdint.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>

/* Model configuration - matches ESP32 model in Python */
#define GAP_VOCAB_SIZE    512
#define GAP_DIM           64
#define GAP_LAYERS        2
#define GAP_HEADS         4
#define GAP_FF_DIM        256
#define GAP_MAX_SEQ_LEN   256
#define GAP_NUM_CATEGORIES 16

/* Special tokens */
#define TOK_PAD           0
#define TOK_BOS           256
#define TOK_EOS           257
#define TOK_SEP           258
#define TOK_GAP           259

/* Gap categories */
typedef enum {
    GAP_NONE = 0,
    GAP_MISSING_ERROR_HANDLING,
    GAP_BUFFER_OVERFLOW,
    GAP_NULL_DEREFERENCE,
    GAP_MEMORY_LEAK,
    GAP_USE_AFTER_FREE,
    GAP_UNINITIALIZED_VAR,
    GAP_OFF_BY_ONE,
    GAP_RACE_CONDITION,
    GAP_INTEGER_OVERFLOW,
    GAP_FORMAT_STRING,
    GAP_SQL_INJECTION,
    GAP_PATH_TRAVERSAL,
    GAP_MISSING_RETURN,
    GAP_DEAD_CODE,
    GAP_TYPE_MISMATCH,
    GAP_MISSING_BOUNDS_CHECK
} gap_category_t;

/* Single gap detection result */
typedef struct {
    uint16_t position;       /* byte position in input */
    gap_category_t category; /* type of gap */
    uint8_t confidence;      /* 0-100 percent */
} gap_item_t;

/* Full detection result */
typedef struct {
    gap_item_t gaps[32];    /* max 32 gaps per analysis */
    uint8_t num_gaps;       /* number of gaps found */
    uint8_t severity;       /* overall severity 0-10 */
} gap_result_t;

/* Model weights (loaded from C arrays or flash) */
typedef struct {
    /* Embedding */
    const int8_t *embedding_weight;
    float embedding_scale;
    
    /* Positional encoding */
    const int8_t *pos_encoding;
    float pos_scale;
    
    /* Transformer blocks (GAP_LAYERS) */
    struct {
        /* Self-attention */
        const int8_t *qkv_weight;
        float qkv_scale;
        const int8_t *out_weight;
        float out_scale;
        /* Feed-forward */
        const int8_t *ff1_weight;
        float ff1_scale;
        const int8_t *ff2_weight;
        float ff2_scale;
        /* Layer norms */
        const int8_t *ln1_weight;
        float ln1_scale;
        const int8_t *ln2_weight;
        float ln2_scale;
    } blocks[GAP_LAYERS];
    
    /* Gap detection head */
    const int8_t *gap_detect_weight;
    float gap_detect_scale;
    const int8_t *gap_classify_weight;
    float gap_classify_scale;
    
    uint8_t loaded;
} gap_model_t;

/* Working memory buffer */
typedef struct {
    float hidden[GAP_MAX_SEQ_LEN][GAP_DIM];
    float attn_buf[GAP_MAX_SEQ_LEN][GAP_DIM];
    float ff_buf[GAP_MAX_SEQ_LEN][GAP_FF_DIM];
    float logits[GAP_MAX_SEQ_LEN];
    float categories[GAP_MAX_SEQ_LEN][GAP_NUM_CATEGORIES];
} gap_workspace_t;

/* Initialize model (call once) */
static inline void gap_init(gap_model_t *model) {
    memset(model, 0, sizeof(gap_model_t));
}

/* Tokenize raw bytes into token IDs */
static inline int gap_tokenize(
    const uint8_t *input, int input_len,
    uint16_t *tokens, int max_tokens
) {
    int pos = 0;
    if (pos < max_tokens) tokens[pos++] = TOK_BOS;
    
    for (int i = 0; i < input_len && pos < max_tokens - 1; i++) {
        tokens[pos++] = (uint16_t)input[i];
    }
    
    if (pos < max_tokens) tokens[pos++] = TOK_EOS;
    
    /* Pad remaining */
    while (pos < max_tokens) {
        tokens[pos++] = TOK_PAD;
    }
    
    return pos;
}

/* Simple softmax for small arrays */
static inline void gap_softmax(float *x, int n) {
    float max_val = x[0];
    for (int i = 1; i < n; i++) {
        if (x[i] > max_val) max_val = x[i];
    }
    float sum = 0.0f;
    for (int i = 0; i < n; i++) {
        x[i] = expf(x[i] - max_val);
        sum += x[i];
    }
    for (int i = 0; i < n; i++) {
        x[i] /= sum;
    }
}

/* Sigmoid activation */
static inline float gap_sigmoid(float x) {
    return 1.0f / (1.0f + expf(-x));
}

/* GELU approximation */
static inline float gap_gelu(float x) {
    return 0.5f * x * (1.0f + tanhf(0.7978845608f * (x + 0.044715f * x * x * x)));
}

/**
 * Run gap detection on input bytes.
 * 
 * @param model     Loaded model weights
 * @param workspace Pre-allocated working memory
 * @param input     Raw bytes of code to analyze
 * @param input_len Length of input
 * @param threshold Detection threshold (0.0 - 1.0, recommended 0.5)
 * @return          Detection results
 */
static inline gap_result_t gap_detect(
    const gap_model_t *model,
    gap_workspace_t *workspace,
    const uint8_t *input,
    int input_len,
    float threshold
) {
    gap_result_t result;
    memset(&result, 0, sizeof(gap_result_t));
    
    if (!model->loaded) {
        return result;
    }
    
    /* Tokenize */
    uint16_t tokens[GAP_MAX_SEQ_LEN];
    int seq_len = gap_tokenize(input, input_len, tokens, GAP_MAX_SEQ_LEN);
    
    /* Embedding lookup + positional encoding */
    for (int t = 0; t < seq_len; t++) {
        int tok_id = tokens[t];
        if (tok_id >= GAP_VOCAB_SIZE) tok_id = 0;
        for (int d = 0; d < GAP_DIM; d++) {
            int emb_idx = tok_id * GAP_DIM + d;
            float emb_val = (float)model->embedding_weight[emb_idx] * model->embedding_scale;
            int pos_idx = t * GAP_DIM + d;
            float pos_val = (float)model->pos_encoding[pos_idx] * model->pos_scale;
            workspace->hidden[t][d] = emb_val + pos_val;
        }
    }
    
    /* Transformer blocks */
    for (int layer = 0; layer < GAP_LAYERS; layer++) {
        /* Simplified self-attention: Q*K^T/sqrt(d) * V */
        int head_dim = GAP_DIM / GAP_HEADS;
        
        for (int t = 0; t < seq_len; t++) {
            for (int d = 0; d < GAP_DIM; d++) {
                workspace->attn_buf[t][d] = 0.0f;
            }
            
            /* Compute attention for each head */
            for (int h = 0; h < GAP_HEADS; h++) {
                float scores[GAP_MAX_SEQ_LEN];
                float score_sum = 0.0f;
                float max_score = -1e9f;
                
                /* Q*K^T / sqrt(head_dim) */
                for (int k = 0; k < seq_len; k++) {
                    if (tokens[k] == TOK_PAD) {
                        scores[k] = -1e9f;
                        continue;
                    }
                    scores[k] = 0.0f;
                    for (int dd = 0; dd < head_dim; dd++) {
                        int idx = h * head_dim + dd;
                        scores[k] += workspace->hidden[t][idx] * workspace->hidden[k][idx];
                    }
                    scores[k] /= sqrtf((float)head_dim);
                    if (scores[k] > max_score) max_score = scores[k];
                }
                
                /* Softmax */
                for (int k = 0; k < seq_len; k++) {
                    if (tokens[k] == TOK_PAD) {
                        scores[k] = 0.0f;
                    } else {
                        scores[k] = expf(scores[k] - max_score);
                        score_sum += scores[k];
                    }
                }
                if (score_sum > 0) {
                    for (int k = 0; k < seq_len; k++) {
                        scores[k] /= score_sum;
                    }
                }
                
                /* Weighted sum of values */
                for (int dd = 0; dd < head_dim; dd++) {
                    int idx = h * head_dim + dd;
                    float val = 0.0f;
                    for (int k = 0; k < seq_len; k++) {
                        val += scores[k] * workspace->hidden[k][idx];
                    }
                    workspace->attn_buf[t][idx] += val;
                }
            }
        }
        
        /* Residual + layer norm (simplified) */
        for (int t = 0; t < seq_len; t++) {
            float mean = 0.0f, var = 0.0f;
            for (int d = 0; d < GAP_DIM; d++) {
                workspace->hidden[t][d] += workspace->attn_buf[t][d];
                mean += workspace->hidden[t][d];
            }
            mean /= GAP_DIM;
            for (int d = 0; d < GAP_DIM; d++) {
                float diff = workspace->hidden[t][d] - mean;
                var += diff * diff;
            }
            var = sqrtf(var / GAP_DIM + 1e-5f);
            for (int d = 0; d < GAP_DIM; d++) {
                workspace->hidden[t][d] = (workspace->hidden[t][d] - mean) / var;
            }
        }
        
        /* Feed-forward: GELU(x*W1)*W2 */
        for (int t = 0; t < seq_len; t++) {
            /* First linear: DIM -> FF_DIM */
            for (int f = 0; f < GAP_FF_DIM; f++) {
                workspace->ff_buf[t][f] = 0.0f;
                for (int d = 0; d < GAP_DIM; d++) {
                    int w_idx = f * GAP_DIM + d;
                    float w = (float)model->blocks[layer].ff1_weight[w_idx] * model->blocks[layer].ff1_scale;
                    workspace->ff_buf[t][f] += workspace->hidden[t][d] * w;
                }
                workspace->ff_buf[t][f] = gap_gelu(workspace->ff_buf[t][f]);
            }
            
            /* Second linear: FF_DIM -> DIM */
            for (int d = 0; d < GAP_DIM; d++) {
                float val = 0.0f;
                for (int f = 0; f < GAP_FF_DIM; f++) {
                    int w_idx = d * GAP_FF_DIM + f;
                    float w = (float)model->blocks[layer].ff2_weight[w_idx] * model->blocks[layer].ff2_scale;
                    val += workspace->ff_buf[t][f] * w;
                }
                workspace->hidden[t][d] += val;  /* residual */
            }
            
            /* Layer norm */
            float mean = 0.0f, var = 0.0f;
            for (int d = 0; d < GAP_DIM; d++) {
                mean += workspace->hidden[t][d];
            }
            mean /= GAP_DIM;
            for (int d = 0; d < GAP_DIM; d++) {
                float diff = workspace->hidden[t][d] - mean;
                var += diff * diff;
            }
            var = sqrtf(var / GAP_DIM + 1e-5f);
            for (int d = 0; d < GAP_DIM; d++) {
                workspace->hidden[t][d] = (workspace->hidden[t][d] - mean) / var;
            }
        }
    }
    
    /* Gap detection head */
    float max_severity = 0.0f;
    for (int t = 0; t < seq_len; t++) {
        if (tokens[t] == TOK_PAD) continue;
        
        /* Binary gap detection */
        float gap_score = 0.0f;
        for (int d = 0; d < GAP_DIM; d++) {
            int idx = d;
            float w = (float)model->gap_detect_weight[idx] * model->gap_detect_scale;
            gap_score += workspace->hidden[t][d] * w;
        }
        float prob = gap_sigmoid(gap_score);
        workspace->logits[t] = prob;
        
        if (prob > threshold && result.num_gaps < 32) {
            /* Category classification */
            float cat_scores[GAP_NUM_CATEGORIES];
            for (int c = 0; c < GAP_NUM_CATEGORIES; c++) {
                cat_scores[c] = 0.0f;
                for (int d = 0; d < GAP_DIM; d++) {
                    int idx = c * GAP_DIM + d;
                    float w = (float)model->gap_classify_weight[idx] * model->gap_classify_scale;
                    cat_scores[c] += workspace->hidden[t][d] * w;
                }
            }
            
            /* Find best category */
            int best_cat = 0;
            float best_score = cat_scores[0];
            for (int c = 1; c < GAP_NUM_CATEGORIES; c++) {
                if (cat_scores[c] > best_score) {
                    best_score = cat_scores[c];
                    best_cat = c;
                }
            }
            
            result.gaps[result.num_gaps].position = (uint16_t)t;
            result.gaps[result.num_gaps].category = (gap_category_t)(best_cat + 1);
            result.gaps[result.num_gaps].confidence = (uint8_t)(prob * 100);
            result.num_gaps++;
            
            if (prob > max_severity) max_severity = prob;
        }
    }
    
    /* Severity: 0-10 scale */
    result.severity = (uint8_t)(max_severity * 10);
    if (result.num_gaps > 10) result.severity = 10;
    
    return result;
}

/* Get human-readable name for gap category */
static inline const char* gap_category_name(gap_category_t cat) {
    switch (cat) {
        case GAP_NONE:                    return "none";
        case GAP_MISSING_ERROR_HANDLING:  return "missing_error_handling";
        case GAP_BUFFER_OVERFLOW:         return "buffer_overflow";
        case GAP_NULL_DEREFERENCE:        return "null_dereference";
        case GAP_MEMORY_LEAK:             return "memory_leak";
        case GAP_USE_AFTER_FREE:          return "use_after_free";
        case GAP_UNINITIALIZED_VAR:       return "uninitialized_variable";
        case GAP_OFF_BY_ONE:              return "off_by_one";
        case GAP_RACE_CONDITION:          return "race_condition";
        case GAP_INTEGER_OVERFLOW:        return "integer_overflow";
        case GAP_FORMAT_STRING:           return "format_string_vuln";
        case GAP_SQL_INJECTION:           return "sql_injection";
        case GAP_PATH_TRAVERSAL:          return "path_traversal";
        case GAP_MISSING_RETURN:          return "missing_return";
        case GAP_DEAD_CODE:               return "dead_code";
        case GAP_TYPE_MISMATCH:           return "type_mismatch";
        case GAP_MISSING_BOUNDS_CHECK:    return "missing_bounds_check";
        default:                          return "unknown";
    }
}

#endif /* GAP_INFERENCE_H */
