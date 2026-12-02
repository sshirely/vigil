/**
 * Core purity lint (Requirement 19.2): src/core must not reference DOM, canvas,
 * WebAudio, SpeechSynthesis, storage or clock APIs.
 */
import { describe, it, expect } from 'vitest';
import * as fs from 'node:fs';
import * as path from 'node:path';

const CORE_DIR = path.resolve(__dirname, '..');

/**
 * Documented allowlist: files from the unrelated pre-existing Vigil app that
 * legitimately use banned APIs. Maps relative file name -> banned identifiers
 * allowed in that file. The Wrapping files must never appear here.
 */
const ALLOWLIST: Record<string, string[]> = {};

const BANNED: { name: string; re: RegExp }[] = [
  { name: 'document', re: /\bdocument\b/ },
  { name: 'window', re: /\bwindow\b/ },
  { name: 'AudioContext', re: /\bAudioContext\b/ },
  { name: 'speechSynthesis', re: /\bspeechSynthesis\b/ },
  { name: 'Date.now', re: /\bDate\s*\.\s*now\b/ },
  { name: 'performance.now', re: /\bperformance\s*\.\s*now\b/ },
  { name: 'Math.random', re: /\bMath\s*\.\s*random\b/ },
  { name: 'localStorage', re: /\blocalStorage\b/ },
  { name: 'setTimeout', re: /\bsetTimeout\b/ },
  { name: 'requestAnimationFrame', re: /\brequestAnimationFrame\b/ },
];

function listSourceFiles(dir: string): string[] {
  const out: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === '__tests__') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) out.push(...listSourceFiles(full));
    else if (entry.name.endsWith('.ts') && !/\.test\.ts$/.test(entry.name)) out.push(full);
  }
  return out;
}

/** Blank out comments and string/template literals, preserving newlines. */
export function stripCommentsAndStrings(src: string): string {
  let out = '';
  let i = 0;
  const blank = (s: string) => s.replace(/[^\n]/g, ' ');
  while (i < src.length) {
    const c = src[i];
    const n = src[i + 1];
    if (c === '/' && n === '/') {
      let j = i;
      while (j < src.length && src[j] !== '\n') j++;
      out += blank(src.slice(i, j));
      i = j;
    } else if (c === '/' && n === '*') {
      const end = src.indexOf('*/', i + 2);
      const j = end === -1 ? src.length : end + 2;
      out += blank(src.slice(i, j));
      i = j;
    } else if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < src.length && src[j] !== c) {
        if (src[j] === '\\') j++;
        else if (c !== '`' && src[j] === '\n') break;
        j++;
      }
      j = Math.min(j + 1, src.length);
      out += blank(src.slice(i, j));
      i = j;
    } else {
      out += c;
      i++;
    }
  }
  return out;
}

function findViolations(file: string): string[] {
  const rel = path.relative(CORE_DIR, file).replace(/\\/g, '/');
  const allowed = ALLOWLIST[rel] ?? [];
  const lines = stripCommentsAndStrings(fs.readFileSync(file, 'utf8')).split('\n');
  const found: string[] = [];
  lines.forEach((line, idx) => {
    for (const b of BANNED) {
      if (allowed.includes(b.name)) continue;
      if (b.re.test(line)) found.push(`${rel}:${idx + 1} references ${b.name}`);
    }
  });
  return found;
}

describe('src/core purity (Req 19.2)', () => {
  it('scans at least one core source file', () => {
    expect(listSourceFiles(CORE_DIR).length).toBeGreaterThan(0);
  });

  it('ignores banned words in comments and string literals', () => {
    const src = '// window\n/* document\nDate.now */\nconst a = "localStorage"; const b = `setTimeout`;\n';
    const stripped = stripCommentsAndStrings(src);
    for (const b of BANNED) expect(b.re.test(stripped)).toBe(false);
  });

  it('detects real usage', () => {
    expect(BANNED.some((b) => b.re.test(stripCommentsAndStrings('const t = Date.now();')))).toBe(true);
  });

  it('contains no DOM, audio, speech, storage or clock API references', () => {
    const violations = listSourceFiles(CORE_DIR).flatMap(findViolations);
    expect(violations, violations.join('\n')).toEqual([]);
  });
});
