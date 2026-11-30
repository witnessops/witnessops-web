-- Repeatable least-privilege reconciliation for the restricted Business MCP
-- catalog connector. It receives no table, sequence or schema-create rights;
-- only three status/lookup predicates are executable.
ALTER ROLE academy_mcp_business LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS;
DO $$
DECLARE
  membership text;
  relation record;
  column_list text;
  routine text;
BEGIN
  FOR membership IN
    SELECT granted.rolname
    FROM pg_auth_members member_of
    JOIN pg_roles granted ON granted.oid = member_of.roleid
    JOIN pg_roles grantee ON grantee.oid = member_of.member
    WHERE grantee.rolname = 'academy_mcp_business'
  LOOP
    EXECUTE format('REVOKE %I FROM academy_mcp_business', membership);
  END LOOP;

  EXECUTE format('REVOKE ALL ON DATABASE %I FROM academy_mcp_business', current_database());
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO academy_mcp_business', current_database());
  EXECUTE 'REVOKE ALL ON SCHEMA public FROM academy_mcp_business';
  EXECUTE 'GRANT USAGE ON SCHEMA public TO academy_mcp_business';

  FOR relation IN
    SELECT c.relname, c.relkind
    FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'v', 'm', 'f', 'S')
  LOOP
    IF relation.relkind = 'S' THEN
      EXECUTE format('REVOKE ALL ON SEQUENCE public.%I FROM academy_mcp_business', relation.relname);
    ELSE
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM academy_mcp_business', relation.relname);
      SELECT string_agg(format('%I', a.attname), ', ')
        INTO column_list
      FROM pg_attribute a
      JOIN pg_class c ON c.oid = a.attrelid
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public' AND c.relname = relation.relname
        AND a.attnum > 0 AND NOT a.attisdropped;
      IF column_list IS NOT NULL THEN
        EXECUTE format(
          'REVOKE ALL (%s) ON TABLE public.%I FROM academy_mcp_business',
          column_list,
          relation.relname
        );
      END IF;
    END IF;
  END LOOP;

  FOR routine IN
    SELECT p.oid::regprocedure::text
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM academy_mcp_business', routine);
  END LOOP;

  EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE academy_migrator IN SCHEMA public REVOKE ALL ON TABLES FROM academy_mcp_business';
  EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE academy_migrator IN SCHEMA public REVOKE ALL ON SEQUENCES FROM academy_mcp_business';
  EXECUTE 'ALTER DEFAULT PRIVILEGES FOR ROLE academy_migrator IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM academy_mcp_business';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM academy_mcp_business';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON SEQUENCES FROM academy_mcp_business';
  EXECUTE 'ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON FUNCTIONS FROM academy_mcp_business';

  IF to_regprocedure('public.academy_lookup_existing_identity(text,text)') IS NOT NULL THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.academy_lookup_existing_identity(text, text) TO academy_mcp_business';
  END IF;
  IF to_regprocedure('public.academy_has_approved_free_grant(uuid)') IS NOT NULL THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.academy_has_approved_free_grant(uuid) TO academy_mcp_business';
  END IF;
  IF to_regprocedure('public.academy_has_active_connector_authorization(uuid,text,text)') IS NOT NULL THEN
    EXECUTE 'GRANT EXECUTE ON FUNCTION public.academy_has_active_connector_authorization(uuid, text, text) TO academy_mcp_business';
  END IF;
END $$;
