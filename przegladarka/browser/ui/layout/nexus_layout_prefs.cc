// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/layout/nexus_layout_prefs.h"

#include "components/prefs/pref_registry_simple.h"

namespace nexus {

void RegisterLayoutProfilePrefs(PrefRegistrySimple* registry) {
  registry->RegisterBooleanPref(kRailVisiblePref, true);
  registry->RegisterBooleanPref(kConversationCollapsedPref, false);
  registry->RegisterListPref(kNewTabShortcutsPref);
}

}  // namespace nexus
