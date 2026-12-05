// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/webui/chrome_nexus_bridge_delegate.h"

#include <algorithm>
#include <utility>
#include <vector>

#include "base/barrier_callback.h"
#include "base/containers/fixed_flat_map.h"
#include "base/files/file_path.h"
#include "base/files/file_util.h"
#include "base/functional/bind.h"
#include "base/strings/utf_string_conversions.h"
#include "base/task/thread_pool.h"
#include "chrome/app/chrome_command_ids.h"
#include "chrome/browser/history/history_service_factory.h"
#include "chrome/browser/history/top_sites_factory.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/search_engines/template_url_service_factory.h"
#include "chrome/browser/shell_integration.h"
#include "chrome/browser/sync/sync_service_factory.h"
#include "chrome/browser/ui/browser_commands.h"
#include "chrome/browser/ui/browser_window/public/browser_window_interface.h"
#include "chrome/browser/ui/navigator/browser_navigator.h"
#include "chrome/browser/ui/navigator/browser_navigator_params.h"
#include "chrome/browser/ui/tabs/tab_strip_model.h"
#include "chrome/browser/ui/webui/webui_embedding_context.h"
#include "chrome/common/chrome_isolated_world_ids.h"
#include "chrome/common/pref_names.h"
#include "components/download/public/common/download_item.h"
#include "components/history/core/browser/history_service.h"
#include "components/history/core/browser/history_types.h"
#include "components/history/core/browser/top_sites.h"
#include "components/keyed_service/core/service_access_type.h"
#include "components/prefs/pref_service.h"
#include "components/safe_browsing/core/common/safe_browsing_prefs.h"
#include "components/search_engines/template_url.h"
#include "components/search_engines/template_url_service.h"
#include "components/sync/service/sync_service.h"
#include "components/tabs/public/tab_interface.h"
#include "content/public/browser/download_manager.h"
#include "content/public/browser/page_navigator.h"
#include "content/public/browser/render_frame_host.h"
#include "content/public/browser/web_contents.h"
#include "content/public/browser/web_ui.h"
#include "content/public/common/isolated_world_ids.h"
#include "google_apis/google_api_keys.h"
#include "mojo/public/cpp/bindings/callback_helpers.h"
#include "net/base/net_errors.h"
#include "net/cookies/site_for_cookies.h"
#include "net/traffic_annotation/network_traffic_annotation.h"
#include "nexus/browser/account/nexus_oidc.h"
#include "nexus/browser/ui/account/nexus_account_service.h"
#include "nexus/browser/ui/account/nexus_signin_navigation.h"
#include "nexus/browser/ui/protection/nexus_protection.h"
#include "net/http/http_response_headers.h"
#include "services/network/public/cpp/resource_request.h"
#include "services/network/public/cpp/simple_url_loader.h"
#include "services/network/public/mojom/url_response_head.mojom.h"
#include "url/origin.h"

namespace nexus {

namespace {

// Runs in an isolated world of the page, so page scripts cannot observe or
// change it; only text is read (PRD AI-05: on explicit user request only).
constexpr char16_t kExtractPageScript[] =
    u"({title: document.title, url: location.href,"
    u" text: document.body ? document.body.innerText : ''})";

constexpr char kPdfMimeType[] = "application/pdf";

constexpr net::NetworkTrafficAnnotationTag kActiveFileTrafficAnnotation =
    net::DefineNetworkTrafficAnnotation("nexus_active_page_file", R"(
      semantics {
        sender: "Nexus One assistant"
        description:
          "Fetches again the PDF document shown in the active tab, so that it "
          "can be given to the Nexus assistant: the PDF viewer does not "
          "expose the document's text to the page."
        trigger: "The user asks the assistant to work with the open PDF."
        data: "None; the request is the one that opened the document."
        destination: WEBSITE
      }
      policy {
        cookies_allowed: YES
        cookies_store: "user"
        setting: "Only on the user's request in the assistant panel."
        policy_exception_justification: "Not implemented."
      })");

std::optional<PageContent> ToPageContent(const base::Value& result) {
  const base::DictValue* dict = result.GetIfDict();
  const std::string* title = dict ? dict->FindString("title") : nullptr;
  const std::string* url = dict ? dict->FindString("url") : nullptr;
  const std::string* text = dict ? dict->FindString("text") : nullptr;
  if (!title || !url || !text) {
    return std::nullopt;
  }
  return PageContent{*title, GURL(*url), *text};
}

// Reads the page in `contents`; a page that goes away before it answers (tab
// closed, renderer gone) answers with an empty result.
void ExtractPage(content::WebContents& contents,
                 base::OnceCallback<void(base::Value)> callback) {
  contents.GetPrimaryMainFrame()->ExecuteJavaScriptInIsolatedWorld(
      kExtractPageScript,
      mojo::WrapCallbackWithDefaultInvokeIfNotRun(std::move(callback),
                                                  base::Value()),
      ISOLATED_WORLD_ID_CHROME_INTERNAL);
}

}  // namespace

ChromeNexusBridgeDelegate::ChromeNexusBridgeDelegate(content::WebUI* web_ui)
    : web_ui_(web_ui),
      profile_(Profile::FromWebUI(web_ui)),
      collections_(*profile_->GetPrefs(), *base::DefaultClock::GetInstance()),
      workspaces_(*profile_->GetPrefs(), *base::DefaultClock::GetInstance()) {}

ChromeNexusBridgeDelegate::~ChromeNexusBridgeDelegate() = default;

bool ChromeNexusBridgeDelegate::IsSignedIn() {
  return NexusAccountService::Get(profile_).IsSignedIn();
}

std::string ChromeNexusBridgeDelegate::AccountEmail() {
  return NexusAccountService::Get(profile_).Email();
}

bool ChromeNexusBridgeDelegate::OpenPanel(std::string_view module) {
  static constexpr auto kCommands =
      base::MakeFixedFlatMap<std::string_view, int>({
          {"assistant", IDC_SHOW_NEXUS_ASSISTANT_SIDE_PANEL},
          {"cloud", IDC_SHOW_NEXUS_CLOUD_SIDE_PANEL},
          {"collections", IDC_SHOW_NEXUS_COLLECTIONS_SIDE_PANEL},
          {"history", IDC_SHOW_NEXUS_HISTORY_SIDE_PANEL},
          {"notes", IDC_SHOW_NEXUS_NOTES_SIDE_PANEL},
      });
  const auto command = kCommands.find(module);
  BrowserWindowInterface* browser =
      webui::GetBrowserWindowInterface(web_ui_->GetWebContents());
  if (command == kCommands.end() || !browser) {
    return false;
  }
  chrome::ExecuteCommand(browser, command->second);
  return true;
}

std::string ChromeNexusBridgeDelegate::SyncStatus() {
  using TransportState = syncer::SyncService::TransportState;
  // A Nexus account syncs in Chromium's transport mode (signed in without the
  // Sync consent, as desktop Chromium does now), so the transport state is
  // what counts, not IsSyncFeatureEnabled().
  const syncer::SyncService* sync =
      SyncServiceFactory::GetForProfile(profile_->GetOriginalProfile());
  if (!sync) {
    return "off";
  }
  if (sync->GetUserActionableError() !=
      syncer::SyncService::UserActionableError::kNone) {
    return "error";
  }
  const TransportState state = sync->GetTransportState();
  if (state == TransportState::DISABLED) {
    return "off";
  }
  if (state == TransportState::PAUSED) {
    return "paused";
  }
  return state == TransportState::ACTIVE ? "active" : "starting";
}

void ChromeNexusBridgeDelegate::GetAccessToken(
    const std::string& scope,
    const std::string& rejected_token,
    TokenCallback callback) {
  // The assistant and Cloud are both the Nexus API (ADR-0043); the token's
  // scopes cover them.
  if (scope != "nexus.assistant" && scope != "nexus.cloud") {
    std::move(callback).Run(std::nullopt);
    return;
  }
  NexusAccountService::Get(profile_).GetAccessToken(
      kNexusApiResource, rejected_token, std::move(callback));
}

void ChromeNexusBridgeDelegate::GetActivePageContent(PageCallback callback) {
  BrowserWindowInterface* browser =
      webui::GetBrowserWindowInterface(web_ui_->GetWebContents());
  tabs::TabInterface* tab =
      browser ? browser->GetActiveTabInterface() : nullptr;
  content::WebContents* contents = tab ? tab->GetContents() : nullptr;
  if (!contents || !contents->GetLastCommittedURL().SchemeIsHTTPOrHTTPS()) {
    std::move(callback).Run(std::nullopt);
    return;
  }
  ExtractPage(*contents,
              base::BindOnce(
                  [](PageCallback callback, std::string mime_type,
                     base::Value result) {
                    std::optional<PageContent> page = ToPageContent(result);
                    if (page) {
                      page->mime_type = std::move(mime_type);
                    }
                    std::move(callback).Run(std::move(page));
                  },
                  std::move(callback), contents->GetContentsMimeType()));
}

void ChromeNexusBridgeDelegate::ReadActivePageFile(int64_t max_bytes,
                                                   FileCallback callback) {
  BrowserWindowInterface* browser =
      webui::GetBrowserWindowInterface(web_ui_->GetWebContents());
  tabs::TabInterface* tab =
      browser ? browser->GetActiveTabInterface() : nullptr;
  content::WebContents* contents = tab ? tab->GetContents() : nullptr;
  if (!contents || !contents->GetLastCommittedURL().SchemeIsHTTPOrHTTPS() ||
      contents->GetContentsMimeType() != kPdfMimeType) {
    std::move(callback).Run(base::unexpected(ActiveFileError::kNotPdf));
    return;
  }
  const GURL url = contents->GetLastCommittedURL();
  auto request = std::make_unique<network::ResourceRequest>();
  request->url = url;
  request->request_initiator = url::Origin::Create(url);
  request->site_for_cookies = net::SiteForCookies::FromUrl(url);
  request->credentials_mode = network::mojom::CredentialsMode::kInclude;
  std::unique_ptr<network::SimpleURLLoader> loader =
      network::SimpleURLLoader::Create(std::move(request),
                                       kActiveFileTrafficAnnotation);
  network::SimpleURLLoader* raw_loader = loader.get();
  raw_loader->DownloadToString(
      profile_->GetURLLoaderFactory().get(),
      base::BindOnce(
          [](std::unique_ptr<network::SimpleURLLoader> loader, GURL url,
             FileCallback callback, std::optional<std::string> body) {
            const network::mojom::URLResponseHead* head =
                loader->ResponseInfo();
            if (!body && loader->NetError() == net::ERR_INSUFFICIENT_RESOURCES) {
              // The loader gives up on a body over the size limit.
              std::move(callback).Run(
                  base::unexpected(ActiveFileError::kTooLarge));
              return;
            }
            if (!body || !head || !head->headers ||
                head->headers->response_code() != 200) {
              std::move(callback).Run(
                  base::unexpected(ActiveFileError::kUnreadable));
              return;
            }
            std::move(callback).Run(
                ActiveFile{url.ExtractFileName(), kPdfMimeType,
                           std::move(*body)});
          },
          std::move(loader), url, std::move(callback)),
      static_cast<size_t>(max_bytes));
}

void ChromeNexusBridgeDelegate::GetOpenTabsContent(PagesCallback callback) {
  BrowserWindowInterface* browser =
      webui::GetBrowserWindowInterface(web_ui_->GetWebContents());
  std::vector<content::WebContents*> tabs;
  if (browser) {
    TabStripModel* strip = browser->GetTabStripModel();
    for (int i = 0;
         i < strip->count() && tabs.size() < NexusBridgeHandler::kMaxOpenTabs;
         ++i) {
      content::WebContents* contents = strip->GetWebContentsAt(i);
      if (contents != web_ui_->GetWebContents() &&
          contents->GetLastCommittedURL().SchemeIsHTTPOrHTTPS()) {
        tabs.push_back(contents);
      }
    }
  }
  if (tabs.empty()) {
    std::move(callback).Run({});
    return;
  }
  using Answer = std::pair<size_t, PageContent>;
  // Answers arrive in any order; the slot keeps the tab strip order.
  auto barrier = base::BarrierCallback<Answer>(
      tabs.size(), base::BindOnce(
                       [](PagesCallback callback, std::vector<Answer> answers) {
                         std::ranges::sort(answers, {}, &Answer::first);
                         std::vector<PageContent> pages;
                         for (Answer& answer : answers) {
                           pages.push_back(std::move(answer.second));
                         }
                         std::move(callback).Run(std::move(pages));
                       },
                       std::move(callback)));
  for (size_t slot = 0; slot < tabs.size(); ++slot) {
    content::WebContents* contents = tabs[slot];
    PageContent unread{base::UTF16ToUTF8(contents->GetTitle()),
                       contents->GetLastCommittedURL(), std::string()};
    if (contents->WasDiscarded() ||
        !contents->GetPrimaryMainFrame()->IsRenderFrameLive()) {
      barrier.Run(Answer(slot, std::move(unread)));
      continue;
    }
    ExtractPage(*contents,
                base::BindOnce(
                    [](base::RepeatingCallback<void(Answer)> barrier,
                       size_t slot, PageContent unread, base::Value result) {
                      std::optional<PageContent> page = ToPageContent(result);
                      barrier.Run(Answer(
                          slot, page ? std::move(*page) : std::move(unread)));
                    },
                    barrier, slot, std::move(unread)));
  }
}

void ChromeNexusBridgeDelegate::OpenUrl(const GURL& url) {
  BrowserWindowInterface* browser =
      webui::GetBrowserWindowInterface(web_ui_->GetWebContents());
  if (!browser) {
    return;
  }
  NavigateParams params(browser, url, ui::PAGE_TRANSITION_LINK);
  params.disposition = WindowOpenDisposition::NEW_FOREGROUND_TAB;
  Navigate(&params);
}

void ChromeNexusBridgeDelegate::StartSignIn() {
  if (BrowserWindowInterface* browser =
          webui::GetBrowserWindowInterface(web_ui_->GetWebContents())) {
    StartNexusSignIn(browser);
  }
}

void ChromeNexusBridgeDelegate::SignOut() {
  NexusAccountService::Get(profile_).SignOut();
}

base::CallbackListSubscription ChromeNexusBridgeDelegate::OnAccountChanged(
    base::RepeatingClosure callback) {
  return NexusAccountService::Get(profile_).AddAccountChangedCallback(
      std::move(callback));
}

CollectionsStore& ChromeNexusBridgeDelegate::Collections() {
  return collections_;
}

PrefService& ChromeNexusBridgeDelegate::Prefs() {
  return *profile_->GetPrefs();
}

void ChromeNexusBridgeDelegate::QueryHistory(const std::u16string& text,
                                             size_t max_count,
                                             HistoryCallback callback) {
  history::HistoryService* history = HistoryServiceFactory::GetForProfile(
      profile_, ServiceAccessType::EXPLICIT_ACCESS);
  if (!history) {
    std::move(callback).Run({});
    return;
  }
  history::QueryOptions options;
  options.max_count = static_cast<int>(max_count);
  options.duplicate_policy = history::QueryOptions::REMOVE_ALL_DUPLICATES;
  history->QueryHistory(
      text, options,
      base::BindOnce(
          [](HistoryCallback callback, history::QueryResults results) {
            std::vector<HistoryEntry> entries;
            for (const history::URLResult& result : results) {
              entries.push_back({base::UTF16ToUTF8(result.title()),
                                 result.url(), result.visit_time()});
            }
            std::move(callback).Run(std::move(entries));
          },
          std::move(callback)),
      &history_tracker_);
}

void ChromeNexusBridgeDelegate::DeleteHistoryUrl(const GURL& url) {
  if (history::HistoryService* history = HistoryServiceFactory::GetForProfile(
          profile_, ServiceAccessType::EXPLICIT_ACCESS)) {
    history->DeleteURLs({url});
  }
}

void ChromeNexusBridgeDelegate::TopSites(size_t max_count,
                                         HistoryCallback callback) {
  scoped_refptr<history::TopSites> top_sites =
      TopSitesFactory::GetForProfile(profile_);
  if (!top_sites) {
    std::move(callback).Run({});
    return;
  }
  top_sites->GetMostVisitedURLs(base::BindOnce(
      [](size_t max_count, HistoryCallback callback,
         const history::MostVisitedURLList& urls) {
        std::vector<HistoryEntry> entries;
        for (const history::MostVisitedURL& url : urls) {
          if (entries.size() >= max_count) {
            break;
          }
          entries.push_back({base::UTF16ToUTF8(url.title), url.url, {}});
        }
        std::move(callback).Run(std::move(entries));
      },
      max_count, std::move(callback)));
}

bool ChromeNexusBridgeDelegate::Search(const std::u16string& text) {
  TemplateURLService* service =
      TemplateURLServiceFactory::GetForProfile(profile_);
  const TemplateURL* engine =
      service ? service->GetDefaultSearchProvider() : nullptr;
  if (!engine) {
    return false;
  }
  const GURL url(engine->url_ref().ReplaceSearchTerms(
      TemplateURLRef::SearchTermsArgs(text), service->search_terms_data()));
  if (!url.is_valid()) {
    return false;
  }
  web_ui_->GetWebContents()->OpenURL(
      content::OpenURLParams(url, content::Referrer(),
                             WindowOpenDisposition::CURRENT_TAB,
                             ui::PAGE_TRANSITION_GENERATED,
                             /*is_renderer_initiated=*/false),
      /*navigation_handle_callback=*/{});
  return true;
}

std::vector<DownloadEntry> ChromeNexusBridgeDelegate::ListDownloads() {
  content::DownloadManager::DownloadVector all;
  profile_->GetDownloadManager()->GetAllDownloads(&all);
  std::vector<download::DownloadItem*> items(all.begin(), all.end());
  std::ranges::sort(items, std::ranges::greater(),
                    &download::DownloadItem::GetEndTime);
  std::vector<DownloadEntry> entries;
  for (const download::DownloadItem* item : items) {
    if (item->GetState() != download::DownloadItem::COMPLETE ||
        item->GetFileExternallyRemoved() || item->IsTemporary()) {
      continue;
    }
    entries.push_back({item->GetGuid(),
                       item->GetTargetFilePath().BaseName().AsUTF8Unsafe(),
                       item->GetMimeType(), item->GetReceivedBytes()});
  }
  return entries;
}

void ChromeNexusBridgeDelegate::ReadDownload(
    const std::string& id,
    int64_t max_bytes,
    base::OnceCallback<void(std::optional<std::string>)> callback) {
  download::DownloadItem* item =
      profile_->GetDownloadManager()->GetDownloadByGuid(id);
  if (!item || item->GetState() != download::DownloadItem::COMPLETE ||
      item->GetFileExternallyRemoved() || item->IsTemporary()) {
    std::move(callback).Run(std::nullopt);
    return;
  }
  base::ThreadPool::PostTaskAndReplyWithResult(
      FROM_HERE, {base::MayBlock(), base::TaskPriority::USER_VISIBLE},
      base::BindOnce(
          [](base::FilePath path,
             int64_t max_bytes) -> std::optional<std::string> {
            std::string contents;
            if (!base::ReadFileToStringWithMaxSize(
                    path, &contents, static_cast<size_t>(max_bytes))) {
              return std::nullopt;
            }
            return contents;
          },
          item->GetTargetFilePath(), max_bytes),
      std::move(callback));
}

WorkspacesStore& ChromeNexusBridgeDelegate::Workspaces() {
  return workspaces_;
}

std::vector<WorkspacesStore::Tab>
ChromeNexusBridgeDelegate::CurrentWindowTabs() {
  std::vector<WorkspacesStore::Tab> tabs;
  BrowserWindowInterface* browser =
      webui::GetBrowserWindowInterface(web_ui_->GetWebContents());
  if (!browser) {
    return tabs;
  }
  TabStripModel* strip = browser->GetTabStripModel();
  for (int i = 0; i < strip->count(); ++i) {
    content::WebContents* contents = strip->GetWebContentsAt(i);
    tabs.push_back({contents->GetLastCommittedURL(),
                    base::UTF16ToUTF8(contents->GetTitle()),
                    strip->IsTabPinned(i)});
  }
  return tabs;
}

void ChromeNexusBridgeDelegate::OpenTabsInNewWindow(
    const std::vector<WorkspacesStore::Tab>& tabs) {
  BrowserWindowInterface* target = nullptr;
  for (const WorkspacesStore::Tab& tab : tabs) {
    NavigateParams params(profile_, tab.url, ui::PAGE_TRANSITION_AUTO_BOOKMARK);
    if (target) {
      params.browser = target;
      params.disposition = WindowOpenDisposition::NEW_BACKGROUND_TAB;
    } else {
      params.disposition = WindowOpenDisposition::NEW_WINDOW;
    }
    params.tabstrip_add_types =
        tab.pinned ? AddTabTypes::ADD_PINNED : AddTabTypes::ADD_NONE;
    params.window_action = NavigateParams::WindowAction::kShowWindow;
    Navigate(&params);
    target = params.browser;
  }
}

bool ChromeNexusBridgeDelegate::IsSidePanelOnRight() {
  return profile_->GetPrefs()->GetBoolean(prefs::kSidePanelHorizontalAlignment);
}

void ChromeNexusBridgeDelegate::SetSidePanelOnRight(bool right) {
  profile_->GetPrefs()->SetBoolean(prefs::kSidePanelHorizontalAlignment, right);
}

namespace {

void ReportDefaultBrowser(NexusBridgeDelegate::DefaultBrowserCallback callback,
                          shell_integration::DefaultWebClientState state) {
  std::move(callback).Run(state == shell_integration::IS_DEFAULT,
                          shell_integration::CanSetAsDefaultBrowser());
}

}  // namespace

void ChromeNexusBridgeDelegate::GetDefaultBrowserState(
    DefaultBrowserCallback callback) {
  base::MakeRefCounted<shell_integration::DefaultBrowserWorker>()
      ->StartCheckIsDefault(
          base::BindOnce(&ReportDefaultBrowser, std::move(callback)));
}

void ChromeNexusBridgeDelegate::MakeDefaultBrowser(
    DefaultBrowserCallback callback) {
  base::MakeRefCounted<shell_integration::DefaultBrowserWorker>()
      ->StartSetAsDefault(
          base::BindOnce(&ReportDefaultBrowser, std::move(callback)));
}

size_t ChromeNexusBridgeDelegate::ThreatListSize() {
  NexusProtectionService::Get().EnsureStarted();
  return NexusProtectionService::Get().list().size();
}

base::Time ChromeNexusBridgeDelegate::ThreatListUpdated() {
  return NexusProtectionService::Get().updated();
}

bool ChromeNexusBridgeDelegate::CanUseGoogleSafeBrowsing() {
  return google_apis::HasAPIKeyConfigured();
}

bool ChromeNexusBridgeDelegate::IsGoogleSafeBrowsingOn() {
  // Without a key Safe Browsing cannot work, so it is reported off even when a
  // policy or an old profile has the preference set.
  return CanUseGoogleSafeBrowsing() &&
         profile_->GetPrefs()->GetBoolean(prefs::kSafeBrowsingEnabled);
}

void ChromeNexusBridgeDelegate::SetGoogleSafeBrowsing(bool on) {
  profile_->GetPrefs()->SetBoolean(prefs::kSafeBrowsingEnabled, on);
}

}  // namespace nexus
