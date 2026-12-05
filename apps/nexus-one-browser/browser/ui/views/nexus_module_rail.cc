// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/views/nexus_module_rail.h"

#include <memory>

#include "base/functional/bind.h"
#include "base/task/single_thread_task_runner.h"
#include "chrome/app/chrome_command_ids.h"
#include "chrome/app/vector_icons/vector_icons.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/ui/browser_commands.h"
#include "chrome/browser/ui/browser_window/public/browser_window_features.h"
#include "chrome/browser/ui/browser_window/public/browser_window_interface.h"
#include "chrome/browser/ui/color/chrome_color_id.h"
#include "chrome/browser/ui/side_panel/side_panel_ui.h"
#include "components/prefs/pref_service.h"
#include "components/vector_icons/vector_icons.h"
#include "nexus/app/grit/nexus_strings.h"
#include "nexus/app/vector_icons/vector_icons.h"
#include "nexus/browser/ui/layout/nexus_layout_prefs.h"
#include "ui/base/l10n/l10n_util.h"
#include "ui/base/metadata/metadata_impl_macros.h"
#include "ui/base/models/image_model.h"
#include "ui/views/background.h"
#include "ui/views/border.h"
#include "ui/views/controls/button/image_button.h"
#include "ui/views/controls/button/image_button_factory.h"
#include "ui/views/controls/highlight_path_generator.h"
#include "ui/views/layout/box_layout.h"
#include "ui/views/view_class_properties.h"

namespace nexus {

namespace {

constexpr int kButtonSize = 36;
constexpr int kIconSize = 20;
constexpr int kPadding = 6;

}  // namespace

NexusModuleRail::NexusModuleRail(BrowserWindowInterface* browser,
                                 views::View* side_panel)
    : browser_(browser) {
  auto* layout = SetLayoutManager(std::make_unique<views::BoxLayout>(
      views::BoxLayout::Orientation::kVertical, gfx::Insets(kPadding),
      kPadding));
  layout->set_cross_axis_alignment(
      views::BoxLayout::CrossAxisAlignment::kCenter);

  AddModule(kNexusAssistantIcon, IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL,
            IDS_NEXUS_SIDE_PANEL_ASSISTANT_TITLE,
            SidePanelEntryId::kNexusAssistant);
  AddModule(kNexusCloudIcon, IDC_SHOW_NEXUS_CLOUD_SIDE_PANEL,
            IDS_NEXUS_SIDE_PANEL_CLOUD_TITLE, SidePanelEntryId::kNexusCloud);
  AddModule(kNexusCollectionsIcon, IDC_SHOW_NEXUS_COLLECTIONS_SIDE_PANEL,
            IDS_NEXUS_SIDE_PANEL_COLLECTIONS_TITLE,
            SidePanelEntryId::kNexusCollections);
  AddModule(kNotesIcon, IDC_SHOW_NEXUS_NOTES_SIDE_PANEL,
            IDS_NEXUS_SIDE_PANEL_NOTES_TITLE, SidePanelEntryId::kNexusNotes);
  AddModule(vector_icons::kHistoryIcon, IDC_SHOW_NEXUS_HISTORY_SIDE_PANEL,
            IDS_NEXUS_HISTORY_TITLE, SidePanelEntryId::kNexusHistory);
  // Settings sit at the far end of the bar.
  auto* spacer = AddChildView(std::make_unique<views::View>());
  layout->SetFlexForView(spacer, 1);
  AddModule(vector_icons::kSettingsIcon, IDC_SHOW_NEXUS_SETTINGS,
            IDS_NEXUS_SETTINGS_TITLE, std::nullopt);

  if (side_panel) {
    side_panel_observation_.Observe(side_panel);
  }
  registrar_.Init(browser_->GetProfile()->GetPrefs());
  registrar_.Add(kRailVisiblePref,
                 base::BindRepeating(&NexusModuleRail::OnVisibilityPrefChanged,
                                     base::Unretained(this)));
  SetVisible(browser_->GetProfile()->GetPrefs()->GetBoolean(kRailVisiblePref));
}

NexusModuleRail::~NexusModuleRail() = default;

void NexusModuleRail::AddModule(const gfx::VectorIcon& icon,
                                int command_id,
                                int tooltip_id,
                                std::optional<SidePanelEntryId> entry) {
  auto button = views::CreateVectorImageButtonWithNativeTheme(
      base::BindRepeating(&NexusModuleRail::Run, base::Unretained(this),
                          command_id),
      icon, kIconSize, kColorToolbarButtonIcon, kColorToolbarButtonIconInactive,
      kColorToolbarButtonIcon);
  button->SetPreferredSize(gfx::Size(kButtonSize, kButtonSize));
  button->SetTooltipText(l10n_util::GetStringUTF16(tooltip_id));
  button->SetAccessibleName(l10n_util::GetStringUTF16(tooltip_id));
  views::InstallRoundRectHighlightPathGenerator(button.get(), gfx::Insets(),
                                                kButtonSize / 4);
  modules_.push_back({AddChildView(std::move(button)), entry});
}

void NexusModuleRail::Run(int command_id) {
  chrome::ExecuteCommand(browser_, command_id);
  // The panel switches entries asynchronously; refresh once it has settled.
  base::SingleThreadTaskRunner::GetCurrentDefault()->PostTask(
      FROM_HERE, base::BindOnce(&NexusModuleRail::UpdateActiveModule,
                                weak_factory_.GetWeakPtr()));
}

void NexusModuleRail::UpdateActiveModule() {
  SidePanelUI* side_panel = SidePanelUI::From(browser_.get());
  std::optional<SidePanelEntryId> current;
  if (side_panel && side_panel->IsSidePanelShowing()) {
    current = side_panel->GetCurrentEntryId();
  }
  const ui::ColorProvider* colors = GetColorProvider();
  for (const Module& module : modules_) {
    const bool active = module.entry.has_value() && module.entry == current;
    module.button->SetBackground(
        active && colors ? views::CreateRoundedRectBackground(
                               kColorToolbarButtonBackgroundHighlightedDefault,
                               kButtonSize / 4)
                         : nullptr);
  }
  SchedulePaint();
}

gfx::Size NexusModuleRail::CalculatePreferredSize(
    const views::SizeBounds& available_size) const {
  return gfx::Size(
      kWidth, views::View::CalculatePreferredSize(available_size).height());
}

void NexusModuleRail::OnThemeChanged() {
  views::View::OnThemeChanged();
  SetBackground(views::CreateSolidBackground(kColorToolbar));
  UpdateActiveModule();
}

void NexusModuleRail::OnViewVisibilityChanged(views::View* observed_view,
                                              views::View* starting_view,
                                              bool visible) {
  UpdateActiveModule();
}

// The side panel is a sibling and may be destroyed first when the window
// closes.
void NexusModuleRail::OnViewIsDeleting(views::View* observed_view) {
  side_panel_observation_.Reset();
}

void NexusModuleRail::OnVisibilityPrefChanged() {
  SetVisible(browser_->GetProfile()->GetPrefs()->GetBoolean(kRailVisiblePref));
  if (parent()) {
    parent()->InvalidateLayout();
  }
}

BEGIN_METADATA(NexusModuleRail)
END_METADATA

}  // namespace nexus
