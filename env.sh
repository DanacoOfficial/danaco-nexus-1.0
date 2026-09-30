# Environment for building Nexus Mail on danaco-nexus: shared caches and a pnpm store the admin account can write.
. /etc/profile.d/51-danaco-cache.sh
export PNPM_CONFIG_STORE_DIR=/danaco/cache/konta/admin/pnpm-store
export PLAYWRIGHT_BROWSERS_PATH=/danaco/cache/playwright
# Android (apps/mobile): SDK in the shared cache, user state outside the closed home.
export ANDROID_HOME=/danaco/cache/android-sdk ANDROID_USER_HOME=/danaco/cache/konta/admin/android
export ANDROID_AVD_HOME=$ANDROID_USER_HOME/avd
export __UNSAFE_EXPO_HOME_DIRECTORY=/danaco/cache/konta/admin/expo
export JAVA_HOME=/danaco/programy/kod/java/jdk-21
# Rust (apps/desktop): the shared registry is read-only.
export CARGO_HOME=/danaco/cache/konta/admin/cargo PATH=/danaco/programy/kod/rust/cargo/bin:$PATH
