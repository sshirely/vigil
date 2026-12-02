import { describe, it, expect } from 'vitest'
import defaultPack from '../../data/defaultPack.json'
import type { QuizPack } from '../../core/quiz'
import { CONFIG } from '../../core/config'
import { createGameStore } from '../../game/store'
import { fileTooLarge, loadPackFromText } from '../packLoaderLogic'

const current = defaultPack as unknown as QuizPack

function validPackText(title: string): string {
  return JSON.stringify({ ...current, title })
}

describe('fileTooLarge', () => {
  it('rejects only files over the limit', () => {
    expect(fileTooLarge(CONFIG.MAX_PACK_BYTES)).toBe(false)
    expect(fileTooLarge(CONFIG.MAX_PACK_BYTES + 1)).toBe(true)
    expect(fileTooLarge(NaN)).toBe(true)
  })
})

describe('loadPackFromText', () => {
  it('accepts a valid pack and reports its title', () => {
    const r = loadPackFromText(validPackText('My <b>pack</b>'), current)
    expect(r.ok).toBe(true)
    expect(r.title).toBe('My <b>pack</b>')
    expect(r.errors).toEqual([])
  })

  it('keeps the current pack on malformed input without throwing', () => {
    for (const text of ['', '{not json', 'null', '[]', '{"title":"x","questions":[{}]}']) {
      const r = loadPackFromText(text, current)
      expect(r.ok).toBe(false)
      expect(r.pack).toBe(current)
      expect(r.errors.length).toBeGreaterThan(0)
    }
  })

  it('names the failing question and field', () => {
    const bad = JSON.parse(validPackText('t'))
    bad.questions[1].correctIndex = 9
    const r = loadPackFromText(JSON.stringify(bad), current)
    expect(r.errors.join('\n')).toMatch(/question 2: correctIndex/)
  })
})

describe('store setPack', () => {
  it('retry uses the newly set pack', () => {
    const game = createGameStore({ pack: current, seed: 1, storage: { getItem: () => null, setItem: () => {} } })
    const next = { ...current, questions: [...current.questions].reverse() }
    game.setPack(next)
    expect(game.getState().pack).toBe(next)
    expect(game.getState().act1.pack).toBe(current)
    game.retry(5)
    expect(game.getState().act1.pack).toBe(next)
    const loaded = loadPackFromText(validPackText('Other'), current)
    game.setPack(loaded.pack)
    expect(game.getState().act1.pack).toBe(next) // run in progress unaffected
    game.retry(6)
    expect(game.getState().act1.pack.title).toBe('Other')
  })

  it('a failed load leaves the active pack unchanged', () => {
    const game = createGameStore({ pack: current, seed: 1, storage: { getItem: () => null, setItem: () => {} } })
    const r = loadPackFromText('{bad', game.getState().pack)
    if (r.ok) game.setPack(r.pack)
    expect(game.getState().pack).toBe(current)
  })
})
