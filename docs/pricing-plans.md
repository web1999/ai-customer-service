# AI 客服系统收费套餐设计

版本：v0.3  
日期：2026-05-17  
状态：简化版，用于指导多租户和套餐权限改造

## 1. 文档目标

本文档用于定义系统前期收费套餐。后续多租户模型、权限字段、菜单展示、渠道限制和用量统计都以本文档为准。

前期不做复杂套餐体系，只保留两档正式套餐：

1. AI 基础版
2. 知识库版

“高级记忆版”作为后续路线图预留，不进入第一阶段开发范围。这样可以降低权限判断、前端菜单、客户解释和后续维护成本。

## 2. 设计原则

1. 套餐数量少，客户容易理解，系统也容易维护。
2. 第一阶段只实现当前确定要卖的能力，不提前实现过多未来功能。
3. AI 基础版解决“能自动回复”的问题。
4. 知识库版解决“能基于商家资料准确回复”的问题。
5. 渠道能力和渠道数量可以作为套餐差异点。
6. 后端必须做套餐权限校验，前端隐藏入口只作为体验优化。

## 3. 套餐总览

价格先作为建议值，后续可以根据实际销售反馈调整。

| 套餐 | 建议价格 | 开发阶段 | 核心定位 |
| --- | ---: | --- | --- |
| AI 基础版 | 199 元/月 | 第一阶段 | 提供基础 AI 自动回复，不支持知识库 |
| 知识库版 | 499 元/月 | 第一阶段 | 支持知识库问答，是前期主推套餐 |
| 高级记忆版 | 待定 | 后续阶段 | 支持用户记忆、上下文偏好和更复杂的长期对话 |

第一阶段对外销售时，只主推 `AI 基础版` 和 `知识库版`。高级记忆版只在产品规划中保留，不在后台菜单和权限里展开复杂能力。

## 4. 功能矩阵

| 能力 | AI 基础版 | 知识库版 | 高级记忆版 |
| --- | --- | --- | --- |
| AI 基础回复 | 支持 | 支持 | 支持 |
| 网站客服挂件 | 支持 | 支持 | 支持 |
| 微信公众号/服务号渠道 | 超管可配置 | 支持 | 支持 |
| 知识库问答 | 不支持 | 支持 | 支持 |
| FAQ 管理 | 不支持 | 支持 | 支持 |
| 混合检索 / 向量检索 | 不支持 | 支持 | 支持 |
| 多机器人 | 不支持 | 支持 | 支持 |
| 多渠道 | 不支持 | 支持 | 支持 |
| 自定义提示词 | 基础配置 | 支持 | 支持 |
| 用户长期记忆 | 不支持 | 不支持 | 支持 |
| 高级上下文策略 | 不支持 | 不支持 | 支持 |
| 自定义模型配置 | 支持，租户自备 Key | 支持，租户自备 Key | 支持，租户自备 Key |
| 数据看板 | 基础 | 基础 | 增强 |

说明：

- AI 基础版可以理解为“没有知识库的 AI 客服”，适合只需要基础咨询、引导人工、简单问答的客户。
- 知识库版是当前系统的主要价值点，适合有商品说明、售后政策、服务流程、价格规则的客户。
- 自定义模型配置第一阶段就开放，租户自己填写 OpenAI Compatible 模型 Key，平台初期不把 token 成本计入套餐价格。
- 高级记忆版后续再设计，不要在第一阶段把记忆、用户画像、长期上下文这些能力混进当前开发范围。

## 5. 渠道限制

渠道是前期比较适合做套餐差异的地方，因为它直观，也容易在后台实现。

| 限制项 | AI 基础版 | 知识库版 | 高级记忆版 |
| --- | ---: | ---: | ---: |
| 渠道总数 | 1 | 3 | 10 |
| 网站客服挂件 | 支持 | 支持 | 支持 |
| 微信公众号/服务号 | 超管可配置 | 支持 | 支持 |
| 同类型渠道多个配置 | 不支持 | 支持 | 支持 |

第一阶段建议：

- AI 基础版默认只允许 1 个渠道。
- AI 基础版默认开放网站客服挂件。
- 如果销售或交付需要，平台超级管理员可以在租户管理中为某个 AI 基础版租户额外开放微信公众号/服务号接入。
- AI 基础版即使开放微信公众号/服务号，仍然受 `maxChannels = 1` 限制。
- 知识库版允许最多 3 个渠道，覆盖网站客服挂件、微信公众号/服务号等常见场景。

## 6. 数量限制

| 限制项 | AI 基础版 | 知识库版 | 高级记忆版 |
| --- | ---: | ---: | ---: |
| 管理员账号数 | 1 | 3 | 5 |
| 机器人数量 | 1 | 3 | 10 |
| 渠道数量 | 1 | 3 | 10 |
| 知识库数量 | 0 | 3 | 10 |
| FAQ 总条数 | 0 | 1000 | 10000 |
| 会话记录保留 | 30 天 | 90 天 | 180 天 |

说明：

- 第一阶段不按消息量或 token 计费，因为租户自备模型 Key。
- 系统仍然统计消息量和 token 用量，用于运营观测、问题排查和异常风控。
- 高级记忆版只是预留，具体数值后续再根据实际成本调整。

## 7. 第一阶段权限 key

第一阶段只需要这些能力开关和限制，避免做太多没用的权限字段。

### 7.1 features

```json
{
  "aiBasicReply": true,
  "knowledgeBase": true,
  "webWidgetChannel": true,
  "wechatChannel": true,
  "customModelConfig": true
}
```

### 7.2 limits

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

### 7.3 套餐配置示例

AI 基础版：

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

知识库版：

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

### 7.4 租户级配置项

套餐定义提供默认能力，但平台超级管理员可以在租户管理中做租户级配置。

第一阶段建议支持：

```json
{
  "allowedChannelTypes": ["web_widget"],
  "rateLimitPerMinute": 60
}
```

说明：

- `allowedChannelTypes` 决定该租户实际可以创建哪些渠道。
- 渠道类型以 `allowedChannelTypes` 为最终生效配置，套餐里的 `webWidgetChannel`、`wechatChannel` 只作为默认值。
- AI 基础版默认是 `["web_widget"]`，如果超管允许公众号，则变成 `["web_widget", "wechat"]` 或只配置为 `["wechat"]`。
- `rateLimitPerMinute` 是系统级风控配置，不是套餐计费额度。
- 租户级配置不能突破套餐的数量限制，例如 AI 基础版仍然最多 1 个渠道。

## 8. 后端强校验点

以下权限必须由后端校验，不能只靠前端隐藏菜单。

| 操作 | 校验项 |
| --- | --- |
| 创建机器人 | `maxBots` |
| 创建渠道 | `maxChannels`、租户 `allowedChannelTypes` |
| 创建知识库 | `knowledgeBase`、`maxKnowledgeBases` |
| 创建 FAQ | `knowledgeBase`、`maxFaqs` |
| 绑定知识库到机器人 | `knowledgeBase` |
| 聊天时使用知识库检索 | `knowledgeBase` |
| 创建或修改模型配置 | `customModelConfig` |
| 启用机器人 | 必须绑定并通过测试的可用模型配置 |
| 处理聊天请求 | 租户级 `rateLimitPerMinute` |

## 9. 模型成本策略

第一阶段采用“租户自备模型 Key”的策略：

```text
租户自己配置模型供应商、Base URL、模型名称和 API Key
-> 系统加密保存 API Key
-> 回复时使用租户自己的模型配置调用
-> 平台不承担模型 token 成本
```

因此第一阶段不做 token 费用计费，也不需要把 token 成本折算进套餐价格。套餐不限制月消息量，只做必要的系统级限流和异常风控。

实现上仍然可以保存 token 用量字段，作为排查问题和后续分析的技术数据，但不用于计费：

```text
prompt_tokens
completion_tokens
total_tokens
```

后续如果平台改成“托管模型”模式，再单独设计 token 成本、余额、超量包和模型成本结算。

## 10. 多租户改造关联

套餐系统落地后，核心数据关系为：

```text
Tenant
-> AdminUser
-> TenantSubscription
-> Plan
-> Bot / Channel / KnowledgeBase / Prompt / ModelConfig / Conversation / ChatRecord
```

推荐新增表：

```text
t_tenant
t_plan
t_tenant_subscription
t_tenant_usage_monthly
```

第一阶段 `t_plan` 不需要做得复杂，只要支持：

```text
plan_code
plan_name
features
limits
status
remark
```

`t_tenant_usage_monthly` 用于统计每个租户每月消息量和 token 用量：

```text
tenant_id
month
message_count
ai_reply_count
fallback_count
token_count
created_at
updated_at
```

说明：`message_count` 和 `token_count` 第一阶段只作为观测字段，不作为收费或套餐硬限制依据。

## 11. 第一阶段落地范围

第一阶段实现：

1. 租户数据隔离。
2. AI 基础版和知识库版两个套餐。
3. 渠道数量限制。
4. 网站客服挂件和微信公众号/服务号的租户级渠道接入校验。
5. 知识库相关能力的 feature 校验。
6. 消息量和 token 用量统计，不做套餐超限拦截。
7. 租户自定义模型配置，API Key 加密保存。
8. 启用机器人前校验可用模型配置。
9. 租户级渠道接入配置和系统限流配置。

第一阶段不实现：

- 高级记忆版。
- 自动支付。
- 发票和订单。
- 优惠券。
- 复杂组织权限。
- 去品牌、白标、私有部署等企业能力。
- token 费用计费。
- 按消息量计费或按消息量套餐限额。

## 12. 已确认决策

1. AI 基础版渠道接入由平台超级管理员在租户管理中配置，默认只开放网站客服挂件。
2. 租户必须至少配置一个通过测试的可用模型后，才能启用机器人。
3. 系统级限流需要做成租户级可配置项，放在租户管理中。
4. 第一阶段不按消息量或 token 计费。

## 13. 仍待确认

1. AI 基础版和知识库版的最终价格是否按月付定价？
2. 知识库版的 1000 条 FAQ 是否足够作为第一版限制？
