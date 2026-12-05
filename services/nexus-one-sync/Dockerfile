# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
#
# Module:           services/nexus-one-sync/Dockerfile
# Responsibility:   Builds the Nexus Account API image with the Sync server.
# Dependencies:     none
# Author:           Danaco Official
# Version:          1.0.0
# License:          see the LICENSE file or https://www.danaco-group.pl
# Nexus Account API (accounts, auth, sessions, subscriptions, Sync server). Build context: the repository root
# (the release build, deploy/steps/build-one, passes a context with the paths below):
#   docker build -f services/nexus-one-sync/Dockerfile -t nexus-account-api .
# One image, two entry points: dist/main.js (API) and dist/sync-main.js (Sync server).
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /src
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY tools/workspace-config/nexus-one-sync tools/workspace-config/nexus-one-sync
COPY packages/nexus-one-service-kit packages/nexus-one-service-kit
COPY services/nexus-one-sync services/nexus-one-sync
RUN pnpm install --frozen-lockfile --filter @nexus/account-api... \
    && pnpm -C packages/nexus-one-service-kit build \
    && pnpm -C services/nexus-one-sync build \
    && pnpm --filter @nexus/account-api deploy --prod --legacy /src/deploy/api/out \
    && cp -r services/nexus-one-sync/dist /src/deploy/api/out/ \
    && if [ -d services/nexus-one-sync/drizzle ]; then cp -r services/nexus-one-sync/drizzle /src/deploy/api/out/; fi

FROM node:24-alpine
# Runtime needs only node (package managers of the base image carry advisories).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn \
      /usr/local/bin/yarnpkg
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /src/deploy/api/out ./
USER node
# API on PORT and the Sync server on SYNC_PORT, as the deployment stack sets them.
EXPOSE 8080 8081
CMD ["node", "dist/main.js"]

# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# Support: support@danaco-group.pl
