-- ============================================
-- 知识库 ID=2 批量插入 SQL 模板
-- ============================================

-- 第一步：插入分类（如果需要分类的话）
-- 取消注释并替换分类名称
/*
INSERT INTO t_knowledge_category (base_id, category_name, sort_order, status, created_at, updated_at, is_deleted, remark)
VALUES
  (2, '分类A', 0, 1, NOW(), NOW(), false, ''),
  (2, '分类B', 1, 1, NOW(), NOW(), false, ''),
  (2, '分类C', 2, 1, NOW(), NOW(), false, '');
*/

-- ============================================
-- 第二步：插入 FAQ 条目
-- ============================================
-- 说明：
--   base_id       = 2（你的知识库ID）
--   category_id   = 分类ID（如果没分类可以填 NULL）
--   question      = 用户问题
--   answer        = 标准回答
--   keyword_text  = 关键词（用于关键词检索，多个用逗号分隔）
--   sort_order    = 排序（数字越小越靠前）
--   status        = 1 启用 / 0 禁用

-- 如果有分类，先查一下分类ID：
-- SELECT id, category_name FROM t_knowledge_category WHERE base_id = 2 AND is_deleted = false;

INSERT INTO t_knowledge_category (base_id, category_name, sort_order, status, created_at, updated_at, is_deleted, remark)
VALUES
  (2, '产品咨询', 0, 1, NOW(), NOW(), false, ''),
  (2, '售后服务', 1, 1, NOW(), NOW(), false, ''),
  (2, '常见问题', 2, 1, NOW(), NOW(), false, '');

INSERT INTO t_knowledge_faq (base_id, category_id, question, answer, keyword_text, sort_order, status, created_at, updated_at, is_deleted, remark)
VALUES
  -- 产品咨询类
  (2, (SELECT id FROM t_knowledge_category WHERE base_id = 2 AND category_name = '产品咨询' AND is_deleted = false LIMIT 1),
   '你们的产品有哪些？',
   '我们主要提供XXX、YYY、ZZZ三款产品，分别适用于不同场景。',
   '产品,有哪些,产品线', 0, 1, NOW(), NOW(), false, ''),

  (2, (SELECT id FROM t_knowledge_category WHERE base_id = 2 AND category_name = '产品咨询' AND is_deleted = false LIMIT 1),
   '产品价格是多少？',
   '基础版99元/月，专业版299元/月，企业版请联系销售获取报价。',
   '价格,多少钱,费用,报价', 1, 1, NOW(), NOW(), false, ''),

  -- 售后服务类
  (2, (SELECT id FROM t_knowledge_category WHERE base_id = 2 AND category_name = '售后服务' AND is_deleted = false LIMIT 1),
   '如何申请退款？',
   '请在购买后7天内联系客服申请退款，需提供订单号和购买凭证。',
   '退款,退钱,退货', 0, 1, NOW(), NOW(), false, ''),

  (2, (SELECT id FROM t_knowledge_category WHERE base_id = 2 AND category_name = '售后服务' AND is_deleted = false LIMIT 1),
   '售后联系方式是什么？',
   '您可以拨打客服热线 400-XXX-XXXX，或发送邮件至 support@example.com。',
   '售后,联系方式,客服电话,邮箱', 1, 1, NOW(), NOW(), false, ''),

  -- 常见问题类
  (2, (SELECT id FROM t_knowledge_category WHERE base_id = 2 AND category_name = '常见问题' AND is_deleted = false LIMIT 1),
   '如何注册账号？',
   '点击首页右上角"注册"按钮，填写手机号和验证码即可完成注册。',
   '注册,账号,开通', 0, 1, NOW(), NOW(), false, ''),

  (2, (SELECT id FROM t_knowledge_category WHERE base_id = 2 AND category_name = '常见问题' AND is_deleted = false LIMIT 1),
   '忘记密码怎么办？',
   '在登录页面点击"忘记密码"，通过手机号验证后即可重置密码。',
   '密码,忘记,重置,找回', 1, 1, NOW(), NOW(), false, '');
