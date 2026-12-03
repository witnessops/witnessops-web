# Academy release preparation

This directory prepares source and complete runtime candidates for the Academy
public files, lesson server and MCP service. The [Academy preparation workflow](../../.github/workflows/academy-release.yml)
retains validation evidence for pull requests and additionally retains source
and runtime archives for manual main preparation; it has no host activation step. Merging
this source or running that workflow does not publish the Academy, change DNS,
issue a certificate, run a migration, edit live configuration or switch a
production release. See the [deployment boundary](../../docs/DEPLOYMENT_AUTHORITY.md).

## Exact source and candidate states

The workflow uses the full event `github.sha` and verifies that the checkout,
existing supply-chain admission and lockfile digest agree. For a pull-request
event, this is GitHub's test-merge commit, not the branch's head commit. Manual
preparation is restricted to the canonical repository's `refs/heads/main` and
the exact `academy-release.yml@refs/heads/main` workflow reference. There is no
arbitrary source-SHA input.

[`release_candidate.py`](./release_candidate.py) reads bounded, allowlisted Git
blobs at that exact commit, excluding working-tree changes. It creates
deterministic artifacts and can verify them by reconstructing the expected
bytes from the same commit and checking the supplied expected candidate digest.

| Preparation mode | Candidate state | Meaning |
| --- | --- | --- |
| Pull-request validation | `PR_VALIDATION_ONLY` | Candidate bytes belong to the event's test-merge revision. Only validation evidence is retained; no merged-release or production acceptance is established. |
| Manual main preparation | `SOURCE_PREPARED` | The exact event commit is in the locally fetched main history and its source artifacts are retained alongside validation evidence. Host binding remains `UNVERIFIED`; production apply is `NOT_IMPLEMENTED`. |

## Candidate contents and validation scope

The source helper creates five files. The workflow retains this complete set only for
manual main preparation:

- `academy-public.tar` and its per-file manifest, produced by reusing the
  existing [`static_release.py`](./static_release.py) bundle implementation
  unchanged;
- `academy-runtime-source.tar` and its per-file manifest, containing the
  allowlisted public assets, lesson-server and MCP source, MCP curriculum,
  package metadata, workspace definition and lockfile;
- `candidate.json`, recording source commit/tree, artifact sizes and SHA-256
  digests, lockfile identity, runtime toolchain and separate review-prerequisite
  source hashes.

Both modes retain the candidate metadata, package/verification results, isolated
runtime-check result and run identity as validation evidence. Evidence and source
artifact names include the exact SHA, run ID and attempt; retention is 30 days.

The runtime-source archive is **source-only**: it bundles no installed dependencies,
private answer key, production configuration, learner data, test fixtures or
teacher material. Migration and proxy prerequisites are identified for review;
packaging does not apply or accept them. The candidate records their acceptance
as `NOT_ESTABLISHED_BY_PACKAGING`.

The workflow performs an isolated frozen production-dependency installation
from the extracted candidate and runs [`runtime_source_smoke.mjs`](./runtime_source_smoke.mjs).
That check covers dependency imports, packaged JavaScript syntax, shared lesson
assets, evaluator/catalog alignment and the MCP view resource. It does not
start the production services, connect to the production database, load the
private answer key or exercise a learner session. The installed dependency tree
is not added to the retained source archive. These checks do not establish
compatibility with the current host or its existing release operator.

Candidate identity and a successful workflow are evidence of the stated source
checks, not a signature, deployment approval or production acceptance. The
existing [Academy integration workflow](../../.github/workflows/academy-e2e.yml)
and the separately authorized attended learner journey retain their own scopes.

## Complete runtime bundle

After the isolated installation passes, [`runtime_candidate.py`](./runtime_candidate.py)
creates a separate complete runtime artifact. The original source candidate and
its state keep their existing meaning. The runtime candidate binds the exact
source-candidate digest, source commit, lockfile, Node and pnpm identities,
platform and preparation provenance. Local packaging records `LOCAL_VALIDATION`;
it cannot substitute a local run for GitHub preparation evidence.

The runtime archive includes the production dependency closure and shared
Academy source/assets. It validates internal relative pnpm links, rejects
escaping links and unexpected installation contents, and verifies a per-file
manifest before extraction. Installation metadata is recorded by digest; local
store paths and generated package-manager shims are excluded. The workflow runs
the import/asset smoke check again from the final extracted bundle.

The separate prerequisite archive binds the exact migration runner, numbered
migrations and both MCP grant-reconciliation scripts. Those scripts are review
inputs; packaging and extraction never execute them. In particular, grant
reconciliation preserves the operator-selected `LOGIN`/`NOLOGIN` state of the
full learner MCP role. Runtime startup does not perform migrations.

| Preparation mode | Complete runtime state | Meaning |
| --- | --- | --- |
| Pull-request validation | `PR_RUNTIME_VALIDATION_ONLY` | A tested bundle of the exact PR event revision; no merged-release admission. |
| Manual main preparation | `RUNTIME_PACKAGED` | A complete runtime bundle associated with the exact main preparation; host acceptance remains unverified. |

Archive integrity does not authenticate a dependency publisher or establish
production compatibility. The existing supply-chain gate, frozen installation,
runtime checks and named host acceptance each retain their own scope. Neither
runtime state supplies deployment authority, private configuration, a private
answer key or a compatible recovery release.

## Existing static artifact and host operations

`static_release.py package` reads only the Git-tracked
`apps/witnessops-academy/public/` tree at an exact commit in the locally fetched
main history. It creates a deterministic tar archive and per-file manifest.
It rejects links, hidden or traversing paths, executable entries, unsupported
extensions and oversized files. The preview `dist/` directory and all teacher
material are outside the release source.

`verify` checks an archive and manifest against independently supplied SHA-256
digests and source commit. The host-only `stage` operation checks those same
identities before copying files to a new release directory. `activate` requires
an exact expected prior Academy reference and rechecks the staged files before
switching only that reference. It retains prior releases for rollback. The host
operations do not touch the website image, app workload, DNS, certificates or
Caddy service. These checks protect against malformed artifacts and ordinary
release drift; the manifest is not a signature or proof of GitHub CI approval.

The Caddy candidate serves the exact Academy hostname and combines the
authenticated lesson/auth/draft/logout allowlist with the static release fallback.
See [request-policy validation](../../apps/witnessops-academy-server/ROUTING-A4.md)
and the [unapplied custody/cutover plan](../../apps/witnessops-academy-server/CUTOVER-PLAN.md). Static files stay GET/HEAD, with a restrictive CSP and no-store
responses. `/mcp` and `/.well-known/oauth-protected-resource/mcp` are
reverse-proxied to the loopback MCP server at 127.0.0.1:18500. The origin-level
`/.well-known/oauth-protected-resource` path is not proxied: the resource
identifier is `/mcp`, so the metadata URL is the path-suffixed one. The static
root is a proposed deployment contract, not an observation of the live host.
The complete active Caddy config, service identity, permissions, capacity,
certificate storage and rollback state must be captured and checked through an
authorized read-only preflight. After a separate production GO, add the block
only to that captured config, validate the full candidate with the host's Caddy
binary, and verify the existing sites.
The static tool does not install or reload the block. DNS and TLS exposure remain
separate, explicitly authorized production actions.

The preparation workflow invokes neither `stage` nor `activate`, and does not
invoke a private runtime operator. Source presence does not establish that the
host accepts a candidate or that a historical operator remains compatible.

## Private preflight before activation

The following bindings remain outside the public artifact. Record their values
and evidence privately before proposing the exact production action.

| Binding | Required evidence |
| --- | --- |
| Authenticated target | The supported authenticated operator identity and exact authorized Academy target. |
| Live components | Current static, lesson-server and MCP release identities, service state and artifact references. |
| Existing operator | Current package/staging/activation contract, runtime service identity, effective configuration order and prior-state guards. |
| Schema and grants | Applied migration history, database ownership and relevant grants; explicit review of migration 006 and the migration runner's grant-reconciliation effects. |
| Private answer key | Intended real key, lesson version, runtime readability and semantic review of accepted/rejected forms; keep all answer content out of CI and public artifacts. |
| Full proxy | The complete active configuration, deployed validator and exact proposed route change, preserving other sites. |
| Recovery | Current backup integrity and coverage, retained restore evidence and exact compatible rollback references, preserving schema-2 drafts and submission/completion records. |

An additive schema does not prove that an older runtime can read new saved-work
formats. A source revert or static-reference switch is not a complete runtime
or data-recovery plan. Migration execution, private-key/configuration changes,
release activation, proxy changes and production acceptance require their
separately scoped operator authority. The workflow supplies none of it.

### Private lesson-key validation

[`verify_private_lesson_key.mjs`](./verify_private_lesson_key.mjs) requires an
explicit real key and a separate set of independently prepared semantic cases.
It fails when either input is absent. Both inputs must remain outside the
checkout with private file permissions. Each question and the closing check
need accepted and rejected cases, with every accepted key form covered. The
validator reuses the production matcher and reports bounded metadata without
printing answer content or private paths.

The source tests use artificial answers. They do not validate the intended real
key. A private validator pass establishes consistency with the supplied cases;
it does not establish that the cases are semantically correct, resolve historical
answer exposure, prove readability under a production service identity or accept
the lesson for release. Those outcomes need their own evidence.

## Source checks

The focused source check is `pnpm academy:test`; `pnpm health` also runs these
tests. With an installed Caddy binary, `caddy validate --config
deploy/academy/Caddyfile.academy --adapter caddyfile` validates the complete Academy
candidate without starting it. `ACADEMY_REQUIRE_CADDY=1 python3 -m unittest discover
-s deploy/academy -p 'test_proxy_candidate.py' -v` also checks actual requests
through a temporary loopback-only proxy with synthetic upstreams and TLS disabled.
Academy CI requires these checks with a SHA-256-pinned Caddy binary extracted only
into runner temp. Neither check validates an unseen full multi-site production
configuration or issues a public certificate.
