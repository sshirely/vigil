import { shuffle, type RngState } from './rng'

export interface Question {
  id: string
  text: string
  options: [string, string, string, string]
  correctIndex: 0 | 1 | 2 | 3
}

export interface QuizPack {
  title: string
  questions: Question[]
}

export interface ShuffledQuestion {
  /** Shuffled option texts (a permutation of question.options). */
  options: [string, string, string, string]
  /** Position of the originally correct option in `options`. */
  correctIndex: 0 | 1 | 2 | 3
  /** order[i] is the original index of the option now at position i. */
  order: number[]
}

/**
 * Picks `count` distinct question indices from the pack, in a seeded order.
 * Throws RangeError if the pack has fewer than `count` questions.
 */
export function selectQuestions(
  pack: QuizPack,
  rng: RngState,
  count: number,
): { value: number[]; rng: RngState } {
  const n = pack.questions.length
  if (!Number.isInteger(count) || count < 0 || count > n) {
    throw new RangeError('count must be an integer between 0 and the pack size')
  }
  const indices = Array.from({ length: n }, (_, i) => i)
  const r = shuffle(rng, indices)
  return { value: r.value.slice(0, count), rng: r.rng }
}

/** Shuffles a question's options and tracks where the correct one lands. */
export function shuffleOptions(
  question: Question,
  rng: RngState,
): { value: ShuffledQuestion; rng: RngState } {
  const r = shuffle(rng, [0, 1, 2, 3])
  const order = r.value
  const options = order.map((i) => question.options[i]) as [string, string, string, string]
  const correctIndex = order.indexOf(question.correctIndex) as 0 | 1 | 2 | 3
  return { value: { options, correctIndex, order }, rng: r.rng }
}
