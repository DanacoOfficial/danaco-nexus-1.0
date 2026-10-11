// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/android/nexus_signin_throttle.h"

#include <memory>

#include "chrome/browser/profiles/profile.h"
#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/navigation_throttle_registry.h"
#include "content/public/browser/web_contents.h"
#include "nexus/browser/android/nexus_account_bridge.h"
#include "nexus/browser/android/nexus_account_service_android.h"

namespace nexus {

// static
void NexusSignInThrottle::MaybeAdd(
    content::NavigationThrottleRegistry& registry) {
  if (registry.GetNavigationHandle().IsInPrimaryMainFrame()) {
    registry.AddThrottle(std::make_unique<NexusSignInThrottle>(registry));
  }
}

NexusSignInThrottle::NexusSignInThrottle(
    content::NavigationThrottleRegistry& registry)
    : content::NavigationThrottle(registry) {}

NexusSignInThrottle::~NexusSignInThrottle() = default;

content::NavigationThrottle::ThrottleCheckResult
NexusSignInThrottle::WillStartRequest() {
  return Check();
}

content::NavigationThrottle::ThrottleCheckResult
NexusSignInThrottle::WillRedirectRequest() {
  return Check();
}

const char* NexusSignInThrottle::GetNameForLogging() {
  return "NexusSignInThrottle";
}

content::NavigationThrottle::ThrottleCheckResult NexusSignInThrottle::Check() {
  Profile* profile = Profile::FromBrowserContext(
      navigation_handle()->GetWebContents()->GetBrowserContext());
  if (!NexusAccountServiceAndroid::Get(profile).core().MaybeCompleteSignIn(
          navigation_handle()->GetURL())) {
    return PROCEED;
  }
  NotifySignInCallback(profile->GetOriginalProfile());
  return CANCEL_AND_IGNORE;
}

}  // namespace nexus
