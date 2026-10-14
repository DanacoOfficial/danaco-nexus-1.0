// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_ANDROID_NEXUS_SIGNIN_THROTTLE_H_
#define NEXUS_BROWSER_ANDROID_NEXUS_SIGNIN_THROTTLE_H_

#include "content/public/browser/navigation_throttle.h"

namespace content {
class NavigationThrottleRegistry;
}  // namespace content

namespace nexus {

// Recognises the return of the Nexus sign-in on Android: the Custom Tab (or a
// tab, after an App Link) navigates to the callback of the "nexus-one-android"
// client; the throttle hands the code to the account and cancels the
// navigation, because the code is single-use and the page has nothing to show.
class NexusSignInThrottle : public content::NavigationThrottle {
 public:
  static void MaybeAdd(content::NavigationThrottleRegistry& registry);

  explicit NexusSignInThrottle(content::NavigationThrottleRegistry& registry);
  ~NexusSignInThrottle() override;

  // content::NavigationThrottle:
  ThrottleCheckResult WillStartRequest() override;
  ThrottleCheckResult WillRedirectRequest() override;
  const char* GetNameForLogging() override;

 private:
  ThrottleCheckResult Check();
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_ANDROID_NEXUS_SIGNIN_THROTTLE_H_
