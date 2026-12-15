# KYA-OS conformance starter

Prove your KYA-OS implementation against the published conformance vector suite and emit a submission-ready claim.
Clone to `report.json` in under an hour if your implementation already exists.

## What conformance means here (language-neutral)

Start with the 86 Core vectors or run all 667 normative vectors. Use the pinned specifications and record the results by ID in [the report contract](./examples/report.contract.md). Review the applicable level requirements separately. Passing a selection alone cannot establish a level.

Use the TypeScript adapter or supply a report from another language. The upstream [Python checks](https://github.com/decentralized-identity/kya-os-mcp/tree/v1.29.2/conformance) cover selected paths and require the accompanying modules. For an independent implementation, record ambiguous requirements before consulting reference code.

## What a claim is (read this before submitting)

- The conformance program attests exactly the bytes it re-runs at your pinned commit.
  Your `claim.json` is the input to that re-run, not a badge.
- A subset run is always labeled a subset.
  `scripts/make-claim.mjs` refuses to stamp `scope: full` on a report that did not execute every pinned vector exactly once and pass all checks.
- The suite is fetched at a pinned ref and hash-verified.
  If the bytes drift, the fetch fails loudly instead of quietly testing against something else.

## The under-an-hour path

The hour budgets wiring an existing implementation to the vectors.
It does not budget building a KYA-OS implementation; if you do not have one yet, start with the [spec and reference implementation](https://github.com/decentralized-identity/kya-os-mcp).

### 0:00 - Clone and install

```bash
git clone <your fork or "Use this template" copy>
cd conformance-starter
npm install
```

Set `name`, `version`, and your repo URL in `package.json` to your implementation's.
`make-claim` refuses the template placeholder name on purpose.

### 0:05 - Fetch the pinned suite

```bash
npm run fetch-suite
```

The `@kya-os/mcp` npm tarball does not ship `conformance/` (its files allowlist is `dist`, `schemas`, and docs), so the suite is fetched from GitHub at the pinned ref `v1.29.2` into `suite/`:
the `ConformanceAdapter` contract (`types.ts`), the loader, runner, Core selection, and 24 vector files (667 vectors across 12 categories).
The script computes the vector-set hash with the exact published recipe and verifies it against the pinned expectation:

```text
vectorSetHash: sha256:2203c5d0cf559bde05084d8eefbcd7cc82ff0f8df09435318e2161084b7c2463
```

Compare that hash against the signed suite manifest for the release you pin.
To pin a newer release, update the ref, suite version, vector hash and harness file digests together in `scripts/pin.mjs`.

### 0:10 - Wire your implementation (pick a door)

**Door A - TypeScript adapter.**
Implement the ten required methods in [`src/adapter.ts`](./src/adapter.ts).
Wire your own primitives. See the pinned adapter contract for the report evidence some vectors require in addition to an accept or reject verdict.
Implemented methods must be fail-closed: return `{ outcome: 'fail' }` on any error, never throw.
Then:

```bash
npm run conformance -- --core  # 86 Core vectors, a subset of the full suite
npm run conformance   # typechecks, compiles, selects all 667 vectors, writes report.json
```

**Door B - bring your own harness, any language.**
Read `suite/vectors/*.json` directly (the file shape is documented at the bottom of the report contract), run each vector's `input` through your implementation, and emit `report.json` matching [examples/report.contract.md](./examples/report.contract.md) exactly.
`verify.py` in the upstream repo is the working precedent for this door.
Everything downstream (`npm run claim`, CI, submission) treats both doors identically.

### 0:50 - Generate the claim

```bash
npm run claim -- --subject https://your-org.example --level L2
```

Merges `report.json`, your package metadata, `git rev-parse HEAD`, and the verified suite hash into `claim.json`.
It refuses a failing or malformed report, a dirty working tree, `scope: full` without exact pinned vector coverage, and placeholder metadata.
Levels (`L1` core crypto, `L2` full session, `L3` full delegation) are defined in [CONFORMANCE.md](https://github.com/decentralized-identity/kya-os-mcp/blob/v1.29.2/CONFORMANCE.md); claim the level whose requirements you meet.

### 0:55 - Submit

Open a submission issue on [decentralized-identity/kya-os-mcp](https://github.com/decentralized-identity/kya-os-mcp/issues/new) titled `Conformance claim: <name> <version>` and attach `claim.json`.
The program re-runs your suite at `implementation.digest.gitCommit` and attests what it observes.

## The claim shape

```json
{
  "claim": "kya-os-conformance-claim@v1",
  "subject": "<https-url-or-did>",
  "implementation": {
    "name": "acme-kya",
    "version": "0.3.0",
    "repo": "https://github.com/acme/acme-kya",
    "digest": { "gitCommit": "<40-hex>" }
  },
  "level": "L1 | L2 | L3",
  "scope": "full | subset",
  "categories": ["..."],
  "suite": {
    "package": "@kya-os/mcp",
    "packageVersion": "1.29.2",
    "suiteVersion": "1.18.0",
    "vectorSetHash": "sha256:..."
  },
  "report": { "...": "the full report, embedded verbatim" },
  "ranAt": "ISO 8601"
}
```

The vector-set hash recipe, exactly:
per vector file, SHA-256 of the raw committed bytes; build the array of `[filename, hexdigest]` pairs sorted by filename; canonicalize that array with RFC 8785 JCS; SHA-256 the JCS bytes; prefix `sha256:`.

## The suite at v1.29.2

| category | vectors | adapter method |
| --- | --- | --- |
| `signed-proof` | 103 | `verifySignedProof` |
| `delegation-chain` | 31 | `verifyDelegationChain` |
| `status-list` | 57 | `verifyStatusList` |
| `did-key-resolution` | 3 | `resolveDidKey` |
| `did-web-resolution` | 3 | `resolveDidWeb` |
| `did-webvh-resolution` | 31 | `resolveDidWebvh` |
| `card-proof` | 12 | `verifyCardProof` |
| `entity-card` | 290 | `verifyEntityCard` |
| `audit-integrity` | 7 | `verifyAuditIntegrity` |
| `negotiation` | 8 | `evaluateNegotiation` |
| `agent-deployment` | 51 | `verifyAgentDeployment` (optional) |
| `workload-identity` | 71 | `verifyWorkloadIdentity` (optional) |

Without the optional methods the runner skips 122 checks. A clean run of the other 545 earns a subset claim. Zero executed checks can never support a claim.

Vectors carry fully-formed, pre-signed artifacts, so every vector reproduces against any implementation without re-signing, and `fail` vectors (tampered proofs, broken chains, revoked credentials) pass the suite only when you correctly reject them.

## CI

[.github/workflows/conformance.yml](./.github/workflows/conformance.yml) runs on push and manual dispatch: fetch and hash-verify the suite, typecheck, run the adapter, upload `report.json` and `claim.json` as artifacts, and print the claim summary in the job summary.
While `src/adapter.ts` still contains `NotImplementedError` stubs the conformance run is informational; once the stubs are gone (or the repo variable `REPORT_EXPECTED` is `true`) the run gates the job.
Set repo variables `CLAIM_SUBJECT` and `CLAIM_LEVEL` (optionally `CLAIM_SCOPE`) to have CI generate `claim.json`.

## Layout

```text
scripts/pin.mjs             release, version and trusted digests
scripts/fetch-suite.mjs     fetch + hash-verify the pinned suite (node builtins only)
scripts/coverage.mjs        check pinned vector IDs, metadata, verdicts and coverage
scripts/make-claim.mjs      report + git + suite manifest -> claim.json, with refusals
src/adapter.ts              your ConformanceAdapter (ten required methods)
src/run.ts                  fetched loader + runner -> report.json
suite/                      fetched at the pinned ref (gitignored, never vendored)
examples/report.contract.md the exact report.json contract for any-language harnesses
.github/workflows/          the CI described above
```

## License and contributions

MIT, KYA-OS contributors.
Contributions require a DCO sign-off (`git commit -s`); see [CONTRIBUTING.md](./CONTRIBUTING.md).
