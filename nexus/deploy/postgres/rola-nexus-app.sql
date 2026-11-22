-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
-- Rola aplikacji produkcji bez superużytkownika: nexus_app jest właścicielem bazy nexus i jej
-- obiektów, a konto systemowe usług loguje się nią przez peer z mapą pg_ident (nexus: danaco-nexus →
-- nexus_app; deploy/postgres/pg_ident.conf.szablon). Rola administracyjna danaco-nexus zostaje
-- superużytkownikiem dla przedsionka (do oddzielenia przedsionka) i administracji.
--
-- Uruchamiać jako danaco-nexus, w bazie nexus, w oknie serwisowym (zmiana właściciela bierze na
-- chwilę blokadę każdej tabeli):
--   psql -h <dane>/run -p 5433 -d nexus -v ON_ERROR_STOP=1 -f deploy/postgres/rola-nexus-app.sql
-- Skrypt jest idempotentny: drugi przebieg niczego nie zmienia.
-- Cofnięcie: NEXUS_DATABASE_URL z powrotem na danaco-nexus (superużytkownik ma dostęp do obiektów
-- nexus_app); rola zostaje nieużywana.

\set ON_ERROR_STOP on

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_app') THEN
        CREATE ROLE nexus_app LOGIN;
    END IF;
END
$$;
ALTER ROLE nexus_app LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS;

-- Baza i wszystko w schemacie public: tabele (z indeksami, typami wierszy i sekwencjami kolumn),
-- samodzielne sekwencje, widoki, typy i funkcje. Schemat public należy do pg_database_owner, czyli
-- od zmiany właściciela bazy — do nexus_app (tworzenie tabel przy create_schema).
ALTER DATABASE nexus OWNER TO nexus_app;

DO $$
DECLARE
    polecenie text;
BEGIN
    FOR polecenie IN
        SELECT format('ALTER TABLE %I.%I OWNER TO nexus_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p', 'f')
          AND c.relowner <> 'nexus_app'::regrole
        UNION ALL
        SELECT format('ALTER VIEW %I.%I OWNER TO nexus_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'v' AND c.relowner <> 'nexus_app'::regrole
        UNION ALL
        SELECT format('ALTER MATERIALIZED VIEW %I.%I OWNER TO nexus_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'm' AND c.relowner <> 'nexus_app'::regrole
    LOOP
        EXECUTE polecenie;
    END LOOP;
    -- Sekwencje bez tabeli-właściciela (sekwencje kolumn przeszły razem z tabelą).
    FOR polecenie IN
        SELECT format('ALTER SEQUENCE %I.%I OWNER TO nexus_app', n.nspname, c.relname)
        FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
        WHERE n.nspname = 'public' AND c.relkind = 'S' AND c.relowner <> 'nexus_app'::regrole
          AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = c.oid AND d.deptype IN ('a', 'i'))
    LOOP
        EXECUTE polecenie;
    END LOOP;
    -- Typy wyliczeniowe, domeny i złożone spoza tabel (typy wierszy przeszły razem z tabelą).
    FOR polecenie IN
        SELECT format('ALTER TYPE %I.%I OWNER TO nexus_app', n.nspname, t.typname)
        FROM pg_type t JOIN pg_namespace n ON n.oid = t.typnamespace
        WHERE n.nspname = 'public' AND t.typowner <> 'nexus_app'::regrole
          AND (t.typtype IN ('e', 'd') OR (t.typtype = 'c'
               AND (SELECT relkind FROM pg_class WHERE oid = t.typrelid) = 'c'))
    LOOP
        EXECUTE polecenie;
    END LOOP;
    FOR polecenie IN
        SELECT format('ALTER ROUTINE %I.%I(%s) OWNER TO nexus_app', n.nspname, p.proname,
                      pg_get_function_identity_arguments(p.oid))
        FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
        WHERE n.nspname = 'public' AND p.proowner <> 'nexus_app'::regrole
    LOOP
        EXECUTE polecenie;
    END LOOP;
END
$$;

-- Obiekt założony kiedyś rolą administracyjną (np. ręcznie) i tak ma być dostępny aplikacji.
ALTER DEFAULT PRIVILEGES FOR ROLE "danaco-nexus" IN SCHEMA public
    GRANT SELECT, INSERT, UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER ON TABLES TO nexus_app;
ALTER DEFAULT PRIVILEGES FOR ROLE "danaco-nexus" IN SCHEMA public
    GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO nexus_app;

-- Pozostałe bazy klastra bez domyślnego CONNECT dla wszystkich ról. Właściciele (nextcloud,
-- danaco-nexus) łączą się dalej; nexus_app i tak zatrzymuje pg_hba (wpuszcza ją tylko do nexus).
DO $$
DECLARE
    baza text;
BEGIN
    FOR baza IN SELECT datname FROM pg_database WHERE NOT datistemplate AND datname <> 'nexus' LOOP
        EXECUTE format('REVOKE CONNECT ON DATABASE %I FROM PUBLIC', baza);
    END LOOP;
END
$$;
REVOKE CONNECT ON DATABASE nexus FROM PUBLIC;
