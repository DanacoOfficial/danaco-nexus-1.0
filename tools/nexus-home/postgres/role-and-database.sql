-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
--
-- Module:           tools/nexus-home/postgres/role-and-database.sql
-- Responsibility:   Implements role-and-database.
-- Dependencies:     none
-- Author:           Danaco Official
-- Version:          1.0.0, 2026-12-05
-- License:          see the LICENSE file or https://www.danaco-group.pl
-- Rola i baza etapu Nexus Home w klastrze PostgreSQL Nexusa (danaco-nexus-postgres). Rola bez
-- uprawnień administracyjnych jest właścicielem bazy, więc tabele zakłada sama aplikacja
-- (migracje Alembic: nexus-home-cli schemat --migruj). Konto usług loguje się nią przez peer z mapą pg_ident
-- (wpisy w deploy/README.md, „Baza”); do bazy nie łączy się żadna inna rola poza administracyjną.
--
-- Wywołuje deploy/install-stage.sh rolą administracyjną klastra; zmienne psql: rola, baza, limit.
-- Skrypt jest idempotentny: drugi przebieg niczego nie zmienia.

\set ON_ERROR_STOP on

SELECT format('CREATE ROLE %I LOGIN', :'rola')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = :'rola')
\gexec

SELECT format('ALTER ROLE %I LOGIN NOSUPERUSER NOCREATEROLE NOCREATEDB NOREPLICATION NOBYPASSRLS CONNECTION LIMIT %s',
              :'rola', :'limit')
\gexec

SELECT format('CREATE DATABASE %I OWNER %I ENCODING ''UTF8'' LC_COLLATE ''C.UTF-8'' LC_CTYPE ''C.UTF-8'' TEMPLATE template0',
              :'baza', :'rola')
WHERE NOT EXISTS (SELECT 1 FROM pg_database WHERE datname = :'baza')
\gexec

SELECT format('ALTER DATABASE %I OWNER TO %I', :'baza', :'rola')
\gexec

SELECT format('REVOKE CONNECT ON DATABASE %I FROM PUBLIC', :'baza')
\gexec

-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- Support: support@danaco-group.pl
