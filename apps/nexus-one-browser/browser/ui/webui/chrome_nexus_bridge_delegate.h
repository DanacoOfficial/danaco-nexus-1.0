// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/webui/chrome_nexus_bridge_delegate.h
// Responsibility:   Implements chrome_nexus_bridge_delegate.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_WEBUI_CHROME_NEXUS_BRIDGE_DELEGATE_H_
#define NEXUS_BROWSER_UI_WEBUI_CHROME_NEXUS_BRIDGE_DELEGATE_H_

#include <memory>
#include <string>
#include <vector>

#include "base/memory/raw_ptr.h"
#include "base/memory/weak_ptr.h"
#include "base/task/cancelable_task_tracker.h"
#include "base/time/default_clock.h"
#include "nexus/browser/collections/collections_store.h"
#include "nexus/browser/ui/webui/nexus_bridge_handler.h"

class Profile;

namespace content {
class WebUI;
}

namespace nexus {

// NexusBridgeDelegate over the profile's Nexus account, the window hosting the
// page and the profile's collections.
class ChromeNexusBridgeDelegate : public NexusBridgeDelegate {
 public:
  explicit ChromeNexusBridgeDelegate(content::WebUI* web_ui);
  ChromeNexusBridgeDelegate(const ChromeNexusBridgeDelegate&) = delete;
  ChromeNexusBridgeDelegate& operator=(const ChromeNexusBridgeDelegate&) =
      delete;
  ~ChromeNexusBridgeDelegate() override;

  // NexusBridgeDelegate:
  bool IsSignedIn() override;
  std::string AccountEmail() override;
  std::string SyncStatus() override;
  bool OpenPanel(std::string_view module) override;
  void GetAccessToken(const std::string& scope,
                      const std::string& rejected_token,
                      TokenCallback callback) override;
  void GetActivePageContent(PageCallback callback) override;
  void ReadActivePageFile(int64_t max_bytes, FileCallback callback) override;
  void GetOpenTabsContent(PagesCallback callback) override;
  void OpenUrl(const GURL& url) override;
  void StartSignIn() override;
  void SignOut() override;
  base::CallbackListSubscription OnAccountChanged(
      base::RepeatingClosure callback) override;
  CollectionsStore& Collections() override;
  PrefService& Prefs() override;
  WorkspacesStore& Workspaces() override;
  std::vector<WorkspacesStore::Tab> CurrentWindowTabs() override;
  void OpenTabsInNewWindow(
      const std::vector<WorkspacesStore::Tab>& tabs) override;
  void QueryHistory(const std::u16string& text,
                    size_t max_count,
                    HistoryCallback callback) override;
  void DeleteHistoryUrl(const GURL& url) override;
  void TopSites(size_t max_count, HistoryCallback callback) override;
  bool Search(const std::u16string& text) override;
  std::vector<DownloadEntry> ListDownloads() override;
  void ReadDownload(
      const std::string& id,
      int64_t max_bytes,
      base::OnceCallback<void(std::optional<std::string>)> callback) override;
  bool IsSidePanelOnRight() override;
  void SetSidePanelOnRight(bool right) override;
  void GetDefaultBrowserState(DefaultBrowserCallback callback) override;
  void MakeDefaultBrowser(DefaultBrowserCallback callback) override;
  size_t ThreatListSize() override;
  base::Time ThreatListUpdated() override;
  bool CanUseGoogleSafeBrowsing() override;
  bool IsGoogleSafeBrowsingOn() override;
  void SetGoogleSafeBrowsing(bool on) override;

 private:
  base::CancelableTaskTracker history_tracker_;
  raw_ptr<content::WebUI> web_ui_;
  raw_ptr<Profile> profile_;
  CollectionsStore collections_;
  WorkspacesStore workspaces_;
  base::WeakPtrFactory<ChromeNexusBridgeDelegate> weak_factory_{this};
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_WEBUI_CHROME_NEXUS_BRIDGE_DELEGATE_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
