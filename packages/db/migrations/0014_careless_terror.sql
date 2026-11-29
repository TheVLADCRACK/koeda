ALTER TABLE "admin"."two_factor" ADD COLUMN "verified" boolean DEFAULT true;--> statement-breakpoint
ALTER TABLE "admin"."two_factor" ADD COLUMN "failed_verification_count" integer DEFAULT 0;--> statement-breakpoint
ALTER TABLE "admin"."two_factor" ADD COLUMN "locked_until" timestamp with time zone;