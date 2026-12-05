// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/webui/nexus_bridge_handler.h"

#include <memory>
#include <optional>
#include <string>
#include <vector>

#include "base/base64.h"
#include "base/memory/raw_ptr.h"
#include "base/strings/strcat.h"
#include "base/strings/string_number_conversions.h"
#include "base/test/simple_test_clock.h"
#include "components/prefs/testing_pref_service.h"
#include "content/public/test/browser_task_environment.h"
#include "content/public/test/test_web_ui.h"
#include "nexus/browser/collections/collections_store.h"
#include "nexus/browser/profiles/profile_kind.h"
#include "nexus/browser/protection/protection_prefs.h"
#include "nexus/browser/ui/color/nexus_theme_prefs.h"
#include "nexus/browser/ui/layout/nexus_layout_prefs.h"
#include "testing/gtest/include/gtest/gtest.h"

namespace nexus {
namespace {

class FakeDelegate : public NexusBridgeDelegate {
 public:
  FakeDelegate(CollectionsStore& store,
               WorkspacesStore& workspaces,
               PrefService& prefs)
      : store_(store), workspaces_(workspaces), prefs_(prefs) {}

  bool IsSignedIn() override { return signed_in; }
  std::string AccountEmail() override {
    return signed_in ? "ala@example.com" : "";
  }
  std::string SyncStatus() override { return signed_in ? "active" : "off"; }
  bool OpenPanel(std::string_view module) override {
    if (module != "cloud") {
      return false;
    }
    panels.emplace_back(module);
    return true;
  }
  void GetAccessToken(const std::string& scope,
                      const std::string& rejected_token,
                      TokenCallback callback) override {
    scopes.push_back(scope);
    rejected_tokens.push_back(rejected_token);
    std::move(callback).Run(signed_in
                                ? std::optional<std::string>("token-" + scope)
                                : std::nullopt);
  }
  void ReadActivePageFile(int64_t max_bytes, FileCallback callback) override {
    file_limits.push_back(max_bytes);
    std::move(callback).Run(active_file
                                ? base::expected<ActiveFile, ActiveFileError>(
                                      *active_file)
                                : base::unexpected(active_file_error));
  }
  void GetActivePageContent(PageCallback callback) override {
    std::move(callback).Run(page);
  }
  void GetOpenTabsContent(PagesCallback callback) override {
    std::move(callback).Run(open_tabs);
  }
  void OpenUrl(const GURL& url) override { opened.push_back(url); }
  void StartSignIn() override { ++sign_ins; }
  void SignOut() override {
    signed_in = false;
    account_changed.Notify();
  }
  base::CallbackListSubscription OnAccountChanged(
      base::RepeatingClosure callback) override {
    return account_changed.Add(std::move(callback));
  }
  base::RepeatingClosureList account_changed;
  CollectionsStore& Collections() override { return *store_; }
  PrefService& Prefs() override { return *prefs_; }
  WorkspacesStore& Workspaces() override { return *workspaces_; }
  std::vector<WorkspacesStore::Tab> CurrentWindowTabs() override {
    return window_tabs;
  }
  void OpenTabsInNewWindow(
      const std::vector<WorkspacesStore::Tab>& tabs) override {
    opened_windows.push_back(tabs);
  }

  void QueryHistory(const std::u16string& text,
                    size_t max_count,
                    HistoryCallback callback) override {
    history_queries.push_back(text);
    max_history = max_count;
    std::move(callback).Run(history);
  }
  void DeleteHistoryUrl(const GURL& url) override { deleted.push_back(url); }
  void TopSites(size_t max_count, HistoryCallback callback) override {
    max_top_sites = max_count;
    std::move(callback).Run(top_sites);
  }
  bool Search(const std::u16string& text) override {
    searches.push_back(text);
    return has_search_engine;
  }

  std::vector<DownloadEntry> ListDownloads() override { return downloads; }
  void ReadDownload(
      const std::string& id,
      int64_t max_bytes,
      base::OnceCallback<void(std::optional<std::string>)> callback) override {
    max_download_bytes = max_bytes;
    std::move(callback).Run(id == "d1" ? std::optional<std::string>("hi!")
                                       : std::nullopt);
  }
  bool IsSidePanelOnRight() override { return side_panel_right; }
  void SetSidePanelOnRight(bool right) override { side_panel_right = right; }
  void GetDefaultBrowserState(DefaultBrowserCallback callback) override {
    std::move(callback).Run(is_default_browser, true);
  }
  void MakeDefaultBrowser(DefaultBrowserCallback callback) override {
    is_default_browser = true;
    std::move(callback).Run(is_default_browser, true);
  }

  size_t ThreatListSize() override { return threat_hosts; }
  base::Time ThreatListUpdated() override { return threat_updated; }
  bool CanUseGoogleSafeBrowsing() override { return google_available; }
  bool IsGoogleSafeBrowsingOn() override { return google_on; }
  void SetGoogleSafeBrowsing(bool on) override { google_on = on; }

  bool google_available = false;
  bool google_on = false;

  std::vector<std::string> rejected_tokens;
  std::vector<std::string> panels;
  size_t threat_hosts = 0;
  base::Time threat_updated;
  bool side_panel_right = true;
  bool is_default_browser = false;

  std::vector<DownloadEntry> downloads;
  int64_t max_download_bytes = 0;
  std::vector<HistoryEntry> top_sites;
  size_t max_top_sites = 0;
  std::vector<std::u16string> searches;
  bool has_search_engine = true;

  std::vector<HistoryEntry> history;
  std::vector<std::u16string> history_queries;
  size_t max_history = 0;
  std::vector<GURL> deleted;
  std::vector<WorkspacesStore::Tab> window_tabs;
  std::vector<std::vector<WorkspacesStore::Tab>> opened_windows;

  bool signed_in = true;
  std::optional<PageContent> page;
  std::optional<ActiveFile> active_file;
  ActiveFileError active_file_error = ActiveFileError::kNotPdf;
  std::vector<int64_t> file_limits;
  std::vector<PageContent> open_tabs;
  std::vector<std::string> scopes;
  std::vector<GURL> opened;
  int sign_ins = 0;

 private:
  raw_ref<CollectionsStore> store_;
  raw_ref<WorkspacesStore> workspaces_;
  raw_ref<PrefService> prefs_;
};

class NexusBridgeHandlerTest : public testing::Test {
 protected:
  NexusBridgeHandlerTest() {
    CollectionsStore::RegisterProfilePrefs(prefs_.registry());
    RegisterThemeProfilePrefs(prefs_.registry());
    RegisterProfileKindPrefs(prefs_.registry());
    WorkspacesStore::RegisterProfilePrefs(prefs_.registry());
    RegisterLayoutProfilePrefs(prefs_.registry());
    RegisterProtectionProfilePrefs(prefs_.registry());
    auto delegate = std::make_unique<FakeDelegate>(store_, workspaces_, prefs_);
    delegate_ = delegate.get();
    base::DictValue config;
    config.Set("issuer", "https://nexus.example");
    web_ui_.AddMessageHandler(std::make_unique<NexusBridgeHandler>(
        std::move(delegate), std::move(config)));
  }

  // Sends `message` with a fresh callback id and returns the answer.
  const content::TestWebUI::CallData& Send(const std::string& message,
                                           base::ListValue args = {}) {
    base::ListValue full;
    full.Append("cb" + base::NumberToString(++next_id_));
    for (base::Value& arg : args) {
      full.Append(std::move(arg));
    }
    web_ui_.HandleReceivedMessage(message, full);
    const auto& call = *web_ui_.call_data().back();
    EXPECT_EQ(call.function_name(), "cr.webUIResponse");
    return call;
  }

  static bool Succeeded(const content::TestWebUI::CallData& call) {
    return call.arg2()->GetBool();
  }
  static std::string ErrorCode(const content::TestWebUI::CallData& call) {
    return *call.arg3()->GetDict().FindString("code");
  }

  content::BrowserTaskEnvironment task_environment_;
  TestingPrefServiceSimple prefs_;
  base::SimpleTestClock clock_;
  CollectionsStore store_{prefs_, clock_};
  WorkspacesStore workspaces_{prefs_, clock_};
  content::TestWebUI web_ui_;
  raw_ptr<FakeDelegate> delegate_;
  int next_id_ = 0;
};

TEST_F(NexusBridgeHandlerTest, ReportsServiceConfigWithSignInState) {
  const auto& signed_in = Send("getServiceConfig");
  ASSERT_TRUE(Succeeded(signed_in));
  EXPECT_EQ(*signed_in.arg3()->GetDict().FindString("issuer"),
            "https://nexus.example");
  EXPECT_EQ(signed_in.arg3()->GetDict().FindBool("signedIn"), true);
  EXPECT_EQ(*signed_in.arg3()->GetDict().FindString("accountEmail"),
            "ala@example.com");
  EXPECT_EQ(*signed_in.arg3()->GetDict().FindString("organization"), "");
  EXPECT_EQ(Send("getSyncStatus").arg3()->GetString(), "active");
  EXPECT_TRUE(Succeeded(Send("openPanel", base::ListValue().Append("cloud"))));
  EXPECT_FALSE(
      Succeeded(Send("openPanel", base::ListValue().Append("settings"))));
  EXPECT_FALSE(Succeeded(Send("openPanel")));
  EXPECT_EQ(delegate_->panels, std::vector<std::string>{"cloud"});
  prefs_.SetString(kProfileOrganizationPref, "Danaco");
  EXPECT_EQ(
      *Send("getServiceConfig").arg3()->GetDict().FindString("organization"),
      "Danaco");
  const size_t before = web_ui_.call_data().size();
  EXPECT_TRUE(Succeeded(Send("signOut")));
  // The page hears about the change before the answer.
  EXPECT_EQ(web_ui_.call_data()[before]->function_name(),
            "cr.webUIListenerCallback");
  EXPECT_EQ(web_ui_.call_data()[before]->arg1()->GetString(),
            "account-changed");
  const auto& signed_out = Send("getServiceConfig");
  EXPECT_EQ(signed_out.arg3()->GetDict().FindBool("signedIn"), false);
  EXPECT_EQ(*signed_out.arg3()->GetDict().FindString("accountEmail"), "");
}

TEST_F(NexusBridgeHandlerTest, KeepsShortcutsAddedOnTheNewTab) {
  EXPECT_TRUE(Send("listShortcuts").arg3()->GetList().empty());
  const auto add = [&](const char* title, const char* url) {
    return Succeeded(
        Send("addShortcut", base::ListValue().Append(title).Append(url)));
  };
  EXPECT_TRUE(add("  Poczta ", "https://mail.example/"));
  EXPECT_TRUE(add("", "https://www.example.com/a"));
  EXPECT_FALSE(add("Local", "file:///etc/passwd"));
  EXPECT_FALSE(add(std::string(101, 'x').c_str(), "https://x.example/"));
  // The same address renames its shortcut and moves it to the end.
  EXPECT_TRUE(add("Mail", "https://mail.example/"));
  const base::ListValue& shortcuts = prefs_.GetList(kNewTabShortcutsPref);
  ASSERT_EQ(shortcuts.size(), 2u);
  EXPECT_EQ(*shortcuts[0].GetDict().FindString("title"), "www.example.com");
  EXPECT_EQ(*shortcuts[1].GetDict().FindString("title"), "Mail");
  for (int i = 0; i < 10; ++i) {
    EXPECT_TRUE(add(
        "n", base::StrCat({"https://", base::NumberToString(i), ".example/"})
                 .c_str()));
  }
  EXPECT_FALSE(add("too many", "https://13.example/"));
  const auto& removed =
      Send("removeShortcut", base::ListValue().Append("https://mail.example/"));
  EXPECT_EQ(removed.arg3()->GetList().size(), 11u);
  EXPECT_EQ(Send("listShortcuts").arg3()->GetList().size(), 11u);
}

TEST_F(NexusBridgeHandlerTest, ListsWebTopSitesOnly) {
  delegate_->top_sites.push_back({"Internal", GURL("chrome://settings/"), {}});
  for (size_t i = 0; i < NexusBridgeHandler::kMaxTopSites + 2; ++i) {
    delegate_->top_sites.push_back(
        {"Site",
         GURL("https://site" + base::NumberToString(i) + ".example/"),
         {}});
  }
  const auto& sites = Send("topSites");
  ASSERT_TRUE(Succeeded(sites));
  EXPECT_EQ(sites.arg3()->GetList().size(), NexusBridgeHandler::kMaxTopSites);
  EXPECT_EQ(*sites.arg3()->GetList()[0].GetDict().FindString("url"),
            "https://site0.example/");
  EXPECT_EQ(delegate_->max_top_sites, NexusBridgeHandler::kMaxTopSites);
}

TEST_F(NexusBridgeHandlerTest, SearchesWithTheDefaultEngine) {
  base::ListValue text;
  text.Append("  kraków  ");
  ASSERT_TRUE(Succeeded(Send("search", std::move(text))));
  EXPECT_EQ(delegate_->searches, std::vector<std::u16string>{u"kraków"});

  base::ListValue blank;
  blank.Append("   ");
  EXPECT_EQ(ErrorCode(Send("search", std::move(blank))), "invalid_request");
  base::ListValue long_text;
  long_text.Append(std::string(NexusBridgeHandler::kMaxSearchLength + 1, 'q'));
  EXPECT_EQ(ErrorCode(Send("search", std::move(long_text))), "invalid_request");
  EXPECT_EQ(ErrorCode(Send("search")), "invalid_request");

  delegate_->has_search_engine = false;
  base::ListValue more;
  more.Append("x");
  EXPECT_EQ(ErrorCode(Send("search", std::move(more))), "unavailable");
}

TEST_F(NexusBridgeHandlerTest, QueriesAndDeletesHistory) {
  for (size_t i = 0; i < NexusBridgeHandler::kMaxHistoryEntries + 3; ++i) {
    delegate_->history.push_back(
        {"Page", GURL("https://a.example/"), base::Time::UnixEpoch()});
  }
  base::ListValue text;
  text.Append("kraków");
  const auto& found = Send("queryHistory", std::move(text));
  ASSERT_TRUE(Succeeded(found));
  EXPECT_EQ(found.arg3()->GetList().size(),
            NexusBridgeHandler::kMaxHistoryEntries);
  EXPECT_EQ(*found.arg3()->GetList()[0].GetDict().FindString("url"),
            "https://a.example/");
  EXPECT_EQ(*found.arg3()->GetList()[0].GetDict().FindString("lastVisit"),
            "1970-01-01T00:00:00.000Z");
  EXPECT_EQ(delegate_->history_queries.back(), u"kraków");
  EXPECT_EQ(delegate_->max_history, NexusBridgeHandler::kMaxHistoryEntries);

  ASSERT_TRUE(Succeeded(Send("queryHistory")));
  EXPECT_EQ(delegate_->history_queries.back(), u"");

  base::ListValue long_text;
  long_text.Append(
      std::string(NexusBridgeHandler::kMaxHistoryQueryLength + 1, 'x'));
  EXPECT_EQ(ErrorCode(Send("queryHistory", std::move(long_text))),
            "invalid_request");

  base::ListValue url;
  url.Append("https://a.example/");
  ASSERT_TRUE(Succeeded(Send("deleteHistoryUrl", std::move(url))));
  EXPECT_EQ(delegate_->deleted, std::vector<GURL>{GURL("https://a.example/")});
  base::ListValue internal;
  internal.Append("chrome://settings");
  EXPECT_EQ(ErrorCode(Send("deleteHistoryUrl", std::move(internal))),
            "invalid_request");
  EXPECT_EQ(ErrorCode(Send("deleteHistoryUrl")), "invalid_request");
}

TEST_F(NexusBridgeHandlerTest, ImportsWorkspaceFromBackup) {
  base::ListValue tabs;
  base::DictValue web;
  web.Set("url", "https://a.example/");
  web.Set("title", "A");
  web.Set("pinned", true);
  tabs.Append(std::move(web));
  base::DictValue internal;
  internal.Set("url", "chrome://settings");
  tabs.Append(std::move(internal));

  base::ListValue args;
  args.Append("Backup");
  args.Append(tabs.Clone());
  const auto& imported = Send("importWorkspace", args.Clone());
  ASSERT_TRUE(Succeeded(imported));
  EXPECT_EQ(*imported.arg3()->GetDict().FindString("name"), "Backup");
  // Only the web page is kept.
  EXPECT_EQ(imported.arg3()->GetDict().FindList("tabs")->size(), 1u);

  // The same name replaces the workspace instead of adding one.
  ASSERT_TRUE(Succeeded(Send("importWorkspace", args.Clone())));
  EXPECT_EQ(Send("listWorkspaces").arg3()->GetList().size(), 1u);

  base::ListValue only_internal;
  only_internal.Append("Empty");
  base::ListValue internal_tabs;
  base::DictValue chrome_page;
  chrome_page.Set("url", "chrome://settings");
  internal_tabs.Append(std::move(chrome_page));
  only_internal.Append(std::move(internal_tabs));
  EXPECT_EQ(ErrorCode(Send("importWorkspace", std::move(only_internal))),
            "invalid_request");
  EXPECT_EQ(ErrorCode(Send("importWorkspace")), "invalid_request");
}

TEST_F(NexusBridgeHandlerTest, SavesOpensRenamesAndDeletesWorkspaces) {
  base::ListValue name;
  name.Append("Work");
  const auto& empty = Send("saveWorkspace", name.Clone());
  EXPECT_FALSE(Succeeded(empty));
  EXPECT_EQ(ErrorCode(empty), "invalid_request");
  EXPECT_FALSE(Succeeded(Send("saveWorkspace")));

  delegate_->window_tabs = {{GURL("https://a.example/"), "A", true}};
  const auto& saved = Send("saveWorkspace", name.Clone());
  ASSERT_TRUE(Succeeded(saved));
  const std::string id = *saved.arg3()->GetDict().FindString("id");
  EXPECT_EQ(Send("listWorkspaces").arg3()->GetList().size(), 1u);

  base::ListValue open;
  open.Append(id);
  ASSERT_TRUE(Succeeded(Send("openWorkspace", std::move(open))));
  ASSERT_EQ(delegate_->opened_windows.size(), 1u);
  EXPECT_EQ(delegate_->opened_windows[0][0].url, GURL("https://a.example/"));
  base::ListValue missing;
  missing.Append("missing");
  EXPECT_EQ(ErrorCode(Send("openWorkspace", missing.Clone())), "not_found");
  EXPECT_EQ(ErrorCode(Send("openWorkspace")), "not_found");

  base::ListValue rename;
  rename.Append(id);
  rename.Append("Office");
  ASSERT_TRUE(Succeeded(Send("renameWorkspace", std::move(rename))));
  EXPECT_FALSE(Succeeded(Send("renameWorkspace", missing.Clone())));

  base::ListValue remove;
  remove.Append(id);
  ASSERT_TRUE(Succeeded(Send("deleteWorkspace", remove.Clone())));
  EXPECT_EQ(ErrorCode(Send("deleteWorkspace", std::move(remove))), "not_found");
  EXPECT_EQ(ErrorCode(Send("deleteWorkspace")), "not_found");
}

TEST_F(NexusBridgeHandlerTest, ListsAndReadsDownloads) {
  for (size_t i = 0; i < NexusBridgeHandler::kMaxDownloads + 2; ++i) {
    delegate_->downloads.push_back({"d" + base::NumberToString(i + 1),
                                    "report.pdf", "application/pdf", 3});
  }
  const auto& listed = Send("listDownloads");
  ASSERT_TRUE(Succeeded(listed));
  ASSERT_EQ(listed.arg3()->GetList().size(), NexusBridgeHandler::kMaxDownloads);
  const base::DictValue& first = listed.arg3()->GetList()[0].GetDict();
  EXPECT_EQ(*first.FindString("id"), "d1");
  EXPECT_EQ(*first.FindString("name"), "report.pdf");
  EXPECT_EQ(*first.FindString("mimeType"), "application/pdf");
  EXPECT_EQ(first.FindDouble("size"), 3);

  base::ListValue id;
  id.Append("d1");
  const auto& read = Send("readDownload", std::move(id));
  ASSERT_TRUE(Succeeded(read));
  EXPECT_EQ(read.arg3()->GetString(), "aGkh");
  EXPECT_EQ(delegate_->max_download_bytes,
            NexusBridgeHandler::kMaxDownloadBytes);

  base::ListValue gone;
  gone.Append("d9");
  EXPECT_EQ(ErrorCode(Send("readDownload", std::move(gone))), "unavailable");
  EXPECT_EQ(ErrorCode(Send("readDownload")), "invalid_request");
}

TEST_F(NexusBridgeHandlerTest, ChoosesProfileKindOnlyWhilePersonal) {
  EXPECT_EQ(Send("getProfileKind").arg3()->GetString(), "personal");

  base::ListValue bad;
  bad.Append("school");
  EXPECT_EQ(ErrorCode(Send("setProfileKind", std::move(bad))),
            "invalid_request");
  EXPECT_EQ(ErrorCode(Send("setProfileKind")), "invalid_request");

  base::ListValue family;
  family.Append("family");
  ASSERT_TRUE(Succeeded(Send("setProfileKind", std::move(family))));
  EXPECT_EQ(prefs_.GetString(kProfileKindPref), "family");
  EXPECT_EQ(Send("getProfileKind").arg3()->GetString(), "family");

  // A family profile cannot be turned back into a personal one by a page.
  base::ListValue personal;
  personal.Append("personal");
  EXPECT_EQ(ErrorCode(Send("setProfileKind", std::move(personal))),
            "profile_locked");
  EXPECT_EQ(prefs_.GetString(kProfileKindPref), "family");
}

// The protection warning page gets the theme and nothing else: tokens, Cloud,
// history and settings stay out of reach of a page that only shows a notice.
TEST(NexusBridgeHandlerScopeTest, ThemeOnlyScopeAnswersOnlyTheTheme) {
  content::BrowserTaskEnvironment task_environment;
  TestingPrefServiceSimple prefs;
  CollectionsStore::RegisterProfilePrefs(prefs.registry());
  RegisterThemeProfilePrefs(prefs.registry());
  RegisterProfileKindPrefs(prefs.registry());
  WorkspacesStore::RegisterProfilePrefs(prefs.registry());
  RegisterLayoutProfilePrefs(prefs.registry());
  RegisterProtectionProfilePrefs(prefs.registry());
  base::SimpleTestClock clock;
  CollectionsStore store(prefs, clock);
  WorkspacesStore workspaces(prefs, clock);
  content::TestWebUI web_ui;
  web_ui.AddMessageHandler(std::make_unique<NexusBridgeHandler>(
      std::make_unique<FakeDelegate>(store, workspaces, prefs),
      base::DictValue(), NexusBridgeScope::kThemeOnly));

  base::ListValue theme;
  theme.Append("cb1");
  web_ui.HandleReceivedMessage("getDarkVariant", theme);
  ASSERT_EQ(web_ui.call_data().size(), 1u);
  EXPECT_EQ(web_ui.call_data().back()->arg3()->GetString(), "dark");

  // Messages outside the scope are not registered, so none is answered.
  for (const char* message :
       {"getAccessToken", "getServiceConfig", "queryHistory", "setProtection",
        "readDownload", "setDarkVariant"}) {
    base::ListValue args;
    args.Append("cb2");
    web_ui.HandleReceivedMessage(message, args);
  }
  EXPECT_EQ(web_ui.call_data().size(), 1u);
}

TEST_F(NexusBridgeHandlerTest, ReadsAndWritesDarkVariant) {
  const auto& initial = Send("getDarkVariant");
  ASSERT_TRUE(Succeeded(initial));
  EXPECT_EQ(initial.arg3()->GetString(), "dark");

  base::ListValue amoled;
  amoled.Append("amoled");
  ASSERT_TRUE(Succeeded(Send("setDarkVariant", std::move(amoled))));
  EXPECT_EQ(prefs_.GetString(kDarkVariantPref), "amoled");

  base::ListValue bad;
  bad.Append("neon");
  const auto& rejected = Send("setDarkVariant", std::move(bad));
  EXPECT_FALSE(Succeeded(rejected));
  EXPECT_EQ(ErrorCode(rejected), "invalid_request");

  const auto& missing = Send("setDarkVariant");
  EXPECT_FALSE(Succeeded(missing));
  EXPECT_EQ(prefs_.GetString(kDarkVariantPref), "amoled");
}

TEST_F(NexusBridgeHandlerTest, ReadsAndWritesTheWindowLayout) {
  const auto& initial = Send("getLayout");
  ASSERT_TRUE(Succeeded(initial));
  const base::DictValue& layout = initial.arg3()->GetDict();
  EXPECT_EQ(layout.FindBool("sidePanelRight"), true);
  EXPECT_EQ(layout.FindBool("railVisible"), true);
  EXPECT_EQ(layout.FindBool("conversationCollapsed"), false);

  base::DictValue changes;
  changes.Set("sidePanelRight", false);
  changes.Set("conversationCollapsed", true);
  base::ListValue args;
  args.Append(std::move(changes));
  const auto& updated = Send("setLayout", std::move(args));
  ASSERT_TRUE(Succeeded(updated));
  EXPECT_FALSE(delegate_->side_panel_right);
  EXPECT_TRUE(prefs_.GetBoolean(kConversationCollapsedPref));
  EXPECT_TRUE(prefs_.GetBoolean(kRailVisiblePref));

  base::DictValue hide;
  hide.Set("railVisible", false);
  base::ListValue hide_args;
  hide_args.Append(std::move(hide));
  ASSERT_TRUE(Succeeded(Send("setLayout", std::move(hide_args))));
  EXPECT_FALSE(prefs_.GetBoolean(kRailVisiblePref));

  const auto& rejected = Send("setLayout");
  EXPECT_FALSE(Succeeded(rejected));
  EXPECT_EQ(ErrorCode(rejected), "invalid_request");
}

TEST_F(NexusBridgeHandlerTest, ReportsAndSwitchesProtection) {
  const auto& pending = Send("getProtection");
  ASSERT_TRUE(Succeeded(pending));
  EXPECT_EQ(pending.arg3()->GetDict().FindBool("enabled"), true);
  EXPECT_EQ(pending.arg3()->GetDict().FindInt("hosts"), 0);
  EXPECT_EQ(pending.arg3()->GetDict().FindDouble("updated"), 0.0);

  delegate_->threat_hosts = 1234;
  delegate_->threat_updated = base::Time::FromMillisecondsSinceUnixEpoch(5000);
  base::ListValue off;
  off.Append(false);
  const auto& updated = Send("setProtection", std::move(off));
  ASSERT_TRUE(Succeeded(updated));
  EXPECT_FALSE(prefs_.GetBoolean(kProtectionEnabledPref));
  EXPECT_EQ(updated.arg3()->GetDict().FindInt("hosts"), 1234);
  EXPECT_EQ(updated.arg3()->GetDict().FindDouble("updated"), 5000.0);
  EXPECT_FALSE(Succeeded(Send("setProtection")));

  // Google Safe Browsing needs a Google API key in the build.
  EXPECT_EQ(updated.arg3()->GetDict().FindBool("googleAvailable"), false);
  base::ListValue refused;
  refused.Append(true);
  EXPECT_EQ(ErrorCode(Send("setGoogleSafeBrowsing", std::move(refused))),
            "unavailable");
  delegate_->google_available = true;
  base::ListValue on;
  on.Append(true);
  const auto& google = Send("setGoogleSafeBrowsing", std::move(on));
  ASSERT_TRUE(Succeeded(google));
  EXPECT_EQ(google.arg3()->GetDict().FindBool("google"), true);
  EXPECT_EQ(ErrorCode(Send("setGoogleSafeBrowsing")), "invalid_request");
}

TEST_F(NexusBridgeHandlerTest, ChecksAndSetsTheDefaultBrowser) {
  const auto& before = Send("getDefaultBrowser");
  ASSERT_TRUE(Succeeded(before));
  EXPECT_EQ(before.arg3()->GetDict().FindBool("isDefault"), false);
  EXPECT_EQ(before.arg3()->GetDict().FindBool("canSet"), true);
  const auto& after = Send("makeDefaultBrowser");
  ASSERT_TRUE(Succeeded(after));
  EXPECT_EQ(after.arg3()->GetDict().FindBool("isDefault"), true);
}

TEST_F(NexusBridgeHandlerTest, IssuesTokensOnlyForNexusServices) {
  base::ListValue assistant;
  assistant.Append("assistant");
  const auto& token = Send("getAccessToken", std::move(assistant));
  ASSERT_TRUE(Succeeded(token));
  EXPECT_EQ(token.arg3()->GetString(), "token-nexus.assistant");
  base::ListValue cloud;
  cloud.Append("cloud");
  cloud.Append("refused");
  EXPECT_EQ(Send("getAccessToken", std::move(cloud)).arg3()->GetString(),
            "token-nexus.cloud");
  base::ListValue other;
  other.Append("https://www.googleapis.com/auth/chromesync");
  EXPECT_EQ(ErrorCode(Send("getAccessToken", std::move(other))),
            "invalid_request");
  EXPECT_EQ(ErrorCode(Send("getAccessToken")), "invalid_request");
  delegate_->signed_in = false;
  base::ListValue signed_out;
  signed_out.Append("cloud");
  EXPECT_EQ(ErrorCode(Send("getAccessToken", std::move(signed_out))),
            "signed_out");
  EXPECT_EQ(delegate_->scopes,
            (std::vector<std::string>{"nexus.assistant", "nexus.cloud",
                                      "nexus.cloud"}));
  EXPECT_EQ(delegate_->rejected_tokens,
            (std::vector<std::string>{"", "refused", ""}));
}

TEST_F(NexusBridgeHandlerTest, SharesOnlyWebPageContentAndBoundsIt) {
  EXPECT_EQ(ErrorCode(Send("getActivePageContent")), "no_page");
  delegate_->page = PageContent{"Settings", GURL("chrome://settings"), "x"};
  EXPECT_EQ(ErrorCode(Send("getActivePageContent")), "no_page");
  // A multi-byte character straddles the limit and must not be split.
  std::string text(NexusBridgeHandler::kMaxPageTextLength - 1, 'a');
  text += "\xC5\x82 tail";
  delegate_->page = PageContent{"Trip", GURL("https://example.com/"), text};
  const auto& page = Send("getActivePageContent");
  ASSERT_TRUE(Succeeded(page));
  const base::DictValue& content = page.arg3()->GetDict();
  EXPECT_EQ(*content.FindString("title"), "Trip");
  EXPECT_EQ(*content.FindString("url"), "https://example.com/");
  EXPECT_EQ(content.FindString("text")->size(),
            NexusBridgeHandler::kMaxPageTextLength - 1);
}

TEST_F(NexusBridgeHandlerTest, TellsThePageWhatTypeTheContentHas) {
  delegate_->page = PageContent{"Report", GURL("https://example.com/r.pdf"), "",
                                "application/pdf"};
  const auto& page = Send("getActivePageContent");
  ASSERT_TRUE(Succeeded(page));
  EXPECT_EQ(*page.arg3()->GetDict().FindString("mimeType"), "application/pdf");
}

TEST_F(NexusBridgeHandlerTest, HandsOverTheOpenPdfAsBase64WithinTheLimit) {
  EXPECT_EQ(ErrorCode(Send("getActivePageFile")), "no_file");
  delegate_->active_file =
      ActiveFile{"report.pdf", "application/pdf", std::string("%PDF-1.7\n\0x", 11)};
  const auto& file = Send("getActivePageFile");
  ASSERT_TRUE(Succeeded(file));
  const base::DictValue& answer = file.arg3()->GetDict();
  EXPECT_EQ(*answer.FindString("name"), "report.pdf");
  EXPECT_EQ(*answer.FindString("mimeType"), "application/pdf");
  EXPECT_EQ(*answer.FindString("data"),
            base::Base64Encode(std::string("%PDF-1.7\n\0x", 11)));
  EXPECT_EQ(delegate_->file_limits,
            (std::vector<int64_t>{NexusBridgeHandler::kMaxPdfBytes,
                                  NexusBridgeHandler::kMaxPdfBytes}));
  EXPECT_LT(NexusBridgeHandler::kMaxPdfBytes,
            NexusBridgeHandler::kMaxDownloadBytes);
}

TEST_F(NexusBridgeHandlerTest, NamesTheReasonAPdfWasNotHandedOver) {
  delegate_->active_file_error = ActiveFileError::kTooLarge;
  EXPECT_EQ(ErrorCode(Send("getActivePageFile")), "file_too_large");
  delegate_->active_file_error = ActiveFileError::kUnreadable;
  EXPECT_EQ(ErrorCode(Send("getActivePageFile")), "no_file");
  delegate_->active_file_error = ActiveFileError::kNotPdf;
  EXPECT_EQ(ErrorCode(Send("getActivePageFile")), "no_file");
}

TEST_F(NexusBridgeHandlerTest, SharesOpenWebTabsWithinOneBudget) {
  const auto& none = Send("getOpenTabsContent");
  ASSERT_TRUE(Succeeded(none));
  EXPECT_TRUE(none.arg3()->GetList().empty());

  delegate_->open_tabs.push_back(
      {"Settings", GURL("chrome://settings"), "internal"});
  delegate_->open_tabs.push_back(
      {"Long", GURL("https://long.example/"),
       std::string(NexusBridgeHandler::kMaxOpenTabsTextLength, 'a')});
  delegate_->open_tabs.push_back(
      {"Short", GURL("https://short.example/"), "b"});
  const auto& two = Send("getOpenTabsContent");
  ASSERT_TRUE(Succeeded(two));
  const base::ListValue& pages = two.arg3()->GetList();
  ASSERT_EQ(pages.size(), 2u);
  EXPECT_EQ(*pages[0].GetDict().FindString("title"), "Long");
  EXPECT_EQ(pages[0].GetDict().FindString("text")->size(),
            NexusBridgeHandler::kMaxOpenTabsTextLength / 2);
  EXPECT_EQ(*pages[1].GetDict().FindString("url"), "https://short.example/");
  EXPECT_EQ(*pages[1].GetDict().FindString("text"), "b");

  delegate_->open_tabs.assign(NexusBridgeHandler::kMaxOpenTabs + 3,
                              {"Tab", GURL("https://tab.example/"), "c"});
  const auto& many = Send("getOpenTabsContent");
  ASSERT_TRUE(Succeeded(many));
  EXPECT_EQ(many.arg3()->GetList().size(), NexusBridgeHandler::kMaxOpenTabs);
}

TEST_F(NexusBridgeHandlerTest, OpensOnlyWebAddresses) {
  base::ListValue web;
  web.Append("https://my.example/cloud/");
  EXPECT_TRUE(Succeeded(Send("openUrl", std::move(web))));
  for (const char* url : {"chrome://settings", "javascript:alert(1)",
                          "file:///etc/passwd", "not a url"}) {
    base::ListValue args;
    args.Append(url);
    EXPECT_EQ(ErrorCode(Send("openUrl", std::move(args))), "invalid_request")
        << url;
  }
  EXPECT_EQ(ErrorCode(Send("openUrl")), "invalid_request");
  EXPECT_EQ(delegate_->opened,
            (std::vector<GURL>{GURL("https://my.example/cloud/")}));
  EXPECT_TRUE(Succeeded(Send("startSignIn")));
  EXPECT_EQ(delegate_->sign_ins, 1);
}

TEST_F(NexusBridgeHandlerTest, ManagesCollections) {
  base::ListValue name;
  name.Append("Travel");
  const auto& created = Send("createCollection", std::move(name));
  ASSERT_TRUE(Succeeded(created));
  const std::string id = *created.arg3()->GetDict().FindString("id");
  EXPECT_EQ(ErrorCode(Send("createCollection")), "invalid_request");

  base::DictValue item;
  item.Set("kind", "page");
  item.Set("title", "Trip");
  item.Set("url", "https://example.com/");
  item.Set("text", "");
  base::ListValue add;
  add.Append(id);
  add.Append(item.Clone());
  const auto& added = Send("addToCollection", std::move(add));
  ASSERT_TRUE(Succeeded(added));
  const std::string item_id =
      *(*added.arg3()->GetDict().FindList("items"))[0].GetDict().FindString(
          "id");

  base::DictValue bad_kind = item.Clone();
  bad_kind.Set("kind", "folder");
  base::ListValue bad;
  bad.Append(id);
  bad.Append(std::move(bad_kind));
  EXPECT_EQ(ErrorCode(Send("addToCollection", std::move(bad))),
            "invalid_request");
  base::ListValue missing_item;
  missing_item.Append(id);
  EXPECT_EQ(ErrorCode(Send("addToCollection", std::move(missing_item))),
            "invalid_request");
  base::ListValue unknown;
  unknown.Append("missing");
  unknown.Append(item.Clone());
  EXPECT_EQ(ErrorCode(Send("addToCollection", std::move(unknown))),
            "invalid_request");

  EXPECT_EQ(Send("listCollections").arg3()->GetList().size(), 1u);

  base::ListValue remove;
  remove.Append(id);
  remove.Append(item_id);
  EXPECT_TRUE(Succeeded(Send("removeFromCollection", std::move(remove))));
  base::ListValue remove_again;
  remove_again.Append(id);
  EXPECT_EQ(ErrorCode(Send("removeFromCollection", std::move(remove_again))),
            "invalid_request");

  base::ListValue del;
  del.Append(id);
  EXPECT_TRUE(Succeeded(Send("deleteCollection", std::move(del))));
  base::ListValue del_again;
  del_again.Append(id);
  EXPECT_EQ(ErrorCode(Send("deleteCollection", std::move(del_again))),
            "not_found");
}

TEST_F(NexusBridgeHandlerTest, IgnoresMessagesWithoutCallbackId) {
  const size_t before = web_ui_.call_data().size();
  web_ui_.HandleReceivedMessage("getServiceConfig", base::ListValue());
  base::ListValue numeric;
  numeric.Append(1);
  web_ui_.HandleReceivedMessage("listCollections", numeric);
  EXPECT_EQ(web_ui_.call_data().size(), before);
}

}  // namespace
}  // namespace nexus
