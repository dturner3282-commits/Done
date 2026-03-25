# Loom on Termux

Run Loom directly in Termux on your Android device — no root required.

## Quick Install

1. Install [Termux from F-Droid](https://f-droid.org/en/packages/com.termux/) (NOT from Google Play — that version is outdated)

2. Open Termux and run:
```bash
pkg update -y && pkg install -y python git
git clone https://github.com/dturner3282-commits/s8.git loom
cd loom
pip install -e .
loom
```

Or use the install script:
```bash
bash termux/install.sh
```

## Usage

Just type `loom` to start. Talk to it like a normal AI chat.

### Commands
| Command    | What it does                        |
|------------|-------------------------------------|
| `/help`    | Show all commands                   |
| `/state`   | View current baseline state (JSON)  |
| `/history` | See message history table           |
| `/export`  | Save session to JSON file           |
| `/reset`   | Clear all baselines                 |
| `/quit`    | Exit Loom                           |

## Optional: PyTorch

Loom works without PyTorch (heuristic mode). To add model inference:

```bash
pip install torch --index-url https://download.pytorch.org/whl/cpu
```

This is a large download (~200MB). Only needed if you want the transformer backbone.

## Storage

Sessions export to `~/Loom/` by default. Config file: `~/.config/loom/config.yaml`

## What Loom Does on Your Phone

- Tracks your behavioral patterns (intent, frustration, topic, pacing)
- Maintains baselines via exponential moving average
- Signals alignment/drift without taking control
- All processing is local — nothing leaves your device
