CREATE TABLE "ops"."app_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL,
	"level" text NOT NULL,
	"service" text NOT NULL,
	"request_id" text,
	"message" text NOT NULL
);
--> statement-breakpoint
CREATE INDEX "app_logs_at" ON "ops"."app_logs" USING btree ("at");