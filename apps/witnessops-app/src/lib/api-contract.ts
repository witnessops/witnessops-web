import type { HttpMethod } from "../../../witnessops-web/src/lib/server/api-contract";
/** Product endpoints plus one narrowly token-authorized recipient endpoint. The configured identity provider authenticates; the database
 * owns active workspace membership. These are separate from the public API. */
export const DECLARED_APP_ENDPOINTS: ReadonlyArray<{ path: string; methods: readonly HttpMethod[]; summary: string }> = [
  { path: "/api/aasr-fixture", methods: ["GET", "POST"], summary: "Synthetic AASR workflow for local development or an explicitly compiled staging profile; native membership and independent assignment required; disabled in standard production builds" },
  { path: "/api/help", methods: ["POST"], summary: "Authenticated documentation-only guidance with generic page context" },
  { path: "/api/billing", methods: ["GET", "POST"], summary: "Workspace billing status and Owner-only sandbox Checkout/Portal" },
  { path: "/api/billing/webhook", methods: ["POST"], summary: "Raw-body Stripe-signed sandbox subscription reconciliation" },
  { path: "/api/shares", methods: ["POST"], summary: "Authenticated report preview and Owner publication/revocation" },
  { path: "/api/shared-report", methods: ["POST"], summary: "Recipient read/unlock of a fixed report; live token, optional password session and named-host binding" },
  { path: "/api/members", methods: ["GET", "POST"], summary: "Current member roster and Owner-only invitations and role management" },
  { path: "/api/invitations", methods: ["GET", "POST"], summary: "Verified-recipient preview and explicit membership acceptance" },
  { path: "/api/cli/server-checks", methods: ["GET", "POST"], summary: "Scoped Owner/Contributor execution authority and reconciliation; local capture only" },
  { path: "/api/cli/server-check-retirement", methods: ["GET", "POST"], summary: "Read-only status and explicit terminal retirement of an unused authorized execution" },
  { path: "/api/cli/server-check-capture", methods: ["POST"], summary: "Bounded immutable capture upload tied to an authorized execution" },
  { path: "/api/cli/login", methods: ["POST"], summary: "Create bounded app-mediated CLI login; no identity or product access granted" },
  { path: "/api/cli/poll", methods: ["POST"], summary: "One-time CLI credential redemption using a secret device credential" },
  { path: "/api/cli/authorize", methods: ["GET", "POST"], summary: "Web-authenticated explicit CLI session authorization for a current workspace" },
  { path: "/api/cli/session", methods: ["GET", "POST"], summary: "Dedicated CLI session status or revocation; no product execution" },
  { path: "/api/early-access", methods: ["GET", "POST"], summary: "Read own access state; an invited identity may explicitly activate." },
  { path: "/api/events", methods: ["POST"], summary: "Record a bounded product event for an authorized saved run; never evidence or hostname metadata" },
  { path: "/api/feedback", methods: ["GET", "POST"], summary: "Read own feedback suppression state or submit one answer/dismissal in an authorized workspace" },
  { path: "/api/workspace", methods: ["GET", "POST"], summary: "Read authorized workspace data or atomically create a workspace and Owner membership" },
  { path: "/api/assets", methods: ["GET", "POST"], summary: "Read a known asset in the authorized workspace; Capability-authorized bounded hostname creation" },
  { path: "/api/linux-checks", methods: ["GET", "POST"], summary: "Capability-authorized Local Audit import; member-scoped reverified report and original source downloads" },
  { path: "/api/runs", methods: ["GET", "POST"], summary: "Read a known immutable run in the authorized workspace; Capability-authorized hostname execution" },
];
export const DECLARED_APP_AUTH_ROUTES = [
  { path: "/account/link-keycloak", methods: ["POST"], summary: "Explicitly link a Keycloak identity to the active WorkOS account through a one-use OIDC ceremony" },
  { path: "/auth/keycloak/callback", methods: ["GET"], summary: "One-use state and PKCE validated Keycloak callback for login, explicit signup or account linking" },
  { path: "/cli/login", methods: ["GET"], summary: "Configured identity-provider login with fixed CLI confirmation return path" },
  { path: "/login", methods: ["GET"], summary: "Begin configured identity-provider sign-in with a fixed or validated invitation return target" },
  { path: "/signup", methods: ["GET"], summary: "Begin configured-provider signup with a fixed or validated invitation return target; account creation grants no workspace access" },
  { path: "/callback", methods: ["GET"], summary: "WorkOS PKCE/state-validated authorization callback" },
] as const;

/** Framework-managed, same-origin POST server action; no independent API route. */
export const DECLARED_APP_ACTIONS = [{ name: "logout", summary: "Durable session revocation and configured identity-provider logout" }] as const;
