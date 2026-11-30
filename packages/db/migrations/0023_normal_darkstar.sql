CREATE TABLE "admin"."deletion_requests" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid,
	"agency_name" text NOT NULL,
	"reason" text NOT NULL,
	"status" text DEFAULT 'code' NOT NULL,
	"requested_by" uuid,
	"requested_by_name" text NOT NULL,
	"code_hash" text,
	"code_expires_at" timestamp with time zone,
	"code_attempts" integer DEFAULT 0 NOT NULL,
	"execute_at" timestamp with time zone,
	"cancelled_by_name" text,
	"cancelled_at" timestamp with time zone,
	"executed_at" timestamp with time zone,
	"request_id" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "deletion_status_check" CHECK ("admin"."deletion_requests"."status" in ('code', 'scheduled', 'cancelled', 'done'))
);
--> statement-breakpoint
ALTER TABLE "admin"."deletion_requests" ADD CONSTRAINT "deletion_requests_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "admin"."deletion_requests" ADD CONSTRAINT "deletion_requests_requested_by_user_id_fk" FOREIGN KEY ("requested_by") REFERENCES "admin"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "deletion_request" ON "admin"."deletion_requests" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "deletion_status" ON "admin"."deletion_requests" USING btree ("status","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "deletion_open" ON "admin"."deletion_requests" USING btree ("agency_id") WHERE "admin"."deletion_requests"."status" in ('code', 'scheduled');