# 多租户与套餐权限改造规划

版本：v0.2  
日期：2026-05-17  
状态：规划稿，用于指导第一阶段改造

## 1. 背景

当前系统是单租户管理后台：所有机器人、渠道、模型、提示词、知识库、会话记录都在同一套全局数据下。下一阶段需要升级为多租户模型，让每个租户拥有自己的渠道、机器人、模型配置、知识库和回复记录。

当前商业策略已经收敛为：

1. 第一阶段只做 `AI 基础版` 和 `知识库版`。
2. `高级记忆版` 作为后续预留，不进入第一阶段开发。
3. 租户自己填写大模型 Key，平台不承担 token 成本。
4. 第一阶段不按 token 或消息量计费。
5. 消息量和 token 用量只做统计、排查和异常风控。
6. 套餐主要限制功能和资源数量，例如知识库、机器人、渠道、FAQ 数。
7. AI 基础版渠道接入不写死，由平台超级管理员按租户配置。
8. 租户必须配置可用模型后才能启用机器人。
9. 系统级限流做成租户级配置项。

## 2. 目标

第一阶段要完成这些目标：

1. 数据按租户隔离。
2. 平台超级管理员可以管理租户。
3. 租户管理员只能看到和管理自己租户的数据。
4. 套餐能力由后端强校验。
5. 租户可以自己配置模型 Key。
6. 公开聊天入口可以通过渠道反推出租户，并使用该租户自己的配置。

## 3. 角色模型

第一阶段建议只做两个后台角色。

| 角色 | 说明 | 后台能力 |
| --- | --- | --- |
| 平台超级管理员 | 系统运营方账号，不属于具体租户 | 租户管理、套餐管理、查看租户资源统计和回复记录摘要、配置渠道接入、配置限流、禁用租户 |
| 租户管理员 | 客户自己的后台账号，归属于一个租户 | 管理本租户的模型、机器人、渠道、提示词、知识库、回复记录 |

不建议第一阶段做复杂 RBAC，例如客服、运营、只读人员、部门权限。先把平台侧和租户侧隔离跑通。

## 4. 后台模块规划

### 4.1 平台超级管理员后台

超级管理员登录后，需要看到“平台管理”菜单。第一阶段建议包含两个模块。

| 模块 | 作用 | 第一阶段字段/操作 |
| --- | --- | --- |
| 租户管理 | 管理客户空间 | 新建租户、编辑租户、启用/禁用、分配套餐、配置渠道接入、配置限流、查看资源统计和回复记录摘要 |
| 套餐管理 | 维护套餐能力 | 查看/编辑套餐名称、features、limits、状态 |

租户管理列表建议展示：

```text
租户名称
租户状态
当前套餐
允许渠道
限流配置
管理员账号
机器人数量
渠道数量
知识库数量
FAQ 数量
最近消息时间
创建时间
```

租户详情建议展示：

```text
基础信息
套餐信息
渠道接入配置
系统限流配置
资源用量
模型配置状态
最近消息统计
回复记录摘要
备注
```

超级管理员第一阶段不建议做：

- 查看租户 API Key 明文。
- 代替租户进入后台操作。
- 修改租户的知识库内容。
- 查看租户终端用户的完整对话内容。

这样可以降低数据安全风险，也方便后续对客户解释平台边界。

超级管理员需要能查看租户回复记录摘要，建议只展示运营排查需要的信息：

```text
消息时间
渠道名称
机器人名称
是否成功
是否兜底
是否需要人工
错误类型或失败原因
延迟
token 用量
```

第一阶段不展示完整用户问题和完整 AI 回复正文，避免平台后台过度接触租户业务内容。后续如果确实需要排查能力，可以再设计带审计日志的“查看明细”权限。

### 4.2 租户管理员后台

租户管理员继续使用现有业务后台，但所有数据都限定在自己的 `tenantId` 内。

现有模块保留：

```text
首页
渠道管理
机器人管理
模型管理
提示词管理
知识库管理
回复记录
系统设置
```

第一阶段需要根据套餐做菜单和按钮控制：

| 模块 | AI 基础版 | 知识库版 |
| --- | --- | --- |
| 模型管理 | 支持 | 支持 |
| 渠道管理 | 支持，最多 1 个渠道 | 支持，最多 3 个渠道 |
| 机器人管理 | 支持，最多 1 个机器人 | 支持，最多 3 个机器人 |
| 提示词管理 | 支持基础配置 | 支持 |
| 知识库管理 | 隐藏或展示升级提示 | 支持 |
| 回复记录 | 支持 | 支持 |
| 系统设置 | 支持 | 支持 |

前端隐藏入口只是体验优化，后端仍然必须校验。

租户管理员创建渠道时，需要同时满足：

```text
套餐数量限制
租户允许渠道类型配置
```

渠道类型以租户的 `allowed_channel_types` 为最终生效配置。套餐里的 `webWidgetChannel`、`wechatChannel` 只作为创建租户时的默认值，平台超级管理员可以按租户调整。

## 5. 套餐能力规划

第一阶段 `features`：

```json
{
  "aiBasicReply": true,
  "knowledgeBase": true,
  "webWidgetChannel": true,
  "wechatChannel": true,
  "customModelConfig": true
}
```

第一阶段 `limits`：

```json
{
  "maxAdminUsers": 3,
  "maxBots": 3,
  "maxChannels": 3,
  "maxKnowledgeBases": 3,
  "maxFaqs": 1000,
  "retentionDays": 90
}
```

AI 基础版建议配置：

```json
{
  "features": {
    "aiBasicReply": true,
    "knowledgeBase": false,
    "webWidgetChannel": true,
    "wechatChannel": false,
    "customModelConfig": true
  },
  "limits": {
    "maxAdminUsers": 1,
    "maxBots": 1,
    "maxChannels": 1,
    "maxKnowledgeBases": 0,
    "maxFaqs": 0,
    "retentionDays": 30
  }
}
```

知识库版建议配置：

```json
{
  "features": {
    "aiBasicReply": true,
    "knowledgeBase": true,
    "webWidgetChannel": true,
    "wechatChannel": true,
    "customModelConfig": true
  },
  "limits": {
    "maxAdminUsers": 3,
    "maxBots": 3,
    "maxChannels": 3,
    "maxKnowledgeBases": 3,
    "maxFaqs": 1000,
    "retentionDays": 90
  }
}
```

说明：

- 不设置 `monthlyMessages` 套餐限制。
- 消息量和 token 用量继续统计，但不作为套餐超限依据。
- 系统级限流通过租户管理配置，不包装成套餐额度。
- AI 基础版默认只开放网站客服挂件；平台超级管理员可以按租户开放微信公众号/服务号。

## 6. 数据模型规划

### 6.1 新增核心表

建议新增：

```text
t_tenant
t_plan
t_tenant_subscription
t_tenant_usage_monthly
```

`t_tenant`：

```text
id
tenant_name
tenant_code
contact_name
contact_phone
contact_email
allowed_channel_types
rate_limit_per_minute
status
created_at
updated_at
is_deleted
remark
```

字段说明：

- `allowed_channel_types`：租户实际允许创建的渠道类型，例如 `["web_widget"]` 或 `["web_widget", "wechat"]`。
- `rate_limit_per_minute`：单租户每分钟聊天请求限制，用于系统级风控。

`t_plan`：

```text
id
plan_code
plan_name
features
limits
status
created_at
updated_at
is_deleted
remark
```

`t_tenant_subscription`：

```text
id
tenant_id
plan_id
started_at
expired_at
status
created_at
updated_at
is_deleted
remark
```

`t_tenant_usage_monthly`：

```text
id
tenant_id
month
message_count
ai_reply_count
fallback_count
prompt_tokens
completion_tokens
total_tokens
created_at
updated_at
```

### 6.2 现有表增加 tenant_id

需要加 `tenant_id` 的表：

```text
t_admin_user
t_model_config
t_prompt
t_knowledge_base
t_knowledge_category
t_knowledge_faq
t_bot
t_bot_knowledge
t_channel
t_channel_user
t_conversation
t_chat_record
t_system_setting
```

说明：

- 平台超级管理员可以 `tenant_id` 为空，但必须有 `user_role = platform_admin`。
- 租户管理员必须有 `tenant_id`，并且 `user_role = tenant_admin`。
- 业务表必须有 `tenant_id`，用于强制数据隔离。
- `t_channel.channel_key` 建议继续全局唯一，因为公开回调 URL 依赖它。

### 6.3 AdminUser 字段建议

`t_admin_user` 建议增加：

```text
tenant_id
user_role
```

`user_role` 第一阶段只需要：

```text
platform_admin
tenant_admin
```

JWT payload 建议从：

```json
{
  "sub": "1",
  "username": "admin"
}
```

升级为：

```json
{
  "sub": "1",
  "username": "admin",
  "tenantId": "1",
  "userRole": "tenant_admin"
}
```

平台超级管理员的 `tenantId` 可以为空。

## 7. 后端改造规划

### 7.1 新增模块

建议新增：

```text
server/src/platform/
server/src/tenants/
server/src/plans/
server/src/subscriptions/
server/src/tenant-context/
```

第一阶段可以简化为：

```text
platform 模块：只给平台超级管理员使用
subscriptions 模块：提供套餐能力校验
tenant-context：提供当前租户上下文和工具方法
```

### 7.2 新增 Guard / Decorator

建议新增：

```text
PlatformAdminGuard
TenantAdminGuard
FeatureGuard
CurrentTenant
CurrentUser
```

用途：

| 能力 | 作用 |
| --- | --- |
| `PlatformAdminGuard` | 只允许平台超级管理员访问租户管理、套餐管理 |
| `TenantAdminGuard` | 只允许租户管理员访问租户业务后台 |
| `FeatureGuard` | 校验套餐功能，例如是否允许知识库 |
| `CurrentTenant` | 从 JWT 中读取当前租户 |
| `CurrentUser` | 读取当前登录用户 |

### 7.3 后台业务接口改造

所有租户业务接口必须带 `tenantId` 查询和写入。

需要改造的服务：

```text
BotsService
ChannelsService
KnowledgeService
PromptsService
ModelProvidersService
DashboardService
ConversationsService
SettingsService
ChatService
EmbeddingService
FaqRetrievalService
```

关键规则：

1. 列表查询必须加 `tenantId`。
2. 详情查询必须加 `tenantId`。
3. 更新/删除必须先按 `tenantId` 找到数据。
4. 创建时必须写入 `tenantId`。
5. 关联校验必须加 `tenantId`。
6. 启用机器人时必须校验已绑定可用模型配置。
7. 创建渠道时必须校验租户允许渠道类型。
8. 聊天入口必须执行租户级限流。

例如机器人绑定模型、提示词、知识库时，必须保证它们属于同一租户。

### 7.4 公开聊天入口改造

公开入口没有 JWT，因此必须通过渠道确定租户。

流程：

```text
channelKey
-> 查询 Channel
-> 得到 tenantId
-> 查询该 tenantId 下的 bot/model/prompt/knowledge
-> 调用租户自己的模型配置
-> 保存该 tenantId 下的会话和回复记录
-> 累加租户 usage 统计
```

涉及入口：

```text
网站客服挂件
微信公众号/服务号回调
后台测试回复
```

## 8. 前端改造规划

### 8.1 路由和菜单

现有后台可以继续复用，但需要按角色展示不同菜单。

平台超级管理员菜单：

```text
平台管理
- 租户管理
- 套餐管理
```

租户管理员菜单：

```text
数据概览
业务管理
- 渠道管理
- 机器人管理
- 模型管理
- 提示词管理
- 知识库管理
- 回复记录
系统
- 系统设置
```

如果当前用户套餐不支持知识库：

- 可以隐藏知识库菜单。
- 或者保留菜单，但页面展示升级提示。

第一阶段建议隐藏菜单，并在机器人绑定知识库的位置提示“当前套餐不支持知识库”。

### 8.2 Auth Store

登录和 `/auth/me` 返回需要包含：

```json
{
  "user": {},
  "tenant": {},
  "plan": {
    "features": {},
    "limits": {}
  }
}
```

前端根据 `userRole` 判断是平台后台还是租户后台。

### 8.3 新增页面

建议新增：

```text
admin-web/src/views/platform/TenantsView.vue
admin-web/src/views/platform/PlansView.vue
```

租户管理第一阶段操作：

```text
创建租户
编辑租户信息
启用/禁用租户
分配套餐
设置到期时间
配置允许渠道类型
配置每分钟请求限流
查看资源统计
查看回复记录摘要
```

套餐管理第一阶段操作：

```text
查看套餐
编辑 features
编辑 limits
启用/禁用套餐
```

## 9. 权限校验点

第一阶段后端强校验：

| 操作 | 校验 |
| --- | --- |
| 创建租户 | `PlatformAdminGuard` |
| 编辑套餐 | `PlatformAdminGuard` |
| 创建机器人 | `maxBots` |
| 创建渠道 | `maxChannels`、租户 `allowed_channel_types` |
| 创建模型配置 | `customModelConfig` |
| 启用机器人 | 已绑定并通过测试的可用模型 |
| 创建知识库 | `knowledgeBase`、`maxKnowledgeBases` |
| 创建 FAQ | `knowledgeBase`、`maxFaqs` |
| 绑定知识库 | `knowledgeBase` |
| 聊天使用知识库检索 | `knowledgeBase` |
| 处理聊天请求 | 租户 `rate_limit_per_minute` |

不做：

```text
monthlyMessages 套餐限制
token 费用计费
消息量扣减
余额扣减
```

## 10. 数据迁移策略

由于现有系统已有单租户数据，迁移建议：

1. 创建默认租户，例如 `default`。
2. 创建默认套餐，例如 `knowledge_base`。
3. 创建默认订阅，把默认租户绑定到知识库版。
4. 把现有业务数据全部补上默认 `tenant_id`。
5. 把现有 `admin` 账号迁移为平台超级管理员，`tenant_id` 为空，`user_role = platform_admin`。
6. 为默认租户创建一个新的租户管理员账号，避免平台超级管理员混用租户后台权限。
7. 默认租户初始开放 `web_widget` 和 `wechat` 渠道，限流值使用系统默认值。
8. 后端部署后验证平台超级管理员和默认租户管理员都能正常登录。
9. 验证所有列表、详情、创建、编辑是否都在默认租户内正常工作。

注意：迁移期间不要修改或打印任何 API Key 明文。

## 11. 实施阶段

### 阶段 1：数据模型和登录上下文

目标：

- 新增租户、套餐、订阅表。
- 现有表加 `tenant_id`。
- `AdminUser` 增加 `tenant_id` 和 `user_role`。
- JWT 增加 `tenantId` 和 `userRole`。

验收：

- 现有 `admin` 可以作为平台超级管理员登录。
- 默认租户管理员可以登录租户后台。
- 平台超级管理员可以登录。
- `/auth/me` 能返回用户角色、租户和套餐能力。

### 阶段 2：平台超级管理员模块

目标：

- 后端新增租户管理和套餐管理接口。
- 前端新增租户管理和套餐管理页面。
- 平台超级管理员只能看到平台管理菜单。

验收：

- 可以创建租户。
- 可以给租户分配套餐。
- 可以配置租户允许渠道类型。
- 可以配置租户每分钟请求限流。
- 可以查看租户回复记录摘要。
- 可以禁用租户。
- 租户被禁用后无法正常登录或调用业务接口。

### 阶段 3：租户业务数据隔离

目标：

- 所有业务 service 加 `tenantId`。
- 所有关联校验加 `tenantId`。
- 创建数据时写入 `tenantId`。

验收：

- 租户 A 无法看到租户 B 的机器人、渠道、知识库、模型配置、会话记录。
- 租户 A 无法绑定租户 B 的模型、提示词或知识库。

### 阶段 4：套餐权限和资源限制

目标：

- 创建机器人、渠道、知识库、FAQ 时校验套餐限制。
- 不支持知识库的套餐不能创建知识库，也不能把机器人设置为知识库模式。
- 不支持微信渠道或租户未开放微信渠道时，不能创建微信渠道。
- 未绑定可用模型时，机器人不能启用。

验收：

- AI 基础版不能创建知识库。
- AI 基础版最多 1 个机器人、1 个渠道。
- AI 基础版是否能创建微信渠道取决于超管是否给该租户开放。
- 未配置可用模型时，启用机器人失败并提示先完成模型配置。
- 知识库版最多 3 个机器人、3 个渠道、3 个知识库、1000 条 FAQ。

### 阶段 5：聊天链路租户化

目标：

- 网站客服和微信回调通过渠道找到租户。
- 聊天回复使用该租户的机器人、模型、提示词和知识库。
- 回复记录、会话、渠道用户都写入该租户。
- 消息量和 token 用量进入统计表。

验收：

- 不同租户的 widget 和微信渠道互不影响。
- AI 基础版不会走知识库检索。
- 知识库版只检索本租户知识库。

## 12. 风险和取舍

### 12.1 租户自备 Key 的风险

优点：

- 平台不承担 token 成本。
- 第一阶段不需要做复杂计费。
- 客户可以使用自己的模型服务。

风险：

- 客户配置门槛更高。
- 模型余额不足、Key 错误、维度不匹配会增加售后。
- OpenAI Compatible 服务对流式 token usage 支持不一致。

应对：

- 模型管理必须提供“连通性测试”。
- 机器人启用前提示是否已绑定可用模型。
- 错误信息要清晰，但不能泄露 Key。

### 12.2 超级管理员权限边界

超级管理员权力很大，但不应默认能看到租户敏感内容。

第一阶段建议：

- 可以看资源统计和回复记录摘要。
- 可以禁用租户。
- 可以分配套餐。
- 可以配置租户渠道接入和系统限流。
- 不显示模型 API Key 明文。
- 不提供一键进入租户后台能力。

### 12.3 不限制消息量的风险

不限制消息量在商业上更符合“租户自备 Key”，但平台仍有系统资源成本。

第一阶段建议：

- 不做套餐消息量限制。
- 记录消息量。
- 在租户管理中配置系统级限流，例如按租户每分钟请求数限制。
- 如果后续出现滥用，优先调整限流策略，而不是改成套餐扣量。

## 13. 第一阶段不做的内容

```text
高级记忆版
token 费用计费
按消息量计费
自动支付
订单和发票
优惠券
复杂成员角色
一键代登录租户后台
平台查看租户 API Key 明文
企业白标和私有部署管理
```

## 14. 已确认决策

1. AI 基础版渠道接入做成租户级配置，平台超级管理员可以给租户开放对应渠道。
2. 租户必须配置一个通过测试的可用模型后，才能启用机器人。
3. 默认租户迁移后，现有 `admin` 账号作为平台超级管理员。
4. 超级管理员需要查看租户回复记录摘要，但第一阶段不展示完整对话正文。
5. 需要系统级限流，并且做成租户管理里的可配置项。
