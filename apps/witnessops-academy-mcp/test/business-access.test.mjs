import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertBusinessAccessReady,
  BUSINESS_PROFILE,
  clientProfiles,
  hasBusinessConnectorAuthorization,
  lookupExistingIdentity,
  withBusinessConnectorAuthorization,
} from '../src/business-access.mjs';
import { TOOLS } from '../src/tools.mjs';

const owner = '00000000-0000-4000-8000-000000000001';
const clientId = 'academy-chatgpt-business';
const auth = { extra: { iss: 'https://issuer.example.invalid', sub: 'existing-subject' } };

test('Business client is an allowed opt-in profile exposing only list_lessons', () => {
  const profiles = clientProfiles('academy-mcp-client', clientId);
  assert.equal(profiles.isAllowed('academy-mcp-client'), true);
  assert.equal(profiles.isAllowed(clientId), true);
  assert.equal(profiles.isBusiness(clientId), true);
  assert.deepEqual(profiles.toolNames(clientId, TOOLS.map((tool) => tool.name)), ['list_lessons']);
  assert.deepEqual(profiles.toolNames('academy-mcp-client', TOOLS.map((tool) => tool.name)), TOOLS.map((tool) => tool.name));
  assert.deepEqual(profiles.toolNames('unknown-client', TOOLS.map((tool) => tool.name)), []);
});

test('Business classification fails closed on omission, collision or list-shaped identities', () => {
  const omitted = clientProfiles('academy-mcp-client');
  assert.equal(omitted.isAllowed('academy-mcp-client'), true);
  assert.equal(omitted.isAllowed(clientId), false);
  assert.equal(omitted.isBusiness(clientId), false);
  assert.deepEqual(omitted.toolNames(clientId, TOOLS.map((tool) => tool.name)), []);
  assert.throws(() => clientProfiles(clientId, clientId), /must be distinct/);
  assert.throws(() => clientProfiles('academy-mcp-client,other', clientId), /one exact OAuth client ID/);
  assert.throws(() => clientProfiles('academy-mcp-client', `${clientId},other`), /one exact OAuth client ID/);
});

test('restricted startup proves only exact lookup and status predicates are callable', async () => {
  const calls = [];
  const db = { query: async (sql) => {
    calls.push(sql);
    if (sql.includes('lookup_existing_identity')) return { rows: [{ owner_id: null }] };
    if (sql.includes('approved_free_grant')) return { rows: [{ admitted: false }] };
    return { rows: [{ authorized: false }] };
  } };
  await assertBusinessAccessReady(db);
  assert.equal(calls.length, 3);
  await assert.rejects(assertBusinessAccessReady({ query: async () => ({ rows: [] }) }));
});

test('existing identity lookup is exact and never writes', async () => {
  const calls = [];
  const db = { query: async (sql, values) => {
    calls.push({ sql, values });
    return { rows: [{ owner_id: owner }] };
  } };
  assert.equal(await lookupExistingIdentity(db, auth), owner);
  assert.deepEqual(calls[0].values, [auth.extra.iss, auth.extra.sub]);
  assert.match(calls[0].sql, /^SELECT /);
  assert.doesNotMatch(calls[0].sql, /INSERT|UPDATE|DELETE/i);
  await assert.rejects(lookupExistingIdentity(db, { extra: {} }), /missing_token_subject/);
});

test('connector authorization is current, client-bound and independently revocable', async () => {
  let authorized = true;
  let invoked = 0;
  const db = { query: async (_sql, values) => {
    assert.deepEqual(values, [owner, clientId, BUSINESS_PROFILE]);
    return { rows: [{ authorized }] };
  } };
  assert.equal(await hasBusinessConnectorAuthorization(db, owner, clientId), true);
  const guarded = withBusinessConnectorAuthorization({ db, clientId }, async () => {
    invoked += 1;
    return { lessons: [] };
  });
  assert.deepEqual(await guarded({}, { authInfo: auth }, owner), { lessons: [] });
  authorized = false;
  assert.deepEqual((await guarded({}, { authInfo: auth }, owner)).structuredContent, {
    error: 'connector_authorization_required', status: 403,
  });
  assert.equal(invoked, 1);
});

test('missing owner and status outage fail closed without invoking the catalog', async () => {
  let invoked = false;
  const handler = async () => { invoked = true; };
  const missing = withBusinessConnectorAuthorization({ db: {}, clientId }, handler);
  assert.deepEqual((await missing({}, {}, null)).structuredContent, { error: 'access_required', status: 403 });
  const outage = withBusinessConnectorAuthorization({
    db: { query: async () => { throw new Error('private database detail'); } }, clientId,
  }, handler);
  const result = await outage({}, {}, owner);
  assert.deepEqual(result.structuredContent, { error: 'access_unavailable', status: 503 });
  assert.equal(JSON.stringify(result).includes('private database detail'), false);
  assert.equal(invoked, false);
});
