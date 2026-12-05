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
	docker run --rm -v "$$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:stable -x scripts/*.sh deploy/stos/*.sh deploy/wydania/*.sh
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

# Images from sibling checkouts (no BuildKit required); REGISTRY and TAG as in compose/.env.
REGISTRY ?= nexus-mail
TAG ?= dev
BUILD := DOCKER_BUILDKIT=0 docker build -q
images:
	$(BUILD) -t $(REGISTRY)/control-plane:$(TAG) ../nexus-mail-server
	$(BUILD) -t $(REGISTRY)/stalwart-init:$(TAG) -f ../nexus-mail-server/docker/stalwart-init/Dockerfile ../nexus-mail-server
	$(BUILD) -t $(REGISTRY)/assistant:$(TAG) ../../tools/workspace-config/nexus-mail-assistant
	$(BUILD) -t $(REGISTRY)/admin-api:$(TAG) ../../tools/workspace-config/nexus-mail-admin
	for app in web account-center admin; do \
	  $(BUILD) --build-arg APP=$$app -t $(REGISTRY)/$$app:$(TAG) ../../tests/nexus-mail-client || exit 1; \
	done
