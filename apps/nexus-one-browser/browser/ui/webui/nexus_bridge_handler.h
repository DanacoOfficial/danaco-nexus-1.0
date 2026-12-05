// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/webui/nexus_bridge_handler.h
// Responsibility:   Implements nexus_bridge_handler.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_WEBUI_NEXUS_BRIDGE_HANDLER_H_
#define NEXUS_BROWSER_UI_WEBUI_NEXUS_BRIDGE_HANDLER_H_

#include <optional>
#include <string>
#include <vector>

#include "base/callback_list.h"
#include "base/functional/callback_forward.h"
#include "base/memory/raw_ptr.h"
#include "base/memory/weak_ptr.h"
#include "base/time/time.h"
#include "base/types/expected.h"
#include "base/values.h"
#include "content/public/browser/web_ui_message_handler.h"
#include "nexus/browser/workspaces/workspaces_store.h"
#include "url/gurl.h"

class PrefService;

namespace nexus {

class CollectionsStore;

struct HistoryEntry {
  std::string title;
  GURL url;
  base::Time last_visit;
};

struct DownloadEntry {
  std::string id;
  std::string name;
  std::string mime_type;
  int64_t size = 0;
};

struct PageContent {
  std::string title;
  GURL url;
  std::string text;
  // Type of the page's contents ("text/html", "application/pdf"); empty when
  // unknown.
  std::string mime_type;
};

// A document shown in a tab (a PDF), as the page cannot read it as text.
struct ActiveFile {
  std::string name;
  std::string mime_type;
  std::string data;
};

// Why the document of the active tab was not handed over.
enum class ActiveFileError {
  kNotPdf,
  kTooLarge,
  kUnreadable,
};

// What the bridge needs from the browser; the Chrome implementation lives in
// chrome_nexus_bridge_delegate.cc, tests provide their own.
class NexusBridgeDelegate {
 public:
  using TokenCallback = base::OnceCallback<void(std::optional<std::string>)>;
  using PageCallback = base::OnceCallback<void(std::optional<PageContent>)>;
  using PagesCallback = base::OnceCallback<void(std::vector<PageContent>)>;
  using FileCallback =
      base::OnceCallback<void(base::expected<ActiveFile, ActiveFileError>)>;
  using HistoryCallback =
      base::OnceCallback<void(std::vector<HistoryEntry> entries)>;
  using DefaultBrowserCallback =
      base::OnceCallback<void(bool is_default, bool can_set)>;

  virtual ~NexusBridgeDelegate() = default;

  virtual bool IsSignedIn() = 0;
  // E-mail of the signed-in Nexus account; empty when signed out.
  virtual std::string AccountEmail() = 0;
  // State of Chromium Sync: "off", "starting", "active", "paused" or "error".
  virtual std::string SyncStatus() = 0;
  // Opens the side panel module `module` ("assistant", "cloud", "collections",
  // "notes", "history") in the page's window; false for other names or
  // without a window.
  virtual bool OpenPanel(std::string_view module) = 0;
  // OAuth token of the signed-in Nexus account for `scope`; nullopt when no
  // account is signed in or the token cannot be issued. A non-empty
  // `rejected_token` was refused by the service (401) and is not returned
  // again.
  virtual void GetAccessToken(const std::string& scope,
                              const std::string& rejected_token,
                              TokenCallback callback) = 0;
  // Content of the active tab of the window hosting the page; nullopt for
  // pages without web content (new tab, internal pages).
  virtual void GetActivePageContent(PageCallback callback) = 0;
  // The PDF document shown in the active tab, at most `max_bytes`, fetched
  // again from its address; an error for other tabs, failures and larger
  // files.
  virtual void ReadActivePageFile(int64_t max_bytes, FileCallback callback) = 0;
  // Content of the web pages open in the window hosting the page, in tab
  // strip order, without the page itself. Tabs that are not loaded (for
  // example discarded ones) come with an empty text.
  virtual void GetOpenTabsContent(PagesCallback callback) = 0;
  virtual void OpenUrl(const GURL& url) = 0;
  virtual void StartSignIn() = 0;
  virtual void SignOut() = 0;
  // Runs `callback` whenever the Nexus account signs in or out.
  virtual base::CallbackListSubscription OnAccountChanged(
      base::RepeatingClosure callback) = 0;
  virtual CollectionsStore& Collections() = 0;
  // Profile prefs (theme variant).
  virtual PrefService& Prefs() = 0;
  virtual WorkspacesStore& Workspaces() = 0;
  // Tabs of the window hosting the page, in tab strip order.
  virtual std::vector<WorkspacesStore::Tab> CurrentWindowTabs() = 0;
  virtual void OpenTabsInNewWindow(
      const std::vector<WorkspacesStore::Tab>& tabs) = 0;
  // Most recent history entries matching `text` (all when empty), newest
  // first, at most `max_count`.
  virtual void QueryHistory(const std::u16string& text,
                            size_t max_count,
                            HistoryCallback callback) = 0;
  virtual void DeleteHistoryUrl(const GURL& url) = 0;
  // Most visited sites of the profile, at most `max_count`.
  virtual void TopSites(size_t max_count, HistoryCallback callback) = 0;
  // Searches `text` with the default search engine in the tab hosting the
  // page; false when there is no default engine.
  virtual bool Search(const std::u16string& text) = 0;
  // Completed downloads of the profile still present on disk, newest first.
  virtual std::vector<DownloadEntry> ListDownloads() = 0;
  // Contents of the download `id`; nullopt when it is gone, unreadable or
  // larger than `max_bytes`.
  virtual void ReadDownload(
      const std::string& id,
      int64_t max_bytes,
      base::OnceCallback<void(std::optional<std::string>)> callback) = 0;
  // Side of the side panel and the module rail (Chromium's side panel
  // alignment pref).
  virtual bool IsSidePanelOnRight() = 0;
  virtual void SetSidePanelOnRight(bool right) = 0;
  // Whether this browser is the system default; `can_set` is false when the
  // platform or a policy does not allow changing it.
  virtual void GetDefaultBrowserState(DefaultBrowserCallback callback) = 0;
  // Asks the system to make this browser the default (Windows opens its
  // settings) and reports the state afterwards.
  virtual void MakeDefaultBrowser(DefaultBrowserCallback callback) = 0;
  // Size of the threat list in use and when it was downloaded (null before
  // the first download; ADR-0044).
  virtual size_t ThreatListSize() = 0;
  virtual base::Time ThreatListUpdated() = 0;
  // Google Safe Browsing on top of the open lists (ADR-0040, ADR-0047); only
  // builds with a Google API key can use it.
  virtual bool CanUseGoogleSafeBrowsing() = 0;
  virtual bool IsGoogleSafeBrowsingOn() = 0;
  virtual void SetGoogleSafeBrowsing(bool on) = 0;
};

// Which messages of the bridge a page may send. A page that only shows a
// notice (the protection warning) gets the reduced scope, so a flaw in it
// cannot reach tokens, Cloud, history or settings.
enum class NexusBridgeScope {
  kFull,
  // Only "getDarkVariant": the page paints itself in the user's theme.
  kThemeOnly,
};

// Messages of the Nexus WebUI pages (ADR-0026). Every request carries a
// callback id and is answered through ResolveJavascriptCallback or
// RejectJavascriptCallback with {code, message}.
class NexusBridgeHandler : public content::WebUIMessageHandler {
 public:
  static constexpr size_t kMaxPageTextLength = 200000;
  // "Summarize the open tabs" sends them as one page context, which Nexus
  // takes up to 60 000 characters; the budget is shared by the tabs.
  static constexpr size_t kMaxOpenTabs = 12;
  static constexpr size_t kMaxOpenTabsTextLength = 60000;
  static constexpr size_t kMaxHistoryEntries = 200;
  static constexpr size_t kMaxHistoryQueryLength = 200;
  static constexpr size_t kMaxTopSites = 8;
  static constexpr size_t kMaxShortcuts = 12;
  static constexpr size_t kMaxShortcutTitleLength = 100;
  static constexpr size_t kMaxSearchLength = 2048;
  static constexpr size_t kMaxDownloads = 20;
  // Downloads are handed to the page in one message; larger files are
  // uploaded from the Cloud panel's file picker (ADR-0032).
  static constexpr int64_t kMaxDownloadBytes = 64 * 1024 * 1024;
  // The PDF of the active tab travels as Base64 in one message and then to the
  // Cloud, so it gets a lower limit than a download.
  static constexpr int64_t kMaxPdfBytes = 20 * 1024 * 1024;

  NexusBridgeHandler(std::unique_ptr<NexusBridgeDelegate> delegate,
                     base::DictValue service_config,
                     NexusBridgeScope scope = NexusBridgeScope::kFull);
  NexusBridgeHandler(const NexusBridgeHandler&) = delete;
  NexusBridgeHandler& operator=(const NexusBridgeHandler&) = delete;
  ~NexusBridgeHandler() override;

  // content::WebUIMessageHandler:
  void RegisterMessages() override;
  void OnJavascriptAllowed() override;
  void OnJavascriptDisallowed() override;

 private:
  using Handler = void (NexusBridgeHandler::*)(const base::ListValue&);

  void Dispatch(Handler method, const base::ListValue& args);
  void HandleGetServiceConfig(const base::ListValue& args);
  void HandleGetAccessToken(const base::ListValue& args);
  void HandleGetActivePageContent(const base::ListValue& args);
  void HandleGetOpenTabsContent(const base::ListValue& args);
  void OnOpenTabsContent(base::Value callback_id,
                         std::vector<PageContent> pages);
  void HandleOpenUrl(const base::ListValue& args);
  void HandleStartSignIn(const base::ListValue& args);
  void HandleSignOut(const base::ListValue& args);
  void HandleGetDarkVariant(const base::ListValue& args);
  void HandleGetLayout(const base::ListValue& args);
  void HandleGetProtection(const base::ListValue& args);
  void HandleSetProtection(const base::ListValue& args);
  void HandleSetGoogleSafeBrowsing(const base::ListValue& args);
  base::DictValue Protection();
  void HandleSetLayout(const base::ListValue& args);
  void HandleGetDefaultBrowser(const base::ListValue& args);
  void HandleMakeDefaultBrowser(const base::ListValue& args);
  void OnDefaultBrowser(base::Value callback_id, bool is_default, bool can_set);
  base::DictValue Layout();
  void HandleSetDarkVariant(const base::ListValue& args);
  void HandleGetProfileKind(const base::ListValue& args);
  void HandleGetSyncStatus(const base::ListValue& args);
  void HandleOpenPanel(const base::ListValue& args);
  void HandleListShortcuts(const base::ListValue& args);
  void HandleAddShortcut(const base::ListValue& args);
  void HandleRemoveShortcut(const base::ListValue& args);
  void HandleSetProfileKind(const base::ListValue& args);
  void HandleListCollections(const base::ListValue& args);
  void HandleCreateCollection(const base::ListValue& args);
  void HandleAddToCollection(const base::ListValue& args);
  void HandleRemoveFromCollection(const base::ListValue& args);
  void HandleDeleteCollection(const base::ListValue& args);
  void HandleTopSites(const base::ListValue& args);
  void HandleSearch(const base::ListValue& args);
  void HandleQueryHistory(const base::ListValue& args);
  void HandleDeleteHistoryUrl(const base::ListValue& args);
  void OnHistory(base::Value callback_id, std::vector<HistoryEntry> entries);
  void HandleListDownloads(const base::ListValue& args);
  void HandleReadDownload(const base::ListValue& args);
  void OnDownloadRead(base::Value callback_id,
                      std::optional<std::string> contents);
  void HandleListWorkspaces(const base::ListValue& args);
  void HandleSaveWorkspace(const base::ListValue& args);
  void HandleImportWorkspace(const base::ListValue& args);
  void HandleOpenWorkspace(const base::ListValue& args);
  void HandleRenameWorkspace(const base::ListValue& args);
  void HandleDeleteWorkspace(const base::ListValue& args);

  void OnAccessToken(base::Value callback_id, std::optional<std::string> token);
  void OnPageContent(base::Value callback_id,
                     std::optional<PageContent> content);
  void HandleGetActivePageFile(const base::ListValue& args);
  void OnActivePageFile(base::Value callback_id,
                        base::expected<ActiveFile, ActiveFileError> file);
  void Resolve(const base::Value& callback_id, base::Value result);
  void Reject(const base::Value& callback_id,
              std::string_view code,
              std::string_view message);
  // Answers a collection change: the updated collection or an error.
  void ResolveCollection(const base::Value& callback_id,
                         std::optional<base::DictValue> collection);

  // Tells the page that the account changed ("account-changed").
  void OnAccountChanged();

  std::unique_ptr<NexusBridgeDelegate> delegate_;
  base::DictValue service_config_;
  NexusBridgeScope scope_;
  base::CallbackListSubscription account_subscription_;
  base::WeakPtrFactory<NexusBridgeHandler> weak_factory_{this};
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_WEBUI_NEXUS_BRIDGE_HANDLER_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
