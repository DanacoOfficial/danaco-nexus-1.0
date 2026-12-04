# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Host-specific development environment for this workspace (not used by CI).
# The shared pnpm store on this host is not writable for the project account.
export PNPM_CONFIG_STORE_DIR="/danaco-nexus/danaco-cache/accounts/${USER}/xdg/nexus-one/pnpm-store"
# Browsers for the WebUI and Design System tests come from the host-wide Playwright directory.
export PLAYWRIGHT_BROWSERS_PATH="/danaco-nexus/danaco-programs/web/playwright"
mkdir -p "${PNPM_CONFIG_STORE_DIR}"
export PNPM_CONFIG_CACHE_DIR="/danaco-nexus/danaco-cache/accounts/${USER}/xdg/nexus-one/pnpm-cache"
mkdir -p "${PNPM_CONFIG_CACHE_DIR}"
