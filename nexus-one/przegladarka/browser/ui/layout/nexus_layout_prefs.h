// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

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
