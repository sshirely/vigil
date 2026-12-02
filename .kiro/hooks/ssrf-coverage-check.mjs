// Runs vitest with coverage for api/ssrf-guard.ts and compares line coverage
// against the stored baseline. Exits 2 (blocking error) if coverage decreased.
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';

const TARGET = 'api/ssrf-guard.ts';
const BASELINE = '.kiro/hooks/ssrf-coverage-baseline.json';
const SUMMARY = 'coverage/coverage-summary.json';

const run = spawnSync(
  'npx',
  [
    'vitest', '--run', '--coverage',
    '--coverage.reporter=json-summary',
    `--coverage.include=${TARGET}`,
    'ssrf-guard',
  ],
  { stdio: 'inherit', shell: true },
);

if (run.status !== 0 || !existsSync(SUMMARY)) {
  console.error('SSRF coverage check failed: vitest did not complete successfully.');
  process.exit(2);
}

const summary = JSON.parse(readFileSync(SUMMARY, 'utf8'));
const key = Object.keys(summary).find((k) => k.replace(/\\/g, '/').endsWith(TARGET));
if (!key) {
  console.error(`SSRF coverage check failed: no coverage data for ${TARGET}.`);
  process.exit(2);
}
const current = summary[key].lines.pct;
const baseline = JSON.parse(readFileSync(BASELINE, 'utf8')).linesPct;

if (current < baseline) {
  console.error(
    `ERROR: SSRF_Guard line coverage decreased from ${baseline}% to ${current}%.`,
  );
  process.exit(2);
}
if (current > baseline) {
  writeFileSync(BASELINE, JSON.stringify({ linesPct: current }, null, 2) + '\n');
}
console.log(`SSRF_Guard line coverage OK: ${current}% (baseline ${baseline}%).`);
