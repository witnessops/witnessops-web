#!/usr/bin/env bash
# Run as a non-root user with the PostgreSQL 17 server and client tools on PATH.
# The cluster is private to this invocation; it only listens on its Unix socket.
set -euo pipefail
ROOT=$(cd "$(dirname "$0")/.." && pwd)
scratch=$(mktemp -d)
export PGHOST="$scratch" PGPORT=5432 PGUSER=postgres PGDATABASE=academy_upgrade
unset PGHOSTADDR PGSERVICE PGOPTIONS PG_BINDIR PGPASSWORD_FILE
cleanup() {
  if [[ -f "$scratch/data/postmaster.pid" ]]; then
    pg_ctl -D "$scratch/data" -m fast -w stop >/dev/null
  fi
  rm -rf -- "$scratch"
}
trap cleanup EXIT
initdb -D "$scratch/data" --username=postgres --no-locale --auth-local=trust --auth-host=reject >/dev/null
pg_ctl -D "$scratch/data" -l "$scratch/postgres.log" \
  -o "-c listen_addresses='' -c unix_socket_directories='$PGHOST'" -w start >/dev/null
sql=(psql -XqAt -v ON_ERROR_STOP=1)

# Pre-005 bootstrap had exactly these Academy roles. Apply the original schema
# files as their real owner, without running the new bootstrap or migration 005.
"${sql[@]}" -d postgres <<'SQL'
CREATE ROLE academy_migrator NOLOGIN NOINHERIT;
CREATE ROLE academy_app LOGIN NOINHERIT;
CREATE ROLE academy_mcp LOGIN NOINHERIT;
CREATE DATABASE academy_upgrade OWNER academy_migrator;
REVOKE ALL ON DATABASE academy_upgrade FROM PUBLIC;
GRANT CONNECT ON DATABASE academy_upgrade TO academy_app, academy_mcp;
SQL
"${sql[@]}" -c 'REVOKE CREATE ON SCHEMA public FROM PUBLIC; GRANT USAGE, CREATE ON SCHEMA public TO academy_migrator;'
for migration in "$ROOT"/migrations/00{1,2,3,4}_*.sql; do
  "${sql[@]}" -1 -c 'SET ROLE academy_migrator' -f "$migration"
done
"${sql[@]}" -f "$ROOT/db/reconcile-academy-mcp.sql"
"${sql[@]}" <<'SQL'
DO $$ BEGIN
  ASSERT (SELECT count(*) = 4 FROM academy_schema_migrations), 'expected migrations 001–004';
  ASSERT to_regrole('academy_mcp_business') IS NULL, 'Business role already exists';
  ASSERT (SELECT rolcanlogin FROM pg_roles WHERE rolname = 'academy_mcp'),
    'reconciliation changed the enabled full learner role';
END $$;
-- An operator may disable the full learner connector while keeping the
-- restricted Business connector available. Migrations must preserve that choice.
ALTER ROLE academy_mcp NOLOGIN;
INSERT INTO academy_identities (issuer, subject) VALUES ('https://issuer.example', 'learner') RETURNING id AS learner \gset
INSERT INTO academy_pilot_invitations
  (token_hash, recipient_issuer, recipient_subject, approval_reference, administrator_reference, expires_at)
VALUES (repeat('a', 64), 'https://issuer.example', 'learner', 'approval', 'operator', now() + interval '1 day');
SELECT grant_id FROM academy_redeem_pilot_invitation(repeat('a', 64), :'learner') \gset
INSERT INTO academy_lesson_drafts (owner_id, lesson_id, content, version, last_save_request_id)
VALUES (:'learner', 'saved-lesson', 'Existing learner work', 3, gen_random_uuid());
SQL

snapshot() {
  "${sql[@]}" <<'SQL'
TABLE academy_identities ORDER BY id;
TABLE academy_pilot_invitations ORDER BY id;
TABLE academy_pilot_grants ORDER BY id;
TABLE academy_lesson_drafts ORDER BY id;
SELECT * FROM academy_schema_migrations WHERE version < '005' ORDER BY version;
SQL
}
snapshot > "$scratch/before"
echo 'Pre-005 database ready: full learner role disabled, Business role absent, existing identity, admission and learner draft.'
for run in 1 2; do
  "$ROOT/scripts/migrate.sh" "$PGDATABASE"
  snapshot > "$scratch/after"
  diff -u "$scratch/before" "$scratch/after"
  "${sql[@]}" <<'SQL'
DO $$ BEGIN
  ASSERT NOT EXISTS (SELECT FROM pg_roles WHERE rolname IN
    ('academy_migrator', 'academy_app', 'academy_mcp', 'academy_mcp_business')
    AND (rolsuper OR rolcreaterole OR rolcreatedb OR rolreplication OR rolbypassrls)),
    'Academy roles must keep their restricted attributes';
  ASSERT NOT EXISTS (SELECT FROM pg_auth_members WHERE member = 'academy_mcp_business'::regrole),
    'Business role inherited membership';
  ASSERT (SELECT NOT rolcanlogin FROM pg_roles WHERE rolname = 'academy_mcp'),
    'migration runner enabled the disabled full learner role';
  ASSERT (SELECT rolcanlogin AND NOT rolinherit AND rolpassword IS NULL FROM pg_authid
    WHERE rolname = 'academy_mcp_business'), 'unexpected login configuration for new Business role';
  ASSERT (SELECT count(*) = 1 FROM academy_schema_migrations
    WHERE version = '005_academy_business_connector_authorizations'), '005 history missing';
  ASSERT (SELECT count(*) = 1 FROM academy_schema_migrations
    WHERE version = '006_academy_lesson_submissions'), '006 history missing';
  ASSERT NOT EXISTS (SELECT FROM pg_roles WHERE rolname IN ('academy_mcp', 'academy_mcp_business')
    AND (
      has_table_privilege(oid, 'public.academy_lesson_submissions', 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN')
      OR has_any_column_privilege(oid, 'public.academy_lesson_submissions', 'SELECT,INSERT,UPDATE,REFERENCES')
    )), 'MCP role has submission table or column access';
  ASSERT NOT EXISTS (SELECT FROM academy_connector_authorizations), 'upgrade issued an authorization';
END $$;
SET ROLE academy_mcp_business;
DO $$
DECLARE
  learner uuid := academy_lookup_existing_identity('https://issuer.example', 'learner');
  allowed regprocedure[] := ARRAY[
    'academy_lookup_existing_identity(text,text)'::regprocedure,
    'academy_has_approved_free_grant(uuid)'::regprocedure,
    'academy_has_active_connector_authorization(uuid,text,text)'::regprocedure
  ];
BEGIN
  ASSERT learner IS NOT NULL AND academy_has_approved_free_grant(learner), 'existing admission unavailable';
  ASSERT NOT academy_has_active_connector_authorization(learner, 'business', 'chatgpt-business-list-lessons'),
    'unexpected Business authorization';
  ASSERT NOT EXISTS (SELECT FROM pg_proc WHERE pronamespace = 'public'::regnamespace
    AND has_function_privilege(oid, 'EXECUTE') <> (oid = ANY(allowed))), 'incorrect function allowlist';
  ASSERT NOT EXISTS (SELECT FROM pg_class WHERE relnamespace = 'public'::regnamespace
    AND relkind IN ('r','p','v','m','f') AND (
      has_table_privilege(oid, 'SELECT,INSERT,UPDATE,DELETE,TRUNCATE,REFERENCES,TRIGGER,MAINTAIN') OR
      has_any_column_privilege(oid, 'SELECT,INSERT,UPDATE,REFERENCES'))), 'unexpected table or column access';
  ASSERT NOT EXISTS (WITH sequences AS MATERIALIZED (
    SELECT oid FROM pg_class WHERE relnamespace = 'public'::regnamespace AND relkind = 'S'
  ) SELECT FROM sequences WHERE has_sequence_privilege(oid, 'SELECT,UPDATE,USAGE')), 'unexpected sequence access';
  ASSERT NOT has_schema_privilege('public', 'CREATE')
    AND NOT has_database_privilege(current_database(), 'CREATE,TEMP'), 'unexpected database or schema privileges';
  BEGIN
    PERFORM content FROM academy_lesson_drafts;
    RAISE EXCEPTION 'Business role read learner data';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END $$;
SQL
  # A repeat must retain the actual role and both migration records, including applied_at.
  "${sql[@]}" -c "SELECT 'academy_mcp_business'::regrole::oid, version, applied_at
    FROM academy_schema_migrations WHERE version IN
      ('005_academy_business_connector_authorizations', '006_academy_lesson_submissions')
    ORDER BY version" > "$scratch/run-$run"
  echo "Upgrade pass $run: existing rows and disabled full learner role preserved, three Business predicates executable, submission access denied."
done
diff -u "$scratch/run-1" "$scratch/run-2"
