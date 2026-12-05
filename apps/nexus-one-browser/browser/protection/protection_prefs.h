// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_PROTECTION_PROTECTION_PREFS_H_
#define NEXUS_BROWSER_PROTECTION_PROTECTION_PREFS_H_

class PrefRegistrySimple;

namespace nexus {

// Profile pref: block sites on the open threat lists (ADR-0044); on by
// default, the user can turn it off in Nexus settings.
inline constexpr char kProtectionEnabledPref[] = "nexus.protection.enabled";

void RegisterProtectionProfilePrefs(PrefRegistrySimple* registry);

}  // namespace nexus

#endif  // NEXUS_BROWSER_PROTECTION_PROTECTION_PREFS_H_
