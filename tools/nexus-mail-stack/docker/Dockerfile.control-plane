# Control plane: the workspace is built as a whole, then `pnpm deploy` copies the app with its
# workspace packages and production dependencies only; it runs as `node`.
FROM node:24-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20 AS base
ENV PNPM_HOME=/pnpm CI=true
RUN corepack enable && corepack prepare pnpm@12.4.2 --activate
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN \
  pnpm install --frozen-lockfile --offline \
  && pnpm --filter "@nexus-mail/control-plane..." run build \
  && pnpm --filter @nexus-mail/control-plane deploy --prod --legacy /out

FROM node:24-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20
# The runtime needs only node: npm and corepack (with their bundled tar, undici, ip-address) are removed.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ENV NODE_ENV=production HOST=0.0.0.0 PORT=13002
WORKDIR /app
COPY --from=build --chown=node:node /out ./
USER node
EXPOSE 13002
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+process.env.PORT+'/health/live').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# Tracing (off without OTEL_EXPORTER_OTLP_ENDPOINT) loads before the application to hook its imports.
CMD ["node", "--import", "./dist/telemetry.js", "dist/main.js"]
