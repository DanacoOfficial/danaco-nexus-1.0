// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/nexus_signin_throttle.h
// Responsibility:   Implements nexus_signin_throttle.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
