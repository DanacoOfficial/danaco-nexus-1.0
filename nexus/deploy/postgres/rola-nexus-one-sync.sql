-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
-- Baza serwera Sync Nexus One w klastrze Nexusa: rola z hasłem i baza nexus_one_sync tylko dla niej.
-- Rola jest właścicielem bazy i jej obiektów (tabele zakłada sam serwer Sync), bez uprawnień
-- administracyjnych. Łączy się przez gniazdo uniksowe hasłem (wpis w pg_hba.conf.szablon); baza jest
-- niedostępna dla pozostałych ról klastra. Hasło w pliku /etc/danaco/secrets/danaco-nexus-1.0/nexus-one/admin-sync-db-password (0600)
-- i w /etc/danaco/secrets/danaco-nexus-1.0/nexus-one/sync-db.env (root:root 0640, plik dla zespołu Nexus One).
--
-- Uruchamiać jako danaco-nexus, hasło przez zmienną środowiskową (nie trafia do listy procesów):
--   read -r NEXUS_ONE_SYNC_DB_PASSWORD < /etc/danaco/secrets/danaco-nexus-1.0/nexus-one/admin-sync-db-password && export NEXUS_ONE_SYNC_DB_PASSWORD
--   psql -h <dane>/run -p 5433 -d postgres -v ON_ERROR_STOP=1 -f deploy/postgres/rola-nexus-one-sync.sql
-- Skrypt jest idempotentny: drugi przebieg ustawia to samo hasło i niczego nie zmienia poza nim.
-- Po dopisaniu wpisu do działającego pg_hba.conf: SELECT pg_reload_conf(); i kontrola pg_hba_file_rules.

\set ON_ERROR_STOP on
\getenv haslo NEXUS_ONE_SYNC_DB_PASSWORD

DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'nexus_one_sync') THEN
        CREATE ROLE nexus_one_sync LOGIN;
    END IF;
END
$$;
ALTER ROLE nexus_one_sync LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS
    CONNECTION LIMIT 30 PASSWORD :'haslo';

SELECT 'CREATE DATABASE nexus_one_sync OWNER nexus_one_sync ENCODING ''UTF8'' LC_COLLATE ''C.UTF-8'' '
       'LC_CTYPE ''C.UTF-8'' TEMPLATE template0'
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = 'nexus_one_sync')
\gexec

REVOKE CONNECT ON DATABASE nexus_one_sync FROM PUBLIC;
