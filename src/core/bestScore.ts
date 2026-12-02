/** Turns any value into a non-negative finite integer, else 0. */
function sanitize(value: unknown): number {
  let n: number
  if (typeof value === 'number') n = value
  else if (typeof value === 'string' && /^\s*\d+(\.\d+)?\s*$/.test(value)) n = Number(value)
  else return 0
  if (!Number.isFinite(n) || n < 0) return 0
  return Math.floor(n)
}

/** Parses a stored Best_Score. Missing, non-numeric, negative, NaN or infinite values give 0. */
export function readBestScore(raw: unknown): number {
  return sanitize(raw)
}

/** The greater of the current Best_Score and the new score. Invalid inputs count as 0. */
export function nextBestScore(current: number, score: number): number {
  return Math.max(sanitize(current), sanitize(score))
}
