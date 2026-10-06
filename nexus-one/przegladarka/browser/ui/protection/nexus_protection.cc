// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/protection/nexus_protection.h"

#include <utility>

#include "base/files/file_util.h"
#include "base/functional/bind.h"
#include "base/no_destructor.h"
#include "base/path_service.h"
#include "base/strings/escape.h"
#include "base/strings/strcat.h"
#include "base/strings/utf_string_conversions.h"
#include "base/task/thread_pool.h"
#include "chrome/browser/browser_process.h"
#include "chrome/browser/ui/actions/chrome_action_id.h"
#include "chrome/browser/ui/page_action/page_action_controller.h"
#include "chrome/browser/ui/tabs/public/tab_features.h"
#include "chrome/common/chrome_paths.h"
#include "components/prefs/pref_service.h"
#include "components/tabs/public/tab_interface.h"
#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/navigation_throttle_registry.h"
#include "net/base/net_errors.h"
#include "net/traffic_annotation/network_traffic_annotation.h"
#include "nexus/app/grit/nexus_strings.h"
#include "nexus/browser/protection/protection_prefs.h"
#include "nexus/services/service_endpoints.h"
#include "services/network/public/cpp/resource_request.h"
#include "services/network/public/cpp/shared_url_loader_factory.h"
#include "services/network/public/cpp/simple_url_loader.h"
#include "ui/base/l10n/l10n_util.h"

namespace nexus {

namespace {

constexpr net::NetworkTrafficAnnotationTag kTrafficAnnotation =
    net::DefineNetworkTrafficAnnotation("nexus_protection_list", R"(
      semantics {
        sender: "Nexus One protection"
        description:
          "Downloads the list of dangerous hosts built from open threat lists "
          "by the Nexus update server."
        trigger: "Browser start and once a day."
        data: "None; the request carries no user data or cookies."
        destination: OTHER
        destination_other: "The Nexus One update server."
      }
      policy {
        cookies_allowed: NO
        setting: "Nexus settings: protection against dangerous sites."
        policy_exception_justification: "Not implemented."
      })");

SavedList ReadList(const base::FilePath& file) {
  SavedList saved;
  std::string text;
  if (!base::ReadFileToStringWithMaxSize(
          file, &text, NexusProtectionService::kMaxListBytes)) {
    return saved;
  }
  base::File::Info info;
  if (base::GetFileInfo(file, &info)) {
    saved.modified = info.last_modified;
  }
  saved.text = std::move(text);
  return saved;
}

}  // namespace

// static
NexusProtectionService& NexusProtectionService::Get() {
  static base::NoDestructor<NexusProtectionService> service;
  return *service;
}

NexusProtectionService::NexusProtectionService() = default;
NexusProtectionService::~NexusProtectionService() = default;

void NexusProtectionService::EnsureStarted() {
  if (started_) {
    return;
  }
  started_ = true;
  base::FilePath user_data;
  if (base::PathService::Get(chrome::DIR_USER_DATA, &user_data)) {
    file_ = user_data.AppendASCII("Nexus Protection").AppendASCII("hosts.txt");
    base::ThreadPool::PostTaskAndReplyWithResult(
        FROM_HERE, {base::MayBlock(), base::TaskPriority::BEST_EFFORT},
        base::BindOnce(&ReadList, file_),
        base::BindOnce(&NexusProtectionService::OnLoaded,
                       weak_factory_.GetWeakPtr()));
  }
  Download();
  refresh_timer_.Start(FROM_HERE, kRefreshInterval,
                       base::BindRepeating(&NexusProtectionService::Download,
                                           base::Unretained(this)));
}

void NexusProtectionService::SetListForTesting(std::string_view text) {
  list_.Replace(text);
  updated_ = base::Time::Now();
}

void NexusProtectionService::OnLoaded(SavedList saved) {
  // A download that finished first is newer than the saved copy.
  if (!saved.text || !updated_.is_null()) {
    return;
  }
  list_.Replace(*saved.text);
  updated_ = saved.modified;
}

void NexusProtectionService::Download() {
  if (loader_ || !g_browser_process ||
      !g_browser_process->shared_url_loader_factory()) {
    return;
  }
  auto request = std::make_unique<network::ResourceRequest>();
  request->url = GURL(GetServiceEndpoints().protection_list_url);
  request->credentials_mode = network::mojom::CredentialsMode::kOmit;
  loader_ =
      network::SimpleURLLoader::Create(std::move(request), kTrafficAnnotation);
  loader_->DownloadToTempFile(
      g_browser_process->shared_url_loader_factory().get(),
      base::BindOnce(&NexusProtectionService::OnDownloaded,
                     weak_factory_.GetWeakPtr()),
      kMaxListBytes);
}

void NexusProtectionService::OnDownloaded(base::FilePath downloaded) {
  loader_.reset();
  if (downloaded.empty()) {
    return;
  }
  // The download replaces the saved list only when it holds hosts.
  base::ThreadPool::PostTaskAndReplyWithResult(
      FROM_HERE, {base::MayBlock(), base::TaskPriority::BEST_EFFORT},
      base::BindOnce(
          [](base::FilePath downloaded, base::FilePath file) {
            SavedList saved = ReadList(downloaded);
            if (saved.text && !file.empty() &&
                ThreatList().Replace(*saved.text) > 0) {
              base::CreateDirectory(file.DirName());
              base::Move(downloaded, file);
            } else {
              base::DeleteFile(downloaded);
            }
            return saved;
          },
          std::move(downloaded), file_),
      base::BindOnce(&NexusProtectionService::OnFresh,
                     weak_factory_.GetWeakPtr()));
}

void NexusProtectionService::OnFresh(SavedList saved) {
  // An empty or malformed list keeps the previous one in use.
  if (!saved.text) {
    return;
  }
  ThreatList fresh;
  if (fresh.Replace(*saved.text) == 0) {
    return;
  }
  list_.Replace(*saved.text);
  updated_ = base::Time::Now();
}

// static
void NexusProtectionThrottle::MaybeAdd(
    content::NavigationThrottleRegistry& registry,
    const PrefService& prefs) {
  NexusProtectionService::Get().EnsureStarted();
  const bool enabled = prefs.GetBoolean(kProtectionEnabledPref);
  content::NavigationHandle& navigation = registry.GetNavigationHandle();
  // "Protection on" in the location bar of the tab (ADR-0042, ADR-0044), only
  // once a threat list is loaded: without one nothing is checked.
  const bool active =
      enabled && NexusProtectionService::Get().list().size() > 0;
  if (navigation.IsInPrimaryMainFrame()) {
    tabs::TabInterface* tab =
        tabs::TabInterface::MaybeGetFromContents(navigation.GetWebContents());
    page_actions::PageActionController* page_actions =
        tab && tab->GetTabFeatures()
            ? tab->GetTabFeatures()->page_action_controller()
            : nullptr;
    if (page_actions && active) {
      page_actions->Show(kActionNexusProtection);
      page_actions->ShowSuggestionChip(kActionNexusProtection);
    } else if (page_actions) {
      page_actions->Hide(kActionNexusProtection);
    }
  }
  if (enabled) {
    registry.AddThrottle(std::make_unique<NexusProtectionThrottle>(registry));
  }
}

NexusProtectionThrottle::NexusProtectionThrottle(
    content::NavigationThrottleRegistry& registry)
    : content::NavigationThrottle(registry) {}

NexusProtectionThrottle::~NexusProtectionThrottle() = default;

content::NavigationThrottle::ThrottleCheckResult
NexusProtectionThrottle::WillStartRequest() {
  return Check();
}

content::NavigationThrottle::ThrottleCheckResult
NexusProtectionThrottle::WillRedirectRequest() {
  return Check();
}

const char* NexusProtectionThrottle::GetNameForLogging() {
  return "NexusProtectionThrottle";
}

content::NavigationThrottle::ThrottleCheckResult
NexusProtectionThrottle::Check() {
  const GURL& url = navigation_handle()->GetURL();
  if (!NexusProtectionService::Get().list().IsBlocked(url)) {
    return PROCEED;
  }
  return ThrottleCheckResult(BLOCK_REQUEST, net::ERR_BLOCKED_BY_CLIENT,
                             BlockedPage(url));
}

// static
std::string NexusProtectionThrottle::BlockedPage(const GURL& url) {
  const std::string title =
      l10n_util::GetStringUTF8(IDS_NEXUS_PROTECTION_BLOCKED_TITLE);
  const std::string body = l10n_util::GetStringFUTF8(
      IDS_NEXUS_PROTECTION_BLOCKED_BODY, base::UTF8ToUTF16(url.host()));
  return base::StrCat(
      {"<!doctype html><html lang=\"",
       g_browser_process->GetApplicationLocale(),
       "\"><meta charset=\"utf-8\"><meta name=\"color-scheme\" "
       "content=\"light dark\"><title>",
       base::EscapeForHTML(title),
       "</title><style>body{margin:0;min-height:100vh;display:grid;"
       "place-items:center;font-family:system-ui,sans-serif;background:"
       "linear-gradient(135deg,#14d2b8 0%,#5b6cff 60%,#8b4dff 100%)}"
       "main{max-width:560px;margin:24px;padding:32px;border-radius:24px;"
       "background:Canvas;color:CanvasText;box-shadow:0 20px 60px "
       "rgb(0 0 0/25%)}h1{margin:0 0 12px;font-size:1.5rem}p{margin:0;"
       "line-height:1.5}</style><main role=\"alert\"><h1>",
       base::EscapeForHTML(title), "</h1><p>", base::EscapeForHTML(body),
       "</p></main></html>"});
}

}  // namespace nexus
