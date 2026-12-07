import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const sql = readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../db/bootstrap.sql'), 'utf8');

test('bootstrap resets existing role attributes instead of leaving drift in place', () => {
  assert.match(sql, /ALTER ROLE academy_migrator NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;/);
  assert.match(sql, /ALTER ROLE academy_app LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;/);
  assert.match(sql, /ALTER ROLE academy_mcp LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;/);
  assert.match(sql, /ALTER ROLE academy_mcp_business LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;/);
  assert.match(sql, /REVOKE %I FROM academy_app/);
  assert.match(sql, /REVOKE %I FROM academy_mcp/);
  assert.match(sql, /REVOKE %I FROM academy_mcp_business/);
  assert.match(sql, /grantee\.rolname = 'academy_app'/);
  assert.match(sql, /grantee\.rolname = 'academy_mcp'/);
  assert.match(sql, /grantee\.rolname = 'academy_mcp_business'/);
});
