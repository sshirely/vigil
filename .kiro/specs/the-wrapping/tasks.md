# Implementation Plan: The Wrapping

## Overview

Convert the feature design into a series of prompts for a code-generation LLM that will implement each step with incremental progress. Make sure that each prompt builds on the previous prompts, and ends with wiring things together. There should be no hanging or orphaned code that isn't integrated into a previous step. Focus ONLY on tasks that involve writing, modifying, or testing code.

Build order: (1) a playable Act 1 with procedural visuals and basic audio, (2) Act 2, (3) optional images, full audio and jump scares, (4) Quiz Pack loader and deployment. Each stage leaves the game fully playable end to end before the next stage adds depth.

## Tasks

- [x] 1. Set up project structure, config and core scaffolding
  - Initialize Vite + TypeScript project with `/src/core`, `/src/game`, `/src/render`, `/src/audio`, `/src/ui`, `/src/data` directories
  - Configure Vitest and fast-check (`vitest.config.ts`, `fast-check` dependency)
  - Create `src/core/config.ts` with all tuning constants (wrap deltas, creep rate, timer durations, ghost/water rates, exit step count)
  - Create `src/core/rng.ts` implementing a seeded RNG (`createRng`, `nextFloat`, `nextInt`, `shuffle`)
  - _Requirements: 19.1, 19.2, 19.3_

- [x] 2. Implement wrap level, stages and intensity profile
  - [x] 2.1 Implement `src/core/wrap.ts` (`clampWrap`, `stageOf`, `intensityOf`, `applyCorrect`, `applyWrong`, `applyCreep`)
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 8.1, 8.3_
  - [x] 2.2 Write property test for wrap bounds
    - **Property 1: Wrap level stays in bounds**
    - **Validates: Requirements 5.1, 8.1, 8.3**
  - [x] 2.3 Write property test for stage mapping
    - **Property 2: Wrap stage mapping is total and ordered**
    - **Validates: Requirements 5.2**
  - [x] 2.4 Write property test for intensity monotonicity
    - **Property 3: Intensity profile is monotone and strictly increasing across stage boundaries**
    - **Validates: Requirements 5.3, 5.4**
  - [x] 2.5 Write property test for answer deltas
    - **Property 4: Correct and wrong answers move the wrap level by the fixed deltas, clamped**
    - **Validates: Requirements 8.1, 8.3**

- [x] 3. Implement question timer and quiz selection
  - [x] 3.1 Implement `src/core/timer.ts` (`remainingSec`, `isExpired`, `tickPitch`)
    - _Requirements: 6.4, 6.6, 6.7_
  - [x] 3.2 Write property test for timer countdown
    - **Property 9: Question timer counts down to zero and no further**
    - **Validates: Requirements 6.4, 6.6**
  - [x] 3.3 Write property test for creep accumulation
    - **Property 10: Creep accumulates at a fixed rate and never exceeds the cap**
    - **Validates: Requirements 6.5**
  - [x] 3.4 Write property test for tick pitch
    - **Property 11: Tick pitch rises only inside the last 3 seconds**
    - **Validates: Requirements 6.7**
  - [x] 3.5 Implement `src/core/quiz.ts` (`selectQuestions`, `shuffleOptions`) and `src/data/defaultPack.json` with 40 original questions
    - _Requirements: 6.1, 6.2, 6.3_
  - [x] 3.6 Write property test for question selection
    - **Property 7: Question selection yields distinct, deterministic order**
    - **Validates: Requirements 6.1, 19.3**
  - [x] 3.7 Write property test for option shuffle
    - **Property 8: Option shuffle preserves the correct answer's identity**
    - **Validates: Requirements 6.3**
  - [x] 3.8 Write unit test validating the default pack has 40 well-formed questions
    - _Requirements: 6.2_

- [x] 4. Implement the Act 1 reducer
  - [x] 4.1 Implement `src/core/act1.ts` (`createAct1State`, `act1Step`) covering question flow, Wrong_Log, single-answer acceptance, sealed/survived outcomes, and effect descriptors for quips and sounds
    - _Requirements: 6.1, 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 9.1, 10.1_
  - [x] 4.2 Write property test for wrong log recording
    - **Property 5: Wrong log records every wrong or timed-out question in order, correct answers never recorded**
    - **Validates: Requirements 8.5, 8.6**
  - [x] 4.3 Write property test for single-answer acceptance
    - **Property 6: A question accepts at most one answer**
    - **Validates: Requirements 8.7**
  - [x] 4.4 Write property test for sealed outcome
    - **Property 12: Sealed outcome triggers exactly at wrap 100 and freezes the run**
    - **Validates: Requirements 9.1**
  - [x] 4.5 Write property test for survived outcome
    - **Property 13: Survived outcome requires exactly 10 resolved questions below full wrap**
    - **Validates: Requirements 10.1**

- [x] 5. Implement the fixed-step loop and game store
  - [x] 5.1 Implement `src/core/loop.ts` (`fixedStep`)
    - _Requirements: 17.6_
  - [x] 5.2 Write property test for the fixed-step loop
    - **Property 34: Fixed-step loop step count is deterministic**
    - **Validates: Requirements 17.6**
  - [x] 5.3 Implement `src/game/store.ts`: holds `RunState`, drives `fixedStep` on `requestAnimationFrame`, dispatches UI events into `act1Step`, performs returned effects by calling audio/speech stubs
    - _Requirements: 17.6, 19.1_

- [x] 6. Implement basic synthesized audio engine
  - [x] 6.1 Implement `src/audio/AudioEngine.ts`: AudioContext creation deferred until unlocked, master `GainNode`, `DynamicsCompressorNode`, synthesized reverb `ConvolverNode`, `play(sound, level)`, `setMute`
    - _Requirements: 2.4, 16.1_
  - [x] 6.2 Implement `src/core/audioMap.ts` (`heartbeatHz`, `masterGain`, `toggleMute`)
    - _Requirements: 2.2, 2.3, 2.5, 16.3_
  - [x] 6.3 Write property test for master gain cap
    - **Property 30: Master gain never exceeds the volume cap**
    - **Validates: Requirements 2.5**
  - [x] 6.4 Write property test for mute/unmute round trip
    - **Property 31: Mute then unmute restores the prior gain**
    - **Validates: Requirements 2.2, 2.3**
  - [x] 6.5 Implement basic sound builders for Act 1: drone, heartbeat, bandage rustle, tearing, ticking, coffin slam, stinger
    - _Requirements: 16.1, 16.2, 16.3_
  - [x] 6.6 Write unit tests building each Act 1 sound against a mocked AudioContext without throwing
    - _Requirements: 16.1, 16.2_

- [x] 7. Implement the Warning Screen and audio unlock
  - [x] 7.1 Implement `src/ui/WarningScreen.tsx`: warning text, Enter button, Calm Mode toggle, gesture-gated `AudioEngine` construction
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
  - [x] 7.2 Implement always-visible `src/ui/MuteButton.tsx` wired to `toggleMute` and the M key
    - _Requirements: 2.1, 2.2, 2.3_
  - [x] 7.3 Write unit test asserting no sound plays before Enter is activated, and Calm Mode is carried into the run
    - _Requirements: 1.4, 1.5, 1.6_

- [x] 8. Implement procedural Act 1 visuals
  - [x] 8.1 Implement `src/render/crypt.ts`: procedural fog, grain, vignette, mummy silhouette with opening eyes, driven by `intensityOf`
    - _Requirements: 4.1, 4.3, 5.5, 5.6_
  - [x] 8.2 Implement `src/ui/QuestionPanel.tsx`: question text, 4 options, timer bar, pointer/touch/keyboard (1-4, A-D) input, narration hook stub
    - _Requirements: 6.3, 17.1, 17.5_
  - [x] 8.3 Wire Intro timing (6 seconds or Enter/Space) and transition into the first question
    - _Requirements: 4.4_

- [x] 9. Implement SpeechSynthesis narration
  - [x] 9.1 Implement narration in `src/ui/QuestionPanel.tsx`: feature-detect `speechSynthesis`, speak with low pitch and slow rate, stop on answer/timeout, stay silent while muted, continue silently on error
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5_
  - [x] 9.2 Write unit tests for narration: speaks when available, silent and non-blocking when absent or erroring, silent while muted
    - _Requirements: 7.2, 7.3, 7.5_

- [x] 10. Implement Act 1 game over and retry
  - [x] 10.1 Implement `src/ui/GameOver.tsx` for the "sealed" outcome: coffin slam and stinger sounds, Ghost_Jump_Scare or Calm Mode fade, Retry button that restarts Act 1 with a new seed while keeping Calm Mode and mute state
    - _Requirements: 9.2, 9.3, 9.4, 9.5, 9.6_
  - [x] 10.2 Write unit tests for the game-over branch: Calm Mode shows the fade and skips the jump scare; non-Calm shows the jump scare; retry resets wrap to 0 with a fresh question order
    - _Requirements: 9.3, 9.4, 9.5_

- [x] 11. Checkpoint - Act 1 is fully playable
  - Ensure all tests pass, ask the user if questions arise. At this point Act 1 should be playable start to finish with procedural visuals and basic synthesized audio.

- [x] 12. Implement the hieroglyph symbol clue and Chamber 1 (hieroglyph match)
  - [x] 12.1 Implement `src/core/clue.ts` (`pickClue`) and wire the Symbol_Clue into `Act1State`
    - _Requirements: 10.3, 10.5_
  - [x] 12.2 Write property test for clue stability
    - **Property 14: Symbol clue is stable through the run**
    - **Validates: Requirements 10.3, 10.5**
  - [x] 12.3 Display the Symbol_Clue on the Intro and on the Act 1 to Act 2 transition screen for at least 3 seconds each
    - _Requirements: 10.4_
  - [x] 12.4 Implement `src/core/hieroglyph.ts` (`dealCards`, `flip`)
    - _Requirements: 11.2, 11.3, 11.4, 11.5_
  - [x] 12.5 Write property test for the deal
    - **Property 15: Hieroglyph deal contains each symbol exactly twice**
    - **Validates: Requirements 11.2**
  - [x] 12.6 Write property test for flip resolution
    - **Property 16: Matching flips resolve consistently**
    - **Validates: Requirements 11.3, 11.4**
  - [x] 12.7 Write property test for solved detection
    - **Property 17: Hieroglyph match is solved exactly when all cards are matched**
    - **Validates: Requirements 11.5**

- [x] 13. Implement Chamber 2 (light sequence) and Chamber 3 (pedestal choice)
  - [x] 13.1 Implement `src/core/sequence.ts` (`generateSequence`, `pressPad`)
    - _Requirements: 11.6, 11.7, 11.8_
  - [x] 13.2 Write property test for sequence input
    - **Property 18: Light sequence input resets on mistake and solves on full match**
    - **Validates: Requirements 11.6, 11.7, 11.8**
  - [x] 13.3 Implement `src/core/pedestal.ts` (`layoutPedestals`, `choosePedestal`)
    - _Requirements: 11.9, 11.10, 11.11_
  - [x] 13.4 Write property test for pedestal choice
    - **Property 19: Pedestal choice is solved only by the symbol clue**
    - **Validates: Requirements 11.9, 11.10, 11.11**

- [x] 14. Implement the Act 2 reducer with ghost and water threat
  - [x] 14.1 Implement `src/core/act2.ts` (`createAct2State`, `act2Step`): fixed chamber order, Mistake handling, Ghost_Meter and Water_Level formulas, caught/drowned outcomes, door-grind effect on chamber solve
    - _Requirements: 11.1, 11.12, 12.1, 12.2, 12.3, 12.4, 12.5, 12.6_
  - [x] 14.2 Write property test for ghost/water formulas
    - **Property 20: Ghost meter and water level stay in bounds and respond only to defined causes**
    - **Validates: Requirements 12.1, 12.2, 12.3, 12.4**
  - [x] 14.3 Write property test for caught/drowned outcomes
    - **Property 21: Caught and drowned outcomes trigger exactly at the respective caps**
    - **Validates: Requirements 12.5, 12.6**
  - [x] 14.4 Implement `src/core/audioMap.ts` additions (`breathGain`, `footstepGain`, `bubbleGain`)
    - _Requirements: 12.8, 12.9, 16.3, 16.4_
  - [x] 14.5 Write property test for gain monotonicity
    - **Property 22: Breath, footstep and bubbling gain never decrease as their driving meter rises**
    - **Validates: Requirements 12.8, 12.9**

- [x] 15. Implement the Final Room and Exit Run
  - [x] 15.1 Implement `src/core/exitRun.ts` (`advanceStep`, `exitOutcome`) and final-room pedestal placement reusing `pedestal.ts` layout logic
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6_
  - [x] 15.2 Write property test for final pedestal placement
    - **Property 24: Final pedestal placement follows the same clue rule as Chamber 3**
    - **Validates: Requirements 13.1, 13.2, 13.3**
  - [x] 15.3 Write property test for the exit run
    - **Property 23: Exit run requires exactly the configured step count within the time limit**
    - **Validates: Requirements 13.4, 13.5, 13.6**

- [x] 16. Implement Act 2 UI and basic Act 2 audio
  - [x] 16.1 Implement `src/ui/Chambers/HieroglyphMatch.tsx`, `LightSequence.tsx`, `PedestalChoice.tsx` with pointer/touch and keyboard controls (arrow keys, Enter/Space, 1-4)
    - _Requirements: 11.1, 17.2_
  - [x] 16.2 Implement `src/ui/FinalRoom.tsx` and Exit_Run controls (Space or Right arrow per step)
    - _Requirements: 13.1, 17.2_
  - [x] 16.3 Implement `src/render/pyramid.ts`: procedural chamber backgrounds and visible Ghost_Meter/Water_Level gauges
    - _Requirements: 12.10_
  - [x] 16.4 Implement basic sound builders for Act 2: whispers, stone door grind, footsteps, ghost breath, water bubbling, pedestal thud, exit door, and stop-on-screen-exit behavior
    - _Requirements: 16.1, 16.2, 16.5_
  - [x] 16.5 Write unit tests building each Act 2 sound against a mocked AudioContext, and a test that looping sounds stop when leaving a screen
    - _Requirements: 16.1, 16.2, 16.5_

- [x] 17. Implement the ending, scoring and best score
  - [x] 17.1 Implement `src/core/ending.ts` (`pickWrongLogSample`, `computeScore`)
    - _Requirements: 14.3, 14.5_
  - [x] 17.2 Write property test for the wrong-log sample
    - **Property 25: Wrong log sample is a bounded, order-preserving prefix-equivalent subset**
    - **Validates: Requirements 14.3**
  - [x] 17.3 Write property test for score monotonicity
    - **Property 26: Score is non-negative and monotone in correctness and speed**
    - **Validates: Requirements 14.5**
  - [x] 17.4 Implement `src/core/bestScore.ts` (`readBestScore`, `nextBestScore`) and wire local storage persistence in `src/game/store.ts` with try/catch
    - _Requirements: 14.7, 14.8_
  - [x] 17.5 Write property test for best score handling
    - **Property 27: Best score only increases, and invalid stored values are treated as zero**
    - **Validates: Requirements 14.7, 14.8**
  - [x] 17.6 Implement `src/ui/Ending.tsx`: ghost line, read-back of up to 3 Wrong_Log entries (or "nothing to remember"), total time, Score and Best_Score display
    - _Requirements: 14.1, 14.2, 14.4, 14.6_
  - [x] 17.7 Write unit test for the empty-Wrong_Log ending line
    - _Requirements: 14.4_

- [x] 18. Checkpoint - Act 2 is fully playable
  - Ensure all tests pass, ask the user if questions arise. At this point the full game from Warning Screen through the ending should be playable with procedural visuals and synthesized audio for both acts.

- [x] 19. Implement optional images and loading screen
  - [x] 19.1 Implement `src/render/assetSlots.ts` (`resolveSlot`) and `src/data/assets.json` manifest schema
    - _Requirements: 18.1, 18.2, 18.3, 18.4_
  - [x] 19.2 Write unit tests for slot resolution: a slot resolves to the loaded image only when that image has finished loading, and to Procedural_Art otherwise
    - _Requirements: 18.4_
  - [x] 19.3 Implement `src/ui/LoadingScreen.tsx`: progress display, 8-second per-image timeout, fallback to Procedural_Art on failure or timeout
    - _Requirements: 18.2, 18.3_
  - [x] 19.4 Wire optional intro image overlay using `resolveSlot`
    - _Requirements: 4.2, 4.3_
  - [x] 19.5 Write unit test for image timeout and failure fallback
    - _Requirements: 18.3_

- [x] 20. Implement full audio polish and jump scares
  - [x] 20.1 Implement remaining sound builders: wind, drips, scream, and upgrade heartbeat/ticking/stinger to use the full reverb and compressor chain
    - _Requirements: 16.1, 16.2_
  - [x] 20.2 Implement `src/core/flashLimiter.ts` (`canFlash`) and wire it into the Ghost_Jump_Scare and any strobe effects
    - _Requirements: 3.4_
  - [x] 20.3 Write property test for the flash limiter
    - **Property 33: Flash limiter never allows more than the configured rate**
    - **Validates: Requirements 3.4**
  - [x] 20.4 Implement `src/core/audioMap.ts` additions (`stingerGain`) and Calm_Mode scare policy in `src/ui/GameOver.tsx` / jump scare component
    - _Requirements: 3.1, 3.2, 3.3_
  - [x] 20.5 Write property test for Calm Mode policy
    - **Property 32: Calm Mode disables scares and halves the stinger**
    - **Validates: Requirements 3.1, 3.2, 3.3**
  - [x] 20.6 Implement `prefers-reduced-motion` handling across render modules (disable shake/flicker, static-amplitude grain/vignette, slow fades)
    - _Requirements: 3.5, 3.6_
  - [x] 20.7 Write unit tests for reduced-motion behavior
    - _Requirements: 3.5, 3.6_

- [x] 21. Checkpoint - full audio and visuals pass
  - Ensure all tests pass, ask the user if questions arise.

- [x] 22. Implement Quiz Pack validation and loading
  - [x] 22.1 Implement `src/core/pack.ts` (`validatePack`, `serializePack`, `parsePack`)
    - _Requirements: 15.1, 15.3, 15.4, 15.5, 15.8_
  - [x] 22.2 Write property test for pack validation
    - **Property 28: Pack validation accepts only well-formed packs and never throws**
    - **Validates: Requirements 15.1, 15.3, 15.4, 15.5**
  - [x] 22.3 Write property test for serialization round trip
    - **Property 29: Pack serialization round-trips**
    - **Validates: Requirements 15.8**
  - [x] 22.4 Implement `src/ui/PackLoader.tsx`: file input, paste textarea, validation error display naming the failing question and field, active-pack switch on success, plain-text rendering of all pack content
    - _Requirements: 15.2, 15.4, 15.6, 15.7_
  - [x] 22.5 Create `src/data/samplePack.json` and document the Quiz_Pack format in README
    - _Requirements: 15.9_
  - [x] 22.6 Write unit test loading the sample pack successfully and rejecting a malformed pasted pack without crashing
    - _Requirements: 15.4, 15.5, 15.9_

- [x] 23. Implement remaining accessibility and responsive requirements
  - [x] 23.1 Audit and adjust CSS layout for 320px-wide viewports without horizontal scroll, and ensure all interactive controls are at least 44x44 CSS pixels
    - _Requirements: 17.3, 17.4_
  - [x] 23.2 Add ARIA roles/text content for question text, options, gauges and Quips
    - _Requirements: 17.5_
  - [x] 23.3 Write unit tests asserting key DOM elements expose accessible text content
    - _Requirements: 17.5_
  - [x] 23.4 Add a lint-style unit test scanning `/src/core` source files to confirm no references to `document`, `window`, `AudioContext` or `speechSynthesis`
    - _Requirements: 19.2_

- [x] 24. Set up Kiro automation artifacts
  - [x] 24.1 Create an agent hook under `.kiro/hooks/` that runs `vitest --run` on file save for files under `/src/core` and `/src` test files
    - _Requirements: 20.7_
  - [x] 24.2 Create a custom agent configuration under `.kiro/agents/` scoped to reviewing and extending Quiz Pack content and Core rule modules
    - _Requirements: 20.7_
  - [x] 24.3 Add an MCP server configuration (for example a filesystem or fetch MCP server used during development) under the appropriate Kiro MCP settings file, and document its use in README
    - _Requirements: 20.2, 20.7_

- [x] 25. Prepare deployment configuration
  - [x] 25.1 Create or update `vercel.json` and build scripts for a static Vite deployment with no server-side functions and no environment variables required
    - _Requirements: 20.5, 20.8_
  - [x] 25.2 Verify `.gitignore` excludes build output and node_modules but never excludes `/.kiro`, and commit `/.kiro`
    - _Requirements: 20.4, 20.8_

- [x] 26. Write project documentation and licensing
  - [x] 26.1 Create `LICENSE` with the MIT license text
    - _Requirements: 20.1_
  - [x] 26.2 Write README sections: game description, controls, Quiz Pack format, asset/library/tool sources and licenses, and a "How I used Kiro" section covering specs, steering, the hook, the custom agent and MCP usage
    - _Requirements: 20.2, 20.3, 20.6_

- [x] 27. Final checkpoint - full game, tests and deployment readiness
  - Ensure all tests pass, ask the user if questions arise. Confirm the build produces a static site deployable to Vercel at a public URL with no login.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster pass; they are all testing tasks (unit or property tests).
- Each property test task references the exact property number and title from design.md.
- Checkpoints at tasks 11, 18, 21 and 27 mark the end of each build stage: Act 1 playable, Act 2 playable, polish (images/full audio/jump scares) complete, and final delivery readiness.
- Task 24 (hooks, custom agent, MCP) and Task 25 (Vercel deployment config) are configuration/documentation tasks appropriate for a coding agent; actual deployment execution and hosting are outside the scope of this workflow and are left for the user to trigger.
- Deployment itself (pushing to Vercel, verifying the live URL) is a manual/operational step outside this workflow; this plan only prepares the repository and configuration for it.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1", "3.1", "3.5"] },
    { "id": 2, "tasks": ["2.2", "2.3", "2.4", "2.5", "3.2", "3.3", "3.4", "3.6", "3.7", "3.8"] },
    { "id": 3, "tasks": ["4.1"] },
    { "id": 4, "tasks": ["4.2", "4.3", "4.4", "4.5", "5.1"] },
    { "id": 5, "tasks": ["5.2", "5.3"] },
    { "id": 6, "tasks": ["6.1", "6.2"] },
    { "id": 7, "tasks": ["6.3", "6.4", "6.5"] },
    { "id": 8, "tasks": ["6.6", "7.1", "7.2"] },
    { "id": 9, "tasks": ["7.3", "8.1", "8.2"] },
    { "id": 10, "tasks": ["8.3", "9.1"] },
    { "id": 11, "tasks": ["9.2", "10.1"] },
    { "id": 12, "tasks": ["10.2"] },
    { "id": 13, "tasks": ["11"] },
    { "id": 14, "tasks": ["12.1", "13.1", "13.3"] },
    { "id": 15, "tasks": ["12.2", "12.3", "12.4", "13.2", "13.4"] },
    { "id": 16, "tasks": ["12.5", "12.6", "12.7"] },
    { "id": 17, "tasks": ["14.1"] },
    { "id": 18, "tasks": ["14.2", "14.3", "14.4", "15.1"] },
    { "id": 19, "tasks": ["14.5", "15.2", "15.3"] },
    { "id": 20, "tasks": ["16.1", "16.2", "16.3", "16.4"] },
    { "id": 21, "tasks": ["16.5", "17.1"] },
    { "id": 22, "tasks": ["17.2", "17.3", "17.4"] },
    { "id": 23, "tasks": ["17.5", "17.6"] },
    { "id": 24, "tasks": ["17.7"] },
    { "id": 25, "tasks": ["18"] },
    { "id": 26, "tasks": ["19.1"] },
    { "id": 27, "tasks": ["19.2", "19.3", "19.4"] },
    { "id": 28, "tasks": ["19.5", "20.1", "20.2"] },
    { "id": 29, "tasks": ["20.3", "20.4"] },
    { "id": 30, "tasks": ["20.5", "20.6"] },
    { "id": 31, "tasks": ["20.7"] },
    { "id": 32, "tasks": ["21"] },
    { "id": 33, "tasks": ["22.1"] },
    { "id": 34, "tasks": ["22.2", "22.3", "22.4"] },
    { "id": 35, "tasks": ["22.5"] },
    { "id": 36, "tasks": ["22.6", "23.1", "23.2"] },
    { "id": 37, "tasks": ["23.3", "23.4", "24.1", "24.2", "24.3"] },
    { "id": 38, "tasks": ["25.1", "25.2"] },
    { "id": 39, "tasks": ["26.1", "26.2"] },
    { "id": 40, "tasks": ["27"] }
  ]
}
```
