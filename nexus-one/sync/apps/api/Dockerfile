# Nexus Account API (accounts, auth, sessions, subscriptions, Sync server). Build context: the
# workspace root, like the other service images:
#   docker build -f nexus-account/apps/api/Dockerfile -t nexus-account-api .
# One image, two entry points: dist/main.js (API) and dist/sync-main.js (Sync server).
FROM node:24-alpine AS build
RUN corepack enable
WORKDIR /src/nexus-account
COPY nexus-account/package.json nexus-account/pnpm-lock.yaml nexus-account/pnpm-workspace.yaml nexus-account/tsconfig.base.json ./
COPY nexus-account/packages/service-kit packages/service-kit
COPY nexus-account/apps/api apps/api
RUN pnpm install --frozen-lockfile --filter @nexus/account-api... \
    && pnpm -C packages/service-kit build \
    && pnpm -C apps/api build \
    && pnpm --filter @nexus/account-api deploy --prod --legacy /src/deploy/api/out \
    && cp -r apps/api/dist /src/deploy/api/out/ \
    && if [ -d apps/api/drizzle ]; then cp -r apps/api/drizzle /src/deploy/api/out/; fi

FROM node:24-alpine
# Runtime needs only node (package managers of the base image carry advisories).
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /opt/yarn-* \
      /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack /usr/local/bin/yarn \
      /usr/local/bin/yarnpkg
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /src/deploy/api/out ./
USER node
EXPOSE 3000
CMD ["node", "dist/main.js"]
