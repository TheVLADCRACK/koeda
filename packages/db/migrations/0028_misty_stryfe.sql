CREATE TABLE "ops"."health_checks" (
	"service" text NOT NULL,
	"day" date NOT NULL,
	"ok" integer DEFAULT 0 NOT NULL,
	"total" integer DEFAULT 0 NOT NULL,
	"last_ok" boolean,
	"last_note" text,
	"last_at" timestamp with time zone,
	CONSTRAINT "health_checks_service_day_pk" PRIMARY KEY("service","day")
);
--> statement-breakpoint
CREATE TABLE "ops"."host_metrics" (
	"at" timestamp with time zone PRIMARY KEY NOT NULL,
	"cpu" integer NOT NULL,
	"memory" integer NOT NULL,
	"disk" integer NOT NULL,
	"cores" integer NOT NULL,
	"memory_gb" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ops"."route_stats" (
	"hour" timestamp with time zone NOT NULL,
	"route" text NOT NULL,
	"count" integer NOT NULL,
	"errors" integer NOT NULL,
	"buckets" integer[] NOT NULL,
	CONSTRAINT "route_stats_hour_route_pk" PRIMARY KEY("hour","route")
);
