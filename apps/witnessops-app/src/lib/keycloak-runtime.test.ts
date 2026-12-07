import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import type { PoolClient } from "pg";
import { clearKeycloakLogoutCookies } from "./keycloak-preauth";
import { keycloakSessionRuntime } from "./keycloak-runtime";

const issuer = "http://127.0.0.1:1/realms/logout-test";
const origin = "http://127.0.0.1:3020";
const subject = "7a8b9c0d-1234-4567-89ab-1234567890ab";
const userId = "0a1b2c3d-4567-489a-bcde-1234567890ab";
const tokens = { id_token: "id.synthetic", access_token: "access.synthetic", refresh_token: "refresh.synthetic" };

test("local logout revokes and clears cookies while OIDC discovery is unavailable", async () => {
  const directory = mkdtempSync(join(tmpdir(), "wops-keycloak-runtime-"));
  const keyring = join(directory, "keyring.json");
  writeFileSync(keyring, JSON.stringify({ active: "one", keys: {
    one: randomBytes(32).toString("base64"),
  } }), { mode: 0o600 });
  const names = ["WITNESSOPS_APP_AUTH_PROVIDER", "WITNESSOPS_KEYCLOAK_ISSUER",
    "WITNESSOPS_KEYCLOAK_CLIENT_ID", "WITNESSOPS_KEYCLOAK_CLIENT_SECRET",
    "WITNESSOPS_KEYCLOAK_CALLBACK_URL", "WITNESSOPS_KEYCLOAK_TOKEN_KEYRING_FILE"] as const;
  const previous = new Map(names.map(name => [name, process.env[name]]));
  const originalFetch = globalThis.fetch;
  let discoveryRequests = 0, tombstoned = false;
  let row: Record<string, unknown> | null = null;
  const client = { query: async (statement: string, values: unknown[] = []) => {
    if (statement.startsWith("INSERT INTO keycloak_sessions")) {
      row = { token_hash: values[0], session_id: `session_${values[0]}`, issuer: values[1],
        subject: values[2], user_id: values[3], tokens_ciphertext: values[4], revision: 1,
        expires_at: values[6] };
      return { rows: [{ token_hash: values[0] }], rowCount: 1 };
    }
    if (statement.startsWith("SELECT issuer,session_id")) {
      return { rows: row ? [{ issuer: row.issuer, session_id: row.session_id }] : [], rowCount: row ? 1 : 0 };
    }
    if (statement.startsWith("SELECT pg_advisory_xact_lock")) return { rows: [], rowCount: 1 };
    if (statement.startsWith("SELECT token_hash,session_id")) {
      return { rows: row && !tombstoned ? [row] : [], rowCount: row && !tombstoned ? 1 : 0 };
    }
    if (statement.startsWith("INSERT INTO revoked_sessions")) return { rows: [], rowCount: 1 };
    if (statement.startsWith("UPDATE keycloak_sessions")) {
      tombstoned = true;
      return { rows: [], rowCount: 1 };
    }
    throw new Error(`Unexpected SQL in logout regression: ${statement}`);
  } } as unknown as PoolClient;

  try {
    Object.assign(process.env, {
      WITNESSOPS_APP_AUTH_PROVIDER: "keycloak",
      WITNESSOPS_KEYCLOAK_ISSUER: issuer,
      WITNESSOPS_KEYCLOAK_CLIENT_ID: "app-logout-test",
      WITNESSOPS_KEYCLOAK_CLIENT_SECRET: "secret.synthetic",
      WITNESSOPS_KEYCLOAK_CALLBACK_URL: `${origin}/auth/keycloak/callback`,
      WITNESSOPS_KEYCLOAK_TOKEN_KEYRING_FILE: keyring,
    });
    globalThis.fetch = (async () => {
      discoveryRequests += 1;
      throw new Error("synthetic IdP outage");
    }) as typeof fetch;

    const { store } = keycloakSessionRuntime(client);
    const created = await store.create({ issuer, subject, userId, tokens,
      expiresAt: new Date(Date.now() + 60_000) });
    assert.equal(await store.revoke(created.cookieToken), tokens.id_token);
    assert.equal(tombstoned, true);
    assert.equal(discoveryRequests, 0, "local revocation must not attempt OIDC discovery");

    const cleared: Array<{ name: string; value: string; options: Record<string, unknown> }> = [];
    clearKeycloakLogoutCookies({ set(name, value, options) {
      cleared.push({ name, value, options });
    } }, origin);
    assert.deepEqual(cleared, [
      { name: "wops-keycloak-session", value: "", options: {
        httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: 0,
      } },
      { name: "wops-keycloak-preauth", value: "", options: {
        httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: 0,
      } },
    ]);
  } finally {
    globalThis.fetch = originalFetch;
    for (const name of names) {
      const value = previous.get(name);
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
    rmSync(directory, { recursive: true, force: true });
  }
});
