CREATE TABLE "ops"."payment_routing" (
	"id" integer PRIMARY KEY NOT NULL,
	"mode" text DEFAULT 'auto' NOT NULL,
	"kpay_down_until" timestamp with time zone,
	"kpay_down_reason" text,
	"updated_by" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payment_routing_single" CHECK ("ops"."payment_routing"."id" = 1),
	CONSTRAINT "payment_routing_mode" CHECK ("ops"."payment_routing"."mode" in ('auto', 'kpay', 'saspay'))
);
--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" DROP CONSTRAINT "subscription_payments_method";--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" ADD COLUMN "provider" text DEFAULT 'kpay' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" ADD CONSTRAINT "subscription_payments_provider" CHECK ("app"."subscription_payments"."provider" in ('kpay', 'saspay'));--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" ADD CONSTRAINT "subscription_payments_method" CHECK ("app"."subscription_payments"."method" in ('orange', 'mtn', 'card', 'checkout'));