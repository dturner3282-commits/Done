# Loom Data Assets

Minimal data files for the Loom controller model and alignment engine.

## Directory Structure

```
data/
  tokenizer.json              — Character-level tokenizer definition (special tokens, alphabet, digits, punctuation)
  baselines_default.json      — Default baseline values for all 7 features in the Loom engine
  keywords/
    intent_keywords.json      — Keywords used to classify intent_type (command, request, meta, joke, stop, reflection)
    topic_keywords.json       — Keywords used to classify topic_class (tech, personal, meta, nonsense)
    frustration_markers.json  — Markers for detecting frustration level spikes
    directive_markers.json    — Strong and weak directive markers for directive_strength scoring
  sample_conversations/
    build_mode.jsonl          — Example command-intent messages (build/create flow)
    meta_mode.jsonl           — Example meta-intent messages (inspection/explanation)
    reset_events.jsonl        — Example mode-shift events (joke, pause)
    stop_boundary.jsonl       — Example stop-intent messages (boundary signals)

weights/
  controller_model_weights.safetensors  — Placeholder weights file for testing the model load path
```

## Purpose

These files serve as:
1. **Reference data** for the heuristic NLP controller model's keyword banks
2. **Default baselines** for initializing the Loom alignment engine
3. **Sample conversations** for testing and validating intent classification
4. **Placeholder weights** for verifying the model loading pipeline with `weights_only=True`

## Usage

The keyword files can be loaded to extend or replace the hardcoded keyword banks in `loom/controller_model.py`. The sample conversations can be used to validate that the controller model classifies intents correctly. The default baselines provide a starting point for the Loom engine when no prior session data exists.

## Notes

- `controller_model_weights.safetensors` is a placeholder (plain text). Replace with actual trained weights when available.
- All JSON files use standard UTF-8 encoding.
- JSONL files contain one JSON object per line.
