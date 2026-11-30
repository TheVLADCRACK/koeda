ALTER TABLE "app"."subscription_payments" DROP CONSTRAINT "subscription_payments_agency_id_agencies_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" ALTER COLUMN "agency_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" ADD CONSTRAINT "subscription_payments_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE set null ON UPDATE no action;