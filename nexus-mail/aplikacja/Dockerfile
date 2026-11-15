# Web applications of the monorepo (`APP` = web | account-center | admin): the app and the workspace
# packages it uses are built, then only Next.js's self-contained server runs, as `node`.
ARG APP=web

FROM node:24-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20 AS base
ENV PNPM_HOME=/pnpm CI=true NEXT_TELEMETRY_DISABLED=1
RUN corepack enable && corepack prepare pnpm@12.4.2 --activate
WORKDIR /app

FROM base AS build
ARG APP
# The build of the web applications copies the icons and the mark of the active brand direction into `public/`
# (`sync-brand`): the generator needs python3 and rsvg-convert, which only this stage has.
RUN apt-get update \
  && apt-get install -y --no-install-recommends python3 librsvg2-bin \
  && rm -rf /var/lib/apt/lists/*
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --frozen-lockfile --offline \
  && NEXT_OUTPUT=standalone pnpm --filter "@nexus-mail/${APP}..." run build

FROM node:24-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20
# The runtime needs only node: npm and corepack (with their bundled tar, undici, ip-address) are removed.
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack
ARG APP
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 HOSTNAME=0.0.0.0 PORT=3000 APP=${APP}
WORKDIR /app
COPY --from=build --chown=node:node /app/apps/${APP}/.next/standalone ./
COPY --from=build --chown=node:node /app/apps/${APP}/.next/static ./apps/${APP}/.next/static
COPY --from=build --chown=node:node /app/apps/${APP}/public ./apps/${APP}/public
USER node
EXPOSE 3000
# Settings and the admin portal live under base paths of the webmail host (apps/*/src/base-path.ts).
HEALTHCHECK --interval=15s --timeout=5s --start-period=30s --retries=5 \
  CMD ["node", "-e", "const base={'account-center':'/ustawienia',admin:'/admin'}[process.env.APP]||'';fetch('http://127.0.0.1:'+process.env.PORT+base+'/signed-out').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
CMD ["sh", "-c", "exec node apps/${APP}/server.js"]
