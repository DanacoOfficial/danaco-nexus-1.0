#!/usr/bin/env bash
# Installs host prerequisites that require root. Run only on the owner's explicit order.
#   host-prereqs.sh docker          - Docker Engine + compose plugin (Ubuntu packages)
#   host-prereqs.sh chromium-deps   - Chromium build dependencies (build/install-build-deps.sh)
#   host-prereqs.sh clamav          - ClamAV daemon for upload scanning in local stacks
set -euo pipefail
component="${1:?usage: host-prereqs.sh docker|chromium-deps|clamav}"

case "${component}" in
  docker)
    sudo apt-get update
    sudo apt-get install -y docker.io docker-compose-v2 docker-buildx
    # Keep images and volumes on the large data volume; / has little free space.
    sudo install -d -m 0711 /danaco-nexus/danaco-cache/docker
    printf '{\n  "data-root": "/danaco-nexus/danaco-cache/docker",\n  "log-driver": "json-file",\n  "log-opts": {"max-size": "20m", "max-file": "3"}\n}\n' |
      sudo tee /etc/docker/daemon.json >/dev/null
    sudo systemctl restart docker
    sudo usermod -aG docker "${SUDO_USER:-${USER}}"
    ;;
  chromium-deps)
    src="${CHROMIUM_SRC:-$(cd "$(dirname "$0")/../.." && pwd)/chromium/src}"
    sudo "${src}/build/install-build-deps.sh" --no-prompt --no-chromeos-fonts --no-nacl
    ;;
  clamav)
    sudo apt-get update
    sudo apt-get install -y clamav clamav-daemon
    sudo systemctl enable --now clamav-freshclam clamav-daemon
    ;;
  *)
    echo "unknown component: ${component}" >&2
    exit 2
    ;;
esac
