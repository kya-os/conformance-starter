import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import {
  REPO, PINNED_REF, SUITE_PACKAGE, SUITE_VERSION, EXPECTED_VECTOR_SET_HASH,
  sha256Hex, computeVectorSetHash,
} from './pin.mjs';

const optional = new Set(['agent-deployment', 'workload-identity']);

export function readPinnedVectors(dir, manifest) {
  if (manifest?.repo !== REPO || manifest.ref !== PINNED_REF ||
      manifest.package !== SUITE_PACKAGE || 'v' + manifest.packageVersion !== PINNED_REF ||
      manifest.suiteVersion !== SUITE_VERSION || manifest.vectorSetHash !== EXPECTED_VECTOR_SET_HASH) {
    throw new Error('manifest does not match the starter pin. Run npm run fetch-suite');
  }
  const pairs = [];
  const vectors = new Map();
  for (const name of readdirSync(dir).filter((name) => name.endsWith('.json'))) {
    const bytes = readFileSync(join(dir, name));
    pairs.push([name, sha256Hex(bytes)]);
    const file = JSON.parse(bytes.toString('utf8'));
    for (const vector of file.vectors) {
      if (vectors.has(vector.id)) throw new Error('duplicate pinned id ' + vector.id);
      const { id, expected, description, category = file.category } = vector;
      vectors.set(id, { category, expected, description });
    }
  }
  if (computeVectorSetHash(pairs) !== EXPECTED_VECTOR_SET_HASH || vectors.size !== manifest.vectorCount) {
    throw new Error('local vector files do not match the starter pin. Run npm run fetch-suite');
  }
  return vectors;
}

// This checks report consistency and coverage. A verifier must still reproduce the run.
export function claimCoverage(report, vectors, requested) {
  if (typeof report?.adapter !== 'string' || !report.adapter.trim() ||
      !Array.isArray(report.results) || !report.results.length) {
    throw new Error('expected an adapter and non-empty report.results');
  }
  const seen = new Set();
  const ran = new Set();
  const omitted = new Set();
  let skipped = 0;
  for (const r of report.results) {
    const v = vectors.get(r?.id);
    if (!v) throw new Error('unknown vector id ' + r?.id);
    if (seen.has(r.id)) throw new Error('duplicate vector id ' + r.id);
    seen.add(r.id);
    if (r.category !== v.category || r.expected !== v.expected || r.description !== v.description ||
        (r.detail !== undefined && typeof r.detail !== 'string')) {
      throw new Error('invalid result metadata for ' + r.id);
    }
    if (r.actual === 'skipped' && r.ok === false && optional.has(r.category)) {
      skipped++;
      omitted.add(r.category);
    } else if (r.ok === true && r.actual === v.expected) {
      ran.add(r.category);
    } else {
      throw new Error('failed or invalid result for ' + r.id);
    }
  }
  if ([...omitted].some((c) => ran.has(c))) throw new Error('partial category skip');
  const executed = seen.size - skipped;
  if (!executed) throw new Error('no checks ran');
  const complete = executed === vectors.size;
  if (report.total !== seen.size || report.passed !== executed || report.failed !== 0 ||
      report.skipped !== skipped || report.allMatched !== true ||
      (report.executed !== undefined && report.executed !== executed) ||
      (report.allSelectedPassed !== undefined && report.allSelectedPassed !== (skipped === 0)) ||
      (report.status !== undefined && report.status !== (skipped ? 'pass_with_skips' : 'pass')) ||
      (report.skippedCategories !== undefined &&
        JSON.stringify(report.skippedCategories) !== JSON.stringify([...omitted].sort()))) {
    throw new Error('inconsistent report totals or verdict');
  }
  if (requested === 'full' && !complete) {
    throw new Error('scope=full requires every pinned vector exactly once without skips');
  }
  return { scope: requested ?? (complete ? 'full' : 'subset'), ranCategories: [...ran].sort() };
}
