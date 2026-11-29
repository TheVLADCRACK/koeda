CREATE TABLE "app"."cash_discrepancies" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"reason" text NOT NULL,
	"decision" text,
	"decided_by" uuid,
	"decided_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_discrepancies_amount" CHECK ("app"."cash_discrepancies"."amount" > 0),
	CONSTRAINT "cash_discrepancies_reason" CHECK (char_length("app"."cash_discrepancies"."reason") between 3 and 200),
	CONSTRAINT "cash_discrepancies_decision" CHECK ("app"."cash_discrepancies"."decision" in ('carry_over', 'loss'))
);
--> statement-breakpoint
CREATE TABLE "app"."cash_handovers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"amount" bigint NOT NULL,
	"reverses" uuid,
	"note" text,
	"client_request_id" uuid NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cash_handovers_amount" CHECK ("app"."cash_handovers"."amount" <> 0),
	CONSTRAINT "cash_handovers_note" CHECK (char_length("app"."cash_handovers"."note") <= 200)
);
--> statement-breakpoint
CREATE TABLE "app"."disputes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"claim" text NOT NULL,
	"response" text,
	"opened_by" uuid,
	"closed_by" uuid,
	"closed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "disputes_claim" CHECK (char_length("app"."disputes"."claim") between 3 and 500),
	CONSTRAINT "disputes_response" CHECK (char_length("app"."disputes"."response") <= 500)
);
--> statement-breakpoint
CREATE TABLE "app"."money_counters" (
	"agency_id" uuid PRIMARY KEY NOT NULL,
	"statement" integer DEFAULT 0 NOT NULL,
	"receipt" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."parcel_returns" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"order_id" uuid NOT NULL,
	"driver_id" uuid,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."partner_transfers" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"amount" bigint NOT NULL,
	"method" text NOT NULL,
	"payout_number" text,
	"holder_name" text,
	"reference" text,
	"receipt_number" integer NOT NULL,
	"statement_number" integer,
	"reverses" uuid,
	"client_request_id" uuid NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "partner_transfers_kind" CHECK ("app"."partner_transfers"."kind" in ('payout', 'payment')),
	CONSTRAINT "partner_transfers_amount" CHECK ("app"."partner_transfers"."amount" <> 0),
	CONSTRAINT "partner_transfers_reference" CHECK (char_length("app"."partner_transfers"."reference") <= 80)
);
--> statement-breakpoint
CREATE TABLE "app"."statements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"day" date NOT NULL,
	"collected" bigint NOT NULL,
	"fees" bigint NOT NULL,
	"net" bigint NOT NULL,
	"balance" bigint NOT NULL,
	"sent_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."cash_discrepancies" ADD CONSTRAINT "cash_discrepancies_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."cash_discrepancies" ADD CONSTRAINT "cash_discrepancies_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."cash_discrepancies" ADD CONSTRAINT "cash_discrepancies_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."cash_discrepancies" ADD CONSTRAINT "cash_discrepancies_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."cash_handovers" ADD CONSTRAINT "cash_handovers_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."cash_handovers" ADD CONSTRAINT "cash_handovers_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."cash_handovers" ADD CONSTRAINT "cash_handovers_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disputes" ADD CONSTRAINT "disputes_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disputes" ADD CONSTRAINT "disputes_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "app"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disputes" ADD CONSTRAINT "disputes_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disputes" ADD CONSTRAINT "disputes_opened_by_user_id_fk" FOREIGN KEY ("opened_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."disputes" ADD CONSTRAINT "disputes_closed_by_user_id_fk" FOREIGN KEY ("closed_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."money_counters" ADD CONSTRAINT "money_counters_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."parcel_returns" ADD CONSTRAINT "parcel_returns_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."parcel_returns" ADD CONSTRAINT "parcel_returns_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "app"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."parcel_returns" ADD CONSTRAINT "parcel_returns_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."parcel_returns" ADD CONSTRAINT "parcel_returns_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."partner_transfers" ADD CONSTRAINT "partner_transfers_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."partner_transfers" ADD CONSTRAINT "partner_transfers_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."partner_transfers" ADD CONSTRAINT "partner_transfers_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."statements" ADD CONSTRAINT "statements_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."statements" ADD CONSTRAINT "statements_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."statements" ADD CONSTRAINT "statements_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "cash_discrepancies_driver" ON "app"."cash_discrepancies" USING btree ("agency_id","driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cash_handovers_request" ON "app"."cash_handovers" USING btree ("agency_id","client_request_id");--> statement-breakpoint
CREATE INDEX "cash_handovers_driver" ON "app"."cash_handovers" USING btree ("agency_id","driver_id","created_at");--> statement-breakpoint
CREATE INDEX "disputes_open" ON "app"."disputes" USING btree ("agency_id") WHERE "app"."disputes"."closed_at" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "parcel_returns_order" ON "app"."parcel_returns" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_transfers_request" ON "app"."partner_transfers" USING btree ("agency_id","client_request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "partner_transfers_receipt" ON "app"."partner_transfers" USING btree ("agency_id","receipt_number");--> statement-breakpoint
CREATE INDEX "partner_transfers_partner" ON "app"."partner_transfers" USING btree ("agency_id","partner_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "statements_partner_day" ON "app"."statements" USING btree ("agency_id","partner_id","day");--> statement-breakpoint
CREATE UNIQUE INDEX "statements_number" ON "app"."statements" USING btree ("agency_id","number");--> statement-breakpoint
CREATE INDEX "orders_agency_driver" ON "app"."orders" USING btree ("agency_id","driver_id","status");