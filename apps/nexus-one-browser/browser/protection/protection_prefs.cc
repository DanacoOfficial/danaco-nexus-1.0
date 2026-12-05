// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/protection/protection_prefs.h"

#include "components/prefs/pref_registry_simple.h"

namespace nexus {

void RegisterProtectionProfilePrefs(PrefRegistrySimple* registry) {
  registry->RegisterBooleanPref(kProtectionEnabledPref, true);
}

}  // namespace nexus
