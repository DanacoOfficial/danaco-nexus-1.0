// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/views/nexus_module_rail.h
// Responsibility:   Implements nexus_module_rail.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_VIEWS_NEXUS_MODULE_RAIL_H_
#define NEXUS_BROWSER_UI_VIEWS_NEXUS_MODULE_RAIL_H_

#include <optional>
#include <vector>

#include "base/memory/raw_ptr.h"
#include "base/memory/weak_ptr.h"
#include "base/scoped_observation.h"
#include "chrome/browser/ui/side_panel/side_panel_entry_id.h"
#include "components/prefs/pref_change_registrar.h"
#include "ui/base/metadata/metadata_header_macros.h"
#include "ui/views/view.h"
#include "ui/views/view_observer.h"

class BrowserWindowInterface;

namespace views {
class ImageButton;
}

namespace nexus {

// Module bar at the window edge (ADR-0042): Nexus side panel modules and Nexus
// settings. It sits on the side of the side panel, hides when the user turns it
// off in Nexus settings and highlights the module whose panel is open.
class NexusModuleRail : public views::View, public views::ViewObserver {
  METADATA_HEADER(NexusModuleRail, views::View)

 public:
  static constexpr int kWidth = 48;

  NexusModuleRail(BrowserWindowInterface* browser, views::View* side_panel);
  NexusModuleRail(const NexusModuleRail&) = delete;
  NexusModuleRail& operator=(const NexusModuleRail&) = delete;
  ~NexusModuleRail() override;

  // Updates the highlighted module from the side panel state.
  void UpdateActiveModule();

  // views::View:
  gfx::Size CalculatePreferredSize(
      const views::SizeBounds& available_size) const override;
  void OnThemeChanged() override;

  // views::ViewObserver:
  void OnViewVisibilityChanged(views::View* observed_view,
                               views::View* starting_view,
                               bool visible) override;
  void OnViewIsDeleting(views::View* observed_view) override;

 private:
  struct Module {
    raw_ptr<views::ImageButton> button;
    std::optional<SidePanelEntryId> entry;
  };

  void AddModule(const gfx::VectorIcon& icon,
                 int command_id,
                 int tooltip_id,
                 std::optional<SidePanelEntryId> entry);
  void Run(int command_id);
  void OnVisibilityPrefChanged();

  raw_ptr<BrowserWindowInterface> browser_;
  std::vector<Module> modules_;
  PrefChangeRegistrar registrar_;
  base::ScopedObservation<views::View, views::ViewObserver>
      side_panel_observation_{this};
  base::WeakPtrFactory<NexusModuleRail> weak_factory_{this};
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_VIEWS_NEXUS_MODULE_RAIL_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
