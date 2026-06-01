# 部署版 AI 客服系统

面向低中客单价客户的部署版 AI 客服系统。V1 聚焦公众号/服务号接入、FAQ 知识库、OpenAI Compatible 模型调用、人工兜底和回复记录。

## 项目结构

```text
admin-web/   后台前端，Vue3 + TypeScript + Vite + Element Plus
server/      后端服务，NestJS + TypeScript + Prisma
admin-web/nginx.conf   Docker 前端 Nginx 配置
```

## Docker 一键部署

项目已内置 Docker Compose，可同时启动 PostgreSQL(pgvector)、后端服务和后台前端。

1. 准备环境变量：

```bash
cp .env.example .env
openssl rand -base64 32
```

把生成的 32 字节 base64 值填入 `.env` 的 `ENCRYPTION_KEY_BASE64`，同时修改 `POSTGRES_PASSWORD`、`JWT_SECRET`、`ADMIN_PASSWORD`。

2. 构建并启动：

```bash
docker compose up -d --build
```

3. 访问服务：

```text
后台前端：http://localhost:8080
后端接口：http://localhost:2346/api
```

后端容器启动时会自动执行 `prisma migrate deploy`，数据库使用 `pgvector/pgvector:pg16` 镜像以支持 FAQ 向量检索。

常用命令：

```bash
docker compose logs -f server
docker compose ps
docker compose down
```

## 当前阶段

当前正在开发 P0：基础工程与数据模型。

详细开发蓝图见 [v1-development-plan.md](./v1-development-plan.md)。
