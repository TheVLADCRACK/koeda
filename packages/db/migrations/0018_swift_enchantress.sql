ALTER TABLE "app"."cash_handovers" ADD COLUMN "number" integer;--> statement-breakpoint
ALTER TABLE "app"."money_counters" ADD COLUMN "handover" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "cash_handovers_number" ON "app"."cash_handovers" USING btree ("agency_id","number");