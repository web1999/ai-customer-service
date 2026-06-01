-- Multi-tenant foundations and first-stage plan permissions.
CREATE TABLE "t_tenant" (
    "id" BIGSERIAL NOT NULL,
    "tenant_name" VARCHAR(100) NOT NULL,
    "tenant_code" VARCHAR(64) NOT NULL,
    "contact_name" VARCHAR(64) NOT NULL DEFAULT '',
    "contact_phone" VARCHAR(32) NOT NULL DEFAULT '',
    "contact_email" VARCHAR(128) NOT NULL DEFAULT '',
    "allowed_channel_types" JSONB NOT NULL DEFAULT '[]',
    "rate_limit_per_minute" INTEGER NOT NULL DEFAULT 60,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_tenant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "t_plan" (
    "id" BIGSERIAL NOT NULL,
    "plan_code" VARCHAR(64) NOT NULL,
    "plan_name" VARCHAR(100) NOT NULL,
    "features" JSONB NOT NULL DEFAULT '{}',
    "limits" JSONB NOT NULL DEFAULT '{}',
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_plan_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "t_tenant_subscription" (
    "id" BIGSERIAL NOT NULL,
    "tenant_id" BIGINT NOT NULL,
    "plan_id" BIGINT NOT NULL,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expired_at" TIMESTAMPTZ(6),
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_tenant_subscription_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "t_tenant_usage_monthly" (
    "id" BIGSERIAL NOT NULL,
    "tenant_id" BIGINT NOT NULL,
    "month" VARCHAR(7) NOT NULL,
    "message_count" INTEGER NOT NULL DEFAULT 0,
    "ai_reply_count" INTEGER NOT NULL DEFAULT 0,
    "fallback_count" INTEGER NOT NULL DEFAULT 0,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "completion_tokens" INTEGER NOT NULL DEFAULT 0,
    "total_tokens" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "t_tenant_usage_monthly_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "t_tenant_tenant_code_key" ON "t_tenant"("tenant_code");
CREATE INDEX "idx_tenant_status" ON "t_tenant"("status");
CREATE UNIQUE INDEX "t_plan_plan_code_key" ON "t_plan"("plan_code");
CREATE INDEX "idx_plan_status" ON "t_plan"("status");
CREATE INDEX "idx_tenant_subscription_tenant" ON "t_tenant_subscription"("tenant_id", "status");
CREATE INDEX "idx_tenant_subscription_plan" ON "t_tenant_subscription"("plan_id", "status");
CREATE UNIQUE INDEX "idx_tenant_usage_monthly_unique" ON "t_tenant_usage_monthly"("tenant_id", "month");

INSERT INTO "t_plan" ("plan_code", "plan_name", "features", "limits", "status", "remark")
VALUES
  (
    'ai_basic',
    'AI 基础版',
    '{"aiBasicReply":true,"knowledgeBase":false,"webWidgetChannel":true,"wechatChannel":false,"customModelConfig":true}'::jsonb,
    '{"maxAdminUsers":1,"maxBots":1,"maxChannels":1,"maxKnowledgeBases":0,"maxFaqs":0,"retentionDays":30}'::jsonb,
    1,
    '第一阶段默认套餐'
  ),
  (
    'knowledge_base',
    '知识库版',
    '{"aiBasicReply":true,"knowledgeBase":true,"webWidgetChannel":true,"wechatChannel":true,"customModelConfig":true}'::jsonb,
    '{"maxAdminUsers":3,"maxBots":3,"maxChannels":3,"maxKnowledgeBases":3,"maxFaqs":1000,"retentionDays":90}'::jsonb,
    1,
    '第一阶段默认套餐'
  )
ON CONFLICT ("plan_code") DO UPDATE SET
  "plan_name" = EXCLUDED."plan_name",
  "features" = EXCLUDED."features",
  "limits" = EXCLUDED."limits",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP,
  "is_deleted" = false;

INSERT INTO "t_tenant" (
  "tenant_name",
  "tenant_code",
  "allowed_channel_types",
  "rate_limit_per_minute",
  "status",
  "remark"
)
VALUES (
  '默认租户',
  'default',
  '["web_widget","wechat"]'::jsonb,
  60,
  1,
  '单租户历史数据迁移默认租户'
)
ON CONFLICT ("tenant_code") DO UPDATE SET
  "tenant_name" = EXCLUDED."tenant_name",
  "allowed_channel_types" = EXCLUDED."allowed_channel_types",
  "rate_limit_per_minute" = EXCLUDED."rate_limit_per_minute",
  "status" = EXCLUDED."status",
  "updated_at" = CURRENT_TIMESTAMP,
  "is_deleted" = false;

INSERT INTO "t_tenant_subscription" ("tenant_id", "plan_id", "status", "remark")
SELECT t."id", p."id", 1, '默认租户初始订阅知识库版'
FROM "t_tenant" t
JOIN "t_plan" p ON p."plan_code" = 'knowledge_base'
WHERE t."tenant_code" = 'default'
  AND NOT EXISTS (
    SELECT 1
    FROM "t_tenant_subscription" s
    WHERE s."tenant_id" = t."id" AND s."is_deleted" = false
  );

ALTER TABLE "t_admin_user"
  ADD COLUMN "tenant_id" BIGINT,
  ADD COLUMN "user_role" VARCHAR(32) NOT NULL DEFAULT 'tenant_admin';

UPDATE "t_admin_user"
SET "tenant_id" = NULL,
    "user_role" = 'platform_admin'
WHERE "is_deleted" = false;

ALTER TABLE "t_model_config" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_prompt" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_knowledge_base" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_knowledge_category" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_knowledge_faq" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_bot" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_bot_knowledge" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_channel" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_channel_user" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_conversation" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_chat_record" ADD COLUMN "tenant_id" BIGINT;
ALTER TABLE "t_system_setting" ADD COLUMN "tenant_id" BIGINT;

DO $$
DECLARE
  default_tenant_id BIGINT;
BEGIN
  SELECT "id" INTO default_tenant_id FROM "t_tenant" WHERE "tenant_code" = 'default';

  UPDATE "t_model_config" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_prompt" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_knowledge_base" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_knowledge_category" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_knowledge_faq" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_bot" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_bot_knowledge" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_channel" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_channel_user" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_conversation" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_chat_record" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
  UPDATE "t_system_setting" SET "tenant_id" = default_tenant_id WHERE "tenant_id" IS NULL;
END $$;

ALTER TABLE "t_model_config" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_prompt" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_knowledge_base" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_knowledge_category" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_knowledge_faq" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_bot" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_bot_knowledge" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_channel" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_channel_user" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_conversation" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_chat_record" ALTER COLUMN "tenant_id" SET NOT NULL;
ALTER TABLE "t_system_setting" ALTER COLUMN "tenant_id" SET NOT NULL;

DROP INDEX IF EXISTS "t_system_setting_setting_key_key";

CREATE INDEX "idx_admin_user_tenant" ON "t_admin_user"("tenant_id");
CREATE INDEX "idx_admin_user_role" ON "t_admin_user"("user_role");
CREATE INDEX "idx_model_config_tenant_status" ON "t_model_config"("tenant_id", "status");
CREATE INDEX "idx_model_config_tenant_default" ON "t_model_config"("tenant_id", "model_usage", "is_default");
CREATE INDEX "idx_prompt_tenant_status" ON "t_prompt"("tenant_id", "status");
CREATE INDEX "idx_knowledge_base_tenant_status" ON "t_knowledge_base"("tenant_id", "status");
CREATE INDEX "idx_knowledge_category_tenant_status" ON "t_knowledge_category"("tenant_id", "status");
CREATE INDEX "idx_knowledge_faq_tenant_status" ON "t_knowledge_faq"("tenant_id", "status");
CREATE INDEX "idx_bot_tenant_status" ON "t_bot"("tenant_id", "status");
CREATE INDEX "idx_bot_knowledge_tenant_status" ON "t_bot_knowledge"("tenant_id", "status");
CREATE INDEX "idx_channel_tenant_status" ON "t_channel"("tenant_id", "status");
CREATE INDEX "idx_channel_user_tenant_status" ON "t_channel_user"("tenant_id", "status");
CREATE INDEX "idx_conversation_tenant_status" ON "t_conversation"("tenant_id", "status");
CREATE INDEX "idx_chat_record_tenant_created" ON "t_chat_record"("tenant_id", "created_at");
CREATE UNIQUE INDEX "idx_system_setting_tenant_key" ON "t_system_setting"("tenant_id", "setting_key");
CREATE INDEX "idx_system_setting_tenant_group" ON "t_system_setting"("tenant_id", "group_name", "status");

ALTER TABLE "t_tenant_subscription" ADD CONSTRAINT "t_tenant_subscription_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_tenant_subscription" ADD CONSTRAINT "t_tenant_subscription_plan_id_fkey" FOREIGN KEY ("plan_id") REFERENCES "t_plan"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_tenant_usage_monthly" ADD CONSTRAINT "t_tenant_usage_monthly_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_admin_user" ADD CONSTRAINT "t_admin_user_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_model_config" ADD CONSTRAINT "t_model_config_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_prompt" ADD CONSTRAINT "t_prompt_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_knowledge_base" ADD CONSTRAINT "t_knowledge_base_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_knowledge_category" ADD CONSTRAINT "t_knowledge_category_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_knowledge_faq" ADD CONSTRAINT "t_knowledge_faq_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_bot" ADD CONSTRAINT "t_bot_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_bot_knowledge" ADD CONSTRAINT "t_bot_knowledge_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_channel" ADD CONSTRAINT "t_channel_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_channel_user" ADD CONSTRAINT "t_channel_user_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_conversation" ADD CONSTRAINT "t_conversation_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_chat_record" ADD CONSTRAINT "t_chat_record_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "t_system_setting" ADD CONSTRAINT "t_system_setting_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "t_tenant"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
