/**
 * ESP32 Gap Detection - Arduino Example
 * 
 * Loads the tiny model and runs gap detection on sample code.
 * No WiFi needed. Fully offline.
 * 
 * Hardware: Any ESP32 board (ESP32, ESP32-S3, M5StickC, etc.)
 * 
 * Steps:
 * 1. Export model with: python -m esp32_gap_model.export --esp32 --output esp32_firmware/
 * 2. Copy gap_model_weights.h to this directory
 * 3. Flash with Arduino IDE or PlatformIO
 */

#include "gap_inference.h"
// #include "gap_model_weights.h"  // Uncomment after exporting weights

/* Model and workspace (allocated statically) */
static gap_model_t model;
static gap_workspace_t workspace;

void setup() {
    Serial.begin(115200);
    while (!Serial) delay(10);
    
    Serial.println("=== ESP32 Gap Detector ===");
    Serial.println("Initializing model...");
    
    gap_init(&model);
    
    /* Load weights from flash
     * Uncomment after generating weights with:
     *   python -m esp32_gap_model.export --esp32 --output esp32_firmware/
     *
     * model.embedding_weight = gap_model_embedding_weight;
     * model.embedding_scale = gap_model_embedding_weight_scale;
     * ... etc for all weight arrays ...
     * model.loaded = 1;
     */
    
    Serial.printf("Model dimensions: %d\n", GAP_DIM);
    Serial.printf("Layers: %d\n", GAP_LAYERS);
    Serial.printf("Max sequence: %d bytes\n", GAP_MAX_SEQ_LEN);
    Serial.printf("Free heap: %d bytes\n", ESP.getFreeHeap());
    Serial.println("Ready. Send code via Serial to analyze.");
}

void loop() {
    if (Serial.available() > 0) {
        /* Read code from serial */
        String input = Serial.readStringUntil('\n');
        
        if (input.length() == 0) return;
        
        Serial.println("\n--- Analyzing ---");
        Serial.println(input);
        Serial.println("-----------------");
        
        unsigned long start = millis();
        
        gap_result_t result = gap_detect(
            &model,
            &workspace,
            (const uint8_t*)input.c_str(),
            input.length(),
            0.5f  /* threshold */
        );
        
        unsigned long elapsed = millis() - start;
        
        Serial.printf("Gaps found: %d\n", result.num_gaps);
        Serial.printf("Severity: %d/10\n", result.severity);
        Serial.printf("Time: %lu ms\n", elapsed);
        
        for (int i = 0; i < result.num_gaps; i++) {
            Serial.printf(
                "  [%d%%] pos %d: %s\n",
                result.gaps[i].confidence,
                result.gaps[i].position,
                gap_category_name(result.gaps[i].category)
            );
        }
        
        Serial.printf("Free heap: %d bytes\n", ESP.getFreeHeap());
        Serial.println();
    }
    
    delay(10);
}
