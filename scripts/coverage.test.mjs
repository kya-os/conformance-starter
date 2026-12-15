import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { claimCoverage, readPinnedVectors } from './coverage.mjs';

const manifest = JSON.parse(readFileSync('suite/manifest.json', 'utf8'));
const vectors = readPinnedVectors('suite/vectors', manifest);
const results = [...vectors].map(([id, v]) => ({ id, ...v, actual: v.expected, ok: true }));
function report(rows) {
  const skipped = rows.filter((r) => r.actual === 'skipped').length;
  return { adapter: 'test', results: rows, total: rows.length, passed: rows.length - skipped,
    failed: 0, skipped, allMatched: true };
}

test('full means exact pinned coverage, independent of order', () => {
  assert.equal(claimCoverage(report(results.toReversed()), vectors).scope, 'full');
  const missing = report(results.slice(1));
  assert.equal(claimCoverage(missing, vectors).scope, 'subset');
  assert.throws(() => claimCoverage(missing, vectors, 'full'), /every pinned/);
  assert.throws(() => readPinnedVectors('suite/vectors', { ...manifest, ref: 'main' }), /pin/);
});
test('skipped profiles never contribute to a claim', () => {
  const rows = results.map((r) => ['agent-deployment', 'workload-identity'].includes(r.category)
    ? { ...r, actual: 'skipped', ok: false } : r);
  const partial = report(rows);
  assert.equal(partial.skipped, 122);
  const c = claimCoverage(partial, vectors);
  assert.equal(c.scope, 'subset');
  assert.equal(c.ranCategories.length, 10);
  assert.throws(() => claimCoverage(partial, vectors, 'full'));
  assert.throws(() => claimCoverage(report(rows.filter((r) => !r.ok)), vectors), /no checks/);
  assert.throws(() => claimCoverage(report([]), vectors));
  assert.throws(() => claimCoverage(report([results[0], rows[1]]), vectors), /partial category/);
});
test('reject fabricated, duplicate, inconsistent and failed results', () => {
  const r = results.find((r) => r.category === 'signed-proof' && r.expected === 'pass');
  for (const patch of [{ id: 'invented' }, { category: 'other' }, { expected: 'fail', actual: 'fail' },
    { ok: false }, { actual: 'error' }, { actual: 'skipped', ok: false }]) {
    assert.throws(() => claimCoverage(report([{ ...r, ...patch }]), vectors));
  }
  assert.throws(() => claimCoverage(report([r, r]), vectors), /duplicate/);
  assert.throws(() => claimCoverage({ ...report([r]), passed: 2 }, vectors), /totals/);
});
