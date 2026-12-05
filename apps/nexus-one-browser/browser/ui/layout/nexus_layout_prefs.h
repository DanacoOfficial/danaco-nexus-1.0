// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/layout/nexus_layout_prefs.h
// Responsibility:   Implements nexus_layout_prefs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_LAYOUT_NEXUS_LAYOUT_PREFS_H_
#define NEXUS_BROWSER_UI_LAYOUT_NEXUS_LAYOUT_PREFS_H_

class PrefRegistrySimple;

namespace nexus {

// Window layout chosen in Nexus settings (ADR-0042). The side of the module
// rail and the assistant panel is Chromium's side panel alignment pref.
inline constexpr char kRailVisiblePref[] = "nexus.layout.rail_visible";
inline constexpr char kConversationCollapsedPref[] =
    "nexus.layout.conversation_collapsed";
// Shortcuts the user added on the new tab page: [{title, url}], shown before
// the most visited sites.
inline constexpr char kNewTabShortcutsPref[] = "nexus.newtab.shortcuts";

void RegisterLayoutProfilePrefs(PrefRegistrySimple* registry);

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_LAYOUT_NEXUS_LAYOUT_PREFS_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
