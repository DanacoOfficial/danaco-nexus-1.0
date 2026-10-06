CREATE SCHEMA "assistant";
--> statement-breakpoint
CREATE TYPE "assistant"."message_role" AS ENUM('user', 'assistant', 'system');--> statement-breakpoint
CREATE TYPE "assistant"."provider" AS ENUM('openai', 'anthropic', 'gemini', 'ollama', 'openrouter');--> statement-breakpoint
CREATE TABLE "assistant"."conversations" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"account_id" uuid NOT NULL,
	"title" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"deleted_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "assistant"."messages" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"conversation_id" uuid NOT NULL,
	"role" "assistant"."message_role" NOT NULL,
	"content" text NOT NULL,
	"provider" "assistant"."provider",
	"model" text,
	"input_tokens" integer,
	"output_tokens" integer,
	"finish_reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assistant"."provider_keys" (
	"id" uuid PRIMARY KEY DEFAULT uuidv7() NOT NULL,
	"account_id" uuid NOT NULL,
	"provider" "assistant"."provider" NOT NULL,
	"secret" "bytea" NOT NULL,
	"label" text NOT NULL,
	"last_four" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "assistant"."usage_counters" (
	"account_id" uuid NOT NULL,
	"period" date NOT NULL,
	"tokens" bigint DEFAULT 0 NOT NULL,
	"requests" integer DEFAULT 0 NOT NULL,
	"own_key_tokens" bigint DEFAULT 0 NOT NULL,
	CONSTRAINT "usage_counters_account_id_period_pk" PRIMARY KEY("account_id","period")
);
--> statement-breakpoint
ALTER TABLE "assistant"."messages" ADD CONSTRAINT "messages_conversation_id_conversations_id_fk" FOREIGN KEY ("conversation_id") REFERENCES "assistant"."conversations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "conversations_account_updated_idx" ON "assistant"."conversations" USING btree ("account_id","updated_at" DESC NULLS LAST,"id" DESC NULLS LAST) WHERE "assistant"."conversations"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "messages_conversation_idx" ON "assistant"."messages" USING btree ("conversation_id","id");--> statement-breakpoint
CREATE INDEX "provider_keys_account_idx" ON "assistant"."provider_keys" USING btree ("account_id");