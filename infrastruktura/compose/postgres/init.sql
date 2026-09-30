-- Databases of the Nexus services on the shared PostgreSQL instance (created once, on an empty volume).
-- Each service connects as `nexus`; the password comes from the postgres_password secret.
CREATE DATABASE accounts OWNER nexus;
CREATE DATABASE control OWNER nexus;
CREATE DATABASE admin OWNER nexus;
