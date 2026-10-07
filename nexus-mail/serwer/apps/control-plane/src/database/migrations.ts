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
];
