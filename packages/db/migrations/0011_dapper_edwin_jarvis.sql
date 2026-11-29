CREATE TABLE "app"."invoice_counters" (
	"year" smallint PRIMARY KEY NOT NULL,
	"last" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."invoices" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid,
	"payment_id" uuid,
	"number" text NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ref"."plan_prices" (
	"plan" text NOT NULL,
	"currency_code" char(3) NOT NULL,
	"monthly" bigint NOT NULL,
	"valid_from" date NOT NULL,
	CONSTRAINT "plan_prices_plan_currency_code_valid_from_pk" PRIMARY KEY("plan","currency_code","valid_from"),
	CONSTRAINT "plan_prices_plan" CHECK ("ref"."plan_prices"."plan" in ('essentiel', 'pro', 'business')),
	CONSTRAINT "plan_prices_monthly" CHECK ("ref"."plan_prices"."monthly" > 0)
);
--> statement-breakpoint
CREATE TABLE "app"."referral_codes" (
	"agency_id" uuid PRIMARY KEY NOT NULL,
	"code" text NOT NULL,
	CONSTRAINT "referral_codes_code_unique" UNIQUE("code")
);
--> statement-breakpoint
CREATE TABLE "app"."referrals" (
	"id" uuid PRIMARY KEY NOT NULL,
	"referrer_agency_id" uuid NOT NULL,
	"referred_agency_id" uuid NOT NULL,
	"days_earned" integer,
	"rewarded_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "referrals_self" CHECK ("app"."referrals"."referrer_agency_id" <> "app"."referrals"."referred_agency_id")
);
--> statement-breakpoint
CREATE TABLE "app"."subscription_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"plan" text,
	"days" integer,
	"payment_id" uuid,
	"reason" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_events_kind" CHECK ("app"."subscription_events"."kind" in ('trial_started', 'paid', 'days_offered'))
);
--> statement-breakpoint
CREATE TABLE "app"."subscription_payments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"plan" text NOT NULL,
	"months" smallint NOT NULL,
	"amount" bigint NOT NULL,
	"currency_code" char(3) NOT NULL,
	"method" text NOT NULL,
	"phone" text,
	"status" text DEFAULT 'initiated' NOT NULL,
	"kpay_id" text,
	"kpay_reference" text,
	"failure" text,
	"checked_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"client_request_id" uuid NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscription_payments_plan" CHECK ("app"."subscription_payments"."plan" in ('essentiel', 'pro', 'business')),
	CONSTRAINT "subscription_payments_months" CHECK ("app"."subscription_payments"."months" in (1, 3, 6, 12)),
	CONSTRAINT "subscription_payments_amount" CHECK ("app"."subscription_payments"."amount" > 0),
	CONSTRAINT "subscription_payments_method" CHECK ("app"."subscription_payments"."method" in ('orange', 'mtn', 'card')),
	CONSTRAINT "subscription_payments_status" CHECK ("app"."subscription_payments"."status" in ('initiated', 'pending', 'succeeded', 'failed', 'cancelled'))
);
--> statement-breakpoint
CREATE TABLE "app"."subscriptions" (
	"agency_id" uuid PRIMARY KEY NOT NULL,
	"plan" text NOT NULL,
	"trial_ends_at" timestamp with time zone NOT NULL,
	"paid_until" timestamp with time zone,
	"last_months" smallint,
	"next_plan" text,
	"next_plan_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "subscriptions_plan" CHECK ("app"."subscriptions"."plan" in ('essentiel', 'pro', 'business')),
	CONSTRAINT "subscriptions_next_plan" CHECK ("app"."subscriptions"."next_plan" is null or "app"."subscriptions"."next_plan" in ('essentiel', 'pro', 'business'))
);
--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."invoices" ADD CONSTRAINT "invoices_payment_id_subscription_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "app"."subscription_payments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."referral_codes" ADD CONSTRAINT "referral_codes_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."referrals" ADD CONSTRAINT "referrals_referrer_agency_id_agencies_id_fk" FOREIGN KEY ("referrer_agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."referrals" ADD CONSTRAINT "referrals_referred_agency_id_agencies_id_fk" FOREIGN KEY ("referred_agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."subscription_events" ADD CONSTRAINT "subscription_events_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."subscription_events" ADD CONSTRAINT "subscription_events_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" ADD CONSTRAINT "subscription_payments_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."subscription_payments" ADD CONSTRAINT "subscription_payments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."subscriptions" ADD CONSTRAINT "subscriptions_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_payment" ON "app"."invoices" USING btree ("payment_id");--> statement-breakpoint
CREATE UNIQUE INDEX "invoices_number" ON "app"."invoices" USING btree ("number");--> statement-breakpoint
CREATE UNIQUE INDEX "referrals_referred" ON "app"."referrals" USING btree ("referred_agency_id");--> statement-breakpoint
CREATE INDEX "referrals_referrer" ON "app"."referrals" USING btree ("referrer_agency_id");--> statement-breakpoint
CREATE INDEX "subscription_events_agency" ON "app"."subscription_events" USING btree ("agency_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_payments_request" ON "app"."subscription_payments" USING btree ("agency_id","client_request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscription_payments_kpay" ON "app"."subscription_payments" USING btree ("kpay_reference");--> statement-breakpoint
CREATE INDEX "subscription_payments_agency" ON "app"."subscription_payments" USING btree ("agency_id","created_at");