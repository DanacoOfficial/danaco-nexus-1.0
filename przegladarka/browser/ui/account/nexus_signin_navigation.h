// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_UI_ACCOUNT_NEXUS_SIGNIN_NAVIGATION_H_
#define NEXUS_BROWSER_UI_ACCOUNT_NEXUS_SIGNIN_NAVIGATION_H_

#include "content/public/browser/navigation_throttle.h"

class BrowserWindowInterface;

namespace content {
class NavigationThrottleRegistry;
class WebContents;
}  // namespace content

namespace nexus {

// Opens the Nexus sign-in page of the window's profile in a new tab.
void StartNexusSignIn(BrowserWindowInterface* browser);
// Opens the Nexus sign-in page in `contents`.
void StartNexusSignInIn(content::WebContents& contents);

// Lets the sign-in callback page load and hands its code to the service.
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

#endif  // NEXUS_BROWSER_UI_ACCOUNT_NEXUS_SIGNIN_NAVIGATION_H_
