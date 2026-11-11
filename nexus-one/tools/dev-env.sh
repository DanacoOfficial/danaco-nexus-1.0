# Host-specific development environment for this workspace (not used by CI).
# The shared pnpm store on this host is not writable for the project account.
export PNPM_CONFIG_STORE_DIR="/danaco-nexus/danaco-cache/accounts/${USER}/xdg/nexus-one/pnpm-store"
export PLAYWRIGHT_BROWSERS_PATH="/danaco-nexus/danaco-cache/accounts/${USER}/xdg/nexus-one/playwright"
mkdir -p "${PNPM_CONFIG_STORE_DIR}" "${PLAYWRIGHT_BROWSERS_PATH}"
export PNPM_CONFIG_CACHE_DIR="/danaco-nexus/danaco-cache/accounts/${USER}/xdg/nexus-one/pnpm-cache"
mkdir -p "${PNPM_CONFIG_CACHE_DIR}"
