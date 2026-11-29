CREATE TABLE "app"."members" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"is_owner" boolean DEFAULT false NOT NULL,
	"permissions" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "app"."onboarding_answers" (
	"agency_id" uuid NOT NULL,
	"question_id" uuid NOT NULL,
	"option_key" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "onboarding_answers_agency_id_question_id_pk" PRIMARY KEY("agency_id","question_id")
);
--> statement-breakpoint
CREATE TABLE "ref"."cities" (
	"id" uuid PRIMARY KEY NOT NULL,
	"country_code" char(2) NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "cities_country_name" UNIQUE("country_code","name")
);
--> statement-breakpoint
CREATE TABLE "ref"."onboarding_questions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"version" smallint NOT NULL,
	"position" smallint NOT NULL,
	"active" boolean DEFAULT true NOT NULL,
	"label" jsonb NOT NULL,
	"options" jsonb NOT NULL,
	CONSTRAINT "onboarding_questions_key_version" UNIQUE("key","version")
);
--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "country_code" char(2) NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "currency_code" char(3) NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "timezone" text NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "city" text NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "order_prefix" text NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "onboarding_completed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "app"."members" ADD CONSTRAINT "members_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."members" ADD CONSTRAINT "members_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."onboarding_answers" ADD CONSTRAINT "onboarding_answers_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."onboarding_answers" ADD CONSTRAINT "onboarding_answers_question_id_onboarding_questions_id_fk" FOREIGN KEY ("question_id") REFERENCES "ref"."onboarding_questions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "ref"."cities" ADD CONSTRAINT "cities_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "ref"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "members_user_unique" ON "app"."members" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "members_one_owner" ON "app"."members" USING btree ("agency_id") WHERE "app"."members"."is_owner";--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_country_code_countries_code_fk" FOREIGN KEY ("country_code") REFERENCES "ref"."countries"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_currency_code_currencies_code_fk" FOREIGN KEY ("currency_code") REFERENCES "ref"."currencies"("code") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_timezone_timezones_id_fk" FOREIGN KEY ("timezone") REFERENCES "ref"."timezones"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_name_length" CHECK (char_length("app"."agencies"."name") between 1 and 80);--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_city_length" CHECK (char_length("app"."agencies"."city") between 1 and 80);--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD CONSTRAINT "agencies_order_prefix" CHECK ("app"."agencies"."order_prefix" ~ '^[A-Z0-9]{1,4}$');