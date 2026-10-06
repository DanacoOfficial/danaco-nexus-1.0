# Nexus Copilot API (assistant gateway). Build context: the workspace root, because the service
# depends on @nexus/service-kit from nexus-account (ADR-0022):
#   docker build -f nexus-copilot/apps/api/Dockerfile -t nexus-copilot-api .
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /src
COPY nexus-account/package.json nexus-account/pnpm-lock.yaml nexus-account/pnpm-workspace.yaml nexus-account/tsconfig.base.json nexus-account/
COPY nexus-account/packages/service-kit nexus-account/packages/service-kit
COPY nexus-copilot/package.json nexus-copilot/pnpm-lock.yaml nexus-copilot/pnpm-workspace.yaml nexus-copilot/tsconfig.base.json nexus-copilot/
COPY nexus-copilot/packages nexus-copilot/packages
COPY nexus-copilot/apps/api nexus-copilot/apps/api
# service-kit is built inside its own workspace (its lockfile and build-script allowlist).
RUN cd nexus-account \
    && corepack pnpm install --frozen-lockfile --filter @nexus/service-kit... --filter nexus-account \
    && corepack pnpm -C packages/service-kit build
WORKDIR /src/nexus-copilot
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
# (../../../nexus-account/...) still resolves.
COPY --from=build /src/deploy/api/out ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
