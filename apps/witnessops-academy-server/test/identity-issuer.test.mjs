import assert from 'node:assert/strict';
import test from 'node:test';
import { academyIdentityIssuer } from '../src/identity-issuer.mjs';

const original = 'https://academy.witnessops.com/id/realms/academy';
const shared = 'https://auth.witnessops.com/id/realms/academy';

test('the two configured Academy endpoints preserve the existing learner owner', () => {
  assert.equal(academyIdentityIssuer(shared, shared), original);
  assert.equal(academyIdentityIssuer(original, original), original);
});

test('rejects a claim from a different issuer, including the other Academy host', () => {
  assert.equal(academyIdentityIssuer(shared, original), null);
  assert.equal(academyIdentityIssuer(original, shared), null);
});

test('only the exact shared production realm uses the original namespace', () => {
  const unrelated = 'https://auth.witnessops.com/id/realms/other';
  assert.equal(academyIdentityIssuer(unrelated, unrelated), unrelated);
});
