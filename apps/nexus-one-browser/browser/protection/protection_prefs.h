// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/protection/protection_prefs.h
// Responsibility:   Implements protection_prefs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
