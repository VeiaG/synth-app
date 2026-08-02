# Статичний SPA: збираємо в Node, віддаємо nginx.
# У фінальний образ не потрапляє ні Node, ні node_modules — лише dist (~2 МБ).

FROM node:24-alpine AS build
WORKDIR /app

# Corepack бере версію pnpm із поля packageManager у package.json.
RUN corepack enable

# Спершу тільки маніфести — шар із залежностями кешується
# й не перезбирається, поки не змінився lock-файл.
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile

COPY . .
# `pnpm build` = tsc -b && vite build: типи перевіряються при збірці образу,
# тому зламаний тип не доїде до сервера.
RUN pnpm build

FROM nginx:stable-alpine AS runtime

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

# Coolify показує стан контейнера саме за цією перевіркою.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -qO- http://127.0.0.1/ >/dev/null 2>&1 || exit 1

CMD ["nginx", "-g", "daemon off;"]
