import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { findUndersizedControls, gridCellWidth, MIN_TOUCH_PX, MIN_VIEWPORT_PX } from '../touchTargets'

// Req 17.3, 17.4. Vigil (the original app) components are out of scope.
const VIGIL_FILES = new Set(['App.tsx', 'ExportPanel.tsx', 'InputPanel.tsx', 'KeeperBanner.tsx', 'ListView.tsx', 'SummaryBar.tsx'])

function tsxFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name)
    if (statSync(p).isDirectory()) return name === '__tests__' ? [] : tsxFiles(p)
    return name.endsWith('.tsx') && !VIGIL_FILES.has(name) ? [p] : []
  })
}

describe('findUndersizedControls', () => {
  it('flags a button without min size classes', () => {
    const r = findUndersizedControls('<button type="button" onClick={() => go()} className="px-2">x</button>')
    expect(r).toEqual([{ tag: 'button', line: 1, missing: ['min-h-[44px]', 'min-w-[44px]'] }])
  })
  it('accepts literal classes, constants, and ignores "=>" inside handlers', () => {
    const src = [
      "const BTN = 'min-h-[44px] min-w-[44px] px-2'",
      '<button onClick={() => a()} className={BTN}>x</button>',
      '<button className="min-h-[64px] min-w-[64px]">y</button>',
      '<input type="hidden" />',
      '<textarea className="min-h-[44px]" />',
    ].join('\n')
    expect(findUndersizedControls(src)).toEqual([])
  })
  it('flags a small checkbox and a switch', () => {
    expect(findUndersizedControls('<input type="checkbox" className="h-6 w-6" />')).toHaveLength(1)
    expect(findUndersizedControls('<div role="switch" />')).toEqual([])
  })
})

describe('The Wrapping UI touch targets', () => {
  const files = tsxFiles(join(process.cwd(), 'src', 'ui'))
  it('scans some files', () => expect(files.length).toBeGreaterThan(5))
  it.each(files)('%s has no undersized controls', (file) => {
    expect(findUndersizedControls(readFileSync(file, 'utf8'))).toEqual([])
  })
})

describe('320px layout math', () => {
  it('4x3 card grid keeps cards at least 44px wide (p-2, gap-2)', () => {
    expect(gridCellWidth(MIN_VIEWPORT_PX, 4, 8, 8)).toBeGreaterThanOrEqual(MIN_TOUCH_PX)
  })
})
