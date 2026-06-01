-- Enable fuzzy keyword retrieval and vector similarity retrieval.
CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Model configs can now be used for either chat completion or embeddings.
ALTER TABLE "t_model_config"
  ADD COLUMN "model_usage" VARCHAR(32) NOT NULL DEFAULT 'chat',
  ADD COLUMN "embedding_dimension" INTEGER NOT NULL DEFAULT 0;

DROP INDEX IF EXISTS "idx_model_config_default";

CREATE INDEX "idx_model_config_default"
  ON "t_model_config"("model_usage", "is_default");

CREATE INDEX "idx_model_config_usage_status"
  ON "t_model_config"("model_usage", "status");

-- FAQ embeddings are nullable so existing knowledge bases can be backfilled safely.
ALTER TABLE "t_knowledge_faq"
  ADD COLUMN "embedding" vector(1024),
  ADD COLUMN "embedding_model_id" BIGINT,
  ADD COLUMN "embedding_model_name" VARCHAR(128) NOT NULL DEFAULT '',
  ADD COLUMN "embedding_updated_at" TIMESTAMPTZ(6);

CREATE INDEX "idx_knowledge_faq_question_trgm"
  ON "t_knowledge_faq" USING gin ("question" gin_trgm_ops)
  WHERE "is_deleted" = false;

CREATE INDEX "idx_knowledge_faq_keyword_trgm"
  ON "t_knowledge_faq" USING gin ("keyword_text" gin_trgm_ops)
  WHERE "is_deleted" = false;

CREATE INDEX "idx_knowledge_faq_answer_trgm"
  ON "t_knowledge_faq" USING gin ("answer" gin_trgm_ops)
  WHERE "is_deleted" = false;

CREATE INDEX "idx_knowledge_faq_embedding_hnsw"
  ON "t_knowledge_faq" USING hnsw ("embedding" vector_cosine_ops)
  WHERE "embedding" IS NOT NULL AND "is_deleted" = false;
