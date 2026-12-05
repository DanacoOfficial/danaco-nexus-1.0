// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include <optional>
#include <string>
#include <utility>

#include "nexus/browser/android/nexus_account_bridge.h"

#include "base/android/jni_android.h"
#include "base/functional/bind.h"
#include "base/functional/callback.h"
#include "chrome/browser/profiles/profile.h"
#include "nexus/browser/android/nexus_account_service_android.h"
#include "nexus/services/service_endpoints.h"
#include "third_party/jni_zero/jni_zero.h"
#include "url/gurl.h"

// Must come after headers that declare FromJniType / ToJniType.
#include "nexus/browser/android/jni_headers/NexusAccountBridge_jni.h"

namespace nexus {

namespace {

// Java waits for a string: an empty one stands for "no token".
void RunWithToken(base::OnceCallback<void(std::string)> callback,
                  std::optional<std::string> token) {
  std::move(callback).Run(token.value_or(std::string()));
}

}  // namespace

void NotifyBrowserAccountReady(Profile* profile,
                               const std::string& account_id,
                               const std::string& email) {
  Java_NexusAccountBridge_onBrowserAccountReady(
      base::android::AttachCurrentThread(), profile, account_id, email);
}

void NotifyBrowserAccountCleared(Profile* profile) {
  Java_NexusAccountBridge_onBrowserAccountCleared(
      base::android::AttachCurrentThread(), profile);
}

void NotifyAccountChanged(Profile* profile) {
  Java_NexusAccountBridge_onAccountChanged(base::android::AttachCurrentThread(),
                                           profile);
}

void NotifySignInCallback(Profile* profile) {
  Java_NexusAccountBridge_onSignInCallback(base::android::AttachCurrentThread(),
                                           profile);
}

static std::string JNI_NexusAccountBridge_BeginSignIn(Profile* profile) {
  return NexusAccountServiceAndroid::Get(profile).core().BeginSignIn().spec();
}

static bool JNI_NexusAccountBridge_CompleteSignIn(Profile* profile,
                                                  const std::string& url) {
  return NexusAccountServiceAndroid::Get(profile).core().MaybeCompleteSignIn(
      GURL(url));
}

static bool JNI_NexusAccountBridge_IsSignedIn(Profile* profile) {
  return NexusAccountServiceAndroid::Get(profile).core().IsSignedIn();
}

static std::string JNI_NexusAccountBridge_Email(Profile* profile) {
  return NexusAccountServiceAndroid::Get(profile).core().Email();
}

static void JNI_NexusAccountBridge_SignOut(Profile* profile) {
  NexusAccountServiceAndroid::Get(profile).core().SignOut();
}

static void JNI_NexusAccountBridge_EnsureSyncConnected(Profile* profile) {
  NexusAccountServiceAndroid::Get(profile).core().EnsureSyncConnected();
}

static std::string JNI_NexusAccountBridge_AssistantApi() {
  return GetServiceEndpoints().assistant_api;
}

static std::string JNI_NexusAccountBridge_CloudApi() {
  return GetServiceEndpoints().cloud_api;
}

static void JNI_NexusAccountBridge_GetAccessToken(
    Profile* profile,
    const std::string& resource,
    const std::string& rejected_token,
    base::OnceCallback<void(std::string)> callback) {
  NexusAccountServiceAndroid::Get(profile).core().GetAccessToken(
      resource, rejected_token,
      base::BindOnce(&RunWithToken, std::move(callback)));
}

static void JNI_NexusAccountBridge_GetBrowserAccessToken(
    Profile* profile,
    const std::string& scope,
    base::OnceCallback<void(std::string)> callback) {
  NexusAccountServiceAndroid::Get(profile).core().GetBrowserAccessToken(
      scope, base::BindOnce(&RunWithToken, std::move(callback)));
}

}  // namespace nexus

DEFINE_JNI(NexusAccountBridge)
