import { CONFIG } from './config'
import type { Question, QuizPack } from './quiz'

export interface ValidationResult {
  valid: boolean
  pack?: QuizPack
  errors: string[]
}

function isNonEmptyString(v: unknown): v is string {
  return typeof v === 'string' && v.trim().length > 0
}

/** UTF-8 byte length computed manually (no DOM/TextEncoder). */
function utf8Length(s: string): number {
  let n = 0
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i)
    if (c < 0x80) n += 1
    else if (c < 0x800) n += 2
    else if (c >= 0xd800 && c <= 0xdbff && i + 1 < s.length) {
      const d = s.charCodeAt(i + 1)
      if (d >= 0xdc00 && d <= 0xdfff) {
        n += 4
        i++
      } else n += 3
    } else n += 3
  }
  return n
}

/**
 * Validates an arbitrary value as a QuizPack. Never throws.
 * Canonical form: every question has a string id (generated as `q<n>`, 1-based,
 * when missing or empty). Text is treated as plain data.
 */
export function validatePack(raw: unknown): ValidationResult {
  const errors: string[] = []
  try {
    if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
      return { valid: false, errors: ['pack must be an object'] }
    }
    const obj = raw as Record<string, unknown>
    if (!isNonEmptyString(obj.title)) errors.push('title must be a non-empty string')
    const qs = obj.questions
    if (!Array.isArray(qs)) {
      errors.push('questions must be an array')
      return { valid: false, errors }
    }
    if (qs.length < CONFIG.MIN_QUESTIONS) {
      errors.push(`questions must have at least ${CONFIG.MIN_QUESTIONS} entries (found ${qs.length})`)
    } else if (qs.length > CONFIG.MAX_QUESTIONS) {
      errors.push(`questions must have at most ${CONFIG.MAX_QUESTIONS} entries (found ${qs.length})`)
    }
    const questions: Question[] = []
    if (qs.length <= CONFIG.MAX_QUESTIONS) {
      qs.forEach((q: unknown, i: number) => {
        const n = i + 1
        if (typeof q !== 'object' || q === null || Array.isArray(q)) {
          errors.push(`question ${n}: must be an object`)
          return
        }
        const o = q as Record<string, unknown>
        let ok = true
        if (!isNonEmptyString(o.text)) {
          errors.push(`question ${n}: text must be a non-empty string`)
          ok = false
        }
        if (o.id !== undefined && typeof o.id !== 'string') {
          errors.push(`question ${n}: id must be a string`)
          ok = false
        }
        if (!Array.isArray(o.options) || o.options.length !== 4) {
          errors.push(`question ${n}: options must have exactly 4 entries`)
          ok = false
        } else if (!o.options.every(isNonEmptyString)) {
          errors.push(`question ${n}: options must all be non-empty strings`)
          ok = false
        }
        const ci = o.correctIndex
        if (typeof ci !== 'number' || !Number.isInteger(ci) || ci < 0 || ci > 3) {
          errors.push(`question ${n}: correctIndex must be an integer from 0 to 3`)
          ok = false
        }
        if (ok) {
          const id = typeof o.id === 'string' && o.id.length > 0 ? o.id : `q${n}`
          questions.push({
            id,
            text: o.text as string,
            options: [...(o.options as string[])] as [string, string, string, string],
            correctIndex: ci as 0 | 1 | 2 | 3,
          })
        }
      })
    }
    if (errors.length > 0) return { valid: false, errors }
    return { valid: true, pack: { title: obj.title as string, questions }, errors: [] }
  } catch {
    return { valid: false, errors: ['pack could not be read'] }
  }
}

/** Serializes the canonical pack as JSON. */
export function serializePack(pack: QuizPack): string {
  const canonical = validatePack(pack)
  const p = canonical.pack ?? pack
  return JSON.stringify({
    title: p.title,
    questions: p.questions.map((q) => ({
      id: q.id,
      text: q.text,
      options: [...q.options],
      correctIndex: q.correctIndex,
    })),
  })
}

/** Parses and validates pack text. Size is measured in UTF-8 bytes. */
export function parsePack(text: string): ValidationResult {
  if (typeof text !== 'string') return { valid: false, errors: ['pack text must be a string'] }
  if (utf8Length(text) > CONFIG.MAX_PACK_BYTES) {
    return {
      valid: false,
      errors: [`pack is larger than ${CONFIG.MAX_PACK_BYTES / 1024} KB`],
    }
  }
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    return { valid: false, errors: ['pack is not valid JSON'] }
  }
  return validatePack(parsed)
}
