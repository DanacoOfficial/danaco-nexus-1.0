// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/side_panel/nexus_side_panel.h"

#include <memory>
#include <string>

#include "base/functional/bind.h"
#include "base/functional/callback_helpers.h"
#include "base/strings/strcat.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/ui/browser_window/public/browser_window_features.h"
#include "chrome/browser/ui/browser_window/public/browser_window_interface.h"
#include "chrome/browser/ui/side_panel/side_panel_entry.h"
#include "chrome/browser/ui/side_panel/side_panel_enums.h"
#include "chrome/browser/ui/side_panel/side_panel_entry_id.h"
#include "chrome/browser/ui/side_panel/side_panel_registry.h"
#include "chrome/browser/ui/side_panel/side_panel_ui.h"
#include "chrome/browser/ui/views/side_panel/side_panel_web_ui_view.h"
#include "content/public/common/url_constants.h"
#include "components/prefs/pref_service.h"
#include "nexus/app/grit/nexus_strings.h"
#include "nexus/browser/ui/color/nexus_theme_prefs.h"
#include "ui/native_theme/native_theme.h"
#include "nexus/browser/ui/webui/nexus_panel_ui.h"
#include "ui/base/metadata/metadata_impl_macros.h"

#define NEXUS_PANEL_VIEW_METADATA(UI)                         \
  using SidePanelWebUIViewT_##UI = SidePanelWebUIViewT<nexus::UI>; \
  BEGIN_TEMPLATE_METADATA(SidePanelWebUIViewT_##UI, SidePanelWebUIViewT) \
  END_METADATA

NEXUS_PANEL_VIEW_METADATA(NexusAssistantUI)
NEXUS_PANEL_VIEW_METADATA(NexusCloudUI)
NEXUS_PANEL_VIEW_METADATA(NexusCollectionsUI)
NEXUS_PANEL_VIEW_METADATA(NexusNotesUI)
NEXUS_PANEL_VIEW_METADATA(NexusHistoryUI)

#undef NEXUS_PANEL_VIEW_METADATA

namespace nexus {

namespace {

template <Panel P>
std::unique_ptr<views::View> CreatePanelView(Profile* profile,
                                             int title_id,
                                             SidePanelEntryScope& scope) {
  const GURL url(base::StrCat({content::kChromeUIScheme, "://",
                               GetPanelInfo(P).host, "/"}));
  return std::make_unique<SidePanelWebUIViewT<NexusPanelUIT<P>>>(
      scope, base::RepeatingClosure(), base::RepeatingClosure(),
      std::make_unique<WebUIContentsWrapperT<NexusPanelUIT<P>>>(
          url, profile, title_id, /*esc_closes_ui=*/false));
}

template <Panel P>
void RegisterPanel(Profile* profile,
                   SidePanelRegistry* registry,
                   SidePanelEntryId id,
                   int title_id) {
  registry->Register(std::make_unique<SidePanelEntry>(
      SidePanelEntry::Key(id),
      base::BindRepeating(&CreatePanelView<P>, profile, title_id),
      /*default_content_width_callback=*/base::NullCallback()));
}

// Keeps the colour mixer in sync with the profile's dark-variant pref for as
// long as the profile lives; created with the profile's first window.
class ThemeWatcherData : public base::SupportsUserData::Data {
 public:
  explicit ThemeWatcherData(PrefService& prefs)
      : watcher_(prefs, base::BindRepeating([] {
                   ui::NativeTheme::GetInstanceForNativeUi()
                       ->NotifyOnNativeThemeUpdated();
                 })) {}

 private:
  DarkVariantWatcher watcher_;
};

constexpr char kThemeWatcherKey[] = "nexus.theme_watcher";

void EnsureThemeWatcher(Profile* profile) {
  if (profile->IsOffTheRecord() || profile->GetUserData(kThemeWatcherKey)) {
    return;
  }
  profile->SetUserData(kThemeWatcherKey, std::make_unique<ThemeWatcherData>(
                                             *profile->GetPrefs()));
}

}  // namespace

void RegisterNexusSidePanelEntries(BrowserWindowInterface* browser,
                                   SidePanelRegistry* registry) {
  Profile* profile = browser->GetProfile();
  EnsureThemeWatcher(profile);
  RegisterPanel<Panel::kAssistant>(profile, registry,
                                   SidePanelEntryId::kNexusAssistant,
                                   IDS_NEXUS_SIDE_PANEL_ASSISTANT_TITLE);
  RegisterPanel<Panel::kCloud>(profile, registry, SidePanelEntryId::kNexusCloud,
                               IDS_NEXUS_SIDE_PANEL_CLOUD_TITLE);
  RegisterPanel<Panel::kCollections>(profile, registry,
                                     SidePanelEntryId::kNexusCollections,
                                     IDS_NEXUS_SIDE_PANEL_COLLECTIONS_TITLE);
  RegisterPanel<Panel::kNotes>(profile, registry, SidePanelEntryId::kNexusNotes,
                               IDS_NEXUS_SIDE_PANEL_NOTES_TITLE);
  RegisterPanel<Panel::kHistory>(profile, registry,
                                 SidePanelEntryId::kNexusHistory,
                                 IDS_NEXUS_HISTORY_TITLE);
}

void ToggleNexusSidebar(BrowserWindowInterface* browser) {
  SidePanelUI* side_panel = SidePanelUI::From(browser);
  if (!side_panel) {
    return;
  }
  // A panel counts as open once it has content; a panel still loading its
  // page (WebUI panels show after showUI) is not closed by the toggle.
  if (side_panel->IsSidePanelShowing()) {
    side_panel->Close();
    return;
  }
  side_panel->Show(SidePanelEntryId::kNexusAssistant,
                   SidePanelOpenTrigger::kAppMenu);
}

}  // namespace nexus
