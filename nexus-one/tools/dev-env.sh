# Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
# Host-specific development environment for this workspace (not used by CI).
# The shared pnpm store on this host is not writable for the project account.
export PNPM_CONFIG_STORE_DIR="/danaco-nexus/danaco-cache/accounts/${USER}/xdg/nexus-one/pnpm-store"
# Browsers for the WebUI and Design System tests come from the host-wide Playwright directory.
export PLAYWRIGHT_BROWSERS_PATH="/danaco-nexus/danaco-programs/web/playwright"
mkdir -p "${PNPM_CONFIG_STORE_DIR}"
export PNPM_CONFIG_CACHE_DIR="/danaco-nexus/danaco-cache/accounts/${USER}/xdg/nexus-one/pnpm-cache"
mkdir -p "${PNPM_CONFIG_CACHE_DIR}"
