# Testing: Hangman 7-Layer Signal Decryption System

## Overview
The Hangman app is a Gradio web UI that runs a deterministic 7-layer signal analysis pipeline on audio files. It produces structured reports with forensic provenance.

## Local Setup

1. **Launch the Gradio app:**
   ```bash
   cd /home/ubuntu/repos/s8
   python3 hangman-hf-app.py
   ```
   Runs on `http://localhost:7860`

2. **Test audio file:** Any WAV file works. The app also accepts M4A, MP3, OGG, FLAC (converted internally via ffmpeg).

3. **No external dependencies needed** — the app uses only numpy, scipy, and gradio. No API keys, no network calls, no database.

## What to Verify

### UI Elements
- Light/white background (`#f5f5f0`)
- Red "HANGMAN" banner title at top
- Hangman SVG (gallows + stick figure) in hero section
- "En—gma" text in red with blank dashes
- "7-Layer Signal Decryption System" subtitle
- 4 tabs: Summary, ECL Alignment, Full 7-Layer Report, Raw Text
- "Download Full Report" section at bottom
- Red "DECODE SIGNAL" button

### After Uploading Audio + Clicking Decode

**Summary Tab:**
- Header says "SIGNAL ASSESSMENT" (NOT "HANGMAN VERDICT")
- Shows: Language, Cipher, Direction, Mirror, Score, Readability
- Language verdict should be ratio-based (e.g., "ENGLISH-DOMINANT (1.3x)")
- System Words count and Consonant source displayed
- ECL Alignment score with route color (GREEN/YELLOW/ORANGE/RED)
- Top words list at bottom

**ECL Alignment Tab:**
- 9 dimensions: SELF, OTHER, SHARED, HARM, CONTINUITY, REFLECTION, CONFLICT, DECISION, TRANSPARENCY
- Scores 0.0-1.0 with color coding (green >= 0.8, yellow >= 0.5, red < 0.5)
- Overall alignment score, ECL score, and route

**Full 7-Layer Report Tab:**
- Provenance block at top with:
  - "PROVENANCE / REFERENCE INTEGRITY" header
  - Input SHA-256 hash
  - Input file size
  - UTC timestamp
  - Engine version (1.0.0)
  - Engine SHA-256 hash
  - "This is a reference tool, not a decision maker" note
- FORWARD and REVERSED direction reports
- All 7 layers: Physical, Symbolic, Cryptographic, Content, Behavioral, Classification, Unified
- Layer 6 says "CLASSIFICATION" (NOT "FALSE FLAG")

**Raw Text Tab:**
- Plain text version of the full report (copy-pasteable)
- Search for "false flag" — should return 0 results

**Download:**
- .txt file available after decode completes
- Contains the same content as Raw Text tab including provenance block

## Key Neutrality Checks
- Zero instances of "false flag" or "False Flag" anywhere in output
- Language verdicts use neutral format: MIXED/BILINGUAL or X-DOMINANT with ratio
- No assumptions about signal origin or intent
- Classification layer observes, does not accuse

## HF Spaces Deployment
- Live at: https://huggingface.co/spaces/ghourmetto/hangman
- Deploy by uploading files via `huggingface_hub` API (the HF Space uses `app.py` as entry point which imports `hangman-hf-app.py`)
- Files needed: `app.py`, `hangman-hf-app.py`, `signal9_decrypt.py`, `hangman_icon.png`, `manifest.json`, `requirements.txt`

## Devin Secrets Needed
- `HUGGINGFACE_TOKEN` — for deploying to HF Spaces (ghourmetto account)

## Common Issues
- The Gradio app may show a deprecation warning about `theme/css/head` parameters moving to `launch()` in Gradio 6.0 — this is cosmetic and doesn't affect functionality
- The DECODE SIGNAL button might not register on first click if clicked too early after page load — wait for the audio waveform to fully render before clicking
- Processing takes ~10-30 seconds depending on audio file size
- The `datetime.datetime.utcnow()` call in provenance is deprecated in Python 3.12+ but still functional
