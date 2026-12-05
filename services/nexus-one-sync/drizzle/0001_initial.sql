-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- https://github.com/DanacoOfficial | support@danaco-group.pl
--
-- Module:           services/nexus-one-sync/drizzle/0001_initial.sql
-- Responsibility:   Implements 0001_initial.
-- Dependencies:     none
-- Author:           Danaco Official
-- Version:          1.0.0, 2026-12-05
-- License:          see the LICENSE file or https://www.danaco-group.pl

CREATE SCHEMA "account";
--> statement-breakpoint
CREATE SCHEMA "sync";
--> statement-breakpoint
CREATE TYPE "account"."account_status" AS ENUM('active', 'locked', 'pending_deletion');--> statement-breakpoint
CREATE TYPE "account"."email_token_purpose" AS ENUM('verify_email', 'reset_password');--> statement-breakpoint
CREATE TYPE "account"."export_status" AS ENUM('pending', 'ready', 'expired');--> statement-breakpoint
CREATE TYPE "account"."org_role" AS ENUM('owner', 'admin', 'member');--> statement-breakpoint
CREATE TYPE "account"."plan" AS ENUM('free', 'plus', 'pro', 'business');--> statement-breakpoint
CREATE TYPE "account"."sso_protocol" AS ENUM('oidc', 'saml');--> statement-breakpoint
CREATE TYPE "account"."subscription_status" AS ENUM('active', 'past_due', 'canceled');--> statement-breakpoint
CREATE TABLE "account"."accounts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"email" "citext" NOT NULL,
	"email_verified_at" timestamp with time zone,
	"password_hash" text,
	"display_name" text NOT NULL,
	"avatar_file_id" uuid,
	"locale" text DEFAULT 'en' NOT NULL,
	"status" "account"."account_status" DEFAULT 'active' NOT NULL,
	"failed_login_count" integer DEFAULT 0 NOT NULL,
	"locked_until" timestamp with time zone,
	"deletion_scheduled_at" timestamp with time zone,
	"home_region" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."audit_events" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"account_id" uuid,
	"type" text NOT NULL,
	"ip" "inet",
	"user_agent" text,
	"details" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."authorization_codes" (
	"code_hash" "bytea" PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"client_id" text NOT NULL,
	"redirect_uri" text NOT NULL,
	"code_challenge" text NOT NULL,
	"scope" text NOT NULL,
	"amr" text[] NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."backup_codes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"code_hash" "bytea" NOT NULL,
	"used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "account"."data_exports" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"status" "account"."export_status" DEFAULT 'pending' NOT NULL,
	"content" jsonb,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."devices" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"name" text NOT NULL,
	"platform" text NOT NULL,
	"client_version" text,
	"sync_cache_guid" text,
	"last_seen_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."email_tokens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"token_hash" "bytea" NOT NULL,
	"purpose" "account"."email_token_purpose" NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"consumed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."external_identities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"subject" text NOT NULL,
	"email" "citext",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."organization_members" (
	"organization_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"role" "account"."org_role" DEFAULT 'member' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "organization_members_organization_id_account_id_pk" PRIMARY KEY("organization_id","account_id")
);
--> statement-breakpoint
CREATE TABLE "account"."organizations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"domain" "citext" NOT NULL,
	"sso_protocol" "account"."sso_protocol",
	"sso_config" "bytea",
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."refresh_tokens" (
	"id" uuid PRIMARY KEY NOT NULL,
	"session_id" uuid NOT NULL,
	"family_id" uuid NOT NULL,
	"token_hash" "bytea" NOT NULL,
	"used_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."sessions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"device_id" uuid,
	"client_id" text NOT NULL,
	"amr" text[] NOT NULL,
	"ip" "inet",
	"user_agent" text,
	"last_used_at" timestamp with time zone DEFAULT now() NOT NULL,
	"idle_expires_at" timestamp with time zone NOT NULL,
	"absolute_expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."signing_keys" (
	"kid" text PRIMARY KEY NOT NULL,
	"private_key" "bytea" NOT NULL,
	"public_jwk" jsonb NOT NULL,
	"activates_at" timestamp with time zone NOT NULL,
	"retires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."subscriptions" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"plan" "account"."plan" DEFAULT 'free' NOT NULL,
	"status" "account"."subscription_status" DEFAULT 'active' NOT NULL,
	"provider" text,
	"provider_customer_id" text,
	"provider_subscription_id" text,
	"current_period_end" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sync"."entities" (
	"account_id" uuid NOT NULL,
	"id_string" text NOT NULL,
	"data_type" integer NOT NULL,
	"client_tag_hash" text,
	"parent_id_string" text,
	"server_defined_unique_tag" text,
	"version" bigint NOT NULL,
	"ctime" bigint NOT NULL,
	"mtime" bigint NOT NULL,
	"name" text DEFAULT '' NOT NULL,
	"deleted" boolean DEFAULT false NOT NULL,
	"folder" boolean DEFAULT false NOT NULL,
	"unique_position" "bytea",
	"specifics" "bytea" NOT NULL,
	"originator_cache_guid" text,
	"originator_client_item_id" text,
	CONSTRAINT "entities_account_id_id_string_pk" PRIMARY KEY("account_id","id_string")
);
--> statement-breakpoint
CREATE TABLE "sync"."stores" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"birthday" text NOT NULL,
	"next_version" bigint DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."totp_credentials" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"secret" "bytea" NOT NULL,
	"confirmed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."webauthn_credentials" (
	"id" text PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"public_key" "bytea" NOT NULL,
	"sign_count" bigint DEFAULT 0 NOT NULL,
	"transports" text[] DEFAULT '{}'::text[] NOT NULL,
	"backup_eligible" boolean DEFAULT false NOT NULL,
	"backup_state" boolean DEFAULT false NOT NULL,
	"name" text NOT NULL,
	"last_used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "account"."audit_events" ADD CONSTRAINT "audit_events_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."authorization_codes" ADD CONSTRAINT "authorization_codes_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."backup_codes" ADD CONSTRAINT "backup_codes_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."data_exports" ADD CONSTRAINT "data_exports_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."devices" ADD CONSTRAINT "devices_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."email_tokens" ADD CONSTRAINT "email_tokens_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."external_identities" ADD CONSTRAINT "external_identities_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."organization_members" ADD CONSTRAINT "organization_members_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "account"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."organization_members" ADD CONSTRAINT "organization_members_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."refresh_tokens" ADD CONSTRAINT "refresh_tokens_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "account"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."sessions" ADD CONSTRAINT "sessions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."sessions" ADD CONSTRAINT "sessions_device_id_devices_id_fk" FOREIGN KEY ("device_id") REFERENCES "account"."devices"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."subscriptions" ADD CONSTRAINT "subscriptions_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync"."entities" ADD CONSTRAINT "entities_account_id_stores_account_id_fk" FOREIGN KEY ("account_id") REFERENCES "sync"."stores"("account_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sync"."stores" ADD CONSTRAINT "stores_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."totp_credentials" ADD CONSTRAINT "totp_credentials_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."webauthn_credentials" ADD CONSTRAINT "webauthn_credentials_account_id_accounts_id_fk" FOREIGN KEY ("account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "accounts_email_key" ON "account"."accounts" USING btree ("email");--> statement-breakpoint
CREATE INDEX "audit_events_account_created_idx" ON "account"."audit_events" USING btree ("account_id","created_at");--> statement-breakpoint
CREATE INDEX "backup_codes_account_idx" ON "account"."backup_codes" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "data_exports_account_idx" ON "account"."data_exports" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "devices_account_idx" ON "account"."devices" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "devices_account_cache_guid_key" ON "account"."devices" USING btree ("account_id","sync_cache_guid");--> statement-breakpoint
CREATE UNIQUE INDEX "email_tokens_hash_key" ON "account"."email_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "email_tokens_account_idx" ON "account"."email_tokens" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "external_identities_provider_subject_key" ON "account"."external_identities" USING btree ("provider","subject");--> statement-breakpoint
CREATE INDEX "external_identities_account_idx" ON "account"."external_identities" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "organization_members_account_idx" ON "account"."organization_members" USING btree ("account_id");--> statement-breakpoint
CREATE UNIQUE INDEX "organizations_domain_key" ON "account"."organizations" USING btree ("domain");--> statement-breakpoint
CREATE UNIQUE INDEX "refresh_tokens_hash_key" ON "account"."refresh_tokens" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "refresh_tokens_family_idx" ON "account"."refresh_tokens" USING btree ("family_id");--> statement-breakpoint
CREATE INDEX "sessions_account_idx" ON "account"."sessions" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "entities_updates_idx" ON "sync"."entities" USING btree ("account_id","data_type","version");--> statement-breakpoint
CREATE UNIQUE INDEX "entities_client_tag_key" ON "sync"."entities" USING btree ("account_id","data_type","client_tag_hash") WHERE "sync"."entities"."client_tag_hash" is not null;--> statement-breakpoint
CREATE INDEX "webauthn_credentials_account_idx" ON "account"."webauthn_credentials" USING btree ("account_id");

-- Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
-- Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
-- Support: support@danaco-group.pl
