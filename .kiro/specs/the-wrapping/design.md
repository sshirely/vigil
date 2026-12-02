# Design Document: The Wrapping

## Overview

The Wrapping is a two-act horror quiz and puzzle game for the browser. The design separates three concerns:

- `/src/core`: pure TypeScript rules. State in, event in, state out. No DOM, canvas, WebAudio, SpeechSynthesis, storage or clock. Time (`dtMs`) and randomness (a seeded RNG state) are inputs.
- `/src/render` and `/src/ui`: canvas and DOM drawing. They read state and never change it.
- `/src/audio`: WebAudio synthesis driven by values the Core computes.

Everything player-visible and audible is a function of a small set of numbers: Wrap_Level in Act 1, and Ghost_Meter and Water_Level in Act 2. The Core computes an `Intensity_Profile` and audio level mappings from these numbers, which makes the "horror communicates state" rule testable without a browser.

The project is a standalone Vite plus TypeScript project, deployed to Vercel as a static site. Tests use Vitest and fast-check.

### Research summary

- Browsers block `AudioContext` until a user gesture, so the Warning_Screen "Enter" click creates and resumes the context ([MDN: Web Audio API best practices](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API/Best_practices)).
- `SpeechSynthesisUtterance` exposes `pitch` (0 to 2) and `rate` (0.1 to 10); voice availability varies by browser, so narration must be optional ([MDN: SpeechSynthesisUtterance](https://developer.mozilla.org/en-US/docs/Web/API/SpeechSynthesisUtterance)).
- WCAG 2.3.1 limits flashing to 3 per second; this design uses a stricter limit of 2 per second ([WCAG 2.3.1](https://www.w3.org/WAI/WCAG21/Understanding/three-flashes-or-below-threshold.html)).
- A `DynamicsCompressorNode` plus a final `GainNode` gives a compressor and a hard gain cap. A reverb can be built from a `ConvolverNode` fed a generated noise impulse response, so no audio file is needed.
- fast-check provides `fc.assert`, `fc.property` and a configurable `numRuns` (default 100) for Vitest ([fast-check documentation](https://fast-check.dev/docs/introduction/)).
- Content from the above sources was rephrased for compliance with licensing restrictions.

## Architecture

```mermaid
flowchart LR
    Input[Pointer / Touch / Keyboard] --> UI[src/ui]
    UI -->|events| Store[src/game: store + fixed-step loop]
    Store -->|state, event| Core[src/core pure functions]
    Core -->|new state + effects| Store
    Store -->|read state| Render[src/render canvas + DOM]
    Store -->|levels from core| Audio[src/audio WebAudio]
    Assets[(asset manifest, optional images)] --> Render
    Packs[(Quiz Pack JSON)] --> UI
    UI -->|validate| Core
    Storage[(localStorage)] <--> Store
```

### Directory layout

| Path | Contents |
|---|---|
| `/src/core` | Pure rules (listed below), no side effects |
| `/src/game` | Fixed-step loop, store, effect dispatcher (invokes audio, speech, storage) |
| `/src/render` | Procedural canvas layers, DOM overlays, image slot resolution |
| `/src/audio` | `AudioEngine`, synthesized sound builders, reverb/compressor/gain chain |
| `/src/ui` | Warning screen, HUD, question panel, puzzle UIs, pack loader, ending screen |
| `/src/data` | `defaultPack.json`, `samplePack.json`, `assets.json` manifest |
| `/.kiro` | specs, steering, hooks, custom agent, MCP configuration |

### Game flow

```mermaid
stateDiagram-v2
    [*] --> Warning
    Warning --> Loading: Enter
    Loading --> Intro
    Intro --> Question
    Question --> Question: answered, wrap < 100, more questions
    Question --> Sealed: wrap = 100
    Question --> Transition: 10th resolved, wrap < 100
    Sealed --> GameOver
    GameOver --> Intro: Retry
    Transition --> Chamber1
    Chamber1 --> Chamber2: solved
    Chamber2 --> Chamber3: solved
    Chamber3 --> FinalPlace: solved
    FinalPlace --> ExitRun: correct pedestal
    ExitRun --> Ending: 12 steps reached in time
    ExitRun --> Caught: time out
    Chamber1 --> Caught: ghost = 100
    Chamber1 --> Drowned: water = 100
    Caught --> GameOver
    Drowned --> GameOver
    Ending --> [*]
```

Chambers 2 and 3 and FinalPlace can also transition to Caught or Drowned; the diagram shows that transition once, from Chamber1, for readability.

### Key design decisions

| Decision | Rationale |
|---|---|
| Reducer style `step(state, event) => { state, effects }` for each machine | Pure, deterministic, easy to property-test with generated event sequences |
| Effects are returned as data, not performed, by the Core | The Core returns effect descriptors (for example `{type: 'play', sound: 'tearing'}`, `{type: 'quip', kind: 'correct'}`); `/src/game` performs them. This keeps audio and speech out of the Core |
| Seeded RNG (mulberry32 algorithm) carried in state | The same seed reproduces the same Run, which makes a failing property test's counterexample replayable |
| Act 1 and Act 2 are separate state machines joined by `RunState.phase` | Smaller state spaces per machine, simpler properties |
| `Intensity_Profile` is a pure function of Wrap_Level alone | Single source of truth for grain, vignette, heartbeat speed and bandage coverage |
| Images are optional overlays chosen by `resolveSlot(manifest, loadedIds, slotId)` | Procedural art is always the base layer, so a missing or slow image cannot block the game |
| The flash limiter lives in the Core as a pure function over a list of timestamps | The "2 flashes per second" rule becomes a pure, testable check |
| All tuning numbers live in `config.ts` | One source of truth for constants (15, 20, 0.5, 0.6, 8, 12, 12 steps, 10s timers) referenced by both implementation and tests |

### Assumptions recorded in the design

- Creep is 0.5 Wrap_Level per second, applied continuously while the Question_Timer runs (maximum 5 over one 10-second question).
- Wrap_Level, Ghost_Meter and Water_Level are real numbers internally; the HUD displays the rounded-down integer.
- Ghost_Meter starts at 20 at the start of Act 2 and rises 0.6 per second; each Mistake adds 8 to Ghost_Meter and 12 to Water_Level.
- The Final_Room reuses the Pedestal_Choice pedestal-layout function with a freshly shuffled pedestal order and the same Symbol_Clue from the Run.
- One Exit_Run step equals one discrete player move input (key press or tap); 12 steps are required within 10 seconds.
- A Quiz_Pack must have 10 to 200 questions and a serialized size of 256 KB or less.

## Components and Interfaces

### Core modules (`/src/core`)

| Module | Responsibility | Requirements |
|---|---|---|
| `config.ts` | Constants and thresholds | 5, 6, 8, 12, 13 |
| `rng.ts` | `createRng(seed): RngState`, `nextFloat(rng)`, `nextInt(rng, max)`, `shuffle(rng, array)` | 6, 10, 11, 19 |
| `wrap.ts` | `clampWrap`, `stageOf`, `intensityOf`, `applyCorrect`, `applyWrong`, `applyCreep` | 5, 8 |
| `timer.ts` | `remainingSec(startMs, nowMs, durationSec)`, `isExpired`, `tickPitch(remainingSec)` | 6 |
| `quiz.ts` | `selectQuestions(pack, rng, count)`, `shuffleOptions(question, rng)` | 6 |
| `act1.ts` | `createAct1State`, `act1Step(state, event)`: question flow, wrap, Wrong_Log, Act 1 outcome | 6, 8, 9, 10 |
| `clue.ts` | `pickClue(rng)`, `layoutPedestals(rng, clue)` | 10, 11, 13 |
| `hieroglyph.ts` | `dealCards(rng)`, `flip(state, cardId)` | 11 |
| `sequence.ts` | `generateSequence(rng, length)`, `pressPad(state, pad)` | 11 |
| `pedestal.ts` | `choosePedestal(state, pedestalId)` | 11 |
| `act2.ts` | `createAct2State`, `act2Step(state, event)`: chamber progression, Ghost_Meter, Water_Level, Mistakes, outcome | 11, 12, 13 |
| `exitRun.ts` | `advanceStep(state)`, `exitOutcome(state, nowMs)` | 13 |
| `ending.ts` | `pickWrongLogSample(wrongLog)`, `computeScore(run)` | 14 |
| `bestScore.ts` | `readBestScore(raw)`, `nextBestScore(current, score)` | 14 |
| `pack.ts` | `validatePack(raw): ValidationResult`, `serializePack`, `parsePack` | 15 |
| `flashLimiter.ts` | `canFlash(history, nowMs, maxPerWindow, windowMs)` | 3 |
| `audioMap.ts` | `heartbeatHz(wrap)`, `breathGain(ghost)`, `footstepGain(ghost)`, `bubbleGain(water)`, `masterGain(levels, cap)`, `toggleMute(prevGain, isMuted)`, `stingerGain(calmMode)` | 2, 3, 12, 16 |
| `loop.ts` | `fixedStep(accumulatorMs, dtMs, stepMs): {steps, remainderMs}` | 17 |

All modules above export pure functions only; no module imports `window`, `document`, `AudioContext`, `speechSynthesis` or `Date.now`.

### Non-core modules

| Module | Responsibility | Requirements |
|---|---|---|
| `src/game/store.ts` | Holds `RunState`, drives `loop.fixedStep`, dispatches events to Core reducers, performs returned effects | 17, 19 |
| `src/audio/AudioEngine.ts` | Builds the WebAudio graph: oscillator/noise sources to effect chain to `DynamicsCompressorNode` to reverb `ConvolverNode` to master `GainNode` capped at `Volume_Cap`; exposes `play(sound, level)`, `setMute`, `setLevels` | 2, 3, 16 |
| `src/ui/WarningScreen.tsx` | Enter button, Calm Mode toggle, gesture to unlock audio | 1 |
| `src/ui/QuestionPanel.tsx` | Question text, 4 options, timer bar, keyboard handling | 6, 7, 17 |
| `src/ui/Chambers/*.tsx` | Hieroglyph grid, light pad grid, pedestal grid | 11, 17 |
| `src/ui/PackLoader.tsx` | File input, paste textarea, calls `pack.validatePack`, shows errors | 15 |
| `src/ui/Ending.tsx` | Ghost line, Wrong_Log read-back, score, best score | 14 |
| `src/render/*.ts` | Procedural fog/grain/vignette/silhouette canvas drawing, image slot overlay | 4, 5, 18 |

## Data Models

```typescript
type WrapStage = "clear" | "arms" | "half_wrapped" | "almost_sealed" | "sealed";

interface IntensityProfile {
  grain: number;       // 0..1
  vignette: number;    // 0..1
  heartbeatHz: number; // beats per second
  bandageCoverage: number; // 0..1
}

interface Question {
  id: string;
  text: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
}

interface QuizPack {
  title: string;
  questions: Question[];
}

interface WrongLogEntry {
  questionText: string;
  chosenOptionText: string | null; // null means timeout
}

interface Act1State {
  phase: "intro" | "question" | "sealed" | "survived";
  wrap: number;              // 0..100
  rng: RngState;
  pack: QuizPack;
  order: number[];           // indices into pack.questions, length 10
  currentIndex: number;      // 0..9
  currentOptions: number[];  // shuffled option indices for current question
  questionStartMs: number;
  answeredCurrent: boolean;
  wrongLog: WrongLogEntry[];
  clueId: HieroglyphId;
}

type HieroglyphId = "ankh" | "eye" | "scarab" | "feather" | "sun" | "serpent";

interface HieroglyphCard {
  id: string;
  symbol: HieroglyphId;
  matched: boolean;
  faceUp: boolean;
}

interface Act2State {
  phase: "chamber1" | "chamber2" | "chamber3" | "finalRoom" | "exitRun" | "caught" | "drowned" | "escaped";
  ghost: number;  // 0..100
  water: number;  // 0..100
  rng: RngState;
  clueId: HieroglyphId;
  cards: HieroglyphCard[];
  sequence: HieroglyphId[] | number[];
  sequenceInput: number[];
  pedestals: HieroglyphId[]; // length 4, chamber 3 and final room
  coffinPlaced: boolean;
  exitStepsDone: number;
  exitDeadlineMs: number | null;
  elapsedMs: number;
}

interface RunState {
  seed: number;
  calmMode: boolean;
  muted: boolean;
  act1: Act1State;
  act2: Act2State | null;
  bestScore: number;
}

interface ValidationResult {
  valid: boolean;
  pack?: QuizPack;
  errors: string[]; // e.g. "question 7: options must have exactly 4 entries"
}
```

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Wrap level stays in bounds

*For any* sequence of Creep ticks, correct answers and wrong/timeout answers applied in any order, the Wrap_Level after each step is always between 0 and 100 inclusive.

**Validates: Requirements 5.1, 8.1, 8.3**

### Property 2: Wrap stage mapping is total and ordered

*For any* Wrap_Level value from 0 to 100, `stageOf` returns exactly one of Clear, Arms, Half_Wrapped, Almost_Sealed or Sealed, consistent with the defined bands, and for any two levels `a < b`, `stageOf(a)` is never a later stage than `stageOf(b)`.

**Validates: Requirements 5.2**

### Property 3: Intensity profile is monotone and strictly increasing across stage boundaries

*For any* two Wrap_Level values `a <= b`, every field of `intensityOf(a)` is less than or equal to the corresponding field of `intensityOf(b)`, and for the lowest value of each stage compared with the lowest value of the previous stage, at least one field is strictly greater.

**Validates: Requirements 5.3, 5.4**

### Property 4: Correct and wrong answers move the wrap level by the fixed deltas, clamped

*For any* starting Wrap_Level, applying a correct answer decreases it by 15 or clamps to 0, and applying a wrong or timeout answer increases it by 20 or clamps to 100.

**Validates: Requirements 8.1, 8.3**

### Property 5: Wrong log records every wrong or timed-out question in order, correct answers never recorded

*For any* sequence of 10 answer events (correct, wrong-with-choice, or timeout), the resulting Wrong_Log contains exactly the wrong and timeout entries, in the same relative order as they occurred, with a `null` chosen option only for timeouts, and no entries for correct answers.

**Validates: Requirements 8.5, 8.6**

### Property 6: A question accepts at most one answer

*For any* question state and any number of additional answer events sent after the first answer for that question, the Wrap_Level and Wrong_Log change only from the first answer; later events for the same question are no-ops.

**Validates: Requirements 8.7**

### Property 7: Question selection yields distinct, deterministic order

*For any* seed and any Quiz_Pack with 10 or more questions, `selectQuestions` returns 10 distinct question indices, and calling it again with the same seed and pack returns the identical sequence.

**Validates: Requirements 6.1, 19.3**

### Property 8: Option shuffle preserves the correct answer's identity

*For any* question and any seed, after `shuffleOptions` the option that was originally correct is still marked correct in the shuffled arrangement, and the shuffled options are a permutation of the original four.

**Validates: Requirements 6.3**

### Property 9: Question timer counts down to zero and no further

*For any* elapsed time from 0 to beyond 10 seconds, `remainingSec` is `max(0, 10 - elapsed)`, and `isExpired` is true exactly when elapsed is 10 seconds or more.

**Validates: Requirements 6.4, 6.6**

### Property 10: Creep accumulates at a fixed rate and never exceeds the cap

*For any* elapsed time within one question, the Wrap_Level increase from `applyCreep` equals 0.5 times the elapsed seconds, and the resulting Wrap_Level never exceeds 100.

**Validates: Requirements 6.5**

### Property 11: Tick pitch rises only inside the last 3 seconds

*For any* two remaining-time values both at or above 3 seconds, `tickPitch` returns the same base pitch; for any two remaining-time values below 3 seconds where the first is greater than the second, `tickPitch` of the first is less than or equal to `tickPitch` of the second.

**Validates: Requirements 6.7**

### Property 12: Sealed outcome triggers exactly at wrap 100 and freezes the run

*For any* sequence of answer events, Act 1 reaches the "sealed" outcome if and only if the Wrap_Level reaches 100, and once sealed, further answer events do not change the Wrap_Level or Wrong_Log.

**Validates: Requirements 9.1**

### Property 13: Survived outcome requires exactly 10 resolved questions below full wrap

*For any* sequence of 10 answer events where the Wrap_Level never reaches 100, Act 1 ends with outcome "survived" after the 10th resolution, and not before.

**Validates: Requirements 10.1**

### Property 14: Symbol clue is stable through the run

*For any* seed, the Symbol_Clue chosen at Run start equals the Symbol_Clue present in the Act 2 state derived from that same Run.

**Validates: Requirements 10.3, 10.5**

### Property 15: Hieroglyph deal contains each symbol exactly twice

*For any* seed, `dealCards` produces 12 cards where each of the 6 symbols appears exactly twice.

**Validates: Requirements 11.2**

### Property 16: Matching flips resolve consistently

*For any* card layout and any pair of flipped cards, if the two cards share a symbol, both become permanently matched; if they differ, one Mistake is registered and both return to face down.

**Validates: Requirements 11.3, 11.4**

### Property 17: Hieroglyph match is solved exactly when all cards are matched

*For any* sequence of flip events, the Hieroglyph_Match is marked solved if and only if all 12 cards are matched.

**Validates: Requirements 11.5**

### Property 18: Light sequence input resets on mistake and solves on full match

*For any* generated sequence of 5 lights and any sequence of pad presses, a press that mismatches the expected pad at the current position registers one Mistake and resets input progress to position 1; the Light_Sequence is marked solved if and only if 5 consecutive correct presses are entered.

**Validates: Requirements 11.6, 11.7, 11.8**

### Property 19: Pedestal choice is solved only by the symbol clue

*For any* pedestal layout containing the Symbol_Clue exactly once among 4 distinct symbols, choosing the pedestal bearing the Symbol_Clue solves the puzzle; choosing any other pedestal registers one Mistake and leaves the puzzle unsolved.

**Validates: Requirements 11.9, 11.10, 11.11**

### Property 20: Ghost meter and water level stay in bounds and respond only to defined causes

*For any* sequence of elapsed time and Mistake events, the Ghost_Meter equals `min(100, 20 + 0.6 * totalElapsedSeconds + 8 * mistakeCount)` and the Water_Level equals `min(100, 12 * mistakeCount)`, both clamped to [0, 100].

**Validates: Requirements 12.1, 12.2, 12.3, 12.4**

### Property 21: Caught and drowned outcomes trigger exactly at the respective caps

*For any* sequence of elapsed time and Mistake events, Act 2 reaches outcome "caught" if and only if Ghost_Meter reaches 100, and reaches outcome "drowned" if and only if Water_Level reaches 100 (checked independently, whichever is reached first in the sequence determines the actual outcome).

**Validates: Requirements 12.5, 12.6**

### Property 22: Breath, footstep and bubbling gain never decrease as their driving meter rises

*For any* two Ghost_Meter values `a <= b`, `breathGain(a) <= breathGain(b)` and `footstepGain(a) <= footstepGain(b)`; for any two Water_Level values `a <= b`, `bubbleGain(a) <= bubbleGain(b)`.

**Validates: Requirements 12.8, 12.9**

### Property 23: Exit run requires exactly the configured step count within the time limit

*For any* sequence of step-advance events and elapsed time, the Exit_Run ends in outcome "escaped" if and only if 12 steps are reached while elapsed time is below 10 seconds, and ends in "caught" if 10 seconds elapse first regardless of steps reached.

**Validates: Requirements 13.4, 13.5, 13.6**

### Property 24: Final pedestal placement follows the same clue rule as Chamber 3

*For any* final-room pedestal layout containing the Symbol_Clue exactly once, placing the coffin on the pedestal bearing the Symbol_Clue starts the Exit_Run; placing it on any other pedestal registers one Mistake and leaves the coffin unplaced.

**Validates: Requirements 13.1, 13.2, 13.3**

### Property 25: Wrong log sample is a bounded, order-preserving prefix-equivalent subset

*For any* Wrong_Log of length n, `pickWrongLogSample` returns `min(3, n)` entries, drawn from the log in their original order, and returns an empty list when n is 0.

**Validates: Requirements 14.3**

### Property 26: Score is non-negative and monotone in correctness and speed

*For any* two completed runs that differ only in the number of correct answers, the run with more correct answers has a Score greater than or equal to the other; for any two runs that differ only in total time, the run with less total time has a Score greater than or equal to the other; Score is never negative.

**Validates: Requirements 14.5**

### Property 27: Best score only increases, and invalid stored values are treated as zero

*For any* current Best_Score and any new Score, `nextBestScore` returns the greater of the two; for any stored raw value that is missing, non-numeric or negative, `readBestScore` returns 0.

**Validates: Requirements 14.7, 14.8**

### Property 28: Pack validation accepts only well-formed packs and never throws

*For any* arbitrary JSON-serializable value, `validatePack` returns a `ValidationResult` without throwing; the result is valid if and only if the value has a string title, 10 to 200 questions, and every question has a non-empty string text, exactly 4 string options, and a correct index in 0 to 3.

**Validates: Requirements 15.1, 15.3, 15.4, 15.5**

### Property 29: Pack serialization round-trips

*For any* valid QuizPack, `parsePack(serializePack(pack))` produces a `ValidationResult` that is valid and whose pack is deeply equal to the original.

**Validates: Requirements 15.8**

### Property 30: Master gain never exceeds the volume cap

*For any* combination of individual sound levels passed to `masterGain`, the returned value is less than or equal to the Volume_Cap.

**Validates: Requirements 2.5**

### Property 31: Mute then unmute restores the prior gain

*For any* gain value between 0 and the Volume_Cap, applying `toggleMute` to mute and then applying it again to unmute returns the original gain value.

**Validates: Requirements 2.2, 2.3**

### Property 32: Calm Mode disables scares and halves the stinger

*For any* scare-policy evaluation with Calm_Mode on, the jump scare flag and strobe/shake flags are false, and `stingerGain` returns at most half of the non-Calm value; with Calm_Mode off, the jump scare flag follows the triggering event unchanged.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 33: Flash limiter never allows more than the configured rate

*For any* sequence of flash request timestamps, the number of requests accepted by `canFlash` within any sliding 1-second window is at most 2.

**Validates: Requirements 3.4**

### Property 34: Fixed-step loop step count is deterministic

*For any* total elapsed time split into any sequence of variable-size frame deltas, the sum of fixed steps produced by repeated calls to `fixedStep` equals `floor(totalElapsedMs / stepMs)`, regardless of how the total was divided into frames.

**Validates: Requirements 17.6**

### Reflection and Consolidation Notes

The initial pass produced separate properties for "ghost meter bounds," "water level bounds," and "caps trigger outcome." These were consolidated: Property 20 covers both meters' formulas and bounds in one property since they share the same Mistake-driven structure, and Property 21 covers both outcome triggers together since they are independent caps checked by the same mechanism. Properties for "hieroglyph match resolves on match" and "hieroglyph match resolves on mismatch" were merged into Property 16, since both are the same reducer branching on one condition. "Pedestal choice correct" and "pedestal choice incorrect" were merged into Property 19 for the same reason, and the Final_Room pedestal rule (Property 24) is kept separate from Property 19 only because it additionally starts the Exit_Run, which is a distinct, testable side effect. Score monotonicity (Property 26) subsumes a separately considered "score is deterministic for identical inputs" property, since determinism follows from testing pure functions with fast-check's repeated generation.

## Error Handling

| Condition | Handling | Requirement |
|---|---|---|
| Invalid or oversized Quiz_Pack JSON | `validatePack` returns `{valid: false, errors}`; UI shows the first error naming the question number and field; active pack unchanged | 15.4, 15.5 |
| SpeechSynthesis unavailable or throws | `src/ui` checks `typeof window.speechSynthesis !== 'undefined'` before use; errors from `speak` are caught and ignored; Question_Timer is unaffected | 7.3 |
| Image fails to load or exceeds 8s | `resolveSlot` treats the slot as not-loaded; render falls back to Procedural_Art; a `setTimeout` per image enforces the 8s budget | 18.3 |
| localStorage missing, throws, or holds a non-numeric Best_Score | `readBestScore` wraps access in try/catch and parses defensively, returning 0 on any failure | 14.8 |
| AudioContext creation blocked before user gesture | Engine construction deferred until the Warning_Screen "Enter" handler | 1.4, 1.5 |
| Repeated answer events for an already-answered question | `act1Step` ignores events when `answeredCurrent` is true | 8.7 |
| Malformed or missing Asset_Manifest | Treated as an empty manifest; all slots fall back to Procedural_Art | 18.1 |

## Testing Strategy

**Unit tests (Vitest)** cover concrete examples and edge cases: default pack has 40 valid questions; Warning_Screen blocks audio before Enter; Calm Mode replaces the jump scare with a fade; narration is skipped gracefully when SpeechSynthesis is absent; sample Quiz_Pack file parses; ending shows the "nothing to remember" line when Wrong_Log is empty; each named sound (drone, wind, drips, heartbeat, bandage rustle, tearing, whispers, ticking, coffin slam, stinger, scream, stone door grind, footsteps, ghost breath, water bubbling, pedestal thud, exit door) builds without throwing against a mocked AudioContext; a lint-style unit test scans `/src/core` source text to confirm no file references `document`, `window`, `AudioContext` or `speechSynthesis`.

**Property tests (Vitest + fast-check)** cover the 34 properties above. Each test:
- Lives beside its module as `*.property.test.ts` under `/src/core/__tests__`.
- Runs with `fc.assert(fc.property(...), { numRuns: 100 })` at minimum.
- Carries a comment tag `Feature: the-wrapping, Property N: <title>` above the test.
- Uses fast-check generators for inputs (for example `fc.integer({min: 0, max: 100})` for Wrap_Level, `fc.array` of event generators for event sequences, `fc.jsonValue()` filtered/shaped for pack-validation fuzzing).

No property-based tests are written for rendering, WebAudio graph wiring, SpeechSynthesis invocation, Vercel deployment, or localStorage I/O itself; those are infrastructure or side-effecting integration points and are covered by unit tests with 1-3 representative examples or mocks, consistent with the PBT applicability guidance.
