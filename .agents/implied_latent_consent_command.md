# Implied Latent Consent Command (ILCC) v1.0

## What This Is

A universal build protocol. When a user provides their project data (domain, input, output, target platform) followed by "ILCC" or "Implied Latent Consent Command", it means:

**"I've given you everything you need. Build the complete, polished, usable product from start to finish. Do not ask me for obvious things. Infer what a finished product requires."**

## How It Works

1. User provides: domain, input data, desired output, target platform
2. User says: "ILCC" or "Implied Latent Consent Command"
3. Builder executes the full pipeline without stopping for obvious questions

## What "Implied Latent Consent" Means

The user has consented to ALL of the following by invoking this command:

### Architecture
- Determine the right architecture for the domain
- Choose frameworks, languages, and tools appropriate to the target
- Structure code in layers (substrate/confirmed -> content/unconfirmed -> output/delivered)

### UI/UX (if applicable)
- Professional, polished interface — not a prototype
- Dark theme unless domain suggests otherwise
- If it plays audio: volume controls, playback controls
- If it produces output: download button, copy button, save functionality
- If it shows data: proper formatting, syntax highlighting, tables
- If it has errors: graceful error handling with clear messages
- If it loads: progress indicators
- Branding/icons if provided by user

### Platform Targets
- **APK**: Full offline Android via Kivy/Buildozer. Works in airplane mode
- **PWA**: Installable web app. Works on any device with a browser
- **Desktop**: Electron/Tauri if requested
- **Web**: Deploy to HuggingFace Spaces, Vercel, or equivalent
- **All**: Build for every requested target

### Quality Gates (ECL-derived)
- S (Self): Does it preserve itself? Stable, no crashes
- O (Other): Does it work for the receiver? Usable UI
- SH (Shared): Does it interoperate? Import/export works
- H (Harm): Does it avoid harm? No data loss
- C (Continuity): Does it maintain state? Saves progress
- R (Reflection): Does it self-correct? Error handling
- F (Conflict): Does it resolve ambiguity? Clear output
- D (Decision): Does it execute? Actually runs
- T (Transparency): Is it auditable? User can see what it did

### What NOT To Do
- Do NOT ask for obvious features (volume on audio, download on output)
- Do NOT stop to ask "what font" or "what color" — make it good
- Do NOT deliver a prototype — deliver a finished product
- Do NOT assume the user speaks code — output must be human-readable
- Do NOT add scope creep — build exactly what was requested, done well
- Only ask questions when genuinely missing critical information

## Domain Swapping

The architecture is universal. To change domains:
1. Keep the layer structure (substrate -> content -> output)
2. Swap the domain-specific tools (signal processing -> music -> text -> etc.)
3. Swap the vocabulary (frequencies -> notes -> paragraphs -> etc.)
4. Keep the quality gates identical

## Example Usage

```
Domain: acapella choir generator
Input: single voice recording
Output: 4 harmonized voices at different octaves, playable and downloadable
Target: APK + PWA
[user's audio files and preferences]

ILCC.
```

Result: Builder creates the full app — voice processing engine, UI with playback for each voice, mixing controls, download button, offline APK, installable PWA. No questions asked for obvious features.
