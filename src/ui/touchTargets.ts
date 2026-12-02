/** Minimum touch target size in CSS pixels (Req 17.4). */
export const MIN_TOUCH_PX = 44

/** Narrowest supported viewport width in CSS pixels (Req 17.3). */
export const MIN_VIEWPORT_PX = 320

/**
 * Grid fit math: width of one cell in a `cols`-column grid inside `viewport` px,
 * given horizontal container padding (each side) and the column gap.
 */
export function gridCellWidth(viewport: number, cols: number, gap: number, padding: number): number {
  return (viewport - 2 * padding - gap * (cols - 1)) / cols
}

export interface UndersizedControl {
  tag: string
  /** 1-based line of the opening tag. */
  line: number
  missing: string[]
}

const CONTROL_TAGS = ['button', 'input', 'textarea', 'summary']

/** Returns the opening-tag text starting at `start` (the '<'), skipping '>' inside braces and quotes. */
function readOpeningTag(src: string, start: number): string {
  let depth = 0
  let quote: string | null = null
  for (let i = start; i < src.length; i++) {
    const c = src[i]
    if (quote) {
      if (c === quote) quote = null
    } else if (depth > 0 && (c === '"' || c === "'" || c === '`')) {
      quote = c
    } else if (c === '{') depth++
    else if (c === '}') depth--
    else if (c === '>' && depth === 0) return src.slice(start, i + 1)
  }
  return src.slice(start)
}

function hasMin(text: string, prop: 'h' | 'w'): boolean {
  const re = new RegExp(`min-${prop}-\\[(\\d+)px\\]`, 'g')
  for (const m of text.matchAll(re)) if (Number(m[1]) >= MIN_TOUCH_PX) return true
  return false
}

/**
 * Heuristic lint for touch target sizes in a TSX source string.
 * Checks each <button>, <input>, <textarea>, <summary> opening tag (hidden inputs skipped).
 * Buttons, role="switch" and checkbox/radio inputs need min-h-[Npx] and min-w-[Npx] (N >= 44);
 * other inputs, textareas and summaries need min-h-[Npx]. A `className={NAME}` reference is
 * resolved against a `NAME = '...'` string constant in the same file. Dynamic class names built
 * elsewhere are not understood, so false positives are possible; keep classes literal.
 */
export function findUndersizedControls(source: string): UndersizedControl[] {
  const out: UndersizedControl[] = []
  const re = new RegExp(`<(${CONTROL_TAGS.join('|')})(?=[\\s>/])`, 'g')
  for (const m of source.matchAll(re)) {
    const tag = m[1]
    const start = m.index ?? 0
    const open = readOpeningTag(source, start)
    if (tag === 'input' && /type=["']hidden["']/.test(open)) continue
    let text = open
    const ref = /className=\{(\w+)\}/.exec(open)
    if (ref) {
      const def = new RegExp(`\\b${ref[1]}\\s*(?::[^=]+)?=\\s*(['"\`])([\\s\\S]*?)\\1`).exec(source)
      if (def) text += ' ' + def[2]
    }
    const both = tag === 'button' || /role=["']switch["']/.test(open) || /type=["'](checkbox|radio)["']/.test(open)
    const missing: string[] = []
    if (!hasMin(text, 'h')) missing.push(`min-h-[${MIN_TOUCH_PX}px]`)
    if (both && !hasMin(text, 'w')) missing.push(`min-w-[${MIN_TOUCH_PX}px]`)
    if (missing.length) {
      out.push({ tag, line: source.slice(0, start).split('\n').length, missing })
    }
  }
  return out
}
