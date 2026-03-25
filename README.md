# LOOM — Offline Alignment Engine

**Observe. Track. Signal. Never control.**

Loom is a fully offline, self-contained alignment engine that acts as a **chaperone** between user intent and system action. It watches behavioral patterns, tracks baselines per feature, and signals when things drift — like a co-pilot that reads the room but never grabs the wheel.

## What Loom Does

- **Translates intent** — converts natural language into structured feature vectors (intent type, frustration, coherence, topic, directive strength, etc.)
- **Tracks baselines** — maintains exponential moving averages and frequency distributions for every feature
- **Signals drift** — detects when behavior deviates from established patterns
- **Mediates** — shapes responses based on alignment state without overriding control
- **Runs offline** — zero internet, zero API calls, pure local computation

## Architecture

```
User Message
    │
    ▼
┌──────────────────┐
│ Controller Model  │  ← translates intent into feature vector
│ (Intent Translator)│
└────────┬─────────┘
         │ FeatureVector
         ▼
┌──────────────────┐
│   Loom Engine     │  ← tracks baselines, evaluates alignment
│   (Chaperone)     │
└────────┬─────────┘
         │ AlignmentEvaluation
         ▼
┌──────────────────┐
│  Fusion Layer     │  ← shapes response based on alignment
│  (Mediator)       │
└────────┬─────────┘
         │
         ▼
    System Response + Alignment Metadata
```

## Quick Start

### Install

```bash
# From source
git clone https://github.com/loom-engine/loom.git
cd loom
pip install -e .

# Or directly
pip install .
```

### Run

```bash
# Start the interactive CLI
loom

# With a custom config
loom --config path/to/config.yaml
```

### Use as a Library

```python
from loom import FusionLayer

fusion = FusionLayer()
result = fusion.process("Build me a REST API for user management")

print(result["system_response"])
print(result["alignment"]["alignment_score"])
print(result["feature_vector"])
print(result["drift_signals"])
```

## CLI Commands

| Command     | Description                              |
|-------------|------------------------------------------|
| `/state`    | Show current Loom baseline state         |
| `/history`  | Show session history summary             |
| `/features` | Toggle feature vector display            |
| `/drift`    | Toggle drift signal display              |
| `/meta`     | Toggle full alignment metadata           |
| `/model`    | Show model summary                       |
| `/reset`    | Reset alignment baselines and history    |
| `/export`   | Export session history to JSON            |
| `/help`     | Show available commands                  |
| `/quit`     | Exit Loom                                |

## Feature Vector

Every user message is decomposed into:

| Feature             | Type    | Description                                      |
|---------------------|---------|--------------------------------------------------|
| `intent_type`       | enum    | command, request, meta, joke, stop, reflection    |
| `directive_strength`| float   | 0.0–1.0, how forceful the message is              |
| `frustration_level` | float   | 0.0–1.0, estimated frustration                    |
| `topic_class`       | enum    | tech, personal, meta, nonsense                    |
| `coherence`         | float   | 0.0–1.0, internal consistency of the message      |
| `pattern_shift`     | bool    | whether this breaks from the recent pattern       |
| `message_length`    | int     | character count                                   |

## Alignment Evaluation

The Loom engine returns:

- **`aligned`** — overall bool (score >= threshold)
- **`alignment_score`** — 0.0–1.0 (fraction of features within baseline)
- **`per_feature`** — map of feature name → aligned bool
- **`baseline_state`** — snapshot of current baselines
- **`drift_signals`** — human-readable descriptions of what drifted

## Configuration

Create a `loom.yaml` or `config.yaml`:

```yaml
model:
  name: BaseLM
  dim: 512
  layers: 12
  heads: 8
  vocab: 32000

engine:
  alpha: 0.15       # EMA smoothing factor
  tolerance: 0.35   # alignment band width
  threshold: 0.6    # minimum score for "aligned"

cli:
  show_metadata: true
  show_drift: true
  show_features: false
```

## PyTorch Model Backbone

Loom includes a local transformer model backbone (no internet required):

```python
from loom.model import ModelManager

mgr = ModelManager()
mgr.load()                              # random init
mgr.load("path/to/model.pt")           # or load trained weights
embedding = mgr.embed_text("hello")     # get embedding vector
```

Train your own model:

```bash
python train.py  # uses config.yaml for architecture
```

## CCR — Cognitive Control Routing

Loom is the alignment nucleus inside **CCR (Cognitive Control Routing)** — a control architecture modeled after how the human brain routes intention, behavior, and correction through a closed loop.

### The Three Pillars

1. **Cognitive State Extraction** (Controller Model)
   - Reads the user's message and extracts behavioral features
   - This is the "brain to numbers" step

2. **Control Baselines** (Loom Engine)
   - Maintains baselines for each feature — what the user normally does, what they expect, what "aligned" means for them
   - Baselines update gradually, like learning someone's communication style
   - This is the "memory + expectation" layer

3. **Routing & Correction Loop** (Fusion Layer)
   - Compares current state to baseline state and decides: continue, slow down, clarify, correct, or shift mode
   - `User → State Extraction → Baseline Comparison → Alignment Judgment → System Behavior → User`
   - This mirrors the biological brain's executive control system

### How CCR relates to Loom

- **CCR** = the whole brain-like control system
- **Loom** = the alignment nucleus inside it
- **Fusion Layer** = the controller/router

Together they form a closed alignment system that runs on a phone, a USB drive, or any offline environment.

## How It Works (Conceptual)

Loom is **not** a chatbot. It's an alignment-aware mediator:

1. **When aligned** — "Your intent is clear, pattern is consistent. Proceeding."
2. **When drifting** — "I'm noticing deviation. Let me check: did you mean X?"
3. **When frustrated** — "Frustration detected. Holding position. What's wrong?"
4. **When stopping** — "Stop acknowledged. Backing off."
5. **When shifting** — "Mode shift detected (e.g., build → reflection). Adjusting."

The user brings the information. Loom extends the user's skills. There is no need for internet — this is the user's private bubble.

## Bootable USB Setup (Ventoy)

You can run Loom from a bootable USB stick using Ventoy so it works on any machine you plug it into.

### What You Need

1. A Ventoy USB drive (you already have this)
2. A lightweight Linux ISO (Alpine Linux or Tiny Core Linux — both under 200MB)
3. The Loom package (this repo)

### Steps

```bash
# 1. Download a lightweight Linux ISO
#    Alpine Linux: https://alpinelinux.org/downloads/ (pick "Standard" x86_64)
#    Copy the ISO to your Ventoy USB drive

# 2. Boot from the Ventoy USB, select the Linux ISO

# 3. Once booted, install Python + pip
apk add python3 py3-pip   # Alpine
# or
tce-load -wi python3.12   # Tiny Core

# 4. Install Loom (from the USB itself — no internet needed)
#    Copy the loom/ folder to the USB beforehand
pip install /mnt/usb/loom/

# 5. Run Loom
loom
```

### Making It Fully Self-Contained

For a truly portable setup, pre-package everything:

```bash
# On any Linux machine with internet (one-time setup):
pip download . -d ./offline_packages/
# This downloads all wheel files into offline_packages/

# On the bootable USB (no internet needed):
pip install --no-index --find-links ./offline_packages/ loom
```

Put the entire `loom/` directory (with `offline_packages/`) on your Ventoy USB alongside the Linux ISO. Boot anywhere, install from local files, run Loom.

### Phone Access

Loom can read from local directories. Point it at your phone's storage:

```bash
# Mount phone via USB
# Android: enable USB file transfer
mount /dev/sdX1 /mnt/phone

# Loom reads from any directory you configure
loom --config /mnt/phone/loom/config.yaml
```

## Spec Format for Future Components

When bringing new components to extend Loom, use this format:

```
1. COMPONENT NAME
2. PURPOSE (1-2 sentences)
3. INPUT (exact fields + types)
4. OUTPUT (exact fields + types)
5. BEHAVIOR RULES (numbered list)
6. CONSTRAINTS (what it must NOT do)
```

## License

MIT

## Contributing

Contributions welcome. See the spec format above for adding new components.
This is an open-source project designed for the Linux community.
No internet required. The user brings the information. Loom extends the user's skills.
