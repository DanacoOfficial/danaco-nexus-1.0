// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

// Keyboard shortcut of the sidebar (PRD BR-03): Ctrl+Shift+. shows and hides
// it (Cmd+Shift+. on macOS).

#include "base/test/run_until.h"
#include "chrome/app/chrome_command_ids.h"
#include "chrome/browser/ui/browser.h"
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

IN_PROC_BROWSER_TEST_F(NexusSidebarShortcutTest, ShortcutTogglesSidebar) {
  ASSERT_TRUE(ui_test_utils::BringBrowserWindowToFront(browser()));
  SidePanelUI* side_panel = browser()->GetFeatures().side_panel_ui();
  side_panel->DisableAnimationsForTesting();
#if BUILDFLAG(IS_MAC)
  const bool control = false;
  const bool command = true;
#else
  const bool control = true;
  const bool command = false;
#endif
  ASSERT_TRUE(chrome::IsCommandEnabled(browser(),
                                       IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL));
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

}  // namespace
}  // namespace nexus
