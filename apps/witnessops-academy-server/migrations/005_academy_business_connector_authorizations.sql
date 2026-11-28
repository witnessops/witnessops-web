-- Additive, operator-managed authorization for the restricted ChatGPT Business
-- catalog connector. This is separate from learner admission: both must remain
-- active. Runtime roles cannot create, revive, revoke or inspect these records.
CREATE TABLE IF NOT EXISTS public.academy_connector_authorizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identity_id uuid NOT NULL REFERENCES public.academy_identities(id),
  connector_client_id text NOT NULL CHECK (length(btrim(connector_client_id)) BETWEEN 1 AND 255),
  connector_profile text NOT NULL CHECK (connector_profile = 'chatgpt-business-list-lessons'),
  authorization_reference text NOT NULL CHECK (length(btrim(authorization_reference)) BETWEEN 1 AND 500),
  authorized_at timestamptz NOT NULL DEFAULT statement_timestamp(),
  revoked_at timestamptz,
  revocation_reference text,
  CHECK (
    (revoked_at IS NULL AND revocation_reference IS NULL)
    OR (
      revoked_at IS NOT NULL
      AND revocation_reference IS NOT NULL
      AND length(btrim(revocation_reference)) BETWEEN 1 AND 500
    )
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS academy_connector_authorizations_active_uq
  ON public.academy_connector_authorizations(identity_id, connector_client_id, connector_profile)
  WHERE revoked_at IS NULL;

REVOKE ALL ON public.academy_connector_authorizations
  FROM PUBLIC, academy_app, academy_mcp, academy_mcp_business;

-- Exact existing-identity lookup. It never creates an Academy identity and
-- reveals only the UUID for the issuer/subject pair supplied by the validated
-- access token.
CREATE OR REPLACE FUNCTION public.academy_lookup_existing_identity(p_issuer text, p_subject text)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
  SELECT identity.id
  FROM public.academy_identities identity
  WHERE identity.issuer = p_issuer AND identity.subject = p_subject
$function$;

-- A distinct current-status predicate makes connector authorization revocable
-- without changing the learner's pilot grant or Keycloak account.
CREATE OR REPLACE FUNCTION public.academy_has_active_connector_authorization(
  p_identity_id uuid,
  p_connector_client_id text,
  p_connector_profile text
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.academy_connector_authorizations connector_grant
    WHERE connector_grant.identity_id = p_identity_id
      AND connector_grant.connector_client_id = p_connector_client_id
      AND connector_grant.connector_profile = p_connector_profile
      AND connector_grant.revoked_at IS NULL
  )
$function$;

ALTER FUNCTION public.academy_lookup_existing_identity(text, text) OWNER TO academy_migrator;
ALTER FUNCTION public.academy_has_active_connector_authorization(uuid, text, text) OWNER TO academy_migrator;
REVOKE ALL ON FUNCTION public.academy_lookup_existing_identity(text, text)
  FROM PUBLIC, academy_app, academy_mcp, academy_mcp_business;
REVOKE ALL ON FUNCTION public.academy_has_active_connector_authorization(uuid, text, text)
  FROM PUBLIC, academy_app, academy_mcp, academy_mcp_business;
GRANT EXECUTE ON FUNCTION public.academy_lookup_existing_identity(text, text) TO academy_mcp_business;
GRANT EXECUTE ON FUNCTION public.academy_has_approved_free_grant(uuid) TO academy_mcp_business;
GRANT EXECUTE ON FUNCTION public.academy_has_active_connector_authorization(uuid, text, text)
  TO academy_mcp_business;

INSERT INTO public.academy_schema_migrations(version)
VALUES ('005_academy_business_connector_authorizations') ON CONFLICT DO NOTHING;
