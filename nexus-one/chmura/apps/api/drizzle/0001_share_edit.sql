ALTER TYPE "cloud"."share_permission" ADD VALUE 'edit';--> statement-breakpoint
ALTER TABLE "cloud"."shares" ADD COLUMN "owner_plan" text DEFAULT 'free' NOT NULL;