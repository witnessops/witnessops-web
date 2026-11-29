# WitnessOps product foundation

UX reference: `witnessops/witnessops-demo-ui` at `4887c0fc5f2ac6742de0f4c9e11cb11e8603ade4`. Keycloak is the production identity provider for the authenticated app. The app keeps an explicitly selected WorkOS AuthKit mode as a migration and recovery bridge. WitnessOps-owned PostgreSQL controls workspace access in both modes. Deployment state requires separate runtime evidence.

## Product identity and Academy

The product uses a dedicated confidential client in the Academy Keycloak realm. Academy has a different client and separate learner admission rules. The Founder selected Keycloak on 28 November 2026. The hosted owner migration completed on 29 November with the original internal UUID, identity mappings for both providers and existing memberships. The linking window is closed. WorkOS remains available for an explicitly authorized recovery. [Production owner acceptance](../../ARCHITECTURE.md#authenticated-app-release-on-29-november-2026)

## Local setup with the WorkOS bridge

Use Node 22 and pnpm 9.15.4 from the monorepo root:

1. Install with `pnpm install --frozen-lockfile`.
2. Copy the safe variable template in `.env.example` to **this app's** `.env.local`. Supply a WorkOS staging API key/client ID, a cryptographically random cookie password (at least 32 characters), and the database connections. Keep both local configuration files ignored and mode 0600. Do not paste values into logs, tests, screenshots, or commits.
3. Use the existing local PostgreSQL 17 service. Provide separate development and test databases and separate runtime, migration, and test credentials. The runtime role needs CONNECT, schema USAGE, table SELECT/INSERT/UPDATE/DELETE and sequence USAGE/SELECT. It must not own schema objects or have superuser/CREATEDB/CREATEROLE/BYPASSRLS. The migration role owns the application tables; arrange default runtime grants before migration. Neither development role should connect to the test database, nor the test role to development. The tenant-guard database tests create a disposable `NOLOGIN` role, `witnessops_app_runtime`, on the test cluster and grant it that DML shape only inside the temporary test schema. That role is not a development or production login.
4. Run `pnpm --filter @witnessops/app db:migrate`. This explicitly loads `.env.local` and uses **only DATABASE_MIGRATION_URL**. No migrations run on application startup. Ordered SQL files and their SHA-256 checksums are applied transactionally under a migration lock. Changed already-applied migrations fail. These additive migrations have no automatic destructive down command.
5. Run `pnpm dev` for the public app and, separately, `pnpm app:dev` for the product. The default origins are `http://127.0.0.1:3001` and `http://127.0.0.1:3020`.
6. Register the WorkOS staging callback `http://127.0.0.1:3020/callback`, initiate login `http://127.0.0.1:3020/login`, homepage and sign-out return `http://127.0.0.1:3020/`. Enable Google and Magic Auth (email one-time code) in the intended development identity environment. The two app entry links lead to the hosted method chooser; the app does not collect credentials or implement passwords. Do not change another application's shared provider settings inadvertently.
7. Create an account or sign in. By default, an invited account chooses Activate workspace access. The optional free-workspace admission below enables verified-account self-service. Paused accounts remain blocked. Then create a workspace and add a hostname. Adding it does not collect anything. Confirm authorization and choose Observe. Rerun after one minute. Logout/login and application restart preserve assets and runs.

## Free workspace lifecycle

`WITNESSOPS_FREE_WORKSPACE_LIMIT` explicitly enables self-service with a creator ceiling from 2 to 20; unset preserves invitation-only admission. The ceiling counts all workspaces created by the account, including archived ones. It is an environment safeguard, not a live commercial promise. Disabling it closes new creation for free accounts but preserves their current memberships.

Eligibility comes from the current authenticated provider's verified email, never a request-body flag. Account suspension, historical admission revocation and workspace membership revocation remain separate checks. Existing invited users still activate explicitly. Active invited admission retains its existing creation path when self-service is enabled or disabled; it does not acquire a free policy or the self-service creator ceiling. A fresh eligible account can create its own workspace without a card; this does not admit it to anyone else's workspace or authorize a check.

Migration `0014_free_workspaces.sql` adds a free-access marker and explicit `free-workspace-v1` workspace records. Number 0013 is reserved by the paused legacy admission proposal and is not a dependency. Workspace, Owner membership and free policy are written in one transaction under a user lock. Reusing a creation key returns the original workspace; changing its name with that key conflicts. New free workspaces cannot enroll in the historical contribution policy. Historical terms and consent rows are unchanged.

The initial free policy enforces 32 saved/running hostname checks and three Linux import sources per workspace, with the existing 20-asset and storage/collector safeguards. There is no trial, subscription, automatic conversion, monthly reset or automatic retention deletion. The approved self-service release uses a per-creator ceiling of three with these existing operational limits. Activation is explicit runtime configuration; source inclusion alone does not establish deployment. These are not paid entitlements or historical commercial terms.

The workspace picker remembers a per-account preference in browser storage and revalidates current membership on return. It is not an authorization token and does not synchronize across devices. Membership, fixed-revision sharing and opt-in sandbox billing are described below. Database tests exercise populated 0010/0012 upgrades, retries, rollback, concurrent ceilings, denial paths and unchanged historical data. Browser fixtures do not establish fresh hosted signup acceptance.

The additive migration preserves existing records, but an older application image does not admit newly created free-only accounts. Rolling back the image is therefore not a complete recovery for those users. Production-role grants and backup/restore recovery must be checked separately before activation; no destructive down migration is supplied.

## Early Access cohort

Early Access belongs to the internal user, separately from workspace membership. New identities have no cohort access. An operator can set `invited` or `paused`; an invited user explicitly activates. Active access never creates membership or upgrades Viewer to Owner. Paused access denies reads, writes and in-flight source completion; it does not delete previous evidence. WorkOS Organizations remain outside workspace authority.

Migration `0005_early_access.sql` is additive. If existing active members are present, the migration refuses to proceed without `--preserve-member USER_UUID`. Supply the explicitly accepted existing internal member to preserve, for example `pnpm --filter @witnessops/app db:migrate --preserve-member USER_UUID`. No UUID is inferred from a name, email or all members. New accounts remain unenrolled until the user explicitly starts Early Access; existing invited accounts retain their separate activation path. Empty test databases need no preservation argument. Already applied migration checksums remain frozen.

From the app directory, local operator commands are:

```sh
node scripts/early-access.mjs set USER_UUID invited
node scripts/early-access.mjs set USER_UUID paused
node scripts/early-access.mjs report
```

These use the local migration connection and reject non-loopback databases. They do not send email, create memberships or expose an admin HTTP route. Identify the internal user through the existing database identity mapping after they sign in; do not enroll by matching an email domain. The operator invitation command remains available for a specific internal user. No provider production configuration is created by this flow.

`/early-access` on the public site explains the account and invitation path. `Save this baseline` transfers no snapshot, source, email or hostname. With self-service enabled, the user creates an account or signs in, verifies email, creates their own workspace, then adds the hostname and authorizes a **fresh** saved observation. Joining someone else’s workspace requires its Owner’s invitation. Restricted environments retain the explicit invitation path. The public site's optional server variable `WITNESSOPS_EARLY_ACCESS_APP_URL` enables app and signup links to an approved app origin (root URL, HTTPS; loopback HTTP allowed locally). Development defaults to the existing local app. Configuring or publishing a live app origin remains a separate deployment action.

## Report exploration

Saved hostname and Linux reports show recorded outcome charts, then suggested
follow-up for incomplete evidence and findings. Suggestions are a reading aid,
separate from saved recommendations; they do not run checks or change evidence.
Inspecting a suggested item selects its recorded coverage or finding in the map.

The evidence map resolves exact artifact identities and supported source-section
references. Missing, unsupported and ambiguous references stay explicit. Linux
report reads include a separate member-only `evidenceArtifacts` projection of the
checked posture content after the existing source verification and classification
checks. The original report model, PDF output, saved source and recipient-sharing
projection are unchanged. Opening a graph node performs no new verification.

## Behavior events and feedback

`product_events` records only a fixed event name, internal user/workspace/asset/run IDs, an optional known check ID, server timestamp and event-contract version. No hostname, source evidence, URL, comment or arbitrary metadata is accepted. Workspace membership is rechecked for each event. Lifecycle events are server-owned; clients can report only the seven declared view/export/escalation actions. One event per user/object/check/action avoids re-render/reload inflation; it measures adoption, not total click counts. The bound is 250 distinct records per user/hour. Recording is best-effort and uses short transaction timeouts; failure cannot roll back an asset or successful run.

`pdf_export_requested` means the browser print action was requested. It cannot prove a file was saved. `comparison_viewed` is sent when the comparison enters the viewport. Neither is security evidence. The local `report` command returns aggregate access state, event/adopting-user and feedback-answer counts, without source data or free-text comments. Analysts can inspect bounded feedback directly using the administrative database connection; no customer endpoint exposes a cohort feed.

`product_feedback` stores at most one answer or dismissal per user/workspace/context: the first completed saved run, and a completed run with an earlier same-asset comparison. Feedback is optional, workspace-authorized (including Viewers), and separate from immutable snapshots. Only the user's own prompt-suppression state is readable through the app. The two prompts do not become a recurring survey. Comments allow at most 500 characters within the existing 1 KiB request bound; no secrets or confidential data should be submitted. Failed feedback never blocks evidence/report navigation; failed state loading suppresses prompts.

Automatic retention/deletion is not implemented for product data, events or feedback. Signing out does not delete them. Privacy copy states that boundary and directs data requests to the existing contact channel. There is no analytics vendor, scheduler or automatic public-result import. Sandbox billing is separately opt-in.

An explicit offline operator [workspace content removal candidate](./DATA_REMOVAL.md)
provides read-only preview and separately confirmed removal for bounded database-only
cases. It archives the workspace and preserves ordinary source immutability outside
the maintenance transaction. It is not automatic retention, full account erasure,
backup/provider deletion or evidence of hosted adoption. Unsupported custody,
delivery and contractual cases fail closed; read the scope before using it.

`WORKOS_COOKIE_DOMAIN` must remain unset. AuthKit owns sealed HttpOnly, SameSite=Lax cookies, PKCE/state checking, signature/subject validation and refresh. HTTPS callbacks use Secure; HTTP is admitted only for the local loopback origin. Callback and sign-out return origins come from server configuration, not request headers or user input. Sign-out is a Next server action with explicit same-origin admission. The app CSP permits that form's WorkOS logout destination; public web CSP is unchanged. The public site does not use the app session. Browser cookies have no port boundary, so local apps on the same loopback hostname receive the host cookie; use only trusted local services. Production requires the separate app hostname and a host-only cookie, without a parent-domain cookie.

## Keycloak primary sign-in

`WITNESSOPS_APP_AUTH_PROVIDER=keycloak` selects the primary path for the ordinary app. `workos` selects the temporary bridge. The separately bound AASR staging artifact refuses Keycloak mode. The product uses the Academy realm with a **dedicated confidential app client** and fixed `/auth/keycloak/callback` on the app origin. Register the callback and app-origin post-logout return with that client. It needs an audience mapper that puts its own client ID in access-token `aud`. Verified-email invitation, registration and free-access flows also need Keycloak protocol mappers to expose `email_verified`, `email` and, optionally, `name` in token introspection. Missing verified email stays null; it is never inferred from an account name or stored snapshot. The exact live provider settings and hosted behavior need release-specific acceptance.

With WorkOS selected, a separately enabled `WITNESSOPS_KEYCLOAK_LINK_ENABLED=1` shows a Settings action to link the current WorkOS account to its Keycloak identity. The POST starts a five-minute, database-backed, one-use state/nonce/PKCE ceremony. The callback rechecks the same WorkOS session and internal user before one transaction links `(provider, issuer, subject)`. Email equality never links accounts. Existing user UUIDs and workspace memberships are retained. Enable linking only after the Keycloak client and callback are ready. Turning the flag off closes both link start and completion.

In Keycloak mode, `/signup` uses the ordinary authorization endpoint with `prompt=create`. A verified email is required before WitnessOps creates an internal account. Registration creates only the user and Keycloak identity mapping. It creates no workspace, membership, Early Access state, free-workspace admission, billing state or collection authority. A user must separately accept an invitation or explicitly activate an eligible admission path. `/login` never creates an unlinked account. Existing linked accounts keep their original internal UUID and memberships.

The tenant integrity migration `0024_composite_tenant_keys.sql` precedes the identity migrations. Migrations `0025_keycloak_sessions.sql`, `0026_keycloak_preauth.sql` and `0027_keycloak_revocation_subjects.sql` are additive and must be applied with the explicit migration command. The session cookie contains a random token; its hash, account binding and encrypted OIDC tokens are stored in PostgreSQL. The app-specific AES-256-GCM keyring is read from `WITNESSOPS_KEYCLOAK_TOKEN_KEYRING_FILE`, a regular absolute-path file owned by the runtime user or root and mode 0400 or 0600. Keep it outside the repository and never reuse Academy keys. The tracked production lifecycle uses a fixed app-UID-owned host source and fixed read-only container target whenever Keycloak is primary or linking is enabled; it validates format and runtime readability before replacing the current container. Provisioning that private source remains a separate operator action. Session reads check current provider introspection, refresh with revision fencing, and return unavailable on provider uncertainty. The session has a twelve-hour absolute ceiling. Logout writes the shared revocation tombstone and clears the cookie before attempting a provider logout redirect. CLI parent-session checks also revalidate Keycloak state. The preauth table deletes expired attempts on new starts and caps pending attempts globally; perimeter rate controls and hosted load behavior remain separate acceptance items.

The variable names and placeholders are in `.env.example`. Source does not configure a real Keycloak client or keyring, apply a production migration, use credentials or perform a live cutover. The 29 November cutover used the existing migrated schema and closed the owner-link window. Verify any future release against its approved image, provider configuration, database and recovery evidence. Use a designated disposable identity for separate hosted admission and disablement checks. To return temporarily to the bridge, select the accepted WorkOS configuration while preserving identity mappings and additive tables. This source rejects Keycloak-parent CLI credentials in WorkOS mode. An older image may consult only revocation tombstones. Before any image downgrade, stop new Keycloak session and CLI issuance, durably revoke all affected Keycloak parent sessions, and prove that an outstanding Keycloak-parent CLI credential is denied by the exact rollback image. Verify backup recovery, schema compatibility and runtime grants before rollback. Do not drop migrations to revert the provider.

## Data and access

Provider/issuer/subject maps to an internal UUID; email is never an identity key. Existing product users acquire a Keycloak mapping through the explicit link ceremony above. New users can create an account through verified signup. WorkOS Organizations are not workspace authority. WitnessOps owns users, identity mappings, workspaces, memberships, assets and runs. The workspace creation transaction creates its Owner; a per-user creation key makes retries deterministic. A workspace name or slug is not proof of company identity.

Every resource operation resolves a provider-authenticated internal user, then rechecks active user/workspace/membership in the database. `WorkspaceStore` centralizes mandatory workspace predicates and membership locks. Owner and Contributor can add assets and run explicitly authorized observations. Viewer can read and export. Owners manage invitations and members; removing or demoting the last effective Owner is rejected. Membership revocation during collection prevents returning or preserving the source. Known resource identifiers do not establish access.

**RLS is deferred.** Current isolation is application authorization plus scoped SQL and relational constraints, including composite workspace foreign keys where those constraints are defined, not a database RLS claim. Tenant tests exercise this actual query/API layer using a separate test database. The tenant-guard suite connects as `witnessops_app_runtime`, a non-owner, non-superuser role with SELECT/INSERT/UPDATE/DELETE on the temporary test schema. That role is not the production runtime role, and the suite does not show production grants. Production multi-worker execution quotas, operational retention and abandoned-run recovery remain later hardening; this slice retains the existing process-local two-run concurrency, ten starts/minute and one start/hostname/minute limits. Workspace capacity is bounded to twenty assets and thirty-two retained/active runs. Capacity errors never delete old runs.

## Workspace membership candidate

Owners invite a verified email as Viewer (default), Contributor or Owner. Contributor can add assets, run authorized hostname work, import supported Linux results and explicitly request CLI server-check scope. Only Owners manage members and historical commercial consent. Existing plan and collection limits still apply.

Invitation links locate a record; they do not authorize access. Configured-provider sign-in returns only to a validated invitation path, preview makes no membership change, and Accept requires the matching current verified email. Local parts are exact; domains are normalized. Invites expire after seven days. Resend supersedes the old locator; delivery errors remain unknown until an explicit resend. Invitations reserve places, with ten occupied/reserved places as the staging ceiling and any lower historical seat limit retained. Issuance is bounded to ten per sender and workspace per hour across processes.

Joining creates only a workspace membership. It does not change account admission markers, enable workspace creation, start billing or issue CLI authority. Paused, disabled and historically revoked accounts remain blocked. Removal and role changes increment membership generation; old CLI credentials, pending grants and unfinished executions cannot regain access after rejoining. New CLI authorization is required.

Migration `0015_workspace_membership.sql` adds invitation records and authority-generation bindings without rewriting accepted terms or saved sources. The runtime role needs SELECT/INSERT/UPDATE on the new table in addition to existing grants; apply migration-owner default privileges before release. An older app image does not enforce these generation checks and is not a safe rollback after membership mutations. Stop membership writes and review compatibility before any rollback; do not drop the new schema to roll back.

Invitations set `WitnessOps <invitations@send.witnessops.com>` and reply-to `engage@mail.witnessops.com` explicitly; report/verification sender defaults are unchanged. Domain verification and approved staging provider configuration require separate confirmation.

Local invitation tests use the existing file adapter: set `WITNESSOPS_MAIL_PROVIDER=file` and an ignored, private `WITNESSOPS_MAIL_OUTPUT_DIR`. The UI distinguishes local file creation from provider acceptance. File output and mocked browser tests do not establish inbox delivery or hosted recipient acceptance. Configure a separately approved staging sender and complete the two-person WorkOS journey before treating this candidate as accepted.

## Execution and immutable source

The path remains authenticated Owner/Contributor → authorized workspace/asset → internal `runSnapshot()` → existing `validateExternalSnapshot()` → PostgreSQL. No app-to-app HTTP, public endpoint broadening, duplicate runner, OFFSEC executor, or arbitrary ports. The engine retains public-address safety, redirect/TLS bounds, deadlines and network budgets. Product mutations require a same-origin JSON body of at most 1 KiB and fixed keys; callers cannot inject transports or check options.

A run starts as running and transitions to completed only with the complete validated `ExternalSnapshotV1`, completion time and SHA-256 digest. Failed execution records failed without a manufactured source. Both the query layer and a PostgreSQL trigger prevent updating/deleting completed sources. Reruns append new IDs. Observations and reports project the preserved snapshot; no separate observation table duplicates it.

Digest contract: recursively sort JSON object keys by UTF-16 code units; preserve array order; use JSON string/finite-number encoding without whitespace; hash the resulting **UTF-8 bytes using SHA-256**, lowercase hex. JSONB may reorder keys internally; reads canonicalize again and check correspondence. JSON downloads use those same canonical bytes. Every source field is retained. This is not signing, source-system authentication or tamper-proof storage.

“Clear” applies only to an individual expected observation, never overall security. CHECK_ERROR remains Undetermined, with its raw status in provenance. DMARC and HSTS retain the production contracts. Environment changes compare collected observations under unchanged methods; new/removed checks and method/profile changes are Coverage. Collection uncertainty is not a security finding. Old runs stay unchanged.

## Validation

```sh
pnpm app:test
pnpm --filter @witnessops/app test:db
pnpm --filter @witnessops/app test:db:live
pnpm --filter @witnessops/app test:db:cli
pnpm --filter @witnessops/app test:db:server
pnpm test:app-browser
pnpm app:build
pnpm --filter @witnessops/app lint
pnpm --filter @witnessops/app typecheck
pnpm health
```

`test:db` requires only **TEST_DATABASE_URL** in `.env.test.local`. It refuses a non-loopback target or a database name not ending `_test`, creates a unique disposable schema, applies real migrations, and drops only that schema afterward. It never falls back to DATABASE_URL. It covers identity, atomic workspace creation, persisted sources, known A/B resource IDs, Viewer denial and revocation through the runtime authorization path. A new pool lifecycle confirms durable reads. These are deterministic replay tests; no public network collection occurs.

`test:db:live`, `test:db:cli` and `test:db:server` are additional explicit database/server-check acceptance scripts declared in `apps/witnessops-app/package.json:14-16`; they have their own prerequisites, so read each script before running it (this edit did not run them).

`pnpm health` remains the repository's build/lint/type/unit gate and includes the ordinary app tests. Database integration and Chromium/WebKit browser tests are **separate explicit acceptance commands** because they require local PostgreSQL/browser prerequisites. Browser UI tests use deterministic route fixtures; real HTTP negative tests reject absent/forged sessions and malformed callbacks. They do not substitute for hosted WorkOS or Keycloak link/login/logout acceptance. No formatter is configured; use ESLint and `git diff --check`.

## Deferred and production prerequisites

No live billing, schedules, Public Services/IP/ports, OFFSEC, enterprise SSO/SCIM, advanced RBAC or notifications. Workspace invitations send mail, and named-recipient report email exists as an optional path that is off unless explicitly enabled (see Mail below). Saved-run PDFs reuse the shared buyer-report pipeline. Edit checks explains the fixed ten-check method.

Status of `app.witnessops.com`: `docs/EARLY_ACCESS_LAUNCH.md:3-27` records DNS/TLS/public routing and boot enablement as accepted on 2026-09-11, without external user admission, and lines 208-232 record private production browser acceptance (these are repository records, not live verification). Still requiring separate authorization or evidence that this repository does not record: external user/cohort admission; runtime/image publication and deployment (`.github/workflows/app-validation.yml` retains a candidate only); runtime-secret custody; PostgreSQL scheduled backups/recovery/retention and migration grants; production session/operational limits and multi-worker execution admission. RLS is a later hardening layer. Public release commands still target witnessops-web; this slice does not deploy either application.

## Fixed-revision report sharing

Owners can preview and explicitly publish a completed hostname or Linux report. Contributors can preview; Viewers retain ordinary read/export access. Publication fixes the recipient projection and its SHA-256 digest in an additive `report_shares` record. The digest identifies bytes, not the truth of findings. The preview shows the exact content, audience and expiry before confirmation. Previews expire for publication after one hour; links expire seven days after preview creation. Repeated publication of the same preview is idempotent.

The recipient projection omits raw attachments, detailed source observations, member emails, internal resource identifiers and comparison history. It preserves material unknowns, method limitations and existing synthetic labels. Owners must inspect the preview for sensitive narrative content before publishing. There is no source-download endpoint on this surface.

Links use `/s#<secret>`: the fragment stays in the link so refresh and browser copying work, but is sent to the server only in the body of a same-origin POST to `/api/shared-report`. Tokens are random 256-bit values stored only as hashes. The public endpoint checks current publication, expiry and workspace state on every request. It exposes neither private workspace APIs nor membership. Pages and responses are no-store/noindex/no-referrer; the recipient page does not mount AuthKit or analytics. Revocation denies subsequent requests immediately; the open page rechecks periodically and when returning to it. Previously seen or downloaded content cannot be recalled. Losing a copied link requires publishing a new revision; tokens cannot be recovered from the database.

Before customer activation: apply migration 0016 with appropriate runtime table privileges, confirm recovery procedures and deployed proxy/cache/body-log exclusions, and complete the authenticated Owner → separate-browser recipient → revoke journey in staging. Route-fixture browser tests and isolated database tests do not establish hosted acceptance. Creating and copying a share link needs no mail configuration. Optional emailed report delivery requires `WITNESSOPS_REPORT_EMAIL_ENABLED=1` and `WITNESSOPS_REPORT_EMAIL_TRACKING_DISABLED=1` (`src/lib/share-server.ts:97`) plus mail-provider configuration (`WITNESSOPS_MAIL_PROVIDER` in `apps/witnessops-web/src/lib/server/send-verification-email.ts:48-56`). Workspace invitations always attempt to send mail (`src/lib/db/members.ts:76`).

Share retention is bounded per workspace to 128 records and 16 MiB, in addition to the creation-rate limit. New previews opportunistically remove unpublished previews older than one hour and links expired/revoked for more than 30 days. Active links are not removed by cleanup; all retained published links remain in the revoke list.

## App Help

The top-right Help panel reuses the documentation-answer runtime and conversation scrolling. Only the explicit question and an allowlisted generic page category reach the provider; no workspace/report/member payload, browser route identifier, transcript history or public-widget analytics is attached. Questions are independent. Conversation state is memory-only and resets on workspace/page-category change. The panel offers documentation and an unfilled human-contact email draft even when AI guidance is unavailable. No operational action tools exist on this endpoint.

Provider calls require the separate `WITNESSOPS_APP_HELP_ENABLED=1` gate as well as the existing approved documentation-assistant configuration. Nothing enables or copies provider credentials automatically. Before enabling hosted guidance, validate the documentation corpus against the current signup, membership, Share and sandbox-only billing behavior; earlier invitation-gated or commercial guidance must not be treated as current. Route-fixture tests do not establish actual provider/corpus acceptance. Rate limiting is per authenticated identity, instance-local and best effort, reusing the existing limiter.
## Sandbox workspace billing

Billing is opt-in with `WITNESSOPS_BILLING_SANDBOX=1`; this implementation rejects live Stripe keys and live events. Signup remains cardless and does not create a Stripe customer. Checkout creates one customer for the selected workspace only when its current Owner explicitly chooses a configured plan. No illustrative public catalogue amount is hard-coded.

Configure `STRIPE_SECRET_KEY` (test/restricted-test key), `STRIPE_WEBHOOK_SECRET`, `STRIPE_PORTAL_CONFIGURATION`, and `WITNESSOPS_BILLING_PLANS` through the approved sandbox environment. The plans value is a JSON array of `{key,name,priceId,currency,amount,interval,seats}`: stable internal key, display name, exact sandbox recurring Price ID, `eur`/`usd`/`gbp`, positive integer minor-unit amount, `month`/`year`, and 2–100 included seats. Prices must be active, licensed, per-unit, quantity one and exactly match amount/currency/interval. This configuration is a sandbox test contract, not approval of a live commercial offer or tax setup.

With sandbox billing enabled, non-historical workspaces have one free seat. A current paid entitlement or explicit complimentary grant increases seats. Pending invitations reserve seats. A downgrade keeps members, workspace access and evidence; new invitations/acceptances exceeding the current allowance fail. Comparison, Share, Linux import and report/export remain available on both free and paid workspaces. Existing operational check/source/storage limits and collection/CLI authorization remain unchanged. Historical accepted terms are not rewritten and historical-plan workspaces cannot start subscription Checkout in this slice.

The hosted Customer Portal configuration must be active and in test mode. If plan changes are enabled, permit only price changes to the exact configured Price IDs; quantity changes are rejected. Returning from Checkout grants nothing. A signed webhook or explicit Owner refresh fetches current subscriptions and the paid invoice from Stripe, checks workspace/customer/price/quantity binding, and records a bounded paid-through entitlement. Trialing, incomplete, past-due, unpaid, paused, unknown/multiple subscriptions and unrecognized invoice/price combinations grant no paid seats. Scheduled cancellation preserves paid seats through the paid period; final cancellation removes only the additional seat allowance. There is no automatic deletion or member removal.

The dedicated `/api/billing/webhook` route verifies the exact raw-body signature and timestamp, rejects live events, serializes reconciliation by workspace, and records processed event IDs transactionally. Retries and older event payloads fetch current provider state rather than replaying an earlier access decision. Stripe failures roll back processing so events can be retried. Subscribe to subscription lifecycle, invoice paid/payment-failure/action-required/updated, and Checkout completed/async-payment events listed in the handler. Private workspace endpoints keep their normal session, origin and membership checks.

Checkout intent/idempotency keys are committed before provider calls. Unknown provider outcomes retain the same key; after 23 hours an unresolved intent requires operator/provider reconciliation rather than creating another subscription blindly. A finished/expired Checkout can be cleared and retried. Already-existing subscriptions use the Portal, not a second Checkout. Keep keys and provider bodies out of logs. Cancellation/refund/dispute commercial rules and real payment acceptance remain activation work; this sandbox slice does not activate tax, live charges or production billing.

Billing operations use a two-minute database lease with fenced writes. Stripe calls hold neither membership locks nor pool clients. Concurrent billing requests receive a retryable conflict; expired operations cannot overwrite a newer reconciliation.

Complimentary access is a separate workspace record with seats, expiry, operator reference and reason. There is no customer-facing grant endpoint. The explicit sandbox-only operator command is `node scripts/complimentary-access.mjs <workspace-uuid> <seats> <expiry-ISO> <operator-reference> <reason>` using the approved environment; a past expiry revokes the grant. Effective seats use the larger active paid or complimentary allowance; a grant never reduces paid capacity. It neither fabricates a Stripe subscription nor authorizes collection. Do not run it against production under this implementation task.

Before activation: configure actual sandbox prices/Portal/webhook, apply migrations 0017–0018 and runtime grants, complete real Checkout/payment/Portal/webhook and two-person seat acceptance, and rehearse reconciliation/recovery. Tests with a deterministic Stripe gateway establish application behavior, not a successfully exercised Stripe sandbox account. Live billing requires separate commercial/tax decisions, configuration and authorization.

### Named reporting hosts (opt-in)

Migration `0021` reserves one public routing name per fixed share revision, with a generated fallback. Retired names remain tombstoned and cannot be reassigned. Report names are not secrets: avoid confidential names. Existing `/s#<secret>` links continue to work. Changing a name requires a new preview/revision.

`WITNESSOPS_REPORT_HOST_SUFFIX` enables a configured reporting-host family (for example `proof.example.test` in fixtures). Leave it unset until that environment's routing and TLS are ready. Links and reviewed email drafts then use `https://<name>.<suffix>/#<secret>`. The secret, optional password, expiry and revocation remain required; a name alone reveals no report content. Reporting hosts expose only the recipient shell and read/unlock endpoint, not customer authentication or workspace routes. Customer signup links return to the configured app origin.

Direct requests must retain their exact HTTPS origin. A separately enabled `WITNESSOPS_REPORT_PROXY_MODE=caddy-loopback-v1` accepts the existing standalone listener URL shape only with exact Host and overwritten forwarding metadata for the configured reporting family; it does not change customer-app proxy admission. Before activation, validate wildcard TLS/routing, the restricted runtime's new-table grants, cache/log/referrer behavior, and host-only customer cookies across actual sibling hosts. The local browser routing simulation does not establish these deployment properties. No DNS or TLS is provisioned by this source change.


### Durable capture admission

Migration 0022 adds capture reservations to existing server executions. Stop all older app writers before applying it; mixed versions and rollback to pre-0022 upload code are unsupported. Every existing execution is conservatively charged the historical maximum capture size (25 MiB), even if database capture bytes are absent: rejected or interrupted filesystem writes may already exist. This backfill does not delete, inspect or rewrite evidence. Existing over-limit workspaces can reopen accepted results and retry already reserved captures, but cannot allocate additional capacity. Reconcile unattributed/operator-created custody separately before activation; the migration covers execution-owned captures, not arbitrary external files.

Rollback warning for migrations 0020 and 0023 (the 0022 warning above does not cover them). Migration 0020 adds share-password columns (`scrypt-v1` hash, attempt counter, window) to `report_share_access` and a `report_share_unlocks` table (`db/migrations/0020_share_passwords.sql`; the unlock session cap is 32 per share, `src/lib/db/share-passwords.ts:50`). App source before that migration contains no reference to `password_hash`, so an image older than 0020 has no password-check code; do not run one against a database that holds password-protected shares. Migration 0023 adds a `retired` execution state with `retired_at`/`retired_by_user_id`, replaces two constraints on `server_check_executions` and replaces the `preserve_server_execution` trigger function (`db/migrations/0023_retired_server_check_executions.sql`); app source before 0023 does not reference `retired`, so an older image does not know that state. Treat rollback below 0020 or 0023 as unsupported without a separately reviewed compatibility check, as with 0022.

Every plan uses the same operational maximum of 32 retained executions and 200 MiB of reserved capture input per workspace. Source/seat allowances remain separate. An upload's digest and byte reservation commit before custody persistence, and current CLI authority is rechecked before validation. Rejected/partial writes and reservations with no file remain charged. No automatic expiry, deletion or refund exists; releasing capacity requires a separately reviewed reconciliation that proves bytes absent and old writers stopped. Registry, signatures and generated Proofpacks are additional retained files, bounded by execution admission rather than the capture-input byte total. Host filesystem containment remains a deployment requirement. Successful retry does not overwrite capture bytes or repeat signing.


## Synthetic AASR fixture and isolated staging profile

`/aasr-fixture` is an Agent Action Security Review engagement for one pinned
synthetic `crm.contact.update` action. In a standard development build,
`WITNESSOPS_AASR_FIXTURE=1` enables the page and `/api/aasr-fixture`. Standard
production builds always return 404, including when runtime flags are set.
The feature adds no public navigation, database schema, collection adapter,
recipient link or send action.

An explicitly compiled `WITNESSOPS_BUILD_PROFILE=aasr-staging` artifact is the
separate staging exception. Its reviewed HTTPS origin, WorkOS test client and
database target digest are bound at build time through
`WITNESSOPS_STAGING_BUILD_ORIGIN`, `WITNESSOPS_STAGING_BUILD_WORKOS_CLIENT_ID`
and `WITNESSOPS_STAGING_BUILD_DATABASE_SHA256`. The callback must match that
origin. Runtime variables cannot convert a standard artifact into staging.
Staging still runs an optimized build with `NODE_ENV=production`; runtime
configuration must match the compiled bindings, explicitly select staging and
the fixture, use the staging proxy mode and contain only the admitted test
authentication and dedicated staging database configuration. Unrelated provider
credentials and product feature flags are refused. No migration runs at startup.

The staging root uses native sign-in. A signed-in tester remains on an
access-pending page until the reviewed assignment and current membership pass
server checks; an assigned tester proceeds to the fixture. Sign-out uses the
existing native server action and durable session revocation. Use separate
browser profiles for Owner and reviewer. The outer staging access gate is not
user identity or role authority, and native sign-out does not clear the browser's
credentials for that separate gate. Staging admits only the entry, native login
and callback, fixture page/API, required static assets and native sign-out action;
unrelated product routes are refused.

The API uses the existing AuthKit identity, account/session revocation and
current PostgreSQL workspace membership checks. Its fixed synthetic workspace
selector grants no access. An independently assigned reviewer must be a current
Contributor at the assigned membership generation; an Owner does not acquire
reviewer authority. There is no client-side actor selector. The development
assignment identifiers are test fixtures, not a procedure for admitting real
accounts. Hosted staging instead requires an operator-reviewed
`witnessops.aasr-staging-assignment.v1` file identified by
`WITNESSOPS_AASR_STAGING_ASSIGNMENT_FILE`. It binds the reviewed environment,
distinct native user IDs and subjects, and each current membership generation.
Missing, malformed, mismatched or stale assignments grant no fixture access.
Native identity resolution can precede assignment, so sign-in remains available
while access is pending. Never run the browser harness's fictional identity
seeding helper against a hosted staging database. The separate
[staging assignment operator contract](AASR_STAGING_ASSIGNMENT.md) describes
reviewed native IDs, current generations, dry-run/apply and rollback evidence.

The server retains the original source bytes separately from canonical and
claimed digests. Scope, evidence, accepted report and recipient projection are
bound to ordered transitions, revisions and a server-held integrity anchor.
The report remains `PARTIAL_EVIDENCE`: source authenticity, evidence truth and
runtime approval enforcement remain UNKNOWN. Customer report acceptance precedes
recipient preparation, and the final state says `DELIVERY SIMULATED`. There are
zero external actions. In-memory engagement state survives a browser refresh
only while that process remains alive; restarting it loses that state.

The browser harness under `tests/aasr-fixture/` renders the actual component and
uses real HTTP requests against the native service with a disposable database.
Its fixed server-injected test identities do not exercise hosted WorkOS login
and are never part of the app runtime. After preparing the isolated test database,
run `pnpm exec playwright test --config tests/aasr-fixture/playwright.config.ts`
from the repository root. The existing 16 cases cover Chromium and WebKit at
desktop and mobile sizes; app-validation CI runs this dedicated matrix alongside
the unchanged regular app browser suite. The latter separately checks the
default-off page/API refusal. Entry rendering tests cover signed-out and pending
states; these are presentation checks, not hosted sign-in proof. App unit,
database, route-parity and full repository health gates remain required.
Fixture success does not establish deployment, hosted WorkOS acceptance or a
customer-ready AASR service. Deployment and real two-identity staging acceptance
require their own authorized environment and review.
