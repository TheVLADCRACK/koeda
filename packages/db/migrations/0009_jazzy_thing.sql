CREATE TABLE "app"."goods_receipts" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"number" integer NOT NULL,
	"note" text,
	"client_request_id" uuid NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "goods_receipts_note" CHECK (char_length("app"."goods_receipts"."note") <= 300)
);
--> statement-breakpoint
CREATE TABLE "app"."products" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"name" text NOT NULL,
	"variant" text,
	"default_price" bigint,
	"alert_threshold" integer DEFAULT 0 NOT NULL,
	"archived" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "products_name" CHECK (char_length("app"."products"."name") between 1 and 120),
	CONSTRAINT "products_variant" CHECK (char_length("app"."products"."variant") <= 60),
	CONSTRAINT "products_price" CHECK ("app"."products"."default_price" >= 0),
	CONSTRAINT "products_threshold" CHECK ("app"."products"."alert_threshold" between 0 and 100000)
);
--> statement-breakpoint
CREATE TABLE "app"."stock_movements" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"product_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"depot_delta" integer DEFAULT 0 NOT NULL,
	"driver_delta" integer DEFAULT 0 NOT NULL,
	"order_id" uuid,
	"driver_id" uuid,
	"receipt_id" uuid,
	"reason" text,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "stock_movements_kind" CHECK ("app"."stock_movements"."kind" in ('receipt', 'out', 'delivered', 'returned', 'customer_return', 'restitution', 'loss', 'adjustment', 'count')),
	CONSTRAINT "stock_movements_reason" CHECK (char_length("app"."stock_movements"."reason") <= 200)
);
--> statement-breakpoint
CREATE TABLE "app"."storage_fees" (
	"id" uuid PRIMARY KEY NOT NULL,
	"agency_id" uuid NOT NULL,
	"partner_id" uuid NOT NULL,
	"monthly_fee" bigint NOT NULL,
	"starts_on" date NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "storage_fees_amount" CHECK ("app"."storage_fees"."monthly_fee" >= 0)
);
--> statement-breakpoint
ALTER TABLE "app"."partners" ADD COLUMN "stock_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."order_items" ADD COLUMN "product_id" uuid;--> statement-breakpoint
ALTER TABLE "app"."money_counters" ADD COLUMN "goods_receipt" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."goods_receipts" ADD CONSTRAINT "goods_receipts_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."goods_receipts" ADD CONSTRAINT "goods_receipts_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."goods_receipts" ADD CONSTRAINT "goods_receipts_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."products" ADD CONSTRAINT "products_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."products" ADD CONSTRAINT "products_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."stock_movements" ADD CONSTRAINT "stock_movements_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."stock_movements" ADD CONSTRAINT "stock_movements_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "app"."products"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."stock_movements" ADD CONSTRAINT "stock_movements_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "app"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."stock_movements" ADD CONSTRAINT "stock_movements_driver_id_drivers_id_fk" FOREIGN KEY ("driver_id") REFERENCES "app"."drivers"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."stock_movements" ADD CONSTRAINT "stock_movements_receipt_id_goods_receipts_id_fk" FOREIGN KEY ("receipt_id") REFERENCES "app"."goods_receipts"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."stock_movements" ADD CONSTRAINT "stock_movements_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."storage_fees" ADD CONSTRAINT "storage_fees_agency_id_agencies_id_fk" FOREIGN KEY ("agency_id") REFERENCES "app"."agencies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."storage_fees" ADD CONSTRAINT "storage_fees_partner_id_partners_id_fk" FOREIGN KEY ("partner_id") REFERENCES "app"."partners"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."storage_fees" ADD CONSTRAINT "storage_fees_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "auth"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "goods_receipts_number" ON "app"."goods_receipts" USING btree ("agency_id","number");--> statement-breakpoint
CREATE UNIQUE INDEX "goods_receipts_request" ON "app"."goods_receipts" USING btree ("agency_id","client_request_id");--> statement-breakpoint
CREATE UNIQUE INDEX "products_partner_name" ON "app"."products" USING btree ("agency_id","partner_id",lower("name"),lower(coalesce("variant", '')));--> statement-breakpoint
CREATE INDEX "stock_movements_product" ON "app"."stock_movements" USING btree ("agency_id","product_id","created_at");--> statement-breakpoint
CREATE INDEX "stock_movements_receipt" ON "app"."stock_movements" USING btree ("receipt_id");--> statement-breakpoint
CREATE INDEX "storage_fees_partner" ON "app"."storage_fees" USING btree ("agency_id","partner_id","starts_on");--> statement-breakpoint
ALTER TABLE "app"."order_items" ADD CONSTRAINT "order_items_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "app"."products"("id") ON DELETE no action ON UPDATE no action;