FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
COPY admin-web/package.json ./admin-web/package.json
COPY server/package.json ./server/package.json

RUN npm ci --workspace admin-web --include-workspace-root=false

COPY admin-web ./admin-web

ARG VITE_API_BASE_URL=
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}

RUN npm --workspace admin-web run build

FROM nginx:1.27-alpine

COPY admin-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/admin-web/dist /usr/share/nginx/html

EXPOSE 80

