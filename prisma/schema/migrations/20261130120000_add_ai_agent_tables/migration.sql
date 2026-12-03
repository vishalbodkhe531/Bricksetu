-- CreateTable
CREATE TABLE IF NOT EXISTS "core"."ai_conversations" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_unit_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "title" VARCHAR(255) NOT NULL,
    "domain" VARCHAR(50) NOT NULL DEFAULT 'all',
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT "ai_conversations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "core"."ai_messages" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "conversation_id" UUID NOT NULL,
    "role" VARCHAR(20) NOT NULL,
    "content" TEXT NOT NULL,
    "domain" VARCHAR(50) NOT NULL DEFAULT 'all',
    "status" VARCHAR(20) NOT NULL DEFAULT 'complete',
    "metrics" JSONB,
    "citations" JSONB,
    "follow_ups" JSONB,
    "feedback" VARCHAR(10),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT "ai_messages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE IF NOT EXISTS "core"."ai_sync_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "business_unit_id" UUID NOT NULL,
    "module" VARCHAR(50) NOT NULL,
    "records_indexed" INTEGER NOT NULL DEFAULT 0,
    "status" VARCHAR(30) NOT NULL DEFAULT 'SUCCESS',
    "error_message" TEXT,
    "triggered_by" UUID,
    "synced_at" TIMESTAMPTZ(6) NOT NULL DEFAULT clock_timestamp(),

    CONSTRAINT "ai_sync_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "idx_ai_conv_bu_user_updated" ON "core"."ai_conversations"("business_unit_id", "user_id", "updated_at" DESC);
CREATE INDEX IF NOT EXISTS "idx_ai_msg_conv_created" ON "core"."ai_messages"("conversation_id", "created_at");
CREATE INDEX IF NOT EXISTS "idx_ai_sync_bu_synced" ON "core"."ai_sync_logs"("business_unit_id", "synced_at" DESC);

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "core"."ai_conversations" ADD CONSTRAINT "fk_ai_conv_bu" FOREIGN KEY ("business_unit_id") REFERENCES "core"."business_units"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "core"."ai_conversations" ADD CONSTRAINT "fk_ai_conv_user" FOREIGN KEY ("user_id") REFERENCES "app_auth"."users"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "core"."ai_messages" ADD CONSTRAINT "fk_ai_msg_conv" FOREIGN KEY ("conversation_id") REFERENCES "core"."ai_conversations"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "core"."ai_sync_logs" ADD CONSTRAINT "fk_ai_sync_bu" FOREIGN KEY ("business_unit_id") REFERENCES "core"."business_units"("id") ON DELETE CASCADE ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  ALTER TABLE "core"."ai_sync_logs" ADD CONSTRAINT "fk_ai_sync_user" FOREIGN KEY ("triggered_by") REFERENCES "app_auth"."users"("id") ON DELETE SET NULL ON UPDATE NO ACTION;
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

