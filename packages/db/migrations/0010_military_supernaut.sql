CREATE TABLE "app"."activity_log" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"actor_id" uuid,
	"kind" text NOT NULL,
	"data" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_log_kind" CHECK (char_length("app"."activity_log"."kind") between 1 and 60)
);
--> statement-breakpoint
CREATE TABLE "app"."bonuses" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"member_id" uuid,
	"driver_id" uuid,
	"amount" bigint NOT NULL,
	"reason" text NOT NULL,
	"on" date NOT NULL,
	"reverses" uuid,
	"client_request_id" uuid NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bonuses_person" CHECK (("app"."bonuses"."member_id" is null) <> ("app"."bonuses"."driver_id" is null)),
	CONSTRAINT "bonuses_amount" CHECK ("app"."bonuses"."amount" <> 0),
	CONSTRAINT "bonuses_reason" CHECK (char_length("app"."bonuses"."reason") between 3 and 200)
);
--> statement-breakpoint
CREATE TABLE "app"."employee_files" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"member_id" uuid,
	"driver_id" uuid,
	"salary" bigint,
	"hired_on" date,
	"notes" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "employee_files_person" CHECK (("app"."employee_files"."member_id" is null) <> ("app"."employee_files"."driver_id" is null)),
	CONSTRAINT "employee_files_salary" CHECK ("app"."employee_files"."salary" >= 0),
	CONSTRAINT "employee_files_notes" CHECK (char_length("app"."employee_files"."notes") <= 1000)
);
--> statement-breakpoint
CREATE TABLE "app"."payroll_payments" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"member_id" uuid,
	"driver_id" uuid,
	"month" date NOT NULL,
	"net" bigint NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "payroll_person" CHECK (("app"."payroll_payments"."member_id" is null) <> ("app"."payroll_payments"."driver_id" is null))
);
--> statement-breakpoint
ALTER TABLE "app"."agencies" ADD COLUMN "driver_commission" bigint;--> statement-breakpoint
ALTER TABLE "app"."activity_log" ADD CONSTRAINT "activity_log_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."activity_log" ADD CONSTRAINT "activity_log_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."bonuses" ADD CONSTRAINT "bonuses_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."bonuses" ADD CONSTRAINT "bonuses_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "app"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."bonuses" ADD CONSTRAINT "bonuses_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."bonuses" ADD CONSTRAINT "bonuses_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."employee_files" ADD CONSTRAINT "employee_files_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."employee_files" ADD CONSTRAINT "employee_files_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "app"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."employee_files" ADD CONSTRAINT "employee_files_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_payments" ADD CONSTRAINT "payroll_payments_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_payments" ADD CONSTRAINT "payroll_payments_member_id_members_id_fk" FOREIGN KEY ("member_id") REFERENCES "app"."members"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_payments" ADD CONSTRAINT "payroll_payments_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."payroll_payments" ADD CONSTRAINT "payroll_payments_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "activity_log_agency" ON "app"."activity_log" USING btree ("agency_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "bonuses_request" ON "app"."bonuses" USING btree ("agency_id","client_request_id");--> statement-breakpoint
CREATE INDEX "bonuses_person" ON "app"."bonuses" USING btree ("agency_id","on");--> statement-breakpoint
CREATE UNIQUE INDEX "employee_files_member" ON "app"."employee_files" USING btree ("member_id");--> statement-breakpoint
CREATE UNIQUE INDEX "employee_files_driver" ON "app"."employee_files" USING btree ("driver_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payroll_member_month" ON "app"."payroll_payments" USING btree ("member_id","month");--> statement-breakpoint
CREATE UNIQUE INDEX "payroll_driver_month" ON "app"."payroll_payments" USING btree ("driver_id","month");