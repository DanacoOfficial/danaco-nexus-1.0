-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
-- Rola przedsionka bez superużytkownika: nexus_test_app jest właścicielem bazy nexus_przedsionek
-- i jej obiektów, a konto systemowe przedsionka (danaco-nexus-test) loguje się nią przez peer z mapą
-- pg_ident „przedsionek” (deploy/postgres/pg_ident.conf.szablon). Do bazy nexus (produkcja) rola nie
-- ma wstępu: pg_hba wpuszcza ją tylko do nexus_przedsionek, a CONNECT na pozostałych bazach odebrano
-- PUBLIC (deploy/postgres/rola-nexus-app.sql).
--
-- Uruchamiać jako danaco-nexus, w bazie nexus_przedsionek, w oknie oddzielenia przedsionka:
--   psql -h <dane>/run -p 5433 -d nexus_przedsionek -v ON_ERROR_STOP=1 -f deploy/postgres/rola-nexus-test-app.sql
-- Skrypt jest idempotentny. Cofnięcie: adres bazy przedsionka z powrotem na danaco-nexus (superużytkownik
-- ma dostęp do obiektów nexus_test_app); rola zostaje nieużywana.

\set ON_ERROR_STOP on

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_test_app') THEN
        CREATE ROLE nexus_test_app LOGIN;
    END IF;
END
$$;
ALTER ROLE nexus_test_app LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS;

ALTER DATABASE nexus_przedsionek OWNER TO nexus_test_app;

DO $$
DECLARE
    polecenie text;
BEGIN
    FOR polecenie IN
        SELECT format('ALTER TABLE %I.%I OWNER TO nexus_test_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'f')
          AND c.relowner <> 'nexus_test_app'::regrole
        UNION ALL
        SELECT format('ALTER VIEW %I.%I OWNER TO nexus_test_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'v' AND c.relowner <> 'nexus_test_app'::regrole
        UNION ALL
        SELECT format('ALTER MATERIALIZED VIEW %I.%I OWNER TO nexus_test_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'm' AND c.relowner <> 'nexus_test_app'::regrole
    LOOP
        EXECUTE polecenie;
    END LOOP;
    FOR polecenie IN
        SELECT format('ALTER SEQUENCE %I.%I OWNER TO nexus_test_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'S' AND c.relowner <> 'nexus_test_app'::regrole
          AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype IN ('a', 'i'))
    LOOP
        EXECUTE polecenie;
    END LOOP;
    FOR polecenie IN
        SELECT format('ALTER TYPE %I.%I OWNER TO nexus_test_app', n.nspname, t.typname)
        FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public' AND t.typowner <> 'nexus_test_app'::regrole
          AND (t.typtype IN ('e', 'd') OR (t.typtype = 'c'
               AND (SELECT relkind FROM pg_class WHERE oid = t.typrelid) = 'c'))
    LOOP
        EXECUTE polecenie;
    END LOOP;
    FOR polecenie IN
        SELECT format('ALTER ROUTINE %I.%I(%s) OWNER TO nexus_test_app', n.nspname, p.proname,
                      pg_get_function_identity_arguments(p.oid))
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proowner <> 'nexus_test_app'::regrole
    LOOP
        EXECUTE polecenie;
    END LOOP;
END
$$;

ALTER DEFAULT PRIVILEGES FOR ROLE "danaco-nexus" IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES TO nexus_test_app;
ALTER DEFAULT PRIVILEGES FOR ROLE "danaco-nexus" IN SCHEMA public
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO nexus_test_app;
REVOKE CONNECT ON DATABASE nexus_przedsionek FROM PUBLIC;
