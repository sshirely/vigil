import { describe, expect, it } from 'vitest'
import pack from '../../data/defaultPack.json'
import { act1Step, createAct1State } from '../act1'
import { CONFIG } from '../config'
import type { QuizPack } from '../quiz'
import { introEyesOpen, isIntroSkipKey } from '../../ui/GameScreen'

const fresh = () => createAct1State(pack as unknown as QuizPack, 3)

describe('Act 1 intro timing (Req 4.4)', () => {
  it('stays in intro until INTRO_DURATION_MS has elapsed, then opens question 1', () => {
    let s = fresh()
    s = act1Step(s, { type: 'tick', dtMs: CONFIG.INTRO_DURATION_MS - 1 }).state
    expect(s.phase).toBe('intro')
    s = act1Step(s, { type: 'tick', dtMs: 1 }).state
    expect(s.phase).toBe('question')
    expect(s.currentIndex).toBe(0)
    expect(s.questionStartMs).toBe(CONFIG.INTRO_DURATION_MS)
    expect(s.wrap).toBe(CONFIG.WRAP_MIN)
  })

  it('start skips the intro immediately', () => {
    const s = act1Step(fresh(), { type: 'start' }).state
    expect(s.phase).toBe('question')
  })

  it('Enter and Space skip; modified or repeated keys do not', () => {
    const base = { ctrlKey: false, metaKey: false, altKey: false, repeat: false }
    expect(isIntroSkipKey({ ...base, key: 'Enter' })).toBe(true)
    expect(isIntroSkipKey({ ...base, key: ' ' })).toBe(true)
    expect(isIntroSkipKey({ ...base, key: 'a' })).toBe(false)
    expect(isIntroSkipKey({ ...base, key: 'Enter', repeat: true })).toBe(false)
    expect(isIntroSkipKey({ ...base, key: 'Enter', ctrlKey: true })).toBe(false)
  })

  it('eyes open ramps 0..1 across the intro', () => {
    expect(introEyesOpen(0)).toBe(0)
    expect(introEyesOpen(CONFIG.INTRO_DURATION_MS * 2)).toBe(1)
  })
})
