# Nexus Copilot API (assistant gateway). Build context: the workspace root, because the service
# depends on @nexus/service-kit from nexus-account (ADR-0022):
#   docker build -f asystent/apps/api/Dockerfile -t nexus-copilot-api .
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /src
COPY sync/package.json sync/pnpm-lock.yaml sync/pnpm-workspace.yaml sync/tsconfig.base.json sync/
COPY sync/packages/service-kit sync/packages/service-kit
COPY asystent/package.json asystent/pnpm-lock.yaml asystent/pnpm-workspace.yaml asystent/tsconfig.base.json asystent/
COPY asystent/packages asystent/packages
COPY asystent/apps/api asystent/apps/api
# service-kit is built inside its own workspace (its lockfile and build-script allowlist).
RUN cd sync \
    && corepack pnpm install --frozen-lockfile --filter @nexus/service-kit... --filter nexus-account \
    && corepack pnpm -C packages/service-kit build
WORKDIR /src/asystent
RUN pnpm install --frozen-lockfile --filter @nexus/assistant-api... \
    && pnpm --filter @nexus/assistant-adapters build \
    && pnpm -C apps/api build \
    && pnpm --filter @nexus/assistant-api deploy --prod --legacy /src/deploy/api/out \
    && cp -r apps/api/dist /src/deploy/api/out/ \
    && if [ -d apps/api/drizzle ]; then cp -r apps/api/drizzle /src/deploy/api/out/; fi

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
