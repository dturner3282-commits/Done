# Testing loom.html Web Frontend

## Overview
loom.html is a single-file, zero-dependency browser-based LOOM Cognitive-Computational Rhetoric Engine. It runs entirely offline with no server required (though serving via HTTP is recommended for testing).

## Setup
1. Serve the repo locally: `python3 -m http.server 8080 --directory /path/to/repo`
2. Open `http://localhost:8080/loom.html` in the browser
3. Alternatively, open the file directly via `file://` URL

## Key Test Areas

### 1. Console Errors (Critical)
- Open browser DevTools (F12) > Console tab
- Check for JS errors on page load — any syntax errors in the JS classes will prevent the entire app from working
- Check again after several interactions
- Only expected error: favicon.ico 404 (harmless)

### 2. Built-in Commands
- `help` — should list available commands with proper spelling and formatting
- `clear` — should clear the terminal output
- `quit` / `exit` — should display goodbye message
- `export` — should trigger HTML file download

### 3. Mode Switching
- **User-Oriented Mode**: Type general messages like "hello" or "hey" — should show execution pathways
- **System-Oriented Mode**: Type messages matching system patterns like "show me the architecture" or "list commands" — should show technical output (architecture diagram, command list, etc.)
- **AMBIGUOUS Mode**: Messages not matching any pattern still route through UserHandler

### 4. Confidence Display
- Pathway confidence values should display as percentages (e.g., `75.00%`, `90.00%`, `98.00%`)
- If they show as fractions (e.g., `0.75%`), the `* 100` multiplication is missing
- The pattern deviation warning (`sigConf`) also uses percentage display — this only triggers after 5+ interactions when input pattern deviates significantly

### 5. Output Formatting
- User input should be prefixed with `You: ` (space after colon)
- LOOM responses should be prefixed with `LOOM: ` (space after colon)
- Pathway details should have spaces after labels: `Time: `, `Risk: `, `Confidence: `, `Tradeoffs: `

## Common Bugs to Watch For
- Syntax errors in minified JS classes (especially ternary operators with `||` fallbacks)
- Confidence values displayed as 0-1 fractions instead of 0-100 percentages
- `ModeSwitcher.detectMode()` not setting `this.mode` on early return branches
- `BoundaryEncoder.classify()` is defined but never called in the main flow — this is by design (dead code for future use)
- Utility functions `sha256`, `rand`, `cap` are defined but unused — intended for future use

## Devin Secrets Needed
None — this is a fully offline, zero-dependency HTML file.
