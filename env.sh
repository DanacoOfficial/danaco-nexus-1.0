# Environment for building Nexus Mail on danaco-nexus: shared caches and a pnpm store the admin account can write.
. /etc/profile.d/51-danaco-cache.sh
export PNPM_CONFIG_STORE_DIR=/danaco-nexus/danaco-cache/konta/admin/pnpm-store
export PLAYWRIGHT_BROWSERS_PATH=/danaco-nexus/danaco-cache/browsers/playwright
# @swc/core unpacks its addon into a cache whose parents nobody else may write to (not /danaco-nexus/danaco-cache).
export SWC_NATIVE_BINDING_CACHE=${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/swc-native
# Android (apps/mobile): the server's shared build SDK, read-only; Gradle cannot install packages into it,
# so the NDK is pinned to the one the SDK ships instead of the React Native default.
# Writes (Gradle in GRADLE_USER_HOME, adb/AVD state, build outputs) go to the account cache or the project.
export ANDROID_HOME=/danaco-nexus/danaco-programs/kod/android/sdk ANDROID_USER_HOME=/danaco-nexus/danaco-cache/konta/admin/android
export ANDROID_SDK_ROOT=$ANDROID_HOME
export ORG_GRADLE_PROJECT_ndkVersion=28.2.13676358
export ANDROID_AVD_HOME=$ANDROID_USER_HOME/avd
export __UNSAFE_EXPO_HOME_DIRECTORY=/danaco-nexus/danaco-cache/konta/admin/expo
export JAVA_HOME=/danaco-nexus/danaco-programs/kod/java/jdk-21
# Rust (apps/desktop): the shared registry is read-only.
export CARGO_HOME=/danaco-nexus/danaco-cache/konta/admin/cargo PATH=/danaco-nexus/danaco-programs/kod/rust/cargo/bin:$PATH
