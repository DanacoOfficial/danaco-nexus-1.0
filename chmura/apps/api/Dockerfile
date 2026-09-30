# Nexus Cloud API. Build context: the workspace root, because the service depends on
# @nexus/service-kit from nexus-account (ADR-0022):
#   docker build -f nexus-cloud/apps/api/Dockerfile -t nexus-cloud-api .
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /src
COPY nexus-account/package.json nexus-account/pnpm-lock.yaml nexus-account/pnpm-workspace.yaml nexus-account/tsconfig.base.json nexus-account/
COPY nexus-account/packages/service-kit nexus-account/packages/service-kit
COPY nexus-cloud/package.json nexus-cloud/pnpm-lock.yaml nexus-cloud/pnpm-workspace.yaml nexus-cloud/tsconfig.base.json nexus-cloud/
COPY nexus-cloud/apps/api nexus-cloud/apps/api
# service-kit is built inside its own workspace (its lockfile and build-script allowlist).
RUN cd nexus-account \
    && corepack pnpm install --frozen-lockfile --filter @nexus/service-kit... --filter nexus-account \
    && corepack pnpm -C packages/service-kit build
WORKDIR /src/nexus-cloud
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
# (../../../nexus-account/...) still resolves.
COPY --from=build /src/deploy/api/out ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
