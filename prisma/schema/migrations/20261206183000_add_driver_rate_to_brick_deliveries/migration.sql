-- AlterTable
ALTER TABLE "transport"."brick_deliveries"
ADD COLUMN IF NOT EXISTS "driver_rate_paise" BIGINT NOT NULL DEFAULT 0;

