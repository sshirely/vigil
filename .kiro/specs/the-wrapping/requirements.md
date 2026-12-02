# Requirements Document

## Introduction

The Wrapping is a Costume Contest horror browser game in two acts. In Act 1 (The Awakening) a mummy wraps the player in bandages while asking easy, funny general-knowledge questions. In Act 2 (The Pyramid) the player carries the coffin through three puzzle chambers while a ghost closes in and water rises, then escapes through a final room. The ghost then forgets the player's face and reads back the player's wrong answers.

The game runs entirely in the browser (Vite, TypeScript, canvas plus DOM layers, WebAudio). It has no backend and no login. All game rules live in pure functions under `/src/core`. Players and teachers can load their own Quiz Packs as JSON.

## Glossary

- **Game**: The Wrapping browser application as a whole.
- **Core**: The pure TypeScript rules modules under `/src/core`. The Core has no DOM, canvas, WebAudio, timer or storage access.
- **Warning_Screen**: The first screen, which warns about loud sound, flashing and a jump scare.
- **Calm_Mode**: A player option that disables the Ghost_Jump_Scare, strobe and screen shake and lowers stinger loudness.
- **Audio_Engine**: The WebAudio module that synthesizes every sound. No audio files are used.
- **Mute_Button**: The always-visible control that silences all audio.
- **Volume_Cap**: The fixed maximum master output gain of 0.8 (linear scale, 0..1).
- **Wrap_Level**: A number from 0 to 100 describing how wrapped the player is.
- **Wrap_Stage**: One of five bands of the Wrap_Level: Clear (0-24), Arms (25-49), Half_Wrapped (50-74), Almost_Sealed (75-99), Sealed (100).
- **Intensity_Profile**: The set of grain, vignette, heartbeat speed and bandage coverage values derived from the Wrap_Level.
- **Quiz_Pack**: A JSON document with a title and a list of questions. Each question has text, exactly 4 options and a correct index.
- **Default_Pack**: The built-in Quiz_Pack of 40 original, easy, funny general-knowledge questions.
- **Run**: One play-through from Act 1 start until game over or the ending.
- **Question_Timer**: The 10-second countdown for one question.
- **Creep**: The continuous Wrap_Level increase of 0.5 per second while the Question_Timer runs.
- **Wrong_Log**: The ordered list of every wrong or timed-out question in the Run, with the chosen option text (or no choice for a timeout).
- **Quip**: A one-line mummy comment shown after an answer.
- **Narrator**: The mummy voice produced by the browser SpeechSynthesis API.
- **Symbol_Clue**: One hieroglyph symbol, chosen per Run from a set of 6, shown to the player in Act 1.
- **Chamber**: One of three Act 2 rooms, each with a Puzzle_Door: Hieroglyph_Match, Light_Sequence, Pedestal_Choice.
- **Hieroglyph_Match**: Chamber puzzle (a): flip cards to match 6 pairs of hieroglyphs on 12 cards.
- **Light_Sequence**: Chamber puzzle (b): repeat a sequence of 5 lights on 4 pads.
- **Pedestal_Choice**: Chamber puzzle (c): pick the pedestal bearing the Symbol_Clue from 4 pedestals.
- **Ghost_Meter**: The Act 2 ghost distance meter from 0 to 100. Higher means closer. 100 means caught.
- **Water_Level**: The Act 2 water level from 0 to 100. 100 means drowned.
- **Mistake**: A wrong move in Act 2: a mismatched card pair, a wrong light pad, or a wrong pedestal.
- **Final_Room**: The last Act 2 room, where the coffin is placed on the correct pedestal and the player then runs to the exit.
- **Exit_Run**: The 10-second phase after the coffin is placed, in which the player must reach the exit.
- **Ghost_Jump_Scare**: The sudden full-screen ghost appearance with scream, used at Act 1 game over.
- **Asset_Manifest**: A JSON list of optional image files, each with an id and URL.
- **Procedural_Art**: Visuals drawn by code (fog, grain, vignette, silhouettes) with no image files.
- **Score**: The final integer score of a completed Run.
- **Best_Score**: The highest Score stored in local storage.
- **Pack_Validator**: The Core function that checks a parsed Quiz_Pack and returns either a valid pack or a list of error messages.
- **Kiro_Artifacts**: The `/.kiro` directory contents: specs, steering, hooks, custom agent and MCP configuration.

## Requirements

### Requirement 1: Warning Screen and Start

**User Story:** As a player, I want a warning before anything loud or scary happens, so that I can choose to continue or use Calm Mode.

#### Acceptance Criteria

1. WHEN the page loads, THE Game SHALL display the Warning_Screen before playing any sound or starting any scary visual effect.
2. THE Warning_Screen SHALL state that the Game contains loud sound, flashing and a jump scare.
3. THE Warning_Screen SHALL provide an "Enter" button and a "Calm Mode" toggle.
4. WHILE the player has not activated the "Enter" button, THE Audio_Engine SHALL produce no sound.
5. WHEN the player activates the "Enter" button, THE Audio_Engine SHALL create or resume the AudioContext and THE Game SHALL start the Intro.
6. WHERE the "Calm Mode" toggle is on when the player activates "Enter", THE Game SHALL apply Calm_Mode for the whole Run.

### Requirement 2: Mute and Audio Safety

**User Story:** As a player, I want to silence the game at any time and be protected from sudden loud output, so that I stay comfortable.

#### Acceptance Criteria

1. THE Game SHALL display the Mute_Button on every screen, including the Warning_Screen.
2. WHEN the player activates the Mute_Button or presses the M key, THE Audio_Engine SHALL set master output gain to 0.
3. WHEN the player activates the Mute_Button or presses the M key while muted, THE Audio_Engine SHALL restore the master output gain that was in effect before muting.
4. THE Audio_Engine SHALL route all sound through a synthesized reverb, a master compressor and a master gain.
5. THE Audio_Engine SHALL keep the master gain at or below the Volume_Cap for every combination of sound levels.

### Requirement 3: Calm Mode, Flashing and Reduced Motion

**User Story:** As a player sensitive to scares or motion, I want safe alternatives, so that I can play comfortably.

#### Acceptance Criteria

1. WHERE Calm_Mode is on, THE Game SHALL replace the Ghost_Jump_Scare with a fade to black.
2. WHERE Calm_Mode is on, THE Game SHALL disable strobe effects and screen shake.
3. WHERE Calm_Mode is on, THE Audio_Engine SHALL play the stinger at no more than 50 percent of its normal gain.
4. THE Game SHALL produce no more than 2 full-screen flashes in any 1-second window, in all modes.
5. WHERE the browser reports `prefers-reduced-motion: reduce`, THE Game SHALL disable screen shake and flicker and use slow fades for transitions.
6. WHERE the browser reports `prefers-reduced-motion: reduce`, THE Game SHALL keep grain and vignette static in amplitude while still scaling with state.

### Requirement 4: Act 1 Intro

**User Story:** As a player, I want an atmospheric opening, so that I feel the crypt before the questions begin.

#### Acceptance Criteria

1. WHEN the Intro starts, THE Game SHALL render a dark crypt with procedural fog and grain, a mummy silhouette, opening eyes, and a heartbeat sound.
2. WHERE the Asset_Manifest lists an intro image that has loaded, THE Game SHALL show that image in the Intro.
3. IF the Asset_Manifest lists no intro image or the image fails to load, THEN THE Game SHALL show Procedural_Art for the Intro.
4. WHEN the Intro has run for 6 seconds or the player presses Enter or Space, THE Game SHALL show the first question.

### Requirement 5: Wrap Level and Stages

**User Story:** As a player, I want the horror to grow as I get more wrapped, so that I can feel and see my progress toward danger.

#### Acceptance Criteria

1. THE Core SHALL keep the Wrap_Level between 0 and 100 inclusive, starting at 0 at the beginning of a Run.
2. THE Core SHALL map the Wrap_Level to the Wrap_Stage: Clear for 0 to below 25, Arms for 25 to below 50, Half_Wrapped for 50 to below 75, Almost_Sealed for 75 to below 100, and Sealed for 100.
3. THE Core SHALL compute an Intensity_Profile whose grain, vignette, heartbeat speed and bandage coverage values never decrease as the Wrap_Level increases.
4. THE Core SHALL compute an Intensity_Profile whose values at the lowest Wrap_Level of each Wrap_Stage are strictly greater than the values at the lowest Wrap_Level of the previous Wrap_Stage.
5. WHILE the Wrap_Stage is Half_Wrapped, THE Game SHALL display the strongest horror visual of Act 1 before the Sealed stage.
6. WHILE the Wrap_Level changes, THE Game SHALL render grain, vignette and bandage coverage from the current Intensity_Profile and drive the heartbeat speed from the same profile.

### Requirement 6: Question Flow and Timer

**User Story:** As a player, I want quick timed questions, so that the pressure builds with the bandages.

#### Acceptance Criteria

1. WHEN a Run starts, THE Core SHALL select 10 distinct questions from the active Quiz_Pack in an order determined by a seeded random number generator.
2. THE Default_Pack SHALL contain 40 original easy general-knowledge questions, each with 4 options and exactly one correct option.
3. WHEN a question is shown, THE Game SHALL display the question text and its 4 options in an order shuffled by the seeded random number generator, and THE Core SHALL track the correct option through the shuffle.
4. WHEN a question is shown, THE Core SHALL start the Question_Timer at 10 seconds.
5. WHILE the Question_Timer is running, THE Core SHALL increase the Wrap_Level by 0.5 per elapsed second through Creep, up to a maximum of 100.
6. WHEN the Question_Timer reaches 0 seconds, THE Core SHALL resolve the question as a timeout.
7. WHILE fewer than 3 seconds remain on the Question_Timer, THE Audio_Engine SHALL play a ticking sound whose pitch rises as the remaining time falls.
8. IF the active Quiz_Pack contains fewer than 10 questions, THEN THE Pack_Validator SHALL reject the Quiz_Pack so that the Run never starts with fewer than 10 questions.

### Requirement 7: Narration

**User Story:** As a player, I want the mummy to read each question aloud when my browser allows, so that the horror feels voiced.

#### Acceptance Criteria

1. THE Game SHALL always display the full question text on screen.
2. WHERE the browser provides SpeechSynthesis, THE Narrator SHALL read the question text aloud with low pitch and slow rate.
3. IF SpeechSynthesis is unavailable or reports an error, THEN THE Game SHALL continue without narration and keep the Question_Timer running.
4. WHEN the player answers or the Question_Timer expires, THE Narrator SHALL stop reading the current question.
5. WHILE the Mute_Button is in the muted state, THE Narrator SHALL stay silent.

### Requirement 8: Answer Resolution

**User Story:** As a player, I want clear consequences for each answer, so that I understand how I am doing.

#### Acceptance Criteria

1. WHEN the player selects the correct option, THE Core SHALL decrease the Wrap_Level by 15, to a minimum of 0.
2. WHEN the player selects the correct option, THE Audio_Engine SHALL play an unwrap tearing sound and THE Game SHALL show a funny Quip.
3. WHEN the player selects a wrong option or the Question_Timer expires, THE Core SHALL increase the Wrap_Level by 20, to a maximum of 100.
4. WHEN the player selects a wrong option or the Question_Timer expires, THE Audio_Engine SHALL play a bandage rustle sound and THE Game SHALL show a mean Quip.
5. WHEN a question resolves as wrong or timeout, THE Core SHALL append the question and the chosen option text to the Wrong_Log, with no chosen option for a timeout.
6. THE Core SHALL keep the Wrong_Log in the order the questions were asked, with one entry per wrong or timed-out question.
7. THE Game SHALL accept each question's answer only once, ignoring further input for that question.

### Requirement 9: Act 1 Game Over

**User Story:** As a player, I want a dramatic failure and a quick retry, so that losing is scary but not tedious.

#### Acceptance Criteria

1. WHEN the Wrap_Level reaches 100, THE Core SHALL end the Run with the outcome "sealed" and accept no further answers.
2. WHEN the outcome is "sealed", THE Game SHALL play a coffin lid slam and a stinger.
3. WHEN the outcome is "sealed" and Calm_Mode is off, THE Game SHALL show the Ghost_Jump_Scare with a scream and then the game over screen.
4. WHEN the outcome is "sealed" and Calm_Mode is on, THE Game SHALL fade to black and then show the game over screen without the Ghost_Jump_Scare.
5. WHEN the player activates "Retry" or presses Enter on the game over screen, THE Game SHALL start a new Run in Act 1 with a new question selection and a Wrap_Level of 0.
6. WHEN a new Run starts after a retry, THE Game SHALL keep the Calm_Mode setting and the muted state.

### Requirement 10: Act 1 Completion and Symbol Clue

**User Story:** As a player, I want to survive the questions and carry a clue into the pyramid, so that Act 1 matters for Act 2.

#### Acceptance Criteria

1. WHEN the 10th question has resolved and the Wrap_Level is below 100, THE Core SHALL end Act 1 with the outcome "survived".
2. WHEN the outcome is "survived", THE Game SHALL show the mummy sealed in the coffin and then start Act 2.
3. WHEN a Run starts, THE Core SHALL choose one Symbol_Clue from the set of 6 hieroglyphs using the seeded random number generator.
4. THE Game SHALL show the Symbol_Clue during Act 1 on the Intro and again on the transition to Act 2, each for at least 3 seconds.
5. THE Core SHALL carry the same Symbol_Clue unchanged from Act 1 into Act 2.

### Requirement 11: Chamber Puzzles

**User Story:** As a player, I want three different puzzle doors, so that Act 2 tests memory, attention and recall.

#### Acceptance Criteria

1. THE Core SHALL present the Chambers in the fixed order Hieroglyph_Match, Light_Sequence, Pedestal_Choice.
2. WHEN the Hieroglyph_Match starts, THE Core SHALL deal 12 cards containing each of 6 distinct hieroglyphs exactly twice, in an order determined by the seeded random number generator.
3. WHEN the player flips two cards bearing the same hieroglyph, THE Core SHALL mark both cards as matched permanently.
4. WHEN the player flips two cards bearing different hieroglyphs, THE Core SHALL register one Mistake and turn both cards face down.
5. WHEN all 12 cards are matched, THE Core SHALL mark the Hieroglyph_Match as solved.
6. WHEN the Light_Sequence starts, THE Core SHALL generate a sequence of 5 lights over 4 pads using the seeded random number generator and THE Game SHALL play the sequence to the player.
7. WHEN the player presses a pad that differs from the sequence at the current position, THE Core SHALL register one Mistake and restart the player's input from position 1 of the same sequence.
8. WHEN the player has entered all 5 lights of the sequence correctly, THE Core SHALL mark the Light_Sequence as solved.
9. WHEN the Pedestal_Choice starts, THE Core SHALL place 4 distinct symbols on 4 pedestals, exactly one of which is the Symbol_Clue.
10. WHEN the player chooses the pedestal bearing the Symbol_Clue, THE Core SHALL mark the Pedestal_Choice as solved.
11. WHEN the player chooses a pedestal not bearing the Symbol_Clue, THE Core SHALL register one Mistake and keep the Pedestal_Choice unsolved.
12. WHEN a Chamber is solved, THE Game SHALL play the stone door grind sound and open the Puzzle_Door to the next Chamber or the Final_Room.

### Requirement 12: Ghost and Water Threat

**User Story:** As a player, I want rising danger during Act 2, so that every mistake and every second matters.

#### Acceptance Criteria

1. WHEN Act 2 starts, THE Core SHALL set the Ghost_Meter to 20 and the Water_Level to 0.
2. WHILE Act 2 is in progress, THE Core SHALL increase the Ghost_Meter by 0.6 per elapsed second.
3. WHEN a Mistake is registered, THE Core SHALL increase the Ghost_Meter by 8 and the Water_Level by 12, each to a maximum of 100.
4. THE Core SHALL increase the Water_Level only through Mistakes.
5. WHEN the Ghost_Meter reaches 100, THE Core SHALL end the Run with the outcome "caught".
6. WHEN the Water_Level reaches 100, THE Core SHALL end the Run with the outcome "drowned".
7. WHEN the outcome is "caught" or "drowned", THE Game SHALL show a game over screen with a Retry option that restarts the Run from Act 1.
8. WHILE the Ghost_Meter rises, THE Audio_Engine SHALL increase the gain of the ghost breath and footstep sounds, never decreasing it.
9. WHILE the Water_Level rises, THE Audio_Engine SHALL increase the gain of the water bubbling sound, never decreasing it.
10. WHILE the Wrap_Level, Ghost_Meter or Water_Level changes, THE Game SHALL show the Ghost_Meter and the Water_Level as visible gauges.

### Requirement 13: Final Room

**User Story:** As a player, I want a tense last challenge, so that the escape feels earned.

#### Acceptance Criteria

1. WHEN the player enters the Final_Room, THE Game SHALL show 4 pedestals bearing distinct symbols, exactly one of which is the Symbol_Clue.
2. WHEN the player places the coffin on the pedestal bearing the Symbol_Clue, THE Audio_Engine SHALL play the pedestal thud and THE Core SHALL start the Exit_Run with 10 seconds remaining.
3. WHEN the player places the coffin on a pedestal not bearing the Symbol_Clue, THE Core SHALL register one Mistake and keep the coffin unplaced.
4. WHILE the Exit_Run is in progress, THE Core SHALL advance the player's progress toward the exit by 1 step per player move input, and the exit requires 12 steps.
5. WHEN the player reaches 12 steps before the Exit_Run time has elapsed, THE Audio_Engine SHALL play the exit door sound and THE Core SHALL end the Run with the outcome "escaped".
6. IF the Exit_Run time reaches 0 before the player reaches 12 steps, THEN THE Core SHALL end the Run with the outcome "caught".

### Requirement 14: Ending and Score

**User Story:** As a player, I want a memorable ending and a score, so that I want to play again and beat my best.

#### Acceptance Criteria

1. WHEN the outcome is "escaped", THE Game SHALL show the ghost stopping, looking at the player and saying "I will not remember your face now".
2. WHEN the ghost has spoken, THE Game SHALL read back the question text and chosen answer of up to 3 entries of the Wrong_Log, then fade out.
3. THE Core SHALL select min(3, n) entries from a Wrong_Log of n entries, keep them in their original order, and select none when n is 0.
4. WHEN the Wrong_Log is empty, THE Game SHALL show a ghost line stating that there is nothing to remember, in place of the read-back.
5. WHEN the outcome is "escaped", THE Core SHALL compute the Score as a non-negative integer that does not decrease when the number of correct answers increases or when the total time decreases, all other inputs unchanged.
6. WHEN the outcome is "escaped", THE Game SHALL show the total time, the Score and the Best_Score.
7. WHEN the Score exceeds the stored Best_Score, THE Game SHALL save the Score as the new Best_Score in local storage.
8. IF local storage is unavailable or holds an unreadable Best_Score, THEN THE Game SHALL treat the Best_Score as 0 and continue without error.

### Requirement 15: Quiz Packs

**User Story:** As a teacher or player, I want to load my own questions, so that the game works as a horror revision game.

#### Acceptance Criteria

1. THE Game SHALL accept a Quiz_Pack JSON document with a title and a list of questions, each with text, exactly 4 options and a correct index from 0 to 3.
2. THE Game SHALL let the player load a Quiz_Pack from a local file or from pasted JSON text.
3. WHEN a Quiz_Pack is loaded, THE Pack_Validator SHALL check the JSON syntax, the title, the question count, the text and option types, the option count and the correct index.
4. IF a Quiz_Pack is invalid, THEN THE Game SHALL show a clear error message that names the failing question number and field, keep the previous active Quiz_Pack, and continue running.
5. IF the pasted or file content is not valid JSON, is larger than 256 KB, or has more than 200 questions, THEN THE Pack_Validator SHALL reject it with a clear error message.
6. WHEN a Quiz_Pack is valid, THE Game SHALL make it the active Quiz_Pack for the next Run and show its title.
7. THE Game SHALL render all Quiz_Pack text as plain text, never as HTML.
8. THE Core SHALL serialize a Quiz_Pack to JSON and parse it back into an equivalent Quiz_Pack.
9. THE Game SHALL ship a sample Quiz_Pack file and THE README SHALL document the Quiz_Pack format.

### Requirement 16: Synthesized Audio

**User Story:** As a player, I want rich horror audio that reacts to the game state, so that sound tells me how much danger I am in.

#### Acceptance Criteria

1. THE Audio_Engine SHALL synthesize every sound with WebAudio and load no audio files.
2. THE Audio_Engine SHALL provide these sounds: drone, wind, drips, heartbeat, bandage rustle, tearing, whispers, ticking, coffin slam, stinger, scream, stone door grind, footsteps, ghost breath, water bubbling, pedestal thud and exit door.
3. WHILE Act 1 is in progress, THE Audio_Engine SHALL set the heartbeat speed from the Intensity_Profile of the current Wrap_Level.
4. WHILE Act 2 is in progress, THE Audio_Engine SHALL set the ghost breath and footstep gain from the Ghost_Meter and the bubbling gain from the Water_Level.
5. WHEN the Game ends a Run or leaves a screen, THE Audio_Engine SHALL stop all looping sounds belonging to that screen.

### Requirement 17: Input, Mobile and Accessibility

**User Story:** As a player on any device, I want to play with touch or keyboard, so that the game is usable for everyone.

#### Acceptance Criteria

1. THE Game SHALL let the player choose an answer with the keys 1 to 4 or A to D, in addition to pointer and touch input.
2. THE Game SHALL let the player play each Chamber puzzle and the Final_Room with the keyboard: arrow keys to move focus, Enter or Space to select, keys 1 to 4 for pads and pedestals, and Space or the Right arrow key for each Exit_Run step.
3. THE Game SHALL lay out all screens to fit viewport widths from 320 pixels upward without horizontal scrolling.
4. THE Game SHALL make every interactive control at least 44 by 44 CSS pixels.
5. THE Game SHALL expose the question text, options, gauges and Quips to assistive technology through DOM elements with text content.
6. THE Game SHALL run the simulation with a fixed time step, independent of display frame rate.

### Requirement 18: Optional Images and Loading

**User Story:** As a player, I want images to enhance the game when available without blocking it when they are not, so that the game always starts.

#### Acceptance Criteria

1. THE Game SHALL work fully with Procedural_Art when no images are present.
2. WHERE an Asset_Manifest is present, THE Game SHALL load the listed images before the Intro and show a loading screen with progress while loading.
3. IF an image fails to load or loading exceeds 8 seconds, THEN THE Game SHALL use Procedural_Art for that image and continue.
4. THE Game SHALL use an image for a slot only when that image has finished loading successfully.

### Requirement 19: Core Purity and Testability

**User Story:** As a developer, I want the rules separated from rendering and audio, so that they can be tested exhaustively.

#### Acceptance Criteria

1. THE Game SHALL implement all game rules, including wrap, timers, question selection, puzzles, threat meters, scoring, ending selection and Quiz_Pack validation, as pure functions under `/src/core`.
2. THE Core SHALL import no DOM, canvas, WebAudio, SpeechSynthesis, storage or clock APIs, and SHALL receive time and randomness as inputs.
3. THE Core SHALL provide a seeded random number generator so that the same seed produces the same Run.
4. THE Game SHALL include Vitest tests for the Core and a fast-check property test for each correctness property in the design document.

### Requirement 20: Delivery and Documentation

**User Story:** As a contest judge, I want to open the game by URL and review the repository, so that I can evaluate the entry.

#### Acceptance Criteria

1. THE repository SHALL include an MIT license file.
2. THE README SHALL include a "How I used Kiro" section describing specs, steering, hooks, the custom agent and MCP usage.
3. THE README SHALL list the source and license of every asset, tool and third-party library.
4. THE repository SHALL be public and SHALL contain the `/.kiro` directory, which is not excluded by `.gitignore`.
5. THE Game SHALL be deployed on Vercel at a public URL that opens without login.
6. THE Game SHALL use only original or properly licensed assets and questions, and the ghost SHALL be an original pale veiled figure.
7. THE Kiro_Artifacts SHALL include at least one agent hook, one custom agent and one MCP server configuration used during development.
8. THE repository SHALL require no API keys; WHERE a key is ever added, THE repository SHALL read it from environment variables and commit only a `.env.example`.
