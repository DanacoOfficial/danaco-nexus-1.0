// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

// Keyboard shortcut of the sidebar (PRD BR-03): Ctrl+Shift+. shows and hides
// it (Cmd+Shift+. on macOS).

#include "base/test/run_until.h"
#include "chrome/app/chrome_command_ids.h"
#include "chrome/browser/ui/browser.h"
#include "chrome/browser/ui/accelerator_table.h"
#include "chrome/browser/ui/browser_commands.h"
#include "chrome/browser/ui/browser_window/public/browser_window_features.h"
#include "chrome/browser/ui/side_panel/side_panel_entry_id.h"
#include "chrome/browser/ui/side_panel/side_panel_entry_key.h"
#include "chrome/browser/ui/side_panel/side_panel_ui.h"
#include "chrome/test/base/in_process_browser_test.h"
#include "chrome/test/base/interactive_test_utils.h"
#include "content/public/test/browser_test.h"
#include "ui/events/keycodes/keyboard_codes.h"

namespace nexus {
namespace {

class NexusSidebarShortcutTest : public InProcessBrowserTest {};

// Same command without the keyboard: separates panel loading in this binary
// from the key event path.
IN_PROC_BROWSER_TEST_F(NexusSidebarShortcutTest, CommandShowsSidebar) {
  SidePanelUI* side_panel = SidePanelUI::From(browser());
  side_panel->DisableAnimationsForTesting();
  side_panel->SetNoDelaysForTesting(true);
  chrome::ExecuteCommand(browser(), IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL);
  EXPECT_TRUE(base::test::RunUntil([&] {
    return side_panel->IsSidePanelEntryShowing(
        SidePanelEntryKey(SidePanelEntryId::kNexusAssistant));
  }));
}

IN_PROC_BROWSER_TEST_F(NexusSidebarShortcutTest, ShortcutTogglesSidebar) {
  ASSERT_TRUE(ui_test_utils::BringBrowserWindowToFront(browser()));
  SidePanelUI* side_panel = SidePanelUI::From(browser());
  side_panel->DisableAnimationsForTesting();
  side_panel->SetNoDelaysForTesting(true);
#if BUILDFLAG(IS_MAC)
  const bool control = false;
  const bool command = true;
#else
  const bool control = true;
  const bool command = false;
#endif
  ASSERT_TRUE(chrome::IsCommandEnabled(browser(),
                                       IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL));
  const std::vector<AcceleratorMapping> accelerators = GetAcceleratorList();
  EXPECT_TRUE(std::ranges::any_of(accelerators, [](const auto& mapping) {
    return mapping.command_id == IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL &&
           mapping.keycode == ui::VKEY_OEM_PERIOD;
  })) << "the shortcut is missing from the accelerator table";
  ASSERT_TRUE(ui_test_utils::SendKeyPressSync(
      browser(), ui::VKEY_OEM_PERIOD, control, /*shift=*/true, /*alt=*/false,
      command));
  EXPECT_TRUE(base::test::RunUntil([&] {
    return side_panel->IsSidePanelEntryShowing(
        SidePanelEntryKey(SidePanelEntryId::kNexusAssistant));
  }));
  ASSERT_TRUE(ui_test_utils::SendKeyPressSync(
      browser(), ui::VKEY_OEM_PERIOD, control, /*shift=*/true, /*alt=*/false,
      command));
  EXPECT_TRUE(
      base::test::RunUntil([&] { return !side_panel->IsSidePanelShowing(); }));
}

#if !BUILDFLAG(IS_MAC)
// ADR-0038: Alt+Shift+1..5 open Assistant, Cloud, Collections, Notes and
// History. macOS menus carry their own shortcuts.
IN_PROC_BROWSER_TEST_F(NexusSidebarShortcutTest, ModuleShortcutsOpenModules) {
  ASSERT_TRUE(ui_test_utils::BringBrowserWindowToFront(browser()));
  SidePanelUI* side_panel = SidePanelUI::From(browser());
  side_panel->DisableAnimationsForTesting();
  side_panel->SetNoDelaysForTesting(true);
  const struct {
    ui::KeyboardCode key;
    SidePanelEntryId entry;
  } kModules[] = {
      {ui::VKEY_1, SidePanelEntryId::kNexusAssistant},
      {ui::VKEY_2, SidePanelEntryId::kNexusCloud},
      {ui::VKEY_3, SidePanelEntryId::kNexusCollections},
      {ui::VKEY_4, SidePanelEntryId::kNexusNotes},
      {ui::VKEY_5, SidePanelEntryId::kNexusHistory},
  };
  for (const auto& module : kModules) {
    ASSERT_TRUE(ui_test_utils::SendKeyPressSync(
        browser(), module.key, /*control=*/false, /*shift=*/true,
        /*alt=*/true, /*command=*/false));
    EXPECT_TRUE(base::test::RunUntil([&] {
      return side_panel->IsSidePanelEntryShowing(
          SidePanelEntryKey(module.entry));
    }));
  }
}
#endif  // !BUILDFLAG(IS_MAC)

}  // namespace
}  // namespace nexus
