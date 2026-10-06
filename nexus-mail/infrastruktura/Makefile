COMPOSE := docker compose -f compose/compose.yaml --env-file compose/.env.example
SECRETS := postgres_password accounts_data_key accounts_cookie_keys captcha_secret admin_service_secret \
	center_service_secret control_plane_service_token stalwart_admin_password stalwart_system_password \
	webhook_secret web_session_key center_session_key admin_session_key grafana_admin_password


.PHONY: check secrets images

# Static checks of the deployment: Compose model, shell and Dockerfiles.
check:
	$(COMPOSE) config --quiet
	$(COMPOSE) -f compose/compose.assistant.yaml config --quiet
	$(COMPOSE) -f compose/compose.dev.yaml config --quiet
	$(COMPOSE) -f compose/compose.test.yaml config --quiet
	$(COMPOSE) -f compose/compose.observability.yaml config --quiet
	docker run --rm -v "$$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:stable backup/*.sh scripts/*.sh
	diff scripts/maintenance.sh helm/nexus-mail/files/maintenance.sh
	docker run --rm -v "$$PWD/helm/nexus-mail:/chart:ro" alpine/helm:3.19.0 lint /chart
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
	@password=$$(cat compose/secrets/postgres_password); \
	for db in accounts control admin; do \
	  file=compose/secrets/$${db}_database_url; \
	  [ "$$db" = control ] && file=compose/secrets/control_plane_database_url; \
	  [ -f $$file ] || (umask 022; printf 'postgres://nexus:%s@postgres:5432/%s' \
	    "$$(printf %s "$$password" | jq -sRr @uri)" $$db >$$file); \
	done
	@chmod 644 compose/secrets/*

# Images from sibling checkouts (no BuildKit required); REGISTRY and TAG as in compose/.env.
REGISTRY ?= nexus-mail
TAG ?= dev
BUILD := DOCKER_BUILDKIT=0 docker build -q
images:
	$(BUILD) -t $(REGISTRY)/accounts:$(TAG) ../nexus-mail-accounts
	$(BUILD) -t $(REGISTRY)/control-plane:$(TAG) ../nexus-mail-server
	$(BUILD) -t $(REGISTRY)/stalwart-init:$(TAG) -f ../nexus-mail-server/docker/stalwart-init/Dockerfile ../nexus-mail-server
	$(BUILD) -t $(REGISTRY)/assistant:$(TAG) ../nexus-mail-copilot
	$(BUILD) -t $(REGISTRY)/admin-api:$(TAG) ../nexus-mail-admin
	for app in web account-center admin; do \
	  $(BUILD) --build-arg APP=$$app -t $(REGISTRY)/$$app:$(TAG) ../nexus-mail || exit 1; \
	done
