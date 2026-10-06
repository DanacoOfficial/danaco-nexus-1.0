// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/protection/protection_prefs.h"

#include "components/prefs/pref_registry_simple.h"

namespace nexus {

void RegisterProtectionProfilePrefs(PrefRegistrySimple* registry) {
  registry->RegisterBooleanPref(kProtectionEnabledPref, true);
}

}  // namespace nexus
