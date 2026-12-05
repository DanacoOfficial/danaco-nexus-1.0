# One-shot initialiser of a containerised Stalwart (Compose, Helm): starts the server in recovery mode on
# its data volume, applies the Nexus plan (`stalwart-plan --container`) with `stalwart-cli`, stops it.
# Build context: the repository root (docker build -f tools/nexus-mail-server/docker/stalwart-init/Dockerfile .).
FROM node:24-bookworm-slim@sha256:d6aa754f16b3197301076f047b5def2f02ea1dbbc2ca920407d46d7ec7f87b20 AS build
ENV PNPM_HOME=/pnpm CI=true
RUN corepack enable && corepack prepare pnpm@12.4.2 --activate
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm fetch
COPY . .
RUN pnpm install --frozen-lockfile --offline \
  && pnpm --filter @nexus-mail/stalwart-plan --filter @nexus-mail/stalwart-client run build \
  && pnpm --filter @nexus-mail/stalwart-plan deploy --prod --legacy /out/plan \
  && pnpm --filter @nexus-mail/stalwart-client deploy --prod --legacy /out/client

FROM debian:bookworm-slim@sha256:7c7b2c966bc9ee8cedfeef67e0e279108992c77681fa595db4a9d65c06ccc587 AS cli
ARG STALWART_CLI_VERSION=1.0.12
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl xz-utils \
  && base=https://github.com/stalwartlabs/cli/releases/download/v${STALWART_CLI_VERSION} \
  && file=stalwart-cli-x86_64-unknown-linux-gnu.tar.xz \
  && curl -fsSLO "$base/$file" && curl -fsSLO "$base/$file.sha256" \
  && sha256sum -c "$file.sha256" \
  && tar -xJf "$file" && install -m 0755 "$(find . -name stalwart-cli -type f | head -n 1)" /usr/local/bin/stalwart-cli

FROM stalwartlabs/stalwart:v0.16.24@sha256:ec011be228596e37e65f41aab17deed573859614430472f7eeb42178c50d87b7
USER root
RUN apt-get update && apt-get install -y --only-upgrade --no-install-recommends libssl3t64 openssl openssl-provider-legacy \
  && rm -rf /var/lib/apt/lists/* \
  && mkdir -p /credentials && chown stalwart /credentials
COPY --from=node:24-bookworm-slim /usr/local/bin/node /usr/local/bin/node
COPY --from=cli /usr/local/bin/stalwart-cli /usr/local/bin/stalwart-cli
COPY --from=build /out/plan /opt/stalwart-plan
COPY --from=build /out/client /opt/stalwart-client
COPY tools/nexus-mail-server/docker/stalwart-init/create-api-key.mjs /opt/create-api-key.mjs
COPY tools/nexus-mail-server/docker/stalwart-init/init.sh /usr/local/bin/stalwart-init
# Numeric uid of the image's `stalwart` user: Kubernetes runAsNonRoot refuses a non-numeric USER.
USER 2000:2000
ENTRYPOINT ["/usr/local/bin/stalwart-init"]
