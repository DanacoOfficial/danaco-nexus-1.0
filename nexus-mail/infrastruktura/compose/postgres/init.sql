-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
-- Databases of the Nexus services on the shared PostgreSQL instance (created once, on an empty volume).
-- Each service connects as `nexus`; the password comes from the postgres_password secret.
CREATE DATABASE control OWNER nexus;
CREATE DATABASE admin OWNER nexus;
