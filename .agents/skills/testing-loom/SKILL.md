# Testing Loom ECL Console

## Overview
Loom is a React + Vite + TypeScript PWA that runs fully offline after first load. It has 3 tabs: Loom (main input/output), Dialectic (multi-turn sessions), and Profiler (stability profiling).

## Build & Deploy
1. `cd loom-web && npm run build` — builds to `loom-web/dist`
2. Deploy using the frontend deploy tool pointing to `loom-web/dist`
3. Previous deploy URL: `https://best-outcome-app-ef4gaupp.devinapps.com`

## Testing the Loom Tab
- The main input box is at the bottom of the screen. Type a claim and press Enter.
- Output card shows 4 fields: RESOLUTION (amber), CONFLICT (red), POSSIBILITY (green), MISSING INFORMATION (cyan)
- State badge shows 0 (UNRESOLVED), 1 (RESOLVED), or -1 (CONTRADICTION)
- "Shake Again" button appears for unresolved/contradicted claims
- History view accessible via link at bottom-right

## Domain Detection Testing
The system auto-detects domains from keywords. Test claims for each domain:
- **Coding**: "My API endpoint returns 404 but the route exists" → should detect "Coding"
- **Devices**: "My phone battery drains fast even when screen is off" → should detect "Devices"
- **Organizational**: "Our sprint planning workflow keeps failing at the dependency mapping step" → should detect "Organizational"
- **STEM**: "Does atmospheric CO2 directly warm the ocean?" → should detect "STEM"
- **Physics**: "Perpetual motion machines work because energy can be created from nothing" → should detect "Physics"
- **Logic**: "All cats are animals, all animals breathe, therefore all cats breathe" → should detect "Logic"
- **Ethics**: "Is it ethical to use AI for surveillance?" → should detect "Ethics"
- **Biology**: "Homeostasis maintains body temperature" → should detect "Biology"
- **Mathematics**: "The square root of -1 is a real number" → should detect "Mathematics"
- **General**: Generic claims without domain keywords → should detect "General Knowledge"

## Testing the Dialectic Tab
- Click "DIALECTIC" tab at top
- Domain selector shows all 10 domains with icons
- "Begin Dialectic" starts a multi-turn session
- Sessions and Gravity Wells are accessible from bottom navigation

## Testing the Profiler Tab
- Click "PROFILER" tab at top
- Shows stability profiling interface

## Data Persistence
- All data stored in IndexedDB (browser local storage)
- Previous sessions persist across page reloads
- History view in Loom tab shows all previous BLIPs

## Common Issues
- If build fails with unused variable errors, check for TypeScript strict mode — use `void varName` to suppress
- Git push from `loom-web/` subdirectory may timeout — push from repo root (`s8/`) instead
- The app is fully offline after first load — no backend needed

## Devin Secrets Needed
None — the app runs fully client-side with no authentication or API keys required.
