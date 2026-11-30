CREATE TABLE "ops"."announcements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"title" jsonb NOT NULL,
	"body" jsonb NOT NULL,
	"cta" jsonb,
	"cta_url" text,
	"target" jsonb NOT NULL,
	"agency_ids" uuid[] NOT NULL,
	"status" text DEFAULT 'draft' NOT NULL,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone,
	"created_by" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "announcements_status" CHECK ("ops"."announcements"."status" in ('draft', 'live', 'stopped')),
	CONSTRAINT "announcements_cta_url" CHECK ("ops"."announcements"."cta_url" is null or "ops"."announcements"."cta_url" ~ '^/[a-z0-9/_-]*$')
);
--> statement-breakpoint
CREATE TABLE "app"."announcement_events" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"announcement_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "announcement_events_kind" CHECK ("app"."announcement_events"."kind" in ('view', 'click', 'dismiss'))
);
--> statement-breakpoint
ALTER TABLE "app"."announcement_events" ADD CONSTRAINT "announcement_events_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."announcement_events" ADD CONSTRAINT "announcement_events_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "announcements_live" ON "ops"."announcements" USING btree ("status","starts_at");--> statement-breakpoint
CREATE UNIQUE INDEX "announcement_events_once" ON "app"."announcement_events" USING btree ("announcement_id","user_id","kind");--> statement-breakpoint
CREATE INDEX "announcement_events_ann" ON "app"."announcement_events" USING btree ("announcement_id");