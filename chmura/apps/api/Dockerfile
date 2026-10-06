# Nexus Cloud API. Build context: the workspace root, because the service depends on
# @nexus/service-kit from nexus-account (ADR-0022):
#   docker build -f chmura/apps/api/Dockerfile -t nexus-cloud-api .
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /src
COPY sync/package.json sync/pnpm-lock.yaml sync/pnpm-workspace.yaml sync/tsconfig.base.json sync/
COPY sync/packages/service-kit sync/packages/service-kit
COPY chmura/package.json chmura/pnpm-lock.yaml chmura/pnpm-workspace.yaml chmura/tsconfig.base.json chmura/
COPY chmura/apps/api chmura/apps/api
# service-kit is built inside its own workspace (its lockfile and build-script allowlist).
RUN cd sync \
    && corepack pnpm install --frozen-lockfile --filter @nexus/service-kit... --filter nexus-account \
    && corepack pnpm -C packages/service-kit build
WORKDIR /src/chmura
RUN pnpm install --frozen-lockfile --filter @nexus/cloud-api... \
    && pnpm -C apps/api build \
    && pnpm --filter @nexus/cloud-api deploy --prod --legacy /src/deploy/api/out \
    && cp -r apps/api/dist apps/api/drizzle /src/deploy/api/out/

FROM node:24-alpine
# Runtime needs only node (package managers of the base image carry advisories).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn \
      /usr/local/bin/yarnpkg
WORKDIR /app
ENV NODE_ENV=production
# The deploy directory sits three levels below /src so the service-kit "file:" dependency
# (../../../sync/...) still resolves.
COPY --from=build /src/deploy/api/out ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
