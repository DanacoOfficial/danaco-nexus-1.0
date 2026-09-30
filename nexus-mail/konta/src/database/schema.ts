import type { ColumnType, Generated, Insertable, Selectable, Updateable } from 'kysely';

type Timestamp = ColumnType<Date, Date | string | undefined, Date | string>;
type NullableTimestamp = ColumnType<Date | null, Date | string | null | undefined, Date | string | null>;
type Json<T> = ColumnType<T, string | T, string | T>;

export type UserStatus = 'pending' | 'active' | 'disabled' | 'deletion_scheduled';
export type TokenPurpose = 'email_verification' | 'password_reset' | 'email_change';
export type SigningKeyState = 'next' | 'current' | 'retired';

export interface OrganizationsTable {
  id: Generated<string>;
  name: string;
  slug: string;
  mfa_required: Generated<boolean>;
  password_min_length: Generated<number>;
  created_at: Timestamp;
}

export interface UsersTable {
  id: Generated<string>;
  email: string;
  email_verified_at: NullableTimestamp;
  display_name: string;
  /** Mailbox address used to sign in to mail (ADR-0022); null until a mailbox is created. */
  mail_address: ColumnType<string | null, string | null | undefined, string | null>;
  password_hash: string | null;
  password_changed_at: NullableTimestamp;
  status: UserStatus;
  locale: Generated<string>;
  time_zone: Generated<string>;
  organization_id: string | null;
  roles: Generated<string[]>;
  failed_login_count: Generated<number>;
  locked_until: NullableTimestamp;
  deletion_scheduled_for: NullableTimestamp;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface VerificationTokensTable {
  id: Generated<string>;
  user_id: string;
  purpose: TokenPurpose;
  token_hash: string;
  new_email: string | null;
  expires_at: Timestamp;
  consumed_at: NullableTimestamp;
  created_at: Timestamp;
}

export interface TotpCredentialsTable {
  user_id: string;
  secret_encrypted: string;
  confirmed_at: NullableTimestamp;
  last_used_step: ColumnType<string | null, number | string | null, number | string | null>;
  created_at: Timestamp;
}

export interface BackupCodesTable {
  id: Generated<string>;
  user_id: string;
  code_hash: string;
  used_at: NullableTimestamp;
  created_at: Timestamp;
}

export interface WebauthnCredentialsTable {
  id: string;
  user_id: string;
  public_key: string;
  counter: ColumnType<string, number | string, number | string>;
  transports: string[];
  device_type: string;
  backed_up: boolean;
  aaguid: string | null;
  name: string;
  created_at: Timestamp;
  last_used_at: NullableTimestamp;
}

export interface DevicesTable {
  id: Generated<string>;
  user_id: string;
  session_uid: string;
  user_agent: string;
  ip_address: string;
  authentication_methods: string[];
  created_at: Timestamp;
  last_seen_at: Timestamp;
  revoked_at: NullableTimestamp;
}

export interface OidcPayloadsTable {
  id: string;
  kind: string;
  payload: Json<Record<string, unknown>>;
  grant_id: string | null;
  user_code: string | null;
  uid: string | null;
  expires_at: NullableTimestamp;
  consumed_at: NullableTimestamp;
}

export interface SigningKeysTable {
  kid: string;
  algorithm: string;
  private_jwk_encrypted: string;
  public_jwk: Json<Record<string, unknown>>;
  state: SigningKeyState;
  created_at: Timestamp;
  activated_at: NullableTimestamp;
  retired_at: NullableTimestamp;
}

export interface OidcClientsTable {
  client_id: string;
  metadata: Json<Record<string, unknown>>;
  first_party: Generated<boolean>;
  created_at: Timestamp;
}

export interface FederationProvidersTable {
  id: Generated<string>;
  organization_id: string;
  protocol: 'oidc' | 'saml';
  name: string;
  email_domains: string[];
  settings_encrypted: string;
  enabled: Generated<boolean>;
  created_at: Timestamp;
}

export interface FederatedIdentitiesTable {
  provider_id: string;
  subject: string;
  user_id: string;
  created_at: Timestamp;
}

export interface SecurityEventsTable {
  id: Generated<string>;
  user_id: string | null;
  type: string;
  ip_address: string | null;
  user_agent: string | null;
  details: Json<Record<string, unknown>>;
  created_at: Timestamp;
}

export interface Database {
  organizations: OrganizationsTable;
  users: UsersTable;
  verification_tokens: VerificationTokensTable;
  totp_credentials: TotpCredentialsTable;
  backup_codes: BackupCodesTable;
  webauthn_credentials: WebauthnCredentialsTable;
  devices: DevicesTable;
  oidc_payloads: OidcPayloadsTable;
  signing_keys: SigningKeysTable;
  oidc_clients: OidcClientsTable;
  federation_providers: FederationProvidersTable;
  federated_identities: FederatedIdentitiesTable;
  security_events: SecurityEventsTable;
}

export type User = Selectable<UsersTable>;
export type NewUser = Insertable<UsersTable>;
export type UserUpdate = Updateable<UsersTable>;
export type WebauthnCredential = Selectable<WebauthnCredentialsTable>;
export type Device = Selectable<DevicesTable>;
export type SigningKey = Selectable<SigningKeysTable>;
export type FederationProvider = Selectable<FederationProvidersTable>;
