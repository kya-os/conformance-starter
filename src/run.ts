/**
 * Run the pinned conformance vectors through YOUR adapter and write report.json.
 *
 * Uses the FETCHED harness (suite/loader.ts + suite/runner.ts, pinned and
 * hash-verified by scripts/fetch-suite.mjs). Add explicit coverage to the
 * pinned runner's verdicts, including a nonempty-run requirement.
 *
 * Exit codes: 0 = all executed checks matched, 1 = mismatches or no checks,
 * 2 = suite not fetched.
 */

import { existsSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { filterVectorsByTier, loadCoreVectorIds, loadVectors } from '../suite/loader.js';
import { runConformance } from '../suite/runner.js';
import { StarterAdapter } from './adapter.js';

// Compiled location is dist/src/run.js, so the repo root is two levels up.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const VECTORS_DIR = join(ROOT, 'suite', 'vectors');
const REPORT_PATH = join(ROOT, 'report.json');

async function main(): Promise<void> {
  if (!existsSync(VECTORS_DIR)) {
    console.error(`No fetched suite at ${VECTORS_DIR}. Run \`npm run fetch-suite\` first.`);
    process.exit(2);
  }

  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length && args[0] !== '--core')) throw new Error('Expected only --core');
  const suite = loadVectors(VECTORS_DIR);
  const vectors = args.length
    ? filterVectorsByTier(suite, 'core', loadCoreVectorIds(join(ROOT, 'suite', 'core-tier.json')))
    : suite;
  const raw = await runConformance(new StarterAdapter(), vectors);
  const executed = raw.total - raw.skipped;
  const allMatched = executed > 0 && raw.failed === 0;
  const report = {
    ...raw,
    executed,
    allMatched,
    allSelectedPassed: allMatched && raw.skipped === 0,
    skippedCategories: [...new Set(raw.results.filter(r => r.actual === 'skipped').map(r => r.category))].sort(),
    status: raw.failed ? 'fail' : !executed ? 'no_checks_run' : raw.skipped ? 'pass_with_skips' : 'pass',
  };

  writeFileSync(REPORT_PATH, `${JSON.stringify(report, null, 2)}\n`);

  // The pinned release prints an unconditional PASS for zero executed checks.
  for (const r of report.results) {
    if (!r.ok && r.actual !== 'skipped') console.log('FAIL', r.id, r.detail ?? r.actual);
  }
  const status = report.status.replaceAll('_', ' ').toUpperCase();
  console.log('Selected', report.total, 'Passed', report.passed, 'Failed', report.failed, 'Skipped', report.skipped);
  console.log('RESULT:', status);
  console.log('');
  console.log(`Report written to ${REPORT_PATH}`);
  if (report.failed) {
    console.log('Mismatches above. If the adapter is still stubbed, implement src/adapter.ts.');
  }

  process.exitCode = report.allMatched ? 0 : 1;
}

main().catch((error: unknown) => {
  console.error(`Harness error: ${error instanceof Error ? error.message : String(error)}`);
  process.exit(2);
});
