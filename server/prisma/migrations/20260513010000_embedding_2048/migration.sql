DROP INDEX IF EXISTS "idx_knowledge_faq_embedding_hnsw";

ALTER TABLE "t_knowledge_faq"
  ALTER COLUMN "embedding" TYPE vector(2048);
