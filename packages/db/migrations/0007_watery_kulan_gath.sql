CREATE TABLE "app"."driver_activation_codes" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"driver_id" uuid NOT NULL,
	"code_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"attempts" smallint DEFAULT 0 NOT NULL,
	"used_at" timestamp with time zone,
	"replaced_at" timestamp with time zone,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "app"."driver_activation_codes" ADD CONSTRAINT "driver_activation_codes_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."driver_activation_codes" ADD CONSTRAINT "driver_activation_codes_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "driver_codes_driver" ON "app"."driver_activation_codes" USING btree ("driver_id","created_at");