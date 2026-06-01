# 网站客服挂件接入文档

本文档用于接入右下角网站客服挂件。挂件以静态 `script` 方式加载，前端通过 SSE 流式接口展示 AI 回复，视觉上是打字机效果。

## 角色说明

```text
客户网站域名      挂载客服挂件的业务网站，例如 https://www.example.com
Widget 静态文件   构建后的 ai-customer-widget.iife.js，可放对象存储或 CDN
AI 平台后端域名   NestJS 后端 API 对外域名，例如 https://ai.example.com
```

三者可以是不同域名：

```text
客户网站：https://www.example.com
Widget JS：https://static.example.com/widget/ai-customer-widget.iife.js
AI 后端：https://ai.example.com
```

## 一、部署 Widget 静态文件

在项目根目录构建：

```bash
npm run build:widget
```

构建产物：

```text
web-widget/dist/ai-customer-widget.iife.js
```

可以将该文件上传到对象存储或 CDN，例如：

```text
https://static.example.com/widget/ai-customer-widget.iife.js
```

对象存储建议设置：

```text
Content-Type: application/javascript
Cache-Control: public, max-age=31536000
```

如果后续频繁更新，建议文件名带版本号，例如：

```text
ai-customer-widget.0.1.0.iife.js
```

## 二、配置 AI 平台后端

### 1. 确认数据库迁移

线上部署时执行：

```bash
npm --workspace server run prisma:migrate:deploy
```

确认状态：

```bash
cd server
npx prisma migrate status
```

应该看到：

```text
Database schema is up to date!
```

### 2. 确认后端接口域名

`data-api-base` 要填写 AI 平台后端域名，不是客户网站域名，也不是对象存储域名。

例如后端部署在：

```text
https://ai.example.com
```

则挂件会请求：

```text
https://ai.example.com/api/public/web-chat/config
https://ai.example.com/api/public/web-chat/messages/stream
```

### 3. Nginx SSE 配置

如果后端前面有 Nginx，需要对 SSE 接口关闭缓冲，否则浏览器可能等回复全部生成完才显示。

示例：

```nginx
location /api/public/web-chat/messages/stream {
  proxy_pass http://server:3000;
  proxy_http_version 1.1;
  proxy_set_header Host $host;
  proxy_set_header X-Real-IP $remote_addr;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_set_header X-Forwarded-Proto $scheme;

  proxy_buffering off;
  proxy_cache off;
  gzip off;
  add_header X-Accel-Buffering no;
}
```

## 三、后台创建网站挂件渠道

进入后台：

```text
渠道管理 -> 新增渠道
```

填写建议：

```text
渠道名称：官网在线客服
渠道标识：official-site
渠道类型：网站挂件
绑定机器人：选择一个已启用机器人
允许域名：https://www.example.com
挂件标题：在线客服
挂件主色：#2563eb
欢迎语：您好，我是智能客服，请问有什么可以帮您？
启用状态：启用
```

### 允许域名说明

“允许域名”是客户网站来源白名单。只有白名单里的网页，才能用这个渠道发起客服请求。

正确示例：

```text
https://www.example.com
https://shop.example.com
http://localhost:5174
```

注意：

- 必须包含协议：`https://` 或 `http://`
- 不要填写路径：不要写 `/product/detail`
- 不需要最后的 `/`
- 多个域名每行一个

如果客户网站是：

```text
https://www.client-site.com
```

则允许域名填写：

```text
https://www.client-site.com
```

生产环境不建议留空。留空意味着不限制来源，任何网站拿到 `channelKey` 都可以调用该渠道。

## 四、客户网站接入代码

在客户网站页面加入：

```html
<script
  async
  src="https://static.example.com/widget/ai-customer-widget.iife.js"
  data-channel-key="official-site"
  data-api-base="https://ai.example.com"
></script>
```

字段解释：

```text
src              Widget 静态文件地址，通常是对象存储或 CDN 地址
data-channel-key 后台渠道标识
data-api-base    AI 平台后端 API 域名
```

完整例子：

```text
客户网站：https://www.client-site.com
Widget JS：https://cdn.your-static.com/widget/ai-customer-widget.iife.js
AI 后端：https://ai.your-platform.com
渠道标识：client-site
```

接入代码：

```html
<script
  async
  src="https://cdn.your-static.com/widget/ai-customer-widget.iife.js"
  data-channel-key="client-site"
  data-api-base="https://ai.your-platform.com"
></script>
```

后台“允许域名”填写：

```text
https://www.client-site.com
```

## 五、流式接口说明

挂件发送消息时调用：

```http
POST /api/public/web-chat/messages/stream
Accept: text/event-stream
Content-Type: application/json
```

请求体：

```json
{
  "channelKey": "official-site",
  "visitorId": "visitor_xxx",
  "message": "怎么购买？",
  "pageUrl": "https://www.example.com/pricing",
  "referrer": "https://www.example.com/"
}
```

SSE 响应：

```text
event: start
data: {"ok":true}

event: delta
data: {"text":"您好"}

event: delta
data: {"text":"，可以这样购买..."}

event: done
data: {"recordId":"123","isFallback":false,"needHuman":false}
```

前端收到 `delta` 后会进入本地打字机队列，逐字展示。

## 六、联调检查

### 1. 检查配置接口

```bash
curl "https://ai.example.com/api/public/web-chat/config?channelKey=official-site" \
  -H "Origin: https://www.example.com"
```

预期返回：

```json
{
  "code": 0,
  "message": "ok",
  "data": {
    "enabled": true,
    "channelKey": "official-site",
    "title": "在线客服"
  }
}
```

### 2. 检查 SSE 是否流式返回

```bash
curl -N "https://ai.example.com/api/public/web-chat/messages/stream" \
  -H "Origin: https://www.example.com" \
  -H "Accept: text/event-stream" \
  -H "Content-Type: application/json" \
  -d '{"channelKey":"official-site","visitorId":"test-user","message":"你好","pageUrl":"https://www.example.com","referrer":""}'
```

如果是流式，终端会逐段出现 `event: delta`。

### 3. 浏览器验证

打开客户网站页面，检查：

```text
右下角出现客服入口
点击后打开聊天面板
发送消息后先出现思考动画
AI 回复逐字展示
后台回复记录能看到本次聊天
```

## 七、常见问题

### 1. 挂件能显示，但发送消息失败

优先检查：

```text
data-api-base 是否填写 AI 后端域名
后台渠道是否启用
渠道是否绑定机器人
机器人是否启用
允许域名是否包含当前网站 origin
浏览器 Network 里是否有 CORS 错误
```

### 2. AI 回复不是逐字出现，而是一次性显示

通常是代理层缓冲导致。检查：

```text
Nginx 是否配置 proxy_buffering off
CDN 是否对 text/event-stream 做了缓冲
后端响应头是否包含 Content-Type: text/event-stream
```

### 3. 返回“当前域名未被允许接入该客服挂件”

说明当前网页来源不在渠道允许域名里。

例如当前页面是：

```text
https://shop.example.com/product/1
```

允许域名应填写：

```text
https://shop.example.com
```

### 4. `data-api-base` 应该填什么

填写 AI 平台后端 API 域名。

不要填：

```text
客户网站域名
对象存储域名
CDN 静态资源域名
```

应该填：

```text
https://ai.example.com
```

### 5. Widget 文件可以放对象存储吗

可以。推荐放对象存储或 CDN。

只要客户网页能访问：

```text
https://static.example.com/widget/ai-customer-widget.iife.js
```

即可。

## 八、生产发布建议

1. Widget 静态文件走对象存储或 CDN。
2. API 域名使用 HTTPS。
3. 每个客户网站单独创建一个网站挂件渠道。
4. 每个渠道配置独立 `channelKey` 和允许域名。
5. 生产环境不要让允许域名留空。
6. SSE 接口关闭代理缓冲。
7. Widget 文件建议使用版本化文件名，避免 CDN 缓存导致更新不生效。

