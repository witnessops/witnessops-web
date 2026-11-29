# Product foundation

Use root instructions. Keycloak is the accepted primary customer identity provider. A release must still select it explicitly after account migration and runtime acceptance. WorkOS AuthKit remains a migration and recovery bridge. Neither provider identity, account registration nor a matching email grants workspace membership. WitnessOps PostgreSQL owns membership and product data. Production authentication changes and deployment remain separately authorized.

Keep the public External Exposure endpoint and engine contracts unchanged. Reuse the internal runner and preserve the complete immutable source snapshot. No OFFSEC executor or arbitrary ports. Do not equate provider identity, workspace name or asset creation with verified company/hostname ownership.

Register API routes and auth handlers in `src/lib/api-contract.ts`; maintain route parity. Use centralized current workspace membership and scoped queries for resource access. RLS is explicitly deferred.

Run `pnpm health`, focused app browsers and `pnpm --filter @witnessops/app test:db` for auth/persistence changes. The latter uses only the isolated local TEST_DATABASE_URL. Never print or commit local configuration or credentials. Use the explicit migration command; do not migrate at app startup.
