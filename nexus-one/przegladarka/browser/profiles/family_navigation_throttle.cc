// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/profiles/family_navigation_throttle.h"

#include <memory>

#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/navigation_throttle_registry.h"
#include "net/base/net_errors.h"
#include "nexus/browser/profiles/profile_kind.h"

namespace nexus {

// static
void FamilyNavigationThrottle::MaybeAdd(
    content::NavigationThrottleRegistry& registry,
    const PrefService& prefs) {
  if (ReadProfileKind(prefs) == ProfileKind::kFamily) {
    registry.AddThrottle(
        std::make_unique<FamilyNavigationThrottle>(registry, prefs));
  }
}

FamilyNavigationThrottle::FamilyNavigationThrottle(
    content::NavigationThrottleRegistry& registry,
    const PrefService& prefs)
    : content::NavigationThrottle(registry), prefs_(prefs) {}

FamilyNavigationThrottle::~FamilyNavigationThrottle() = default;

content::NavigationThrottle::ThrottleCheckResult
FamilyNavigationThrottle::WillStartRequest() {
  return Check();
}

content::NavigationThrottle::ThrottleCheckResult
FamilyNavigationThrottle::WillRedirectRequest() {
  return Check();
}

const char* FamilyNavigationThrottle::GetNameForLogging() {
  return "NexusFamilyNavigationThrottle";
}

content::NavigationThrottle::ThrottleCheckResult
FamilyNavigationThrottle::Check() {
  // The filter is read per check so a parent's change applies immediately.
  if (FamilyFilter(*prefs_).IsAllowed(navigation_handle()->GetURL())) {
    return PROCEED;
  }
  return ThrottleCheckResult(BLOCK_REQUEST, net::ERR_BLOCKED_BY_ADMINISTRATOR);
}

}  // namespace nexus
