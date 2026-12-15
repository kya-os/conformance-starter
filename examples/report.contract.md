# The report contract (`report.json`)

This contract describes the fields checked by `npm run claim` for suite 1.18.0. A harness in any language can emit them. A matching verdict also requires the evidence the vector specifies. The party reproducing the run checks that evidence against the implementation.

Newer reports may include `executed`, `skippedCategories`, `status` and `allSelectedPassed`. If present, they must agree with the results. A passing filtered run can still be a subset of the pinned suite.

## Top level (`ConformanceReport`)

| field | type | rule |
| --- | --- | --- |
| `adapter` | string | Your implementation's name, non-empty. |
| `total` | number | MUST equal `results.length`. |
| `passed` | number | MUST equal the count of results with `ok: true`. |
| `failed` | number | MUST equal `total - passed - skipped`. |
| `skipped` | number | Count of optional profile skips. |
| `results` | array | One `VectorRunResult` per selected vector, non-empty. |
| `allMatched` | boolean | A claim requires true, zero failures and at least one executed check. |

## Per vector (`VectorRunResult`)

| field | type | rule |
| --- | --- | --- |
| `id` | string | The vector's `id`, unique across the report (e.g. `signed-proof/valid-basic`). |
| `category` | string | The vector's category (as pinned). |
| `description` | string | The vector's `description`, copied through. |
| `expected` | `"pass"` \| `"fail"` | The vector's `expected` outcome, copied through. |
| `actual` | `"pass"` \| `"fail"` \| `"error"` \| `"skipped"` | What your implementation did: `pass` = accepted the artifact, `fail` = rejected it, `error` = your harness threw, `skipped` = unsupported optional profile. |
| `ok` | boolean | True only when the verdict and any additional expected evidence match. A skip is false. |
| `detail` | string, optional | Free-form reason, especially useful on rejection or error. |

## Semantics you must preserve

- A vector with `expected: "fail"` (a tampered proof, broken chain, revoked credential, malformed DID) passes the suite only when your implementation REJECTS it, i.e. `actual: "fail"`, `ok: true`.
- `actual: "error"` (your verifier threw instead of returning a verdict) always counts as a mismatch, even against `expected: "fail"`.
  Conformant verifiers are fail-closed: they reject, they do not crash.
- `ok` is the per-vector match field.
  There is no per-vector field named `pass`; the pass/fail vocabulary belongs to `expected`/`actual`.

Only optional deployment and workload categories may be skipped. A claim covers executed checks only. The validator checks IDs, metadata, counts and outcomes against the pinned files. The independent re-run checks implementation behavior.

## Example subset

```json
{
  "adapter": "acme-kya (rust)",
  "total": 2,
  "passed": 2,
  "failed": 0,
  "skipped": 0,
  "results": [
    {
      "id": "signed-proof/valid-basic",
      "category": "signed-proof",
      "description": "A well-formed proof with a valid Ed25519 signature and in-window timestamp",
      "expected": "pass",
      "actual": "pass",
      "ok": true
    },
    {
      "id": "signed-proof/tampered-signature",
      "category": "signed-proof",
      "description": "Proof whose JWS signature bytes were altered",
      "expected": "fail",
      "actual": "fail",
      "ok": true,
      "detail": "signature verification failed"
    }
  ],
  "allMatched": true
}
```

The vector inputs your harness reads live in `suite/vectors/*.json` after `npm run fetch-suite`; each file is `{ version, category, vectors: [{ id, category?, description, expected, reason, input }] }`, and a vector missing `category` inherits the file's.
