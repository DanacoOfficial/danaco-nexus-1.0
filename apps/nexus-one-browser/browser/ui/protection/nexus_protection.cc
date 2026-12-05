// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/protection/nexus_protection.h"

#include <utility>

#include "base/containers/flat_set.h"
#include "base/files/file_util.h"
#include "base/functional/bind.h"
#include "base/json/json_writer.h"
#include "base/no_destructor.h"
#include "base/path_service.h"
#include "base/strings/strcat.h"
#include "base/supports_user_data.h"
#include "base/task/sequenced_task_runner.h"
#include "base/task/thread_pool.h"
#include "base/values.h"
#include "chrome/browser/browser_process.h"
#include "chrome/browser/ui/actions/chrome_action_id.h"
#include "chrome/browser/ui/page_action/page_action_controller.h"
#include "chrome/browser/ui/tabs/public/tab_features.h"
#include "chrome/common/chrome_paths.h"
#include "components/prefs/pref_service.h"
#include "components/tabs/public/tab_interface.h"
#include "content/public/browser/browser_context.h"
#include "content/public/browser/navigation_controller.h"
#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/navigation_throttle_registry.h"
#include "content/public/browser/web_contents.h"
#include "net/base/net_errors.h"
#include "net/base/url_util.h"
#include "net/http/http_response_headers.h"
#include "net/traffic_annotation/network_traffic_annotation.h"
#include "nexus/browser/protection/protection_prefs.h"
#include "nexus/browser/ui/webui/nexus_panel_ui.h"
#include "nexus/services/service_endpoints.h"
#include "services/network/public/cpp/resource_request.h"
#include "services/network/public/cpp/shared_url_loader_factory.h"
#include "services/network/public/cpp/simple_url_loader.h"
#include "services/network/public/mojom/url_response_head.mojom.h"
#include "ui/base/page_transition_types.h"

namespace nexus {

namespace {

constexpr char kAllowedHostsKey[] = "nexus.protection.allowed_hosts";

// The hosts a profile's user opened despite the warning; it goes away with the
// profile.
struct AllowedHosts : public base::SupportsUserData::Data {
  base::flat_set<std::string, std::less<>> hosts;
};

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

constexpr net::NetworkTrafficAnnotationTag kReportTrafficAnnotation =
    net::DefineNetworkTrafficAnnotation("nexus_protection_report", R"(
      semantics {
        sender: "Nexus One protection"
        description:
          "Tells the Nexus update server that a host was wrongly put on the "
          "threat list, so that it can be checked and removed."
        trigger: "The user presses 'Report a mistake' on the warning page."
        data: "The host name of the site; no address path, cookies or "
              "account data."
        destination: OTHER
        destination_other: "The Nexus One update server."
      }
      policy {
        cookies_allowed: NO
        setting: "Nexus settings: protection against dangerous sites."
        policy_exception_justification: "Not implemented."
      })");

// Shows the warning page in the tab whose navigation was cancelled: the
// throttle cannot start a navigation itself while it decides on one.
void ShowWarning(base::WeakPtr<content::WebContents> contents,
                 const GURL& blocked) {
  if (!contents) {
    return;
  }
  content::NavigationController::LoadURLParams params(
      NexusProtectionThrottle::WarningUrl(blocked));
  params.transition_type = ui::PAGE_TRANSITION_AUTO_TOPLEVEL;
  contents->GetController().LoadURLWithParams(params);
}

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

void NexusProtectionService::AllowHost(content::BrowserContext* context,
                                       std::string_view host) {
  auto* allowed =
      static_cast<AllowedHosts*>(context->GetUserData(kAllowedHostsKey));
  if (!allowed) {
    auto created = std::make_unique<AllowedHosts>();
    allowed = created.get();
    context->SetUserData(kAllowedHostsKey, std::move(created));
  }
  allowed->hosts.insert(std::string(host));
}

bool NexusProtectionService::IsAllowed(const content::BrowserContext* context,
                                       std::string_view host) const {
  const auto* allowed =
      static_cast<const AllowedHosts*>(context->GetUserData(kAllowedHostsKey));
  return allowed && allowed->hosts.contains(host);
}

void NexusProtectionService::ReportMistake(
    std::string_view host,
    base::OnceCallback<void(bool)> done) {
  if (report_loader_ || !g_browser_process ||
      !g_browser_process->shared_url_loader_factory()) {
    std::move(done).Run(false);
    return;
  }
  auto request = std::make_unique<network::ResourceRequest>();
  request->url = GURL(GetServiceEndpoints().protection_report_url);
  request->method = "POST";
  request->credentials_mode = network::mojom::CredentialsMode::kOmit;
  report_loader_ = network::SimpleURLLoader::Create(std::move(request),
                                                    kReportTrafficAnnotation);
  base::DictValue body;
  body.Set("host", host);
  report_loader_->AttachStringForUpload(
      base::WriteJson(body).value_or(std::string()), "application/json");
  report_loader_->DownloadToString(
      g_browser_process->shared_url_loader_factory().get(),
      base::BindOnce(&NexusProtectionService::OnReported,
                     weak_factory_.GetWeakPtr(), std::move(done)),
      kMaxReportAnswerBytes);
}

void NexusProtectionService::OnReported(base::OnceCallback<void(bool)> done,
                                        std::optional<std::string> body) {
  const network::mojom::URLResponseHead* head = report_loader_->ResponseInfo();
  // The update server answers 204 to a report it stored.
  const bool accepted =
      head && head->headers && head->headers->response_code() == 204;
  report_loader_.reset();
  std::move(done).Run(accepted);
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
  NexusProtectionService& service = NexusProtectionService::Get();
  if (!service.list().IsBlocked(url) ||
      service.IsAllowed(
          navigation_handle()->GetWebContents()->GetBrowserContext(),
          url.host())) {
    return PROCEED;
  }
  // A frame inside a page has no room for the warning; it is only blocked.
  if (!navigation_handle()->IsInPrimaryMainFrame()) {
    return ThrottleCheckResult(BLOCK_REQUEST, net::ERR_BLOCKED_BY_CLIENT);
  }
  base::SequencedTaskRunner::GetCurrentDefault()->PostTask(
      FROM_HERE,
      base::BindOnce(&ShowWarning,
                     navigation_handle()->GetWebContents()->GetWeakPtr(),
                     url));
  return CANCEL_AND_IGNORE;
}

// static
GURL NexusProtectionThrottle::WarningUrl(const GURL& blocked) {
  return net::AppendQueryParameter(
      GURL(base::StrCat({"chrome://", kNexusProtectionWarningHost, "/"})),
      "url", blocked.spec());
}

}  // namespace nexus
