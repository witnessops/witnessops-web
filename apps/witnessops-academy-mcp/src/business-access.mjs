export const BUSINESS_PROFILE = 'chatgpt-business-list-lessons';

const denial = (error, status) => ({
  isError: true,
  content: [{ type: 'text', text: JSON.stringify({ error, status }) }],
  structuredContent: { error, status },
});

function exactClientId(value, label, { optional = false } = {}) {
  const clientId = typeof value === 'string' ? value.trim() : '';
  if (clientId === '' && optional) return null;
  if (clientId === '' || clientId.includes(',')) {
    throw new Error(`${label} must be one exact OAuth client ID`);
  }
  return clientId;
}

export function clientProfiles(fullClientId, businessClientId = '') {
  const full = exactClientId(fullClientId, 'Full MCP client');
  const business = exactClientId(businessClientId, 'Business MCP client', { optional: true });
  if (business === full) throw new Error('Full and Business MCP clients must be distinct');
  const authenticated = new Set([full, ...(business ? [business] : [])]);
  return {
    businessClientId: business,
    isAllowed: (clientId) => authenticated.has(clientId),
    isBusiness: (clientId) => business !== null && clientId === business,
    toolNames: (clientId, allNames) => {
      if (business !== null && clientId === business) return ['list_lessons'];
      if (clientId === full) return [...allNames];
      return [];
    },
  };
}

export async function assertBusinessAccessReady(db) {
  const identity = await db.query(
    'SELECT public.academy_lookup_existing_identity(NULL::text, NULL::text) AS owner_id',
  );
  const admission = await db.query(
    'SELECT public.academy_has_approved_free_grant(NULL::uuid) AS admitted',
  );
  const connector = await db.query(
    'SELECT public.academy_has_active_connector_authorization(NULL::uuid, NULL::text, NULL::text) AS authorized',
  );
  if (identity.rows.length !== 1 || identity.rows[0].owner_id !== null
    || admission.rows.length !== 1 || admission.rows[0].admitted !== false
    || connector.rows.length !== 1 || connector.rows[0].authorized !== false) {
    throw new Error('Academy Business connector authorization is unavailable');
  }
}

export async function lookupExistingIdentity(db, auth) {
  const iss = auth?.extra?.iss;
  const sub = auth?.extra?.sub;
  if (typeof iss !== 'string' || iss === '' || typeof sub !== 'string' || sub === '') {
    throw Object.assign(new Error('missing_token_subject'), { status: 401 });
  }
  const result = await db.query(
    'SELECT public.academy_lookup_existing_identity($1::text, $2::text) AS owner_id',
    [iss, sub],
  );
  return result.rows.length === 1 ? result.rows[0].owner_id : null;
}

export async function hasBusinessConnectorAuthorization(db, owner, clientId) {
  const result = await db.query(
    `SELECT public.academy_has_active_connector_authorization(
      $1::uuid, $2::text, $3::text
    ) AS authorized`,
    [owner, clientId, BUSINESS_PROFILE],
  );
  return result.rows.length === 1 && result.rows[0].authorized === true;
}

/** Recheck the independently revocable connector authorization for every call. */
export function withBusinessConnectorAuthorization({ db, clientId }, handler) {
  return async (args, extra, admittedOwner) => {
    if (!admittedOwner) return denial('access_required', 403);
    try {
      if (!await hasBusinessConnectorAuthorization(db, admittedOwner, clientId)) {
        return denial('connector_authorization_required', 403);
      }
    } catch {
      return denial('access_unavailable', 503);
    }
    return handler(args, extra, admittedOwner);
  };
}
