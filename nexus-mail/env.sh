# Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
# Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
# https://github.com/DanacoOfficial | support@danaco-group.pl
# Environment for building Nexus Mail on danaco-nexus: shared caches and a pnpm store the account running the build can write.
. /etc/profile.d/51-danaco-cache.sh
export PNPM_CONFIG_STORE_DIR=/danaco-nexus/danaco-cache/accounts/$(id -un)/pnpm-store
export PLAYWRIGHT_BROWSERS_PATH=/danaco-nexus/danaco-cache/browsers/playwright
# @swc/core (since 1.16.x one compressed addon per target) unpacks the addon into a cache root and refuses a root
# with a symlink in its path (such as a linked cache directory) or a parent owned by another user (in a
# session sandbox the owner of /run is mapped to nobody). SWC_NATIVE_BINDING_CACHE only picks the root; the
# ownership and link checks are skipped by SWC_NATIVE_BINDING_CACHE_SKIP_SECURITY_CHECK=1, which exists from
# @swc/core 1.16.18 and is meant for a trusted single-user account such as this one. The root stays private (0700).
export SWC_NATIVE_BINDING_CACHE=${XDG_RUNTIME_DIR:-/run/user/$(id -u)}/swc-native
export SWC_NATIVE_BINDING_CACHE_SKIP_SECURITY_CHECK=1
# Android (apps/mobile): the server's shared build SDK, read-only; Gradle cannot install packages into it,
# so the NDK is pinned to the one the SDK ships instead of the React Native default.
# Writes (Gradle in GRADLE_USER_HOME, adb/AVD state, build outputs) go to the account cache or the project.
export ANDROID_HOME=/danaco-nexus/danaco-programs/code/android/sdk ANDROID_USER_HOME=/danaco-nexus/danaco-cache/accounts/$(id -un)/android
export ANDROID_SDK_ROOT=$ANDROID_HOME
export ORG_GRADLE_PROJECT_ndkVersion=28.2.13676358
export ANDROID_AVD_HOME=$ANDROID_USER_HOME/avd
export __UNSAFE_EXPO_HOME_DIRECTORY=/danaco-nexus/danaco-cache/accounts/$(id -un)/expo
export JAVA_HOME=/danaco-nexus/danaco-programs/code/java/jdk-21
# Rust (apps/desktop): the shared registry is read-only.
export CARGO_HOME=/danaco-nexus/danaco-cache/accounts/$(id -un)/cargo PATH=/danaco-nexus/danaco-programs/code/rust/cargo/bin:$PATH
