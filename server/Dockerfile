FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json ./
COPY server/package.json ./server/package.json
COPY admin-web/package.json ./admin-web/package.json

RUN npm ci --workspace server --include-workspace-root=false

COPY server ./server

RUN npm --workspace server run build

ENV NODE_ENV=production
ENV SERVER_PORT=3000

EXPOSE 3000

CMD ["sh", "-c", "npm --workspace server run prisma:migrate:deploy && node server/dist/main.js"]
