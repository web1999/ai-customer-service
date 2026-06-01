-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "t_admin_user" (
    "id" BIGSERIAL NOT NULL,
    "username" VARCHAR(64) NOT NULL,
    "password_hash" VARCHAR(255) NOT NULL,
    "display_name" VARCHAR(64) NOT NULL DEFAULT '',
    "avatar_url" VARCHAR(500) NOT NULL DEFAULT '',
    "status" SMALLINT NOT NULL DEFAULT 1,
    "last_login_at" TIMESTAMPTZ(6),
    "last_login_ip" VARCHAR(64) NOT NULL DEFAULT '',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_admin_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_model_config" (
    "id" BIGSERIAL NOT NULL,
    "config_name" VARCHAR(100) NOT NULL,
    "provider_name" VARCHAR(100) NOT NULL DEFAULT '',
    "provider_type" VARCHAR(64) NOT NULL DEFAULT 'openai_compatible',
    "base_url" VARCHAR(500) NOT NULL,
    "api_key_cipher" TEXT NOT NULL DEFAULT '',
    "model_name" VARCHAR(128) NOT NULL,
    "temperature" DECIMAL(4,2) NOT NULL DEFAULT 0.70,
    "max_tokens" INTEGER NOT NULL DEFAULT 1024,
    "timeout_ms" INTEGER NOT NULL DEFAULT 60000,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_model_config_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_prompt" (
    "id" BIGSERIAL NOT NULL,
    "prompt_name" VARCHAR(100) NOT NULL,
    "system_prompt" TEXT NOT NULL,
    "reply_style" TEXT NOT NULL DEFAULT '',
    "forbidden_rule" TEXT NOT NULL DEFAULT '',
    "fallback_rule" TEXT NOT NULL DEFAULT '',
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_prompt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_knowledge_base" (
    "id" BIGSERIAL NOT NULL,
    "base_name" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_knowledge_base_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_knowledge_category" (
    "id" BIGSERIAL NOT NULL,
    "base_id" BIGINT NOT NULL,
    "category_name" VARCHAR(100) NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_knowledge_category_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_knowledge_faq" (
    "id" BIGSERIAL NOT NULL,
    "base_id" BIGINT NOT NULL,
    "category_id" BIGINT,
    "question" TEXT NOT NULL,
    "answer" TEXT NOT NULL,
    "keyword_text" TEXT NOT NULL DEFAULT '',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_knowledge_faq_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_bot" (
    "id" BIGSERIAL NOT NULL,
    "bot_name" VARCHAR(100) NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "welcome_message" TEXT NOT NULL DEFAULT '',
    "default_reply" TEXT NOT NULL DEFAULT '',
    "manual_contact" TEXT NOT NULL DEFAULT '',
    "fallback_reply" TEXT NOT NULL DEFAULT '',
    "model_id" BIGINT,
    "prompt_id" BIGINT,
    "reply_mode" VARCHAR(32) NOT NULL DEFAULT 'faq_chat',
    "is_ai_enabled" BOOLEAN NOT NULL DEFAULT true,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_bot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_bot_knowledge" (
    "id" BIGSERIAL NOT NULL,
    "bot_id" BIGINT NOT NULL,
    "base_id" BIGINT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_bot_knowledge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_channel" (
    "id" BIGSERIAL NOT NULL,
    "channel_name" VARCHAR(100) NOT NULL,
    "channel_key" VARCHAR(64) NOT NULL,
    "channel_type" VARCHAR(32) NOT NULL,
    "app_id" VARCHAR(128) NOT NULL DEFAULT '',
    "app_secret_cipher" TEXT NOT NULL DEFAULT '',
    "token_cipher" TEXT NOT NULL DEFAULT '',
    "aes_key_cipher" TEXT NOT NULL DEFAULT '',
    "bot_id" BIGINT,
    "callback_url" VARCHAR(500) NOT NULL DEFAULT '',
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_channel_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_channel_user" (
    "id" BIGSERIAL NOT NULL,
    "channel_id" BIGINT NOT NULL,
    "external_user_id" VARCHAR(128) NOT NULL,
    "nickname" VARCHAR(100) NOT NULL DEFAULT '',
    "avatar_url" VARCHAR(500) NOT NULL DEFAULT '',
    "last_message_at" TIMESTAMPTZ(6),
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_channel_user_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_conversation" (
    "id" BIGSERIAL NOT NULL,
    "channel_id" BIGINT NOT NULL,
    "bot_id" BIGINT,
    "channel_user_id" BIGINT,
    "external_user_id" VARCHAR(128) NOT NULL,
    "last_message_at" TIMESTAMPTZ(6),
    "message_count" INTEGER NOT NULL DEFAULT 0,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_conversation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_chat_record" (
    "id" BIGSERIAL NOT NULL,
    "conversation_id" BIGINT,
    "channel_id" BIGINT,
    "bot_id" BIGINT,
    "model_id" BIGINT,
    "prompt_id" BIGINT,
    "hit_faq_id" BIGINT,
    "external_user_id" VARCHAR(128) NOT NULL DEFAULT '',
    "external_message_id" VARCHAR(128) NOT NULL DEFAULT '',
    "message_type" VARCHAR(32) NOT NULL DEFAULT 'text',
    "user_question" TEXT NOT NULL,
    "ai_reply" TEXT NOT NULL DEFAULT '',
    "hit_faq_ids" JSONB NOT NULL DEFAULT '[]',
    "hit_faq_text" TEXT NOT NULL DEFAULT '',
    "reply_mode" VARCHAR(32) NOT NULL DEFAULT 'faq_chat',
    "is_success" BOOLEAN NOT NULL DEFAULT true,
    "is_fallback" BOOLEAN NOT NULL DEFAULT false,
    "fallback_type" VARCHAR(32) NOT NULL DEFAULT 'none',
    "is_need_human" BOOLEAN NOT NULL DEFAULT false,
    "failure_reason" TEXT NOT NULL DEFAULT '',
    "error_message" TEXT NOT NULL DEFAULT '',
    "latency_ms" INTEGER NOT NULL DEFAULT 0,
    "prompt_tokens" INTEGER NOT NULL DEFAULT 0,
    "completion_tokens" INTEGER NOT NULL DEFAULT 0,
    "total_tokens" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_chat_record_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "t_system_setting" (
    "id" BIGSERIAL NOT NULL,
    "setting_key" VARCHAR(100) NOT NULL,
    "setting_value" TEXT NOT NULL DEFAULT '',
    "value_type" VARCHAR(32) NOT NULL DEFAULT 'string',
    "group_name" VARCHAR(64) NOT NULL DEFAULT 'system',
    "is_public" BOOLEAN NOT NULL DEFAULT false,
    "status" SMALLINT NOT NULL DEFAULT 1,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "is_deleted" BOOLEAN NOT NULL DEFAULT false,
    "remark" VARCHAR(255) NOT NULL DEFAULT '',

    CONSTRAINT "t_system_setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "t_admin_user_username_key" ON "t_admin_user"("username");

-- CreateIndex
CREATE INDEX "idx_admin_user_status" ON "t_admin_user"("status");

-- CreateIndex
CREATE INDEX "idx_model_config_status" ON "t_model_config"("status");

-- CreateIndex
CREATE INDEX "idx_model_config_default" ON "t_model_config"("is_default");

-- CreateIndex
CREATE INDEX "idx_prompt_status" ON "t_prompt"("status");

-- CreateIndex
CREATE INDEX "idx_knowledge_base_status" ON "t_knowledge_base"("status");

-- CreateIndex
CREATE INDEX "idx_knowledge_category_base" ON "t_knowledge_category"("base_id", "status", "sort_order");

-- CreateIndex
CREATE INDEX "idx_knowledge_faq_base" ON "t_knowledge_faq"("base_id", "status", "sort_order");

-- CreateIndex
CREATE INDEX "idx_knowledge_faq_category" ON "t_knowledge_faq"("category_id", "status", "sort_order");

-- CreateIndex
CREATE INDEX "idx_bot_model" ON "t_bot"("model_id");

-- CreateIndex
CREATE INDEX "idx_bot_prompt" ON "t_bot"("prompt_id");

-- CreateIndex
CREATE INDEX "idx_bot_status" ON "t_bot"("status", "reply_mode");

-- CreateIndex
CREATE INDEX "idx_bot_knowledge_bot" ON "t_bot_knowledge"("bot_id", "status", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "idx_bot_knowledge_unique" ON "t_bot_knowledge"("bot_id", "base_id");

-- CreateIndex
CREATE UNIQUE INDEX "t_channel_channel_key_key" ON "t_channel"("channel_key");

-- CreateIndex
CREATE INDEX "idx_channel_type_status" ON "t_channel"("channel_type", "status");

-- CreateIndex
CREATE INDEX "idx_channel_bot" ON "t_channel"("bot_id");

-- CreateIndex
CREATE INDEX "idx_channel_user_last_message" ON "t_channel_user"("channel_id", "last_message_at");

-- CreateIndex
CREATE UNIQUE INDEX "idx_channel_user_unique" ON "t_channel_user"("channel_id", "external_user_id");

-- CreateIndex
CREATE INDEX "idx_conversation_channel_last" ON "t_conversation"("channel_id", "last_message_at");

-- CreateIndex
CREATE INDEX "idx_conversation_bot_last" ON "t_conversation"("bot_id", "last_message_at");

-- CreateIndex
CREATE UNIQUE INDEX "idx_conversation_unique" ON "t_conversation"("channel_id", "external_user_id");

-- CreateIndex
CREATE INDEX "idx_chat_record_created" ON "t_chat_record"("created_at");

-- CreateIndex
CREATE INDEX "idx_chat_record_channel_created" ON "t_chat_record"("channel_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_chat_record_bot_created" ON "t_chat_record"("bot_id", "created_at");

-- CreateIndex
CREATE INDEX "idx_chat_record_fallback_created" ON "t_chat_record"("is_fallback", "created_at");

-- CreateIndex
CREATE INDEX "idx_chat_record_success_created" ON "t_chat_record"("is_success", "created_at");

-- CreateIndex
CREATE INDEX "idx_chat_record_fallback_type" ON "t_chat_record"("fallback_type", "created_at");

-- CreateIndex
CREATE INDEX "idx_chat_record_need_human" ON "t_chat_record"("is_need_human", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "t_system_setting_setting_key_key" ON "t_system_setting"("setting_key");

-- CreateIndex
CREATE INDEX "idx_system_setting_group" ON "t_system_setting"("group_name", "status");

-- AddForeignKey
ALTER TABLE "t_knowledge_category" ADD CONSTRAINT "t_knowledge_category_base_id_fkey" FOREIGN KEY ("base_id") REFERENCES "t_knowledge_base"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_knowledge_faq" ADD CONSTRAINT "t_knowledge_faq_base_id_fkey" FOREIGN KEY ("base_id") REFERENCES "t_knowledge_base"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_knowledge_faq" ADD CONSTRAINT "t_knowledge_faq_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "t_knowledge_category"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_bot" ADD CONSTRAINT "t_bot_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "t_model_config"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_bot" ADD CONSTRAINT "t_bot_prompt_id_fkey" FOREIGN KEY ("prompt_id") REFERENCES "t_prompt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_bot_knowledge" ADD CONSTRAINT "t_bot_knowledge_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "t_bot"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_bot_knowledge" ADD CONSTRAINT "t_bot_knowledge_base_id_fkey" FOREIGN KEY ("base_id") REFERENCES "t_knowledge_base"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_channel" ADD CONSTRAINT "t_channel_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "t_bot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_channel_user" ADD CONSTRAINT "t_channel_user_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "t_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_conversation" ADD CONSTRAINT "t_conversation_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "t_channel"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_conversation" ADD CONSTRAINT "t_conversation_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "t_bot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_conversation" ADD CONSTRAINT "t_conversation_channel_user_id_fkey" FOREIGN KEY ("channel_user_id") REFERENCES "t_channel_user"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_chat_record" ADD CONSTRAINT "t_chat_record_conversation_id_fkey" FOREIGN KEY ("conversation_id") REFERENCES "t_conversation"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_chat_record" ADD CONSTRAINT "t_chat_record_channel_id_fkey" FOREIGN KEY ("channel_id") REFERENCES "t_channel"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_chat_record" ADD CONSTRAINT "t_chat_record_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "t_bot"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_chat_record" ADD CONSTRAINT "t_chat_record_model_id_fkey" FOREIGN KEY ("model_id") REFERENCES "t_model_config"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_chat_record" ADD CONSTRAINT "t_chat_record_prompt_id_fkey" FOREIGN KEY ("prompt_id") REFERENCES "t_prompt"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "t_chat_record" ADD CONSTRAINT "t_chat_record_hit_faq_id_fkey" FOREIGN KEY ("hit_faq_id") REFERENCES "t_knowledge_faq"("id") ON DELETE SET NULL ON UPDATE CASCADE;

