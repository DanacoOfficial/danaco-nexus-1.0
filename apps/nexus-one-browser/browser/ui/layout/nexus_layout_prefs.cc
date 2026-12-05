// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/layout/nexus_layout_prefs.h"

#include "components/prefs/pref_registry_simple.h"

namespace nexus {

void RegisterLayoutProfilePrefs(PrefRegistrySimple* registry) {
  registry->RegisterBooleanPref(kRailVisiblePref, true);
  registry->RegisterBooleanPref(kConversationCollapsedPref, false);
  registry->RegisterListPref(kNewTabShortcutsPref);
}

}  // namespace nexus
