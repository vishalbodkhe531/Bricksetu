-- CreateTable
CREATE TABLE IF NOT EXISTS "transport"."brick_deliveries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_unit_id" UUID NOT NULL,
    "delivery_number" VARCHAR(100) NOT NULL,
    "delivery_date" DATE NOT NULL,
    "batch_id" UUID NOT NULL,
    "transport_mode" VARCHAR(30) NOT NULL,
    "vehicle_id" UUID,
    "customer_vehicle_number" VARCHAR(50),
    "driver_name" VARCHAR(255),
    "customer_name" VARCHAR(255) NOT NULL,
    "customer_phone" VARCHAR(20),
    "delivery_address" TEXT NOT NULL,
    "total_bricks" INTEGER NOT NULL,
    "rate_unit" VARCHAR(20) NOT NULL DEFAULT 'PER_1000',
    "decided_rate_paise" BIGINT NOT NULL,
    "decided_amount_paise" BIGINT NOT NULL,
    "advance_amount_paise" BIGINT NOT NULL DEFAULT 0,
    "received_amount_paise" BIGINT NOT NULL DEFAULT 0,
    "payment_mode" VARCHAR(30),
    "payment_reference" VARCHAR(100),
    "advance_payment_id" UUID,
    "status" VARCHAR(30) NOT NULL DEFAULT 'DISPATCHED',
    "notes" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),
    "created_by" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT "brick_deliveries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "unique_brick_delivery_number" ON "transport"."brick_deliveries"("business_unit_id", "delivery_number");
CREATE INDEX IF NOT EXISTS "idx_brick_deliveries_bu_date" ON "transport"."brick_deliveries"("business_unit_id", "delivery_date" DESC);
CREATE INDEX IF NOT EXISTS "idx_brick_deliveries_batch" ON "transport"."brick_deliveries"("batch_id");

-- AddForeignKey
ALTER TABLE "transport"."brick_deliveries" ADD CONSTRAINT "fk_brick_deliveries_bu" FOREIGN KEY ("business_unit_id") REFERENCES "core"."business_units"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "transport"."brick_deliveries" ADD CONSTRAINT "fk_brick_deliveries_batch" FOREIGN KEY ("batch_id") REFERENCES "production"."batches"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "transport"."brick_deliveries" ADD CONSTRAINT "fk_brick_deliveries_vehicle" FOREIGN KEY ("vehicle_id") REFERENCES "transport"."vehicles"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
ALTER TABLE "transport"."brick_deliveries" ADD CONSTRAINT "fk_brick_deliveries_user" FOREIGN KEY ("created_by") REFERENCES "app_auth"."users"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;

