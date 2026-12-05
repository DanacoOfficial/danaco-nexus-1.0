// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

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
