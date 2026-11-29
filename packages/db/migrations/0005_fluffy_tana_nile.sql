CREATE TABLE "app"."order_counters" (
	"agency_id" uuid PRIMARY KEY NOT NULL,
	"last" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."order_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"from_status" text,
	"to_status" text,
	"actor_type" text NOT NULL,
	"actor_id" uuid,
	"reason_id" uuid,
	"text" text,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "order_events_actor" CHECK ("app"."order_events"."actor_type" in ('member', 'driver', 'partner', 'system'))
);
--> statement-breakpoint
CREATE TABLE "app"."order_items" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"label" text NOT NULL,
	"quantity" integer NOT NULL,
	"position" smallint NOT NULL,
	CONSTRAINT "order_items_quantity" CHECK ("app"."order_items"."quantity" between 1 and 999),
	CONSTRAINT "order_items_label" CHECK (char_length("app"."order_items"."label") between 1 and 120)
);
--> statement-breakpoint
CREATE TABLE "app"."orders" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"partner_id" uuid NOT NULL,
	"type" text DEFAULT 'delivery' NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"driver_id" uuid,
	"amount_to_collect" bigint NOT NULL,
	"fee" bigint NOT NULL,
	"shipment_cost" bigint,
	"delivery_hour" smallint,
	"place" text NOT NULL,
	"customer_phone" text NOT NULL,
	"note" text,
	"rescheduled_text" text,
	"origin" text NOT NULL,
	"client_request_id" uuid NOT NULL,
	"created_by" uuid,
	"launched_at" timestamp with time zone,
	"closed_at" timestamp with time zone,
	"pii_purged_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "orders_type" CHECK ("app"."orders"."type" in ('delivery', 'shipment', 'return')),
	CONSTRAINT "orders_status" CHECK ("app"."orders"."status" in ('pending', 'in_progress', 'delivered', 'failed', 'cancelled')),
	CONSTRAINT "orders_origin" CHECK ("app"."orders"."origin" in ('paste', 'form', 'partner', 'import')),
	CONSTRAINT "orders_amounts" CHECK ("app"."orders"."amount_to_collect" >= 0 and "app"."orders"."fee" >= 0 and coalesce("app"."orders"."shipment_cost", 0) between 0 and "app"."orders"."fee"),
	CONSTRAINT "orders_shipment_collect" CHECK ("app"."orders"."type" <> 'shipment' or "app"."orders"."amount_to_collect" = 0),
	CONSTRAINT "orders_hour" CHECK ("app"."orders"."delivery_hour" between 0 and 23),
	CONSTRAINT "orders_place" CHECK (char_length("app"."orders"."place") between 1 and 120),
	CONSTRAINT "orders_phone" CHECK ("app"."orders"."customer_phone" ~ '^\+[1-9][0-9]{6,14}$'),
	CONSTRAINT "orders_note" CHECK (char_length("app"."orders"."note") <= 500)
);
--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "onboarding_first_order_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "app"."order_counters" ADD CONSTRAINT "order_counters_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."order_events" ADD CONSTRAINT "order_events_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."order_events" ADD CONSTRAINT "order_events_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "app"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."order_events" ADD CONSTRAINT "order_events_reason_id_reasons_id_fk" FOREIGN KEY ("reason_id") REFERENCES "app"."reasons"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."order_items" ADD CONSTRAINT "order_items_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."order_items" ADD CONSTRAINT "order_items_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "app"."orders"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."orders" ADD CONSTRAINT "orders_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."orders" ADD CONSTRAINT "orders_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."orders" ADD CONSTRAINT "orders_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."orders" ADD CONSTRAINT "orders_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_events_order" ON "app"."order_events" USING btree ("order_id","occurred_at");--> statement-breakpoint
CREATE INDEX "order_items_order" ON "app"."order_items" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_agency_number" ON "app"."orders" USING btree ("agency_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "orders_agency_request" ON "app"."orders" USING btree ("agency_id","client_request_id");--> statement-breakpoint
CREATE INDEX "orders_agency_status" ON "app"."orders" USING btree ("agency_id","status","created_at");--> statement-breakpoint
CREATE INDEX "orders_agency_phone" ON "app"."orders" USING btree ("agency_id","customer_phone");