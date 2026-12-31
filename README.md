# LAST CALL: THE MISSING CHILD — Windows desktop project

This is a separate standalone desktop port; it does not publish or modify the Astrocade game.

## Included in this first port
- Electron desktop shell for Windows
- Three.js first-person 3D environment, reception, dining hall, arcade and stage
- WASD movement, mouse look, sprint, crouch, interaction, flashlight and battery
- Ollie, Mr. Wicks, Mozzy (pizza head), Razzle (solar eclipse), Vox and Tumble
- Branching conversations, journal/objectives, inventory and local PC saves
- Optional microphone permission prompt. Audio is not recorded or saved by the game.
- Voice recognition availability depends on Windows/Chromium speech-service support; clickable dialogue choices remain available.

## Build
The GitHub Actions workflow builds the Windows x64 installer automatically when source is pushed to main.

The output is named LAST-CALL-Setup-0.1.0.exe and is published as a workflow artifact.

## Current limitations
- This is the first standalone port, not the full 12-chapter campaign. Playable content is the Prologue and Chapter 1 foundation.
- Characters are procedural models; imported high-detail meshes are not included.
- Voice recognition is not guaranteed offline.
- Do not treat the installer as produced until the Windows workflow completes successfully.