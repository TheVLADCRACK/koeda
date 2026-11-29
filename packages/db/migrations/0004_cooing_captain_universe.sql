CREATE TABLE "ref"."mobile_money_operators" (
	"code" text PRIMARY KEY NOT NULL,
	"country_code" char(2) NOT NULL,
	"name" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."drivers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"name" text NOT NULL,
	"phone" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "drivers_name_length" CHECK (char_length("app"."drivers"."name") between 1 and 80),
	CONSTRAINT "drivers_phone" CHECK ("phone" ~ '^\+[1-9][0-9]{6,14}$'),
	CONSTRAINT "drivers_status" CHECK ("app"."drivers"."status" in ('pending', 'active', 'suspended', 'deleted'))
);
--> statement-breakpoint
CREATE TABLE "app"."partner_payout_numbers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"operator_code" text,
	"operator_other" text,
	"number" text NOT NULL,
	"holder_name" text NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "payout_numbers_position" CHECK ("app"."partner_payout_numbers"."position" in (1, 2)),
	CONSTRAINT "payout_numbers_operator" CHECK (("app"."partner_payout_numbers"."operator_code" is null) <> ("app"."partner_payout_numbers"."operator_other" is null)),
	CONSTRAINT "payout_numbers_number" CHECK ("number" ~ '^\+[1-9][0-9]{6,14}$'),
	CONSTRAINT "payout_numbers_holder" CHECK (char_length("app"."partner_payout_numbers"."holder_name") between 1 and 80)
);
--> statement-breakpoint
CREATE TABLE "app"."partners" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"display_name" text NOT NULL,
	"phone" text NOT NULL,
	"whatsapp" text NOT NULL,
	"type" text DEFAULT 'ecommerce' NOT NULL,
	"payout_frequency" text DEFAULT 'daily' NOT NULL,
	"notes" text,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partners_name_length" CHECK (char_length("app"."partners"."display_name") between 1 and 80),
	CONSTRAINT "partners_phone" CHECK ("phone" ~ '^\+[1-9][0-9]{6,14}$'),
	CONSTRAINT "partners_whatsapp" CHECK ("whatsapp" ~ '^\+[1-9][0-9]{6,14}$'),
	CONSTRAINT "partners_type" CHECK ("app"."partners"."type" in ('ecommerce', 'restaurant', 'shop', 'pharmacy', 'other')),
	CONSTRAINT "partners_frequency" CHECK ("app"."partners"."payout_frequency" in ('daily', 'weekly')),
	CONSTRAINT "partners_status" CHECK ("app"."partners"."status" in ('active', 'suspended', 'archived')),
	CONSTRAINT "partners_notes_length" CHECK (char_length("app"."partners"."notes") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "app"."reasons" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"default_key" text,
	"label" text,
	"hidden" boolean DEFAULT false NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "reasons_kind" CHECK ("app"."reasons"."kind" in ('cancel', 'failure')),
	CONSTRAINT "reasons_label" CHECK ("app"."reasons"."default_key" is not null or char_length("app"."reasons"."label") between 1 and 60)
);
--> statement-breakpoint
CREATE TABLE "app"."zone_places" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"zone_id" uuid NOT NULL,
	"place" text NOT NULL,
	"normalized" text NOT NULL,
	CONSTRAINT "zone_places_length" CHECK (char_length("app"."zone_places"."place") between 1 and 80)
);
--> statement-breakpoint
CREATE TABLE "app"."zones" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"name" text NOT NULL,
	"fee" bigint NOT NULL,
	"position" smallint DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "zones_name_length" CHECK (char_length("app"."zones"."name") between 1 and 40),
	CONSTRAINT "zones_fee" CHECK ("app"."zones"."fee" >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "onboarding_partners_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "ref"."mobile_money_operators" ADD CONSTRAINT "mobile_money_operators_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "ref"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."drivers" ADD CONSTRAINT "drivers_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."partner_payout_numbers" ADD CONSTRAINT "partner_payout_numbers_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."partner_payout_numbers" ADD CONSTRAINT "partner_payout_numbers_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."partner_payout_numbers" ADD CONSTRAINT "partner_payout_numbers_operator_code_mobile_money_operators_code_fk" FOREIGN KEY ("operator_code") REFERENCES "ref"."mobile_money_operators"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."partners" ADD CONSTRAINT "partners_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."reasons" ADD CONSTRAINT "reasons_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."zone_places" ADD CONSTRAINT "zone_places_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."zone_places" ADD CONSTRAINT "zone_places_zone_id_zones_id_fk" FOREIGN KEY ("zone_id") REFERENCES "app"."zones"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."zones" ADD CONSTRAINT "zones_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "drivers_agency_phone" ON "app"."drivers" USING btree ("agency_id","phone") WHERE "app"."drivers"."status" <> 'deleted';--> statement-breakpoint
CREATE UNIQUE INDEX "payout_numbers_partner_position" ON "app"."partner_payout_numbers" USING btree ("partner_id","position");--> statement-breakpoint
CREATE UNIQUE INDEX "partners_agency_name" ON "app"."partners" USING btree ("agency_id",lower("display_name"));--> statement-breakpoint
CREATE UNIQUE INDEX "reasons_agency_default" ON "app"."reasons" USING btree ("agency_id","kind","default_key");--> statement-breakpoint
CREATE UNIQUE INDEX "zone_places_agency_normalized" ON "app"."zone_places" USING btree ("agency_id","normalized");--> statement-breakpoint
CREATE INDEX "zone_places_zone" ON "app"."zone_places" USING btree ("zone_id");--> statement-breakpoint
CREATE UNIQUE INDEX "zones_agency_name" ON "app"."zones" USING btree ("agency_id",lower("name"));