// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/database/migrations.ts
// Responsibility:   Implements migrations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
/** Forward-only schema migrations, applied in order inside one transaction each. */
export const MIGRATIONS: readonly { id: string; sql: string }[] = [
  {
    id: '0001_initial',
    sql: `
      CREATE TABLE organizations (
        id uuid PRIMARY KEY,
        name text NOT NULL,
        mfa_required boolean NOT NULL DEFAULT false,
        retention_days integer,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE domains (
        name text PRIMARY KEY,
        organization_id uuid REFERENCES organizations(id) ON DELETE RESTRICT,
        kind text NOT NULL CHECK (kind IN ('system', 'customer')),
        ownership_token text NOT NULL,
        verified_at timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      CREATE TABLE dkim_keys (
        id text PRIMARY KEY,
        domain text NOT NULL REFERENCES domains(name) ON DELETE CASCADE,
        selector text NOT NULL,
        algorithm text NOT NULL CHECK (algorithm IN ('rsa-sha256', 'ed25519-sha256')),
        stage text NOT NULL CHECK (stage IN ('pending', 'active', 'retiring', 'retired')),
        public_key_pem text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        stage_changed_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (domain, selector)
      );

      CREATE TABLE mailboxes (
        id text PRIMARY KEY,
        address text NOT NULL UNIQUE,
        domain text NOT NULL REFERENCES domains(name) ON DELETE RESTRICT,
        kind text NOT NULL CHECK (kind IN ('user', 'shared')),
        owner_subject text,
        legal_hold boolean NOT NULL DEFAULT false,
        -- Until this moment the address is on the server's new-account throttle list.
        probation_until timestamptz,
        created_at timestamptz NOT NULL DEFAULT now()
      );

      -- Deleted addresses stay reserved for a grace period so nobody can take over their mail.
      CREATE TABLE released_addresses (
        address text PRIMARY KEY,
        reusable_after timestamptz NOT NULL
      );

      CREATE TABLE audit_log (
        id bigserial PRIMARY KEY,
        at timestamptz NOT NULL DEFAULT now(),
        actor text NOT NULL,
        action text NOT NULL,
        target text NOT NULL,
        details jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE INDEX audit_log_at ON audit_log (at DESC);

      CREATE TABLE message_trace (
        id bigserial PRIMARY KEY,
        at timestamptz NOT NULL,
        event text NOT NULL,
        queue_id text,
        message_id text,
        sender text,
        recipient text,
        remote_host text,
        status text,
        details jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE INDEX message_trace_at ON message_trace (at DESC);
      CREATE INDEX message_trace_message_id ON message_trace (message_id);
      CREATE INDEX message_trace_sender ON message_trace (sender);
      CREATE INDEX message_trace_recipient ON message_trace (recipient);
    `,
  },
  {
    // Groups people create in Account Center (ADR-0022); lists made by administrators have no owner.
    id: '0002_list_owners',
    sql: `
      CREATE TABLE list_owners (
        list_id text PRIMARY KEY,
        address text NOT NULL,
        domain text NOT NULL,
        owner_subject text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX list_owners_owner ON list_owners (owner_subject);
    `,
  },
  {
    // Custom domains people add in Account Center (ADR-0022).
    id: '0003_domain_owners',
    sql: `
      CREATE TABLE domain_owners (
        domain text PRIMARY KEY,
        owner_subject text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX domain_owners_owner ON domain_owners (owner_subject);
    `,
  },
  {
    // Who may use a shared mailbox of an organization (ADR-0030); deleting either mailbox drops the grant.
    id: '0004_shared_mailbox_grants',
    sql: `
      CREATE TABLE shared_mailbox_grants (
        mailbox_id text NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
        member_id text NOT NULL REFERENCES mailboxes(id) ON DELETE CASCADE,
        rights text NOT NULL CHECK (rights IN ('read', 'read-send')),
        granted_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (mailbox_id, member_id)
      );
      CREATE INDEX shared_mailbox_grants_member ON shared_mailbox_grants (member_id);
    `,
  },
  {
    // Nexus Home accounts as Nexus Mail knows them: the mailbox they sign in to mail with, when they
    // first used Nexus Mail (new-account limits) and when Home last confirmed the account exists.
    id: '0005_mail_accounts',
    sql: `
      CREATE TABLE mail_accounts (
        subject text PRIMARY KEY,
        primary_mailbox_id text,
        first_seen_at timestamptz NOT NULL,
        checked_at timestamptz
      );
    `,
  },
  {
    // Aggregate reports of other mail systems about our domains: DMARC (RFC 7489) and TLS-RPT (RFC 8460).
    id: '0006_reports',
    sql: `
      CREATE TABLE dmarc_reports (
        id bigserial PRIMARY KEY,
        reporter text NOT NULL,
        report_id text NOT NULL,
        domain text NOT NULL,
        begins_at timestamptz NOT NULL,
        ends_at timestamptz NOT NULL,
        policy text,
        received_at timestamptz NOT NULL,
        UNIQUE (reporter, report_id)
      );
      CREATE INDEX dmarc_reports_domain_begin ON dmarc_reports (domain, begins_at);

      CREATE TABLE dmarc_report_rows (
        report_pk bigint NOT NULL REFERENCES dmarc_reports(id) ON DELETE CASCADE,
        source_ip text NOT NULL,
        message_count integer NOT NULL,
        disposition text NOT NULL,
        dkim_result text NOT NULL,
        spf_result text NOT NULL,
        header_from text NOT NULL
      );
      CREATE INDEX dmarc_report_rows_report ON dmarc_report_rows (report_pk);

      CREATE TABLE tls_reports (
        id bigserial PRIMARY KEY,
        reporter text NOT NULL,
        report_id text NOT NULL,
        domain text NOT NULL,
        begins_at timestamptz NOT NULL,
        ends_at timestamptz NOT NULL,
        received_at timestamptz NOT NULL,
        successful_sessions integer NOT NULL,
        failed_sessions integer NOT NULL,
        failures jsonb NOT NULL DEFAULT '[]'::jsonb,
        UNIQUE (reporter, report_id, domain)
      );
      CREATE INDEX tls_reports_domain_begin ON tls_reports (domain, begins_at);

      -- When each periodic job last finished, for the monitoring view.
      CREATE TABLE job_runs (
        job text PRIMARY KEY,
        finished_at timestamptz NOT NULL,
        details jsonb NOT NULL DEFAULT '{}'::jsonb
      );
    `,
  },
  {
    // Back-channel logout of Nexus Home (OpenID Connect Back-Channel Logout 1.0): mail tokens of the
    // subject issued before the revocation stop being accepted; each logout token is processed once.
    id: '0007_session_revocations',
    sql: `
      CREATE TABLE session_revocations (
        subject text PRIMARY KEY,
        revoked_at timestamptz NOT NULL
      );
      CREATE TABLE logout_tokens (
        jti text PRIMARY KEY,
        seen_at timestamptz NOT NULL
      );
    `,
  },
  {
    // Sending limits of an organization or a mailbox; a NULL column keeps the platform default.
    id: '0008_sending_limits',
    sql: `
      CREATE TABLE sending_limits (
        scope text NOT NULL CHECK (scope IN ('organization', 'mailbox')),
        scope_id text NOT NULL,
        daily_recipients integer,
        max_message_bytes integer,
        max_recipients integer,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (scope, scope_id)
      );
    `,
  },
  {
    // Accounts at other providers (ADR-0070): credentials are sealed with the master key, never stored
    // in the clear. OAuth requests live for minutes and carry the sealed PKCE verifier.
    id: '0009_external_accounts',
    sql: `
      CREATE TABLE external_accounts (
        id uuid PRIMARY KEY,
        owner_subject text NOT NULL,
        kind text NOT NULL CHECK (kind IN ('imap', 'gmail', 'microsoft', 'ews')),
        email text NOT NULL,
        display_name text NOT NULL,
        settings jsonb NOT NULL DEFAULT '{}'::jsonb,
        credentials text NOT NULL,
        status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'reauth_required')),
        created_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (owner_subject, kind, email)
      );
      CREATE INDEX external_accounts_owner ON external_accounts (owner_subject);

      CREATE TABLE external_oauth_requests (
        state text PRIMARY KEY,
        owner_subject text NOT NULL,
        provider text NOT NULL CHECK (provider IN ('google', 'microsoft')),
        verifier text NOT NULL,
        redirect_uri text NOT NULL,
        expires_at timestamptz NOT NULL
      );
    `,
  },
  {
    // Push gateway (ADR-0074): one row per device of a person. The mail server pushes to an address that
    // holds the id and a secret; only the hash of the secret is kept. The device token never leaves this table
    // except toward FCM or APNs.
    id: '0010_push_devices',
    sql: `
      CREATE TABLE push_devices (
        id uuid PRIMARY KEY,
        owner_subject text NOT NULL,
        platform text NOT NULL CHECK (platform IN ('android', 'ios')),
        token text NOT NULL,
        device_client_id text NOT NULL,
        locale text NOT NULL DEFAULT 'pl' CHECK (locale IN ('pl', 'en')),
        session_id text,
        secret_hash text NOT NULL,
        verification_code text,
        pending_changes integer NOT NULL DEFAULT 0,
        last_sent_at timestamptz,
        registered_at timestamptz NOT NULL DEFAULT now(),
        UNIQUE (owner_subject, device_client_id)
      );
      CREATE INDEX push_devices_token ON push_devices (token);
      CREATE INDEX push_devices_session ON push_devices (session_id);
    `,
  },
  {
    // Back-channel logout of one Home session (`sid`, OpenID Connect Back-Channel Logout 1.0, ADR-0040).
    id: '0011_revoked_sessions',
    sql: `
      CREATE TABLE revoked_sessions (
        session_id text PRIMARY KEY,
        revoked_at timestamptz NOT NULL
      );
    `,
  },
  {
    // Kind of the notification held back by the interval between pushes, so that the scheduled flush says "mail"
    // for held-back mail and not a generic change.
    id: '0012_push_pending_kind',
    // The column and its check in two statements, with NULL allowed in so many words: the same rule in PostgreSQL
    // (the constraint keeps the name PostgreSQL gives a column check), while pg-mem of the unit tests can neither
    // read a check on a column added by ALTER TABLE nor let NULL through `IN`.
    sql: `
      ALTER TABLE push_devices ADD COLUMN pending_kind text;
      ALTER TABLE push_devices ADD CONSTRAINT push_devices_pending_kind_check
        CHECK (pending_kind IS NULL OR pending_kind IN ('mail', 'calendar', 'change'));
    `,
  },
  {
    // Consent of a person that the webmail answers for their booking page with a mail token issued to the service
    // (ADR-0076), instead of keeping the person's own sign-in session alive. Withdrawn by the person, by deleting the
    // page, or when the account disappears from Nexus Home.
    id: '0013_booking_grants',
    sql: `
      CREATE TABLE booking_grants (
        owner_subject text PRIMARY KEY,
        granted_at timestamptz NOT NULL DEFAULT now()
      );
    `,
  },
  {
    // Public OpenPGP keys published for Web Key Directory (ADR-0078): one key per address of a mailbox of the owner.
    // `hash` is the z-base-32 SHA-1 of the lower-case local part, the name of the file in the directory.
    id: '0014_wkd_keys',
    sql: `
      CREATE TABLE wkd_keys (
        address text PRIMARY KEY,
        domain text NOT NULL,
        hash text NOT NULL,
        owner_subject text NOT NULL,
        public_key bytea NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX wkd_keys_lookup ON wkd_keys (domain, hash);
      CREATE INDEX wkd_keys_owner ON wkd_keys (owner_subject);
    `,
  },
  {
    // Security log of the mail server (ADR-0093): sign-in failures, bans and abuse events from the webhook.
    // No passwords, no message content; the account is the name the client tried, the address the one it came from.
    id: '0015_security_events',
    sql: `
      CREATE TABLE security_events (
        id bigserial PRIMARY KEY,
        at timestamptz NOT NULL,
        event text NOT NULL,
        remote_ip text,
        account text,
        protocol text,
        details jsonb NOT NULL DEFAULT '{}'::jsonb
      );
      CREATE INDEX security_events_at ON security_events (at DESC);
      CREATE INDEX security_events_ip ON security_events (remote_ip);
    `,
  },
  {
    // No plan-dependent limits on sending, receiving or using a mailbox (ADR-0101).
    // The per-sender limits and the new-account probation period are gone with their data.
    id: '0016_remove_plan_limits',
    sql: `
      DROP TABLE IF EXISTS sending_limits;
      ALTER TABLE mailboxes DROP COLUMN IF EXISTS probation_until;
    `,
  },
];

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
