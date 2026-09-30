// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/webui/chrome_nexus_bridge_delegate.h"

#include <utility>

#include "base/functional/bind.h"
#include "base/strings/utf_string_conversions.h"
#include "chrome/browser/ui/tabs/tab_strip_model.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/signin/identity_manager_factory.h"
#include "chrome/browser/ui/navigator/browser_navigator.h"
#include "chrome/browser/ui/navigator/browser_navigator_params.h"
#include "chrome/browser/ui/browser_window/public/browser_window_interface.h"
#include "chrome/browser/ui/webui/webui_embedding_context.h"
#include "chrome/common/chrome_isolated_world_ids.h"
#include "components/signin/public/base/oauth_consumer_id.h"
#include "components/signin/public/identity_manager/access_token_info.h"
#include "components/signin/public/identity_manager/identity_manager.h"
#include "components/signin/public/identity_manager/primary_account_access_token_fetcher.h"
#include "components/tabs/public/tab_interface.h"
#include "content/public/browser/render_frame_host.h"
#include "content/public/browser/web_contents.h"
#include "content/public/browser/web_ui.h"
#include "content/public/common/isolated_world_ids.h"
#include "google_apis/gaia/google_service_auth_error.h"
#include "nexus/browser/ui/signin/nexus_signin.h"

namespace nexus {

namespace {

// Runs in an isolated world of the page, so page scripts cannot observe or
// change it; only text is read (PRD AI-05: on explicit user request only).
constexpr char16_t kExtractPageScript[] =
    u"({title: document.title, url: location.href,"
    u" text: document.body ? document.body.innerText : ''})";

}  // namespace

ChromeNexusBridgeDelegate::ChromeNexusBridgeDelegate(content::WebUI* web_ui)
    : web_ui_(web_ui),
      profile_(Profile::FromWebUI(web_ui)),
      collections_(*profile_->GetPrefs(), *base::DefaultClock::GetInstance()),
      workspaces_(*profile_->GetPrefs(), *base::DefaultClock::GetInstance()) {}

ChromeNexusBridgeDelegate::~ChromeNexusBridgeDelegate() = default;

bool ChromeNexusBridgeDelegate::IsSignedIn() {
  return IdentityManagerFactory::GetForProfile(profile_)->HasPrimaryAccount(
      signin::ConsentLevel::kSignin);
}

void ChromeNexusBridgeDelegate::GetAccessToken(const std::string& scope,
                                               TokenCallback callback) {
  signin::IdentityManager* identity =
      IdentityManagerFactory::GetForProfile(profile_);
  if (!identity->HasPrimaryAccount(signin::ConsentLevel::kSignin)) {
    std::move(callback).Run(std::nullopt);
    return;
  }
  signin::OAuthConsumerId consumer;
  if (scope == "nexus.assistant") {
    consumer = signin::OAuthConsumerId::kNexusAssistant;
  } else if (scope == "nexus.cloud") {
    consumer = signin::OAuthConsumerId::kNexusCloud;
  } else {
    std::move(callback).Run(std::nullopt);
    return;
  }
  auto fetcher = std::make_unique<signin::PrimaryAccountAccessTokenFetcher>(
      consumer, identity,
      base::BindOnce(
          [](TokenCallback callback, GoogleServiceAuthError error,
             signin::AccessTokenInfo info) {
            std::move(callback).Run(
                error.state() == GoogleServiceAuthError::NONE
                    ? std::optional<std::string>(info.token)
                    : std::nullopt);
          },
          std::move(callback)),
      signin::PrimaryAccountAccessTokenFetcher::Mode::kImmediate,
      signin::ConsentLevel::kSignin);
  fetchers_.push_back(std::move(fetcher));
}

void ChromeNexusBridgeDelegate::GetActivePageContent(PageCallback callback) {
  BrowserWindowInterface* browser =
      webui::GetBrowserWindowInterface(web_ui_->GetWebContents());
  tabs::TabInterface* tab = browser ? browser->GetActiveTabInterface() : nullptr;
  content::WebContents* contents = tab ? tab->GetContents() : nullptr;
  if (!contents || !contents->GetLastCommittedURL().SchemeIsHTTPOrHTTPS()) {
    std::move(callback).Run(std::nullopt);
    return;
  }
  contents->GetPrimaryMainFrame()->ExecuteJavaScriptInIsolatedWorld(
      kExtractPageScript,
      base::BindOnce(
          [](PageCallback callback, base::Value result) {
            const base::DictValue* dict = result.GetIfDict();
            const std::string* title = dict ? dict->FindString("title") : nullptr;
            const std::string* url = dict ? dict->FindString("url") : nullptr;
            const std::string* text = dict ? dict->FindString("text") : nullptr;
            if (!title || !url || !text) {
              std::move(callback).Run(std::nullopt);
              return;
            }
            std::move(callback).Run(PageContent{*title, GURL(*url), *text});
          },
          std::move(callback)),
      ISOLATED_WORLD_ID_CHROME_INTERNAL);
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
    StartNexusSignin(browser);
  }
}

CollectionsStore& ChromeNexusBridgeDelegate::Collections() {
  return collections_;
}

PrefService& ChromeNexusBridgeDelegate::Prefs() {
  return *profile_->GetPrefs();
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

}  // namespace nexus
