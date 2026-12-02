/** All tuning constants for The Wrapping. Single source of truth for code and tests. */
export const CONFIG = {
  /** Wrap_Level change on a correct answer. */
  WRAP_CORRECT_DELTA: -15,
  /** Wrap_Level change on a wrong answer. */
  WRAP_WRONG_DELTA: 20,
  /** Wrap_Level creep per second while a question is open. */
  WRAP_CREEP_PER_SEC: 0.5,
  WRAP_MIN: 0,
  WRAP_MAX: 100,

  /** Seconds allowed per question. */
  QUESTION_TIMER_SEC: 10,
  /** Tick sound pitch (Hz): base value, and the value reached at 0s remaining. */
  TICK_PITCH_BASE: 440,
  TICK_PITCH_MAX: 880,
  /** Pitch starts rising when remaining time falls below this many seconds. */
  TICK_RISE_WINDOW_SEC: 3,

  /** Ghost_Meter starting value and passive rise per second. */
  GHOST_START: 20,
  GHOST_RATE_PER_SEC: 0.6,
  /** Penalty applied on each Act 2 mistake. */
  MISTAKE_GHOST_DELTA: 8,
  MISTAKE_WATER_DELTA: 12,
  METER_MIN: 0,
  METER_MAX: 100,

  /** Exit_Run: steps required within the time limit. */
  EXIT_STEPS: 12,
  EXIT_TIME_SEC: 10,

  /** Light_Sequence chamber: lights in the sequence and number of pads. */
  SEQUENCE_LENGTH: 5,
  PAD_COUNT: 4,

  /** Fixed simulation step in milliseconds (60 Hz). */
  STEP_MS: 1000 / 60,

  /** Intro length in milliseconds before the first question opens (Enter/Space skips). */
  INTRO_DURATION_MS: 6000,
  /** Minimum time the Symbol_Clue stays on screen at the Act 1 to Act 2 transition. */
  CLUE_MIN_DISPLAY_MS: 3000,
  /** Ending: max Wrong_Log entries read back. */
  ENDING_WRONG_LOG_SAMPLE: 3,
  /** Score: points per correct answer, time bonus ceiling and decay per second, penalty per Act 2 mistake. */
  SCORE_PER_CORRECT: 100,
  SCORE_TIME_BONUS_MAX: 500,
  SCORE_TIME_DECAY_PER_SEC: 2,
  SCORE_MISTAKE_PENALTY: 25,
  /** Per-image load budget; on failure or timeout the slot falls back to Procedural_Art. */
  IMAGE_TIMEOUT_MS: 8000,
  /** Hard cap on master audio gain. */
  VOLUME_CAP: 0.8,
  /** Photosensitivity: max full-screen flashes accepted in any sliding window (Req 3.4). */
  MAX_FLASHES_PER_SEC: 2,
  FLASH_WINDOW_MS: 1000,
  /** Quiz pack limits (Req 6.8, 15.x). */
  MAX_PACK_BYTES: 262144,
  MIN_QUESTIONS: 10,
  MAX_QUESTIONS: 200,
} as const

export type Config = typeof CONFIG
