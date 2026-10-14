ALTER TABLE "account"."subscriptions" ALTER COLUMN "plan" SET DATA TYPE text;--> statement-breakpoint
ALTER TABLE "account"."subscriptions" ALTER COLUMN "plan" SET DEFAULT 'free'::text;--> statement-breakpoint
UPDATE "account"."subscriptions" SET "plan" = CASE "plan" WHEN 'plus' THEN 'standard' WHEN 'pro' THEN 'professional' WHEN 'business' THEN 'ultra' ELSE "plan" END;--> statement-breakpoint
DROP TYPE "account"."plan";--> statement-breakpoint
CREATE TYPE "account"."plan" AS ENUM('free', 'standard', 'premium', 'professional', 'ultra', 'bez_limitu');--> statement-breakpoint
ALTER TABLE "account"."subscriptions" ALTER COLUMN "plan" SET DEFAULT 'free'::"account"."plan";--> statement-breakpoint
ALTER TABLE "account"."subscriptions" ALTER COLUMN "plan" SET DATA TYPE "account"."plan" USING "plan"::"account"."plan";