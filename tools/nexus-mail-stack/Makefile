COMPOSE := docker compose -f compose/compose.yaml --env-file compose/.env.example
SECRETS := postgres_password control_plane_service_token stalwart_admin_password stalwart_system_password \
	webhook_secret web_session_key center_session_key admin_session_key grafana_admin_password booking_service_token home_service_token home_event_secret valkey_password


.PHONY: check secrets images

# Static checks of the deployment: Compose models of every overlay, shell scripts and the monitoring rules.
check:
	$(COMPOSE) config --quiet
	$(COMPOSE) -f compose/compose.assistant.yaml config --quiet
	$(COMPOSE) -f compose/compose.dev.yaml config --quiet
	$(COMPOSE) -f compose/compose.test.yaml config --quiet
	$(COMPOSE) -f compose/compose.observability.yaml config --quiet
	shellcheck -x scripts/*.sh *.sh ../nexus/release-checks/*.sh
	docker run --rm -v "$$PWD/compose/observability:/etc/prometheus:ro" --entrypoint promtool prom/prometheus:v3.7.3 check config /etc/prometheus/prometheus.yml

# Random secrets for a fresh installation; existing files are kept. The directory (0700) guards them on
# the host; the files are 0644 because Compose bind-mounts them as they are and the services run
# unprivileged (file secrets outside Swarm have no uid/mode options).
secrets:
	@mkdir -p compose/secrets && chmod 700 compose/secrets
	@for name in $(SECRETS); do \
	  file=compose/secrets/$$name; \
	  [ -f $$file ] || (umask 022; openssl rand -base64 32 | tr -d '\n' >$$file); \
	done
	@[ -f compose/secrets/mail_token_signing_key ] || (umask 022; \
	  openssl genpkey -algorithm EC -pkeyopt ec_paramgen_curve:P-256 -out compose/secrets/mail_token_signing_key)
	@[ -f compose/secrets/home_app_key ] || echo 'compose/secrets/home_app_key missing: nexus-home-cli klucz-aplikacji nexus-mail' >&2
	@password=$$(cat compose/secrets/postgres_password); \
	for db in control admin; do \
	  file=compose/secrets/$${db}_database_url; \
	  [ "$$db" = control ] && file=compose/secrets/control_plane_database_url; \
	  [ -f $$file ] || (umask 022; printf 'postgres://nexus:%s@postgres:5432/%s' \
	    "$$(printf %s "$$password" | jq -sRr @uri)" $$db >$$file); \
	done
	@password=$$(cat compose/secrets/valkey_password); \
	for pair in web:2 center:3 admin:4; do \
	  file=compose/secrets/$${pair%%:*}_valkey_url; \
	  [ -f $$file ] || (umask 022; printf 'redis://:%s@valkey:6379/%s' \
	    "$$(printf %s "$$password" | jq -sRr @uri)" "$${pair##*:}" >$$file); \
	done
	@chmod 644 compose/secrets/*

# Images with the same Dockerfiles as deploy/steps/build-mail (no BuildKit required); REGISTRY and TAG as in compose/.env.
# The build context is a copy of the files known to git (tracked and new, without ignored ones), like the clean source of a
# release: the working tree with node_modules and .run would send several gigabytes to the Docker daemon.
REGISTRY ?= nexus-mail
TAG ?= dev
ROOT := $(abspath ../..)
CONTEXT := $(ROOT)/.run/nexus-mail-images
BUILD := cd $(CONTEXT) && DOCKER_BUILDKIT=0 docker build -q
images:
	rm -rf $(CONTEXT) && mkdir -p $(CONTEXT)
	cd $(ROOT) && git ls-files -z -co --exclude-standard | tar --null --ignore-failed-read -T - -cf - | tar -x -C $(CONTEXT)
	chmod -R u=rwX,go=rX $(CONTEXT)
	$(BUILD) -t $(REGISTRY)/control-plane:$(TAG) -f tools/nexus-mail-stack/docker/Dockerfile.control-plane .
	$(BUILD) -t $(REGISTRY)/stalwart-init:$(TAG) -f tools/nexus-mail-server/docker/stalwart-init/Dockerfile .
	$(BUILD) -t $(REGISTRY)/assistant:$(TAG) -f tools/nexus-mail-stack/docker/Dockerfile.assistant .
	$(BUILD) -t $(REGISTRY)/admin-api:$(TAG) -f tools/nexus-mail-stack/docker/Dockerfile.admin-api .
	for app in web account-center admin; do \
	  ( $(BUILD) -f tools/nexus-mail-stack/docker/Dockerfile.client --build-arg APP=$$app -t $(REGISTRY)/$$app:$(TAG) . ) || exit 1; \
	done
	rm -rf $(CONTEXT)
