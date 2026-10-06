CREATE SCHEMA "cloud";
--> statement-breakpoint
CREATE TYPE "cloud"."node_kind" AS ENUM('folder', 'file');--> statement-breakpoint
CREATE TYPE "cloud"."scan_status" AS ENUM('pending', 'clean', 'infected', 'unscanned');--> statement-breakpoint
CREATE TYPE "cloud"."share_permission" AS ENUM('view', 'download');--> statement-breakpoint
CREATE TYPE "cloud"."upload_kind" AS ENUM('file', 'backup');--> statement-breakpoint
CREATE TABLE "cloud"."account_keys" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"wrapped_dek" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cloud"."avatars" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"file_id" uuid NOT NULL,
	"object_key" text NOT NULL,
	"content_type" text NOT NULL,
	"size" bigint NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cloud"."backups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"device_name" text NOT NULL,
	"profile_name" text NOT NULL,
	"object_key" text NOT NULL,
	"nonce_prefix" "bytea" NOT NULL,
	"size" bigint NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cloud"."file_versions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"node_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"version_no" integer NOT NULL,
	"object_key" text NOT NULL,
	"nonce_prefix" "bytea" NOT NULL,
	"size" bigint NOT NULL,
	"sha256" "bytea",
	"scan_status" "cloud"."scan_status" DEFAULT 'pending' NOT NULL,
	"scan_detail" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cloud"."nodes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"parent_id" uuid,
	"kind" "cloud"."node_kind" NOT NULL,
	"name" text NOT NULL,
	"current_version_id" uuid,
	"mime_type" text,
	"size" bigint DEFAULT 0 NOT NULL,
	"trashed_at" timestamp with time zone,
	"trash_root_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cloud"."shares" (
	"id" uuid PRIMARY KEY NOT NULL,
	"node_id" uuid NOT NULL,
	"account_id" uuid NOT NULL,
	"token_hash" "bytea" NOT NULL,
	"permission" "cloud"."share_permission" NOT NULL,
	"password_hash" text,
	"expires_at" timestamp with time zone,
	"revoked_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cloud"."uploads" (
	"id" uuid PRIMARY KEY NOT NULL,
	"account_id" uuid NOT NULL,
	"kind" "cloud"."upload_kind" NOT NULL,
	"parent_id" uuid,
	"node_id" uuid,
	"name" text NOT NULL,
	"mime_type" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"length" bigint NOT NULL,
	"offset" bigint DEFAULT 0 NOT NULL,
	"sealed_bytes" bigint DEFAULT 0 NOT NULL,
	"tail" "bytea",
	"object_key" text NOT NULL,
	"nonce_prefix" "bytea" NOT NULL,
	"s3_upload_id" text NOT NULL,
	"parts" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cloud"."usage" (
	"account_id" uuid PRIMARY KEY NOT NULL,
	"bytes_used" bigint DEFAULT 0 NOT NULL,
	"bytes_reserved" bigint DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cloud"."file_versions" ADD CONSTRAINT "file_versions_node_id_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "cloud"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cloud"."shares" ADD CONSTRAINT "shares_node_id_nodes_id_fk" FOREIGN KEY ("node_id") REFERENCES "cloud"."nodes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "backups_account_idx" ON "cloud"."backups" USING btree ("account_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "file_versions_node_version_key" ON "cloud"."file_versions" USING btree ("node_id","version_no");--> statement-breakpoint
CREATE INDEX "file_versions_scan_idx" ON "cloud"."file_versions" USING btree ("scan_status","created_at");--> statement-breakpoint
CREATE INDEX "nodes_children_idx" ON "cloud"."nodes" USING btree ("account_id","parent_id");--> statement-breakpoint
CREATE INDEX "nodes_trash_idx" ON "cloud"."nodes" USING btree ("account_id","trash_root_id");--> statement-breakpoint
CREATE UNIQUE INDEX "nodes_root_key" ON "cloud"."nodes" USING btree ("account_id") WHERE "cloud"."nodes"."parent_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "nodes_name_key" ON "cloud"."nodes" USING btree ("account_id","parent_id",lower("name")) WHERE "cloud"."nodes"."trashed_at" is null and "cloud"."nodes"."parent_id" is not null;--> statement-breakpoint
CREATE UNIQUE INDEX "shares_token_key" ON "cloud"."shares" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "shares_node_idx" ON "cloud"."shares" USING btree ("node_id");--> statement-breakpoint
CREATE INDEX "uploads_account_idx" ON "cloud"."uploads" USING btree ("account_id");--> statement-breakpoint
CREATE INDEX "uploads_expiry_idx" ON "cloud"."uploads" USING btree ("expires_at");