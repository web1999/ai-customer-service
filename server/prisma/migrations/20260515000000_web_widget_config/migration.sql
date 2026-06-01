ALTER TABLE "t_channel"
ADD COLUMN "allowed_origins" JSONB NOT NULL DEFAULT '[]',
ADD COLUMN "widget_title" VARCHAR(100) NOT NULL DEFAULT '',
ADD COLUMN "widget_primary_color" VARCHAR(32) NOT NULL DEFAULT '',
ADD COLUMN "widget_welcome_message" TEXT NOT NULL DEFAULT '';

COMMENT ON COLUMN "t_channel"."allowed_origins" IS '网站挂件允许接入的来源域名白名单';
COMMENT ON COLUMN "t_channel"."widget_title" IS '网站挂件标题';
COMMENT ON COLUMN "t_channel"."widget_primary_color" IS '网站挂件主色';
COMMENT ON COLUMN "t_channel"."widget_welcome_message" IS '网站挂件欢迎语';
