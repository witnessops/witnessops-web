# Deployment boundary

Status: `PUBLIC_BOUNDARY_AND_EXECUTABLE_CLASSIFICATION`

This public repository contains the WitnessOps public website and authenticated app source. It is not a public operator handbook and this document is not deploy approval, production verification, cloud inventory, rollback approval, or server-administration authority.

## Publicly stated boundary

- A merge to `main` does **not** itself authorize or perform a production deployment.
- Production publication and deployment require a separate explicit operator action through protected, identity-bound release controls.
- Runtime artifacts are promoted by immutable identity rather than by treating a mutable tag as proof of what is live.
- Production state claims require release-specific deployment/runtime evidence; repository prose and green CI are not sufficient evidence.
- DNS, edge/proxy changes, credential changes, public exposure of additional application surfaces, and verification/signing trust changes are separate authority lanes.
- Host identity, cloud account identifiers, private network topology, Secret/key inventories, credential locations, rollback endpoints, operator commands, and detailed release procedures are intentionally kept outside the public product-documentation surface.

Detailed operator deployment authority and recovery procedures are maintained in restricted non-public custody.

## Tracked executable-path classification

This table is intentionally limited to authority classification. It does not publish host identity, cloud account details, Secret/key inventories, private topology, or operator commands.

| Tracked surface | Public authority classification |
| --- | --- |
| `.github/workflows/aws-release.yml` and `.github/workflows/aws-release-reusable.yml` | **Active routine website release/deployment source contract.** Use still requires an explicit authorized dispatch/approval path; merge alone does not run production deployment. The reusable workflow path participates in identity/trust constraints and must not be moved or renamed as incidental cleanup. |
| `deploy/aws/**` | **Active website deployment and shared image-validation source.** Contains reviewable AWS/OIDC/ECR/SSM/host-adapter source; source presence is not execution approval or evidence of live resource state. |
| [`deploy/app/`](../deploy/app/) | **Separate authenticated-app build/lifecycle and finalizer source.** Read the app README and selected app contracts. Do not treat the website release workflow or `pnpm release` as an app deployment path. Runtime grants, custody, migration compatibility, recovery and activation remain separately evidenced. |
| [`.github/workflows/app-validation.yml`](../.github/workflows/app-validation.yml) | **App acceptance and retained candidate artifacts, not production publication.** Builds an exact app OCI archive, scans/tests that candidate and checks its archive checksum before retention. A stored candidate or green check alone is not proof of provider acceptance or a running release. |
| [`.github/workflows/academy-release.yml`](../.github/workflows/academy-release.yml) | **Academy artifact preparation only.** Validates the exact event SHA and retains evidence. Pull requests produce `PR_VALIDATION_ONLY` source and `PR_RUNTIME_VALIDATION_ONLY` runtime metadata; only manual canonical-main preparation retains source archives as `SOURCE_PREPARED` and complete runtime archives as `RUNTIME_PACKAGED`. None establishes host binding or authorizes production activation. |
| `deploy/k8s/**` and retained `deploy/scripts/k3s-*` helpers | **Retained runtime/dev/recovery source.** Direct production invocation is not the routine production authority; distinguish read-only/dev/recovery behavior by the executable source and the non-public operator runbook. |
| `.github/workflows/release.yml` and `.github/workflows/build-image.yml` | **Artifact/build/repository-release surfaces, not routine production runtime deployment authority.** A successful artifact workflow does not prove `witnessops.com` changed. |
| legacy Compose/GHCR direct-deploy helpers and retired Azure deployment material | **Historical/retired for routine production.** Do not reactivate as a shortcut without a separately authorized reopening decision. |

## App candidate binding and host proxy source

| Tracked surface | Public authority classification |
| --- | --- |
| `deploy/app/host/witnessops-app-lifecycle` and `deploy/app/host/witnessops-app.service` | **Authenticated-app lifecycle source.** The helper compares a recorded approval with a recorded CI candidate and fails closed before container replacement when that comparison does not hold. A new image identity needs a new CI candidate and a new approval record. Source presence is not a host procedure or evidence of a live image. |
| `deploy/app/host/Caddyfile.app-witnessops` | **Source-only app proxy snippet.** It is not applied or reloaded by this repository. Edge changes stay a separate authority lane. |
| [`deploy/academy/`](../deploy/academy/) | **Academy source/runtime candidates, existing static helper and source-only exact-host Caddy block.** `release_candidate.py` retains its source-only contract; `runtime_candidate.py` separately packages the isolated production installation and migration review inputs. The preparation workflow invokes no host staging, activation, migration or proxy change. Existing host-only helper operations retain separate operator authority. |

## Academy source preparation and host acceptance

The Academy workflow binds preparation to `github.sha`; on pull-request events,
that is the test-merge SHA. Manual preparation requires the canonical repository,
main branch and exact main workflow reference, with no arbitrary source-SHA
input. Checkout identity, supply-chain admission and lockfile digest must agree.

`SOURCE_PREPARED` identifies source artifacts, not an installed runtime. An
isolated frozen dependency installation and import/asset checks do not establish
compatibility with a current production host, its services or its existing
operator contract. The retained source archive contains no installed dependency tree,
private key, live configuration or learner data. Its review-prerequisite hashes
do not establish migration or private-key acceptance.

The separate complete-runtime archive contains the frozen production dependency
installation and records `RUNTIME_PACKAGED` only for manual main preparation.
It is verified and smoke-tested after extraction. Its migration prerequisites
are separately bound review inputs, never startup actions. Neither archive
contains production configuration, private answers or learner data. Packaging
does not prove an installed host operator can safely activate or recover it.

Before activation, the [private preflight bindings](../deploy/academy/README.md#private-preflight-before-activation)
must identify the authenticated target, live components, current operator and
configuration order, schema/grants and explicit migration 006 review, private
answer-key readiness, complete proxy configuration and compatible backup/rollback.
Keep the actual identities and evidence in non-public custody. Preparing an
artifact does not supply production authority or an accepted recovery path.

## Distinguish validation, retained helpers and activation

Root `deploy:k3s:build`, `deploy:k3s:prod` and `deploy:k3s:both` point to
[`retired-production-deploy.mjs`](../deploy/scripts/retired-production-deploy.mjs),
which exits with an error. That does not classify every k3s helper or runtime
manifest as unused. Retained dev/status/recovery operations must be evaluated
individually; do not remove them or reactivate a production shortcut during docs
cleanup.

[`NODE22-BUILDER.md`](./NODE22-BUILDER.md) describes local source validation;
[`ALPINE-MESH.md`](./ALPINE-MESH.md) is a retained image-source reference.
Neither is a universal deployment recipe. Read current image pins, build steps
and identity checks from the selected executable source, rather than copying
historical command examples or assuming a shared base proves image equivalence.

This classification is source-derived. It neither claims all referenced paths
have been exercised nor establishes which image, providers or database schema
are running. No helper, workflow trust binding, image pin or runtime configuration
is changed by reconciling these documents.

Executable source may remain in this repository where required by CI, recovery, or identity-bound release trust. Its presence is not evidence that a particular workflow ran or that a particular release is live.

Retired deployment material is historical reference only and must not be reactivated without a separately authorized reopening lane.
