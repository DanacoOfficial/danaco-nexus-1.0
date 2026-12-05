CREATE TYPE "account"."family_filter_mode" AS ENUM('blocklist', 'allowlist');--> statement-breakpoint
CREATE TABLE "account"."family_filters" (
	"child_account_id" uuid PRIMARY KEY NOT NULL,
	"mode" "account"."family_filter_mode" DEFAULT 'blocklist' NOT NULL,
	"allowed_hosts" text[] DEFAULT '{}'::text[] NOT NULL,
	"blocked_hosts" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."family_invites" (
	"code_hash" "bytea" PRIMARY KEY NOT NULL,
	"parent_account_id" uuid NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "account"."family_links" (
	"parent_account_id" uuid NOT NULL,
	"child_account_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "family_links_parent_account_id_child_account_id_pk" PRIMARY KEY("parent_account_id","child_account_id")
);
--> statement-breakpoint
ALTER TABLE "account"."family_filters" ADD CONSTRAINT "family_filters_child_account_id_accounts_id_fk" FOREIGN KEY ("child_account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."family_invites" ADD CONSTRAINT "family_invites_parent_account_id_accounts_id_fk" FOREIGN KEY ("parent_account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."family_links" ADD CONSTRAINT "family_links_parent_account_id_accounts_id_fk" FOREIGN KEY ("parent_account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "account"."family_links" ADD CONSTRAINT "family_links_child_account_id_accounts_id_fk" FOREIGN KEY ("child_account_id") REFERENCES "account"."accounts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "family_invites_parent_idx" ON "account"."family_invites" USING btree ("parent_account_id");--> statement-breakpoint
CREATE INDEX "family_links_child_idx" ON "account"."family_links" USING btree ("child_account_id");