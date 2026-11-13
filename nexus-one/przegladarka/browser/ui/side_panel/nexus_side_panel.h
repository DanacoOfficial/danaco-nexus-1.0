// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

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

// Ctrl+Shift+. (PRD requirement "Sidebar with modules"): hides the side panel
// when it is open, otherwise shows the last panel of the window or the
// assistant.
void ToggleNexusSidebar(BrowserWindowInterface* browser);

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_SIDE_PANEL_NEXUS_SIDE_PANEL_H_
