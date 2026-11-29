ALTER TABLE "app"."agencies" ADD COLUMN "delivery_hour_start" smallint DEFAULT 7 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "delivery_hour_end" smallint DEFAULT 18 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "statement_reminder_hour" smallint DEFAULT 20 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "wait_alert_minutes" smallint DEFAULT 30 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "order_sound_enabled" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_delivery_hours" CHECK ("app"."agencies"."delivery_hour_start" between 0 and 23 and "app"."agencies"."delivery_hour_end" between 1 and 24 and "app"."agencies"."delivery_hour_start" < "app"."agencies"."delivery_hour_end");--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_statement_reminder_hour" CHECK ("app"."agencies"."statement_reminder_hour" between 0 and 23);--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_wait_alert_minutes" CHECK ("app"."agencies"."wait_alert_minutes" between 1 and 240);