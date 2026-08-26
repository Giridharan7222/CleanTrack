# Multi-stage: the build stage carries the TypeScript toolchain, the runtime
# stage carries only compiled JavaScript and production dependencies.
FROM node:20-alpine AS build

WORKDIR /repo

# Copy manifests first so `npm ci` is cached until a dependency actually changes.
COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci --workspace @cleantrack/api --include-workspace-root

COPY apps/api apps/api
RUN npm run build --workspace @cleantrack/api


FROM node:20-alpine AS runtime

ENV NODE_ENV=production
WORKDIR /repo

COPY package.json package-lock.json ./
COPY apps/api/package.json apps/api/
RUN npm ci --omit=dev --workspace @cleantrack/api --include-workspace-root \
    && npm cache clean --force

COPY --from=build /repo/apps/api/dist apps/api/dist

# Drop root. The node image ships an unprivileged `node` user.
USER node

EXPOSE 4000

# /health checks the process; the compose healthcheck uses /ready, which also
# verifies the database connection.
CMD ["node", "apps/api/dist/server.js"]
