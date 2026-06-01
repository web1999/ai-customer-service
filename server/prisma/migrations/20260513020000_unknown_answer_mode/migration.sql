ALTER TABLE "t_bot"
ADD COLUMN "unknown_answer_mode" VARCHAR(32) NOT NULL DEFAULT 'fallback_only';

COMMENT ON COLUMN "t_bot"."unknown_answer_mode" IS '知识不足时的回复策略：fallback_only兜底转人工，ai_allowed允许AI回答';
