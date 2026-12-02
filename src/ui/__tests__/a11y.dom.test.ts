// Requirement 17.5: key DOM elements expose accessible text content.
import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import pack from '../../data/defaultPack.json'
import type { QuizPack } from '../../core/quiz'
import { act1Step, createAct1State } from '../../core/act1'
import { createAct2State } from '../../core/act2'
import { gaugeAriaText, timerAriaText } from '../a11y'
import { QuestionPanel, questionView } from '../QuestionPanel'
import { Gauge, Gauges, WrapGauge } from '../Gauges'
import { FinalRoom } from '../FinalRoom'
import { HieroglyphMatch } from '../Chambers/HieroglyphMatch'
import { LightSequence } from '../Chambers/LightSequence'
import { PedestalChoice } from '../Chambers/PedestalChoice'
import { WarningScreen, WARNING_TEXT } from '../WarningScreen'
import { GameOver } from '../GameOver'

const noop = () => {}
const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el)

const act1 = act1Step(createAct1State(pack as unknown as QuizPack, 7), { type: 'start' }).state
const act2 = createAct2State('ankh', 3)

describe('QuestionPanel accessible text', () => {
  const view = questionView(act1)
  const out = html(createElement(QuestionPanel, { state: act1, onAnswer: noop, quip: 'The wrappings sigh.' }))

  it('renders the question text in a heading', () => {
    expect(act1.phase).toBe('question')
    expect(out).toMatch(/<h2[^>]*>/)
    const h2 = out.match(/<h2[^>]*>(.*?)<\/h2>/)
    expect(h2).not.toBeNull()
    expect(h2![1].length).toBeGreaterThan(0)
    expect(out).toContain('aria-labelledby="question-text"')
  })

  it('renders 4 option buttons with text and aria-keyshortcuts', () => {
    const buttons = out.match(/<button[^>]*>.*?<\/button>/g) ?? []
    expect(buttons).toHaveLength(4)
    expect(view.options).toHaveLength(4)
    buttons.forEach((b, i) => {
      expect(b).toContain(`aria-keyshortcuts="${i + 1} ${'ABCD'[i]}"`)
      expect(b.replace(/<[^>]+>/g, '').trim().length).toBeGreaterThan(2)
    })
  })

  it('renders the quip in a polite status region', () => {
    expect(out).toMatch(/<p[^>]*role="status"[^>]*aria-live="polite"[^>]*>The wrappings sigh\.<\/p>/)
  })

  it('keeps an empty polite status region when there is no quip', () => {
    const empty = html(createElement(QuestionPanel, { state: act1, onAnswer: noop }))
    expect(empty).toMatch(/role="status"[^>]*aria-live="polite"/)
  })

  it('renders a timer progressbar with aria-valuetext', () => {
    expect(out).toContain('role="progressbar"')
    expect(out).toContain('aria-label="Time remaining"')
    expect(out).toContain(`aria-valuetext="${timerAriaText(view.remaining)}"`)
  })
})

describe('Gauges accessible text', () => {
  it('Gauge exposes role=meter with value, text and a visible label', () => {
    const out = html(createElement(Gauge, { label: 'Ghost', value: 42.7, color: '#fff' }))
    expect(out).toContain('role="meter"')
    expect(out).toContain('aria-valuenow="42"')
    expect(out).toContain(`aria-valuetext="${gaugeAriaText('Ghost', 42)}"`)
    expect(out).toContain('<span class="w-14">Ghost</span>')
  })

  it('WrapGauge and Gauges label Wrap, Ghost and Water', () => {
    const wrap = html(createElement(WrapGauge, { wrap: 60 }))
    expect(wrap).toContain('aria-valuetext="Wrap 60 of 100"')
    expect(wrap).toContain('>Wrap</span>')
    const both = html(createElement(Gauges, { ghost: 20, water: 5 }))
    expect(both.match(/role="meter"/g)).toHaveLength(2)
    expect(both).toContain('>Ghost</span>')
    expect(both).toContain('>Water</span>')
    expect(both).toContain('aria-valuetext="Water 5 of 100"')
    expect(both).toContain('aria-valuenow="20"')
  })
})

describe('Act 2 components accessible names', () => {
  it('HieroglyphMatch cards have aria-labels', () => {
    const out = html(createElement(HieroglyphMatch, { state: act2.hieroglyph, onFlip: noop }))
    const labels = out.match(/aria-label="Card \d+: face down"/g) ?? []
    expect(labels).toHaveLength(12)
    expect(out).toContain('role="group"')
  })

  it('LightSequence pads have aria-labels and a status region', () => {
    const out = html(createElement(LightSequence, { state: act2.sequence, onPad: noop }))
    for (let i = 1; i <= 4; i++) expect(out).toContain(`aria-label="Pad ${i}`)
    expect(out).toMatch(/role="status"[^>]*aria-live="polite"/)
    expect(out).toContain('Replay lights')
  })

  it('PedestalChoice buttons name each symbol', () => {
    const out = html(createElement(PedestalChoice, { state: act2.pedestal, onChoose: noop }))
    const labels = out.match(/aria-label="Pedestal \d: [^"]+"/g) ?? []
    expect(labels).toHaveLength(4)
    expect(out).toContain('role="group"')
  })

  it('FinalRoom exit run exposes a polite status and a Step button', () => {
    const out = html(createElement(FinalRoom, { state: { ...act2, phase: 'exitRun' }, onPlaceCoffin: noop, onStep: noop }))
    expect(out).toContain('aria-label="Exit run"')
    expect(out).toMatch(/role="status"[^>]*aria-live="polite"/)
    expect(out).toMatch(/<button[^>]*>Step<\/button>/)
  })
})

describe('Screens', () => {
  it('WarningScreen has a labelled dialog, heading, switch and Enter button', () => {
    const out = html(createElement(WarningScreen, { store: { setCalmMode: noop } }))
    expect(out).toContain('aria-labelledby="warning-title"')
    expect(out).toMatch(/<h1[^>]*>Warning<\/h1>/)
    expect(out).toContain(WARNING_TEXT)
    expect(out).toContain('role="switch"')
    expect(out).toContain('Calm Mode')
    expect(out).toMatch(/<button[^>]*>Enter<\/button>/)
  })

  it('GameOver hides its decorative intro stage from assistive tech', () => {
    for (const calmMode of [true, false]) {
      const out = html(createElement(GameOver, { calmMode, engine: null, onRetry: noop }))
      expect(out).toContain('aria-hidden="true"')
    }
  })
})
