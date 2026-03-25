# GapDet - Offline AI Compiler / Patcher / Translator

**Fully private, air-gapped AI for code analysis.** No APIs, no cloud, no internet after setup. 100% yours.

## What It Does

- **Detect gaps/bugs**: Find missing error handling, buffer overflows, null dereferences, memory leaks, and 16+ vulnerability categories
- **Fix code**: Automatically patch broken code across any language
- **Complete code**: Fill in TODOs, stubs, and incomplete functions
- **Translate code**: Convert between C, C++, Python, Rust, Go, Java, JavaScript, TypeScript, Bash, Arduino, and more
- **Compiler validation**: Validates fixes against real compilers (gcc, clang, rustc, python, go, javac, node)

## Quick Start (Termux / Fire Tablet / Android — No Login Needed)

Open Termux and paste this one line. No GitHub login, no passwords, nothing:

```bash
pkg update -y && pkg install -y python git && git clone https://github.com/dturner3282-commits/s8.git && cd s8 && pip install torch pyyaml && pip install -e . && gapdet info
```

That's it. GapDet is installed. Now use it:

```bash
gapdet info                          # Verify everything works
gapdet detect mycode.c               # Find bugs
gapdet fix broken.py                 # Fix code
gapdet translate script.py --to rust # Translate
gapdet train --steps 500             # Train the model
gapdet export --bundle my_model      # Export downloadable model
```

---

## Quick Start (PC / Laptop)

```bash
# Install (requires Python 3.9+ and PyTorch)
pip install torch pyyaml
cd esp32_gap_model
pip install -e .

# Train the model (runs on CPU or GPU, fully offline)
gapdet train --steps 50000

# Use it
gapdet detect mycode.c              # Find bugs
gapdet fix broken.py                 # Fix code
gapdet fix broken.c -o fixed.c      # Fix and save to file
gapdet complete stub.rs              # Complete code
gapdet translate script.py --to c    # Python -> C
gapdet analyze driver.c              # Full analysis
gapdet info                          # Show model info

# Pipe from stdin
cat mycode.c | gapdet fix -          # Fix from stdin
echo "def foo():" | gapdet complete - # Complete from stdin
```

## Architecture

Built from scratch. No pretrained models. No HuggingFace. No OpenAI.

### PC Model (Full)
- Encoder-decoder transformer
- 512-dim embeddings, 8 layers, 8 attention heads
- ~50M parameters
- Handles: patching, completion, translation, gap detection
- Trained on synthetic code across 16+ languages

### ESP32 Model (Tiny)
- Encoder-only transformer
- 64-dim embeddings, 2 layers, 4 attention heads
- ~100K parameters (<500KB quantized)
- Handles: gap detection only
- Runs on ESP32/ESP32-S3/M5StickC hardware

### Byte-Level Tokenizer
- Works at the byte level (0-255)
- No vocabulary limits — handles ANY programming language, binary, config format
- Special tokens for structure: BOS, EOS, SEP, GAP, PATCH_START, PATCH_END, LANG_MARKER, ERR_MARKER

### Gap Detection Categories (16 types)
1. Missing error handling
2. Buffer overflow
3. Null dereference
4. Memory leak
5. Use after free
6. Uninitialized variable
7. Off-by-one error
8. Race condition
9. Integer overflow
10. Format string vulnerability
11. SQL injection
12. Path traversal
13. Missing return statement
14. Dead code
15. Type mismatch
16. Missing bounds check

## Training

```bash
# Train everything (PC model + ESP32 model)
gapdet train --steps 50000

# Train just the PC model
gapdet train --pc-only --steps 50000

# Train just the ESP32 model
gapdet train --esp-only --steps 20000

# Resume training from checkpoint
gapdet train --resume checkpoints/pc_model_step25000.pt

# Custom config
gapdet train --config esp32_gap_model/config.yaml

# Use GPU
gapdet train --device cuda
```

Training uses synthetic data generated on-the-fly — no dataset download needed.

## Custom Training Data

If you have your own code/patch database, add examples to `esp32_gap_model/data/generator.py`:

```python
# In PATCH_TEMPLATES, add your own (broken, fixed, category, language) tuples:
PATCH_TEMPLATES = [
    (
        'your broken code here',
        'your fixed code here',
        "category_name",
        "language",
    ),
    # ... add as many as you want
]
```

The more real examples you add, the smarter the model gets at your specific use cases.

## ESP32 Deployment

```bash
# Export model for ESP32 (generates C header files)
python -c "
from esp32_gap_model.export import ModelExporter
from esp32_gap_model.model.esp32_model import ESP32GapModel
model = ESP32GapModel()
# Load trained weights first:
# import torch; model.load_state_dict(torch.load('checkpoints/esp32_model_final.pt')['model'])
ModelExporter.export_to_c_array(model, 'esp32_gap_model/esp32_firmware/', 'gap_model')
"

# Copy generated files to your Arduino/PlatformIO project:
#   gap_model_weights.h
#   gap_model_config.h
#   gap_inference.h
#   gap_example.ino
```

## Export Formats

```bash
# Full PyTorch checkpoint (default)
# -> checkpoints/pc_model_final.pt

# Quantized int8 (4x smaller)
python -c "
from esp32_gap_model.export import ModelExporter
from esp32_gap_model.model.architecture import GapDetectorModel
model = GapDetectorModel()
ModelExporter.export_quantized(model, 'model_int8.pt')
"

# ONNX (cross-platform)
python -c "
from esp32_gap_model.export import ModelExporter
from esp32_gap_model.model.architecture import GapDetectorModel
model = GapDetectorModel()
ModelExporter.export_onnx(model, 'model.onnx')
"

# Downloadable package
python -c "
from esp32_gap_model.export import ModelExporter
ModelExporter.export_full_package('checkpoints/pc_model_final.pt', 'gapdet_package/')
"
```

## Project Structure

```
esp32_gap_model/
├── __init__.py
├── cli.py                  # CLI tool (gapdet command)
├── config.yaml             # Model & training config
├── pyproject.toml          # Package config (pip install)
├── tokenizer/
│   └── byte_tokenizer.py   # Byte-level tokenizer
├── model/
│   ├── architecture.py     # Full transformer model
│   ├── gdt.py              # Gap Detection head
│   └── esp32_model.py      # Tiny ESP32 model
├── data/
│   └── generator.py        # Synthetic training data
├── compiler/
│   └── middleware.py        # Real compiler validation
├── training/
│   └── train.py            # Training pipeline
├── inference/
│   └── engine.py           # Offline inference engine
├── export/
│   └── exporter.py         # Export to .pt, ONNX, C arrays
└── esp32_firmware/
    ├── gap_inference.h      # C inference engine for ESP32
    └── gap_example.ino      # Arduino example sketch
```

## Requirements

- Python 3.9+
- PyTorch 2.0+ (`pip install torch`)
- PyYAML (`pip install pyyaml`)
- Optional compilers for validation: gcc, g++, rustc, go, javac, node, tsc

No internet required after initial pip install.

## License

MIT - Do whatever you want with it. It's yours.
