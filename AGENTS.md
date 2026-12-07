# AGENTS.md

## Scope

This is the authoritative source repository for the WitnessOps public website,
authenticated product app, CLI and shared packages. These root instructions
apply repository-wide; also read subtree `AGENTS.md` files where present.
Source inclusion does not establish production enablement or acceptance.
Published remote: `https://github.com/witnessops/witnessops-web`
Default branch: `main`
Release authority: explicit operator action; merge alone is not deployment authority.

## Start each session

WitnessOps exists to make consequential AI and security work independently verifiable. Read the [README](README.md) for orientation, the [manifesto](MANIFESTO.md) for customer priorities and commercial direction, the [project charter](SOUL.md) for working principles, and the [architecture](ARCHITECTURE.md) for component owners and the evidence behind runtime claims. Then read the applicable subtree instructions and the contract that owns the change. Signed agreements govern customer terms. The [command contract](commands.md), adopted product decisions and [deployment boundary](docs/DEPLOYMENT_AUTHORITY.md) govern their respective subjects.

Confirm the checkout, branch, HEAD, staged, unstaged and untracked work before editing. Inspect relevant concurrent changes again before handoff. Preserve work in progress, including changes by other contributors. Resolve an overlap with its owner before replacing it.

Find the existing implementation and its consumers first. Define completion as an observable outcome for a buyer, operator, learner or workspace member. Keep the ordinary path simple. Preserve the evidence needed to reproduce a consequential result and its limits.

For material claims, distinguish **proposed** (under consideration), **authorized** (permission for a specific action), **attempted** (action started), **observed** (result seen), **tested** (scenario exercised), **verified** (named check supports the claim), **accepted** (owner decision), and **deployed** (release identified at its destination). Record unknowns explicitly. Never invent execution, tests, delegation, independent review or deployment.

Finish authorized work through the applicable checks. Obtain explicit authority for production changes, external communication, publication, spending and customer commitments. For a handoff, record the revision and diff, actual commands and results, evidence location, remaining gaps, recovery path for material changes and next owner decision. Keep sensitive evidence outside the public repository.

## Cloud agent quick start

Node 22 and pnpm 9.15.4 are preinstalled in the Cloud Agent image. `.nvmrc` is `22`. `packageManager` and `engines.pnpm` are `pnpm@9.15.4`. CI installs the same pnpm version and Node 22.

Targeted web tests run from `apps/witnessops-web`:

```bash
NODE_ENV=test TSX_TSCONFIG_PATH=tsconfig.test.json node --import ./scripts/register-server-only-test-stub.mjs --import tsx --test <file>
```

| Local command | CI job |
| --- | --- |
| `pnpm install --frozen-lockfile` | Frozen install step in each Node job |
| `pnpm health` | Authenticated app validation, "Full repository health (app, CLI, verifier, report, lint, types)" |
| `pnpm lint`, `pnpm typecheck` | Included in `pnpm health`; also run them before push |
| `pnpm --filter witnessops-web build` | Build witnessops-web image, and the build step in Homepage Hero UI Proof, PDF Pagination Gate, and Release witnessops-web |
| `pnpm --filter witnessops-web test`, `pnpm smoke:buyer-path:test` | Homepage Hero UI Proof, "Run commercial-truth regression tests" |
| `pnpm ui-proof:hero:ci`, `pnpm ui-proof:skill-conformance` | Homepage Hero UI Proof browser jobs |
| `pnpm test:pdf-pagination` | PDF Pagination Gate |
| `pnpm test:app-browser --project=chromium` or `--project=webkit` | Authenticated app validation, "App browser" |
| `pnpm morpheus:handoff:test` | Authenticated app validation, "Morpheus read-only handoff intake" |
| `pnpm --filter @witnessops/app test:db` and the `:live`, `:cli`, and `:server` variants | Authenticated app validation database steps |
| `pnpm proof:test`, `pnpm optimize:quick-check` | Proof and verify coverage inside `pnpm health`; quick-check is the local fail-closed subset |
| AWS phase 3 shell, node, and python checks named in `.github/workflows/aws-phase3-validate.yml` | Validate AWS Phase 3 source |
| Python validators under `tools/witnessops-security-validators` | WitnessOps Security Validators |
| Supply-chain admission script invoked by `.github/workflows/supply-chain-gate.yml` | WitnessOps Supply Chain Gate |

## Repository-wide rules

- Keep live package names on the `@witnessops/*` surface.
- Use the published remote as the operating source of truth for product source.
- Use `pnpm health` for the full local check.
- Use `pnpm release` as the frozen public-website release build entrypoint; promotion remains separately authorized. App-specific build and lifecycle source under `deploy/app/` is separate; do not assume the website command deploys the app.
- Prefer route-parity evidence over interpretation.
- Do not expose internal-only proof details through operator-facing surfaces.

## Commercial naming work

For offer names, descriptors, CTAs or catalogue identity changes, start with the
[commercial index](./docs/commercial/README.md) and the applicable offer record.
The [offer identity and naming policy](./docs/commercial/OFFER_IDENTITY_AND_NAMING_POLICY.md)
is **adopted**. Its [supporting research](./docs/commercial/OFFER_NAMING_RESEARCH_20260921.md)
remains informative. The policy does not override current offer contracts or grant
rename, billing, collection, migration or deployment authority; those actions keep
their existing approval and execution gates.

## Public receipt-only lane

- Treat `/verify` and `/api/verify` as first-class owned surfaces.
- Keep `packages/proof` limited to the receipt-only lane in this slice.
- Do not widen into canonical bundle verification or corpus work unless a separate lane explicitly authorizes it.
- Existing app import, storage and report-sharing paths do not widen public receipt-verifier inputs or confer new proof authority.

## Authenticated app and CLI boundaries

- `apps/witnessops-app/` owns the product's account/workspace, membership, saved-result, report-sharing and sandbox seat-billing implementation. Read its [README](./apps/witnessops-app/README.md) and [API contract](./apps/witnessops-app/src/lib/api-contract.ts) before changing these paths.
- Identity and session validation, current workspace membership, product entitlements and collection/CLI authorization are separate checks. Keycloak is the deployed primary product provider. Preserve the WorkOS recovery bridge and historical mappings. Consult the [architecture](ARCHITECTURE.md#authenticated-app-release-on-29-november-2026) for the dated owner acceptance and its limits. Preserve Owner/Contributor/Viewer restrictions and revocation behavior.
- Signup, joining a workspace and payment never authorize collection by themselves. Preserve existing historical admission/consent behavior; do not silently convert it into new billing terms.
- Preserve original source evidence, material unknowns and synthetic labels. Report sharing uses an explicit recipient projection and a fixed revision; it grants no workspace membership and must not expose unselected source data.
- The CLI source in `packages/wops-cli/` and the app's separately scoped server-check/finalization implementation are not the receipt-only verifier. Their presence does not authorize collection, signing, provider activation or deployment.
- Sandbox billing is not a live catalogue. Provider-backed Help, mail delivery and payments require their own configuration and acceptance; fixture tests do not establish them.

## Deployment boundary

- This public repository is product source, not a public operator handbook.
- A merge to `main` does not by itself authorize or perform production publication or deployment.
- Production mutation requires a separate explicit operator action and separately custodied deployment/runtime evidence.
- Do not add or restate host identity, cloud account identifiers, secret-object/key inventories, private network topology, rollback endpoints, workstation paths, or credential locations in public repo instructions.
- Do not treat repository prose as evidence that a particular release is live. Production state requires release-specific runtime evidence.
- DNS, edge/proxy changes, new API/app exposure, and security-product exposure require separate explicit lanes.
- Never place production receipt-signing private keys, customer secrets, cloud credentials, or private evidence bundles in this repository.
- Retired cloud/deployment material is historical reference only. Do not reactivate a retired path without a separately authorized reopening lane.
- Existing production workflow paths and trust bindings must not be renamed, moved, or semantically changed as part of documentation/public-surface cleanup.

## Public docs host contract

- Canonical English docs are under `https://witnessops.com/docs` and `/docs/*`.
- Legacy docs-host behavior must remain aligned with the separately maintained edge-routing contract; do not change DNS/TLS/redirect behavior in an unrelated docs patch.
- Polish docs remain under `/pl/docs`.
- Helpers: `apps/witnessops-web/src/lib/docs-host-routing.ts` (unit-tested). `getDocsUrl` returns apex `/docs` URLs.

## Root file hygiene

- Treat project-root files as authority surfaces. Do not delete or rename root files unless the PR names the target files and proves they are stale.
- A root-file deletion PR must include evidence that the file is unused, superseded, or duplicate: search references, command references, package-script references, and replacement location where applicable.
- Do not remove active root authority files such as repo instructions, command contracts, security policy, workspace/package contracts, or public README material as part of unrelated page work.
- Keep root cleanup separate from public copy, verifier semantics, receipt semantics, release, or deploy changes.

## Public proof-surface and sample artifact contract

- The AI Agent Action Proof Run sample page is a public proof-surface, not proof authority by itself.
- Keep sample artifact identity in `apps/witnessops-web/src/app/review/sample-cases/ai-agent-action-proof-run/sample-artifact-contract.ts`.
- Do not hard-code sample commits, manifest hashes, artifact digests, or sample URLs directly in the page when a contract field exists.
- Keep `artifact-links.test.ts` aligned with the sample artifact contract.
- Keep `scripts/smoke-buyer-path.ts` aligned with buyer-visible proof markers.
- Current web-side boundary: the fixed compromised-key specimen is mirrored as exact same-origin bytes. Its sample-specific browser/offline verifier checks the purpose-limited demo signer, evidence hashes, receipt references, authority, scope, and declared synthetic rotation transition.
- That verification does not establish a real provider action, real credential compromise, source-system truth, production signing-key custody, legal compliance, or whole-environment assurance. Keep `/verify` and `/api/verify` receipt-only.

## Codex Security review

Use [`docs/CODEX_SECURITY_THREAT_MODEL.md`](./docs/CODEX_SECURITY_THREAT_MODEL.md) as the seed context for Codex Security review.

Codex Security may identify findings and propose patches, but it does not authorize merge, deploy, public verification claims, release, or customer-impacting changes.

For security-sensitive changes, preserve these boundaries:

- `/verify` and `/api/verify` accept untrusted receipt input.
- Invalid, incomplete, ambiguous, or malformed receipt input must not be presented as verified.
- Receipt parsing, public result rendering, copy, smoke tests, and route parity must not overclaim what the verifier proved.
- The public receipt-verification surface does not issue, sign, mutate, backfill, or store receipts as part of normal verification. Do not apply this description to the app's separate authorized import/storage/finalization paths or use those paths to widen `/verify`.
- Do not add production secrets, customer data, signing keys, cloud credentials, or private evidence bundles to tests, examples, prompts, or fixtures.

## Optimization and language strategy

- Before proposing a new runtime (Go/Rust sidecar, WASM crypto, full rewrite), read [`docs/OPTIMIZATION-LANGUAGE.md`](./docs/OPTIMIZATION-LANGUAGE.md).
- Grok project skill: `.grok/skills/optimize-witnessops-web/SKILL.md` (`/optimize-witnessops-web`).
- Fast regression after proof/verify edits: `pnpm optimize:quick-check` (requires `pnpm install`). The command runs `.cursor/skills/optimize-witnessops-web/scripts/quick-check.sh`. A failing `proof:test` fails the command; its output is not discarded and there is no smaller fallback suite.
- Release-quality validation uses Node 22: see [`docs/NODE22-BUILDER.md`](./docs/NODE22-BUILDER.md) and use `pnpm health:node22` when the host is not already on Node 22.

## Validation

- `pnpm health` — full repository health gate on Node 22.
- route parity against the frozen baseline captured at slice start.
- buyer-path smoke when public buyer or proof-surface copy changes: `pnpm smoke:buyer-path:test`.
- App database and browser acceptance commands are documented in `apps/witnessops-app/README.md`; `pnpm health` does not replace these separate suites or hosted-provider acceptance.
- Deploy/runtime validation belongs to a separately authorized operator lane; do not infer it from local repository health.
