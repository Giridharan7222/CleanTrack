# The web app is a static bundle; nginx serves it and proxies /api to the API
# container, so the browser talks to a single origin and CORS never applies.
FROM node:20-alpine AS build

WORKDIR /repo

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @cleantrack/web --include-workspace-root

COPY apps/web apps/web
RUN npm run build --workspace @cleantrack/web


FROM nginx:1.27-alpine AS runtime

COPY --from=build /repo/apps/web/dist /usr/share/nginx/html
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
