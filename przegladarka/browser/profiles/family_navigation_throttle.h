// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_PROFILES_FAMILY_NAVIGATION_THROTTLE_H_
#define NEXUS_BROWSER_PROFILES_FAMILY_NAVIGATION_THROTTLE_H_

#include "base/memory/raw_ref.h"
#include "content/public/browser/navigation_throttle.h"

class PrefService;

namespace content {
class NavigationThrottleRegistry;
}

namespace nexus {

// Blocks main-frame and sub-frame navigations (including redirects) that the
// family filter of the profile does not allow (profile_kind.h). Added for
// every navigation; profiles of other kinds pass through.
class FamilyNavigationThrottle : public content::NavigationThrottle {
 public:
  // Adds the throttle when `prefs` belong to a family profile.
  static void MaybeAdd(content::NavigationThrottleRegistry& registry,
                       const PrefService& prefs);

  FamilyNavigationThrottle(content::NavigationThrottleRegistry& registry,
                           const PrefService& prefs);
  ~FamilyNavigationThrottle() override;

  // content::NavigationThrottle:
  ThrottleCheckResult WillStartRequest() override;
  ThrottleCheckResult WillRedirectRequest() override;
  const char* GetNameForLogging() override;

 private:
  ThrottleCheckResult Check();

  const raw_ref<const PrefService> prefs_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROFILES_FAMILY_NAVIGATION_THROTTLE_H_
