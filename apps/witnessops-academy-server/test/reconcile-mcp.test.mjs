import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const sql = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../db/reconcile-academy-mcp.sql'), 'utf8');
const businessSql = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../db/reconcile-academy-mcp-business.sql'), 'utf8');
const businessMigration = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../migrations/005_academy_business_connector_authorizations.sql'), 'utf8');

test('academy_mcp grants are reconciled to the allowlist on every run', () => {
  assert.match(sql, /REVOKE ALL ON TABLE public\.%I FROM academy_mcp/);
  assert.match(sql, /REVOKE ALL ON SCHEMA public FROM academy_mcp/);
  assert.match(sql, /GRANT SELECT, INSERT ON TABLE public\.academy_identities TO academy_mcp/);
  assert.match(sql, /GRANT SELECT, INSERT, UPDATE ON TABLE public\.academy_lesson_drafts TO academy_mcp/);
  assert.equal(sql.includes('academy_sessions'), false);
  assert.equal(/GRANT\s+(SELECT,\s*)?DELETE/i.test(sql), false);
  assert.match(sql, /ALTER ROLE academy_mcp LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS/);
  assert.match(sql, /current_database\(\)/);
});

test('restricted Business role has predicates only and no learner-domain table rights', () => {
  assert.match(businessSql, /REVOKE ALL ON TABLE public\.%I FROM academy_mcp_business/);
  assert.match(businessSql, /REVOKE ALL ON SCHEMA public FROM academy_mcp_business/);
  assert.match(businessSql, /academy_lookup_existing_identity\(text, text\) TO academy_mcp_business/);
  assert.match(businessSql, /academy_has_approved_free_grant\(uuid\) TO academy_mcp_business/);
  assert.match(businessSql, /academy_has_active_connector_authorization\(uuid, text, text\) TO academy_mcp_business/);
  assert.equal(/GRANT\s+(SELECT|INSERT|UPDATE|DELETE)/i.test(businessSql), false);
  assert.match(businessMigration, /CREATE TABLE IF NOT EXISTS public\.academy_connector_authorizations/);
  assert.match(businessMigration, /WHERE revoked_at IS NULL/);
  assert.match(businessMigration, /REVOKE ALL ON public\.academy_connector_authorizations/);
  assert.match(businessMigration, /revoked_at IS NULL AND revocation_reference IS NULL/);
  assert.match(businessMigration, /revoked_at IS NOT NULL\s+AND revocation_reference IS NOT NULL/);
  assert.equal(/TO academy_app;/.test(businessMigration), false);
});
