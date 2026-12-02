/src/core: pure TypeScript rules (wrap level, timers, quiz selection, puzzles, ghost
distance, water level, scoring, quiz pack validation, seeded RNG). No DOM, canvas or audio.
/src/render: canvas and DOM drawing only; reads state, never changes it. Procedural visuals
(grain, fog, flicker, vignette, silhouettes) are the base layer; images are optional overlays
loaded from an asset manifest with a procedural fallback if missing.
/src/audio: WebAudio synthesis only (no audio files).
/src/ui: warning, menus, quiz pack loader, overlays.
Fixed-step game loop, pointer and keyboard input, mobile friendly.