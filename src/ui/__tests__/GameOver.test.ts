import { describe, it, expect } from 'vitest'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { GameOver } from '../GameOver'

const render = (calmMode: boolean) =>
  renderToStaticMarkup(createElement(GameOver, { calmMode, engine: null, onRetry: () => {} }))

describe('GameOver intro stage', () => {
  it('shows the full-screen ghost canvas (jump scare) when Calm Mode is off', () => {
    const html = render(false)
    expect(html).toContain('<canvas')
    expect(html).not.toContain('vigil-fade-in')
  })

  it('shows a fade to black and no jump scare when Calm Mode is on', () => {
    const html = render(true)
    expect(html).toContain('vigil-fade-in')
    expect(html).not.toContain('<canvas')
  })
})
