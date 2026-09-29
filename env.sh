# Environment for building Nexus Mail on danaco-nexus: shared caches and a pnpm store the admin account can write.
. /etc/profile.d/51-danaco-cache.sh
export PNPM_CONFIG_STORE_DIR=/danaco/cache/konta/admin/pnpm-store
export PLAYWRIGHT_BROWSERS_PATH=/danaco/cache/playwright
