# 部署版 AI 客服系统 V1 开发蓝图

## 1. 文档目标

本文档用于固化部署版 AI 客服系统 V1 的接口清单、后台页面字段、关键技术决策和开发优先级。

V1 的目标不是一次性做完整 SaaS 平台，而是先跑通一套可部署、可配置、可复用的 AI 客服闭环：

```text
后台配置模型、提示词、FAQ、机器人、渠道
-> 用户通过公众号/服务号发送消息
-> 系统根据渠道找到机器人
-> 检索 FAQ 知识库
-> 拼接提示词
-> 调用 OpenAI Compatible 模型
-> 返回回复
-> 保存对话与回复记录
```

## 2. V1 技术决策

| 决策项 | V1 方案 |
| --- | --- |
| 密钥保存 | AES-256-GCM 加密保存，主密钥放 `.env` |
| 鉴权方式 | JWT + localStorage |
| 数据库模型 | Prisma schema 作为主模型，migration SQL 作为生成结果 |
| 公众号回调地址 | `/api/channels/wechat/:channelKey/callback` |
| FAQ 检索 | 关键词匹配 + `ILIKE` 模糊匹配 |
| 后续检索升级 | `pg_trgm` / `pgvector` |
| AI 兜底 | 区分技术失败兜底和业务无法回答兜底 |
| 回复记录保存 | `fallbackType`、`needHuman`、`errorMessage` |

### 2.1 数据库补充点

当前初始化 SQL 后续需要和 Prisma schema 对齐补充以下字段：

```text
t_channel 增加 channel_key，用于生成回调地址，避免直接暴露 id
t_chat_record 增加 fallback_type、is_need_human、error_message
```

字段建议：

```text
channel_key: 渠道唯一标识
fallback_type: 兜底类型
is_need_human: 是否需要人工介入
error_message: 错误信息
```

`fallback_type` 建议枚举：

```text
none
technical_error
business_unknown
manual_required
```

## 3. 接口设计原则

接口统一前缀：

```text
/api
```

后台管理接口默认走 JWT 鉴权。

微信回调接口不走后台 JWT，使用微信平台签名校验。

返回结构建议统一：

```json
{
  "code": 0,
  "message": "ok",
  "data": {}
}
```

分页查询建议统一：

```text
page
pageSize
```

列表返回建议统一：

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "pageSize": 20
}
```

## 4. V1 接口清单

### 4.1 认证 Auth

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `POST` | `/api/auth/login` | 后台登录 | 否 |
| `GET` | `/api/auth/me` | 获取当前管理员信息 | 是 |
| `POST` | `/api/auth/logout` | 登出接口，V1 可仅前端清理 token | 是 |

登录入参：

```text
username
password
```

登录返回：

```text
accessToken
user
```

### 4.2 首页 Dashboard

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/dashboard/summary` | 获取今日核心统计 | 是 |
| `GET` | `/api/dashboard/recent-records` | 获取最近回复记录 | 是 |

统计字段：

```text
todayMessageCount
todayAiReplyCount
todayFallbackCount
todayFailedCount
recentRecords
```

### 4.3 渠道管理 Channels

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/channels` | 渠道列表 | 是 |
| `GET` | `/api/channels/:id` | 渠道详情 | 是 |
| `POST` | `/api/channels` | 新增渠道 | 是 |
| `PATCH` | `/api/channels/:id` | 编辑渠道 | 是 |
| `DELETE` | `/api/channels/:id` | 删除渠道 | 是 |
| `PATCH` | `/api/channels/:id/status` | 启用/禁用渠道 | 是 |
| `POST` | `/api/channels/:id/test` | 测试渠道配置 | 是 |
| `GET` | `/api/channels/:id/callback-url` | 获取渠道回调地址 | 是 |

核心字段：

```text
channelName
channelKey
channelType
appId
appSecret
token
encodingAesKey
botId
callbackUrl
status
remark
```

注意：

```text
appSecret、token、encodingAesKey 入参可以是明文
服务端必须使用 AES-256-GCM 加密后保存
详情接口不返回密钥明文
```

### 4.4 微信回调 WeChat Callback

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/channels/wechat/:channelKey/callback` | 微信服务器 URL 校验 | 微信签名 |
| `POST` | `/api/channels/wechat/:channelKey/callback` | 接收微信消息并返回回复 | 微信签名 |

职责边界：

```text
渠道层只做签名校验、XML 解析、消息格式转换和 XML 回复
AI 回复逻辑统一交给 ChatService
```

### 4.5 机器人管理 Bots

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/bots` | 机器人列表 | 是 |
| `GET` | `/api/bots/:id` | 机器人详情 | 是 |
| `POST` | `/api/bots` | 新增机器人 | 是 |
| `PATCH` | `/api/bots/:id` | 编辑机器人 | 是 |
| `DELETE` | `/api/bots/:id` | 删除机器人 | 是 |
| `PATCH` | `/api/bots/:id/status` | 启用/禁用机器人 | 是 |
| `POST` | `/api/bots/:id/test-reply` | 测试机器人回复 | 是 |

核心字段：

```text
botName
description
welcomeMessage
defaultReply
manualContact
fallbackReply
modelId
promptId
knowledgeBaseIds
replyMode
isAiEnabled
status
remark
```

V1 支持的 `replyMode`：

```text
faq_chat
```

后续预留：

```text
workflow
agent
memory_chat
document_rag
quote_collection
```

### 4.6 模型管理 Model Configs

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/model-configs` | 模型配置列表 | 是 |
| `GET` | `/api/model-configs/:id` | 模型配置详情 | 是 |
| `POST` | `/api/model-configs` | 新增模型配置 | 是 |
| `PATCH` | `/api/model-configs/:id` | 编辑模型配置 | 是 |
| `DELETE` | `/api/model-configs/:id` | 删除模型配置 | 是 |
| `PATCH` | `/api/model-configs/:id/status` | 启用/禁用模型配置 | 是 |
| `PATCH` | `/api/model-configs/:id/default` | 设置默认模型 | 是 |
| `POST` | `/api/model-configs/:id/test` | 测试模型连通性 | 是 |

核心字段：

```text
configName
providerName
providerType
baseUrl
apiKey
modelName
temperature
maxTokens
timeoutMs
isDefault
status
remark
```

注意：

```text
apiKey 入参可以是明文
服务端必须加密保存为 apiKeyCipher
详情接口不返回 apiKey 明文
```

### 4.7 提示词管理 Prompts

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/prompts` | 提示词列表 | 是 |
| `GET` | `/api/prompts/:id` | 提示词详情 | 是 |
| `POST` | `/api/prompts` | 新增提示词 | 是 |
| `PATCH` | `/api/prompts/:id` | 编辑提示词 | 是 |
| `DELETE` | `/api/prompts/:id` | 删除提示词 | 是 |
| `PATCH` | `/api/prompts/:id/status` | 启用/禁用提示词 | 是 |

核心字段：

```text
promptName
systemPrompt
replyStyle
forbiddenRule
fallbackRule
status
remark
```

### 4.8 知识库 Knowledge Bases

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/knowledge-bases` | 知识库列表 | 是 |
| `GET` | `/api/knowledge-bases/:id` | 知识库详情 | 是 |
| `POST` | `/api/knowledge-bases` | 新增知识库 | 是 |
| `PATCH` | `/api/knowledge-bases/:id` | 编辑知识库 | 是 |
| `DELETE` | `/api/knowledge-bases/:id` | 删除知识库 | 是 |
| `PATCH` | `/api/knowledge-bases/:id/status` | 启用/禁用知识库 | 是 |

知识库核心字段：

```text
baseName
description
status
remark
```

### 4.9 FAQ 分类 Knowledge Categories

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/knowledge-bases/:baseId/categories` | 分类列表 | 是 |
| `POST` | `/api/knowledge-bases/:baseId/categories` | 新增分类 | 是 |
| `PATCH` | `/api/knowledge-categories/:id` | 编辑分类 | 是 |
| `DELETE` | `/api/knowledge-categories/:id` | 删除分类 | 是 |

分类核心字段：

```text
baseId
categoryName
sortOrder
status
remark
```

### 4.10 FAQ 管理 Knowledge FAQs

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/knowledge-bases/:baseId/faqs` | FAQ 列表 | 是 |
| `POST` | `/api/knowledge-bases/:baseId/faqs` | 新增 FAQ | 是 |
| `PATCH` | `/api/knowledge-faqs/:id` | 编辑 FAQ | 是 |
| `DELETE` | `/api/knowledge-faqs/:id` | 删除 FAQ | 是 |
| `PATCH` | `/api/knowledge-faqs/:id/status` | 启用/禁用 FAQ | 是 |

FAQ 核心字段：

```text
baseId
categoryId
question
answer
keywordText
sortOrder
status
remark
```

### 4.11 ChatService 测试接口

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `POST` | `/api/chat/reply` | 后台测试 AI 回复 | 是 |
| `POST` | `/api/chat/faq-search` | 测试 FAQ 检索，可选 | 是 |

`/api/chat/reply` 入参：

```text
botId
channelId
externalUserId
message
```

返回：

```text
reply
replyMode
hitFaqs
fallbackType
needHuman
errorMessage
latencyMs
tokenUsage
```

### 4.12 会话与回复记录

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/conversations` | 会话列表 | 是 |
| `GET` | `/api/conversations/:id` | 会话详情 | 是 |
| `GET` | `/api/conversations/:id/records` | 某会话回复记录 | 是 |
| `GET` | `/api/chat-records` | 回复记录列表 | 是 |
| `GET` | `/api/chat-records/:id` | 回复记录详情 | 是 |

筛选条件：

```text
dateRange
channelId
botId
isFallback
isSuccess
fallbackType
needHuman
keyword
```

### 4.13 系统设置 Settings

| 方法 | 路径 | 说明 | 鉴权 |
| --- | --- | --- | --- |
| `GET` | `/api/settings` | 获取系统设置 | 是 |
| `PATCH` | `/api/settings` | 保存系统设置 | 是 |

核心字段：

```text
systemName
globalManualContact
globalDefaultFallbackReply
logRetentionDays
```

## 5. 页面字段清单

### 5.1 登录页

表单字段：

```text
账号
密码
```

行为：

```text
登录成功后保存 JWT 到 localStorage
跳转后台首页
```

### 5.2 首页

统计卡片：

```text
今日消息数
今日 AI 回复数
今日兜底次数
今日失败次数
```

最近记录表格：

```text
时间
来源渠道
用户 ID
用户问题
AI 回复
是否成功
是否兜底
兜底类型
```

### 5.3 渠道管理

搜索条件：

```text
渠道名称
渠道类型
绑定机器人
启用状态
```

列表字段：

```text
渠道名称
渠道标识 channelKey
渠道类型
绑定机器人
回调地址
启用状态
创建时间
操作
```

表单字段：

```text
渠道名称
渠道标识 channelKey
渠道类型
AppID
AppSecret
Token
EncodingAESKey
绑定机器人
备注
启用状态
```

操作：

```text
新增
编辑
删除
启用/禁用
查看回调地址
测试配置
```

### 5.4 机器人管理

搜索条件：

```text
机器人名称
回复模式
启用状态
```

列表字段：

```text
机器人名称
回复模式
绑定模型
绑定提示词
绑定知识库数量
是否启用 AI
启用状态
创建时间
操作
```

表单字段：

```text
机器人名称
机器人描述
欢迎语
默认回复
人工客服联系方式
兜底话术
绑定模型
绑定提示词
绑定知识库
回复模式
是否启用 AI 回复
启用状态
备注
```

操作：

```text
新增
编辑
删除
启用/禁用
测试回复
```

### 5.5 模型管理

搜索条件：

```text
模型名称
模型厂商
启用状态
是否默认
```

列表字段：

```text
配置名称
模型厂商
Base URL
Model Name
temperature
maxTokens
是否默认
启用状态
创建时间
操作
```

表单字段：

```text
配置名称
模型厂商
Provider Type
Base URL
API Key
Model Name
temperature
maxTokens
timeoutMs
是否默认
启用状态
备注
```

操作：

```text
新增
编辑
删除
测试连通性
设置默认
启用/禁用
```

### 5.6 提示词管理

搜索条件：

```text
提示词名称
启用状态
```

列表字段：

```text
提示词名称
回复风格摘要
启用状态
创建时间
操作
```

表单字段：

```text
提示词名称
系统提示词
回复风格
禁止规则
兜底规则
启用状态
备注
```

### 5.7 知识库管理

知识库列表字段：

```text
知识库名称
描述
FAQ 数量
启用状态
创建时间
操作
```

FAQ 搜索条件：

```text
关键词
分类
启用状态
```

FAQ 列表字段：

```text
分类
问题
答案摘要
关键词
排序
启用状态
创建时间
操作
```

FAQ 表单字段：

```text
所属知识库
分类
问题
答案
关键词
排序
启用状态
备注
```

### 5.8 回复记录

搜索条件：

```text
时间范围
渠道
机器人
是否成功
是否兜底
兜底类型
是否需要人工
关键词
```

列表字段：

```text
时间
来源渠道
机器人
用户 ID
用户问题
AI 回复摘要
命中知识
使用模型
是否成功
是否兜底
兜底类型
是否需要人工
耗时
操作
```

详情字段：

```text
用户问题
AI 回复
命中 FAQ
命中知识快照
使用提示词
使用模型
fallbackType
needHuman
errorMessage
Token 用量
耗时
创建时间
```

### 5.9 系统设置

表单字段：

```text
系统名称
全局人工客服联系方式
全局默认兜底话术
日志保留时间
```

## 6. 开发优先级

### 6.1 P0：基础工程与数据模型

目标：让项目能启动，数据库模型稳定。

```text
1. 初始化 server NestJS 工程
2. 初始化 admin-web Vue3 工程
3. 配置 PostgreSQL、Prisma、环境变量
4. 以 Prisma schema 重建当前数据模型
5. 补齐 channelKey、fallbackType、needHuman、errorMessage 字段
6. 生成第一版 migration SQL
```

验收标准：

```text
后端工程可启动
前端工程可启动
Prisma schema 可校验
Migration SQL 可生成
数据库可初始化
```

### 6.2 P1：后台基础能力

目标：后台能登录，能维护核心配置。

```text
1. Auth 登录鉴权
2. AES-256-GCM 加解密工具
3. 管理员用户初始化
4. 模型管理
5. 提示词管理
6. 知识库与 FAQ 管理
```

验收标准：

```text
管理员可以登录
模型 API Key 可加密保存
提示词可增删改查
知识库和 FAQ 可增删改查
```

### 6.3 P2：机器人与渠道配置

目标：能把模型、提示词、知识库、渠道串起来。

```text
1. 机器人管理
2. 机器人绑定知识库
3. 渠道管理
4. 回调地址生成
5. 渠道配置测试
```

验收标准：

```text
机器人可以绑定模型、提示词和多个知识库
渠道可以绑定机器人
系统能生成公众号/服务号回调地址
```

### 6.4 P3：AI 回复闭环

目标：跑通核心价值链路。

```text
1. ChatService
2. faq_chat strategy
3. FAQ 关键词 + ILIKE 检索
4. Prompt 拼接
5. OpenAI Compatible 调用
6. 技术失败兜底
7. 业务无法回答兜底
8. 回复记录保存
```

验收标准：

```text
后台可以输入测试问题
系统可以检索 FAQ
系统可以调用模型生成回复
技术失败时返回兜底话术
业务无法回答时返回兜底话术并标记 needHuman
回复记录完整保存
```

### 6.5 P4：公众号/服务号接入

目标：真实渠道可用。

```text
1. 微信 GET 校验接口
2. 微信 POST 消息接收
3. XML 消息解析
4. 转换统一消息格式
5. 调用 ChatService
6. 返回微信要求的 XML 回复
```

验收标准：

```text
公众号后台可以完成服务器地址校验
用户给公众号发文本消息后可以收到 AI 回复
回复记录中能看到来源渠道和用户 ID
```

### 6.6 P5：运营查看与部署

目标：能交付给客户部署使用。

```text
1. 首页统计
2. 会话列表
3. 回复记录筛选与详情
4. 系统设置
5. Docker Compose
6. Nginx 配置
7. README 部署说明
8. .env.example
```

验收标准：

```text
后台可以查看今日消息统计
后台可以筛选回复记录
项目可以通过 Docker Compose 部署
部署文档包含环境变量和启动步骤
```

## 7. 推荐第一轮开发切片

第一轮建议先做后台测试闭环，不直接接公众号。

```text
登录
-> 模型管理
-> 提示词管理
-> FAQ 管理
-> 机器人管理
-> 后台测试回复
-> 回复记录
```

原因：

```text
先验证 AI 客服核心逻辑
避免一开始卡在微信验签、XML、服务器域名、公众号配置等外部因素
让产品尽早具备可演示能力
```

第一轮完成后，再进入公众号真实接入：

```text
微信回调校验
-> 微信消息接收
-> XML 回复
-> 真实公众号测试
```

## 8. 后续版本预留

V1 暂不实现，但结构上需要保留扩展空间：

```text
网站客服接口
企业微信
小程序
文档知识库
Embedding
pgvector
工作流
Agent
长期记忆
多租户
套餐计费
在线支付
```

当前设计中的预留点：

```text
channelType 支持扩展渠道
replyMode 支持扩展回复策略
modelProvider 支持扩展模型厂商
KnowledgeBase 后续可扩展文档知识库
ChatService 作为统一 AI 回复入口
```

## 9. 当前下一步建议

下一步建议进入 P0：

```text
1. 初始化 NestJS 后端工程
2. 初始化 Vue3 后台工程
3. 编写 Prisma schema
4. 用 Prisma migration 重新生成数据库 SQL
5. 对齐并替换当前手写初始化 SQL
```

P0 完成后，再进入登录鉴权、密钥加密、模型管理和提示词管理。
