import { createHash } from 'node:crypto';

export const REPO = 'decentralized-identity/kya-os-mcp';
export const PINNED_REF = 'v1.29.2';
export const SUITE_PACKAGE = '@kya-os/mcp';
export const SUITE_VERSION = '1.18.0';
export const EXPECTED_VECTOR_SET_HASH = 'sha256:2203c5d0cf559bde05084d8eefbcd7cc82ff0f8df09435318e2161084b7c2463';
// The vector-set hash does not cover executable code or the Core selection.
export const HARNESS_FILES = {
  'types.ts': '91142ff13905f6c7bacf20c7c9831c29621e303f5498f37e70ee414d65d0f004',
  'loader.ts': '92b2c5a726c07785094d2fc029ee8fdf5b53054ad75a8985c8576f267c0cc952',
  'runner.ts': 'da77da2fbac1e5791737c8ce31cb2fbe903406937b4c4757b79fe128511bcf30',
  'core-tier.json': 'c32bf8f0c6f7435d3e4c35b5b29722c31b246f0f3b2fd9c56ba73b6bdc15a06b',
};

export function sha256Hex(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

/**
 * RFC 8785 (JCS) canonicalization, minimal on purpose. The value canonicalized
 * here is exactly an array of [string, string] pairs whose strings are ASCII
 * filenames and lowercase hex digests. For that narrow shape, JSON.stringify IS
 * the JCS form: JCS differs from compact JSON.stringify only in object key
 * ordering (no objects here), number formatting (no numbers here), and string
 * escaping of characters that these ASCII strings never contain. Arrays keep
 * their order in JCS, and we sort the pairs by filename before serializing.
 */
function jcsCanonicalizePairs(pairs) {
  return JSON.stringify(pairs);
}

export function computeVectorSetHash(fileDigestPairs) {
  const sorted = [...fileDigestPairs].sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const jcs = jcsCanonicalizePairs(sorted);
  return `sha256:${sha256Hex(Buffer.from(jcs, 'utf8'))}`;
}
