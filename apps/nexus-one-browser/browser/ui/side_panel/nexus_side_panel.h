// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/side_panel/nexus_side_panel.h
// Responsibility:   Implements nexus_side_panel.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_SIDE_PANEL_NEXUS_SIDE_PANEL_H_
#define NEXUS_BROWSER_UI_SIDE_PANEL_NEXUS_SIDE_PANEL_H_

class BrowserWindowInterface;
class SidePanelRegistry;

namespace nexus {

// Registers the sidebar modules (assistant, Cloud, Collections, Notes) in the
// window's side panel registry; called from
// SidePanelHelper::PopulateGlobalEntries (patches/040-side-panel.patch).
void RegisterNexusSidePanelEntries(BrowserWindowInterface* browser,
                                   SidePanelRegistry* registry);

// Ctrl+Shift+. (PRD BR-03): hides the side panel when it is open, otherwise
// shows the last panel of the window or the assistant.
void ToggleNexusSidebar(BrowserWindowInterface* browser);

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_SIDE_PANEL_NEXUS_SIDE_PANEL_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
