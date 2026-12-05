// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/access/nexus_access_window.h"

#include <memory>
#include <optional>
#include <string>
#include <string_view>

#include "base/functional/bind.h"
#include "base/memory/weak_ptr.h"
#include "base/strings/strcat.h"
#include "base/strings/string_number_conversions.h"
#include "base/task/sequenced_task_runner.h"
#include "content/public/browser/navigation_controller.h"
#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/navigation_throttle_registry.h"
#include "content/public/browser/web_contents.h"
#include "content/public/common/url_constants.h"
#include "net/base/net_errors.h"
#include "net/base/url_util.h"
#include "nexus/browser/profiles/access_windows.h"
#include "nexus/browser/profiles/profile_policy_provider.h"
#include "nexus/browser/ui/webui/nexus_panel_ui.h"
#include "ui/base/page_transition_types.h"

namespace nexus {

namespace {

// The hours of access in force for `profile_dir`, if the profile has any.
const AccessWindows* WindowsOf(const base::FilePath& profile_dir) {
  const ProfilePolicyProvider* provider =
      ProfilePolicyProvider::ForProfile(profile_dir);
  return provider && provider->access_windows()
             ? &*provider->access_windows()
             : nullptr;
}

// Shows the page in the tab whose navigation was cancelled: the throttle
// cannot start a navigation itself while it decides on one.
void ShowBlocked(base::WeakPtr<content::WebContents> contents, GURL page) {
  if (!contents) {
    return;
  }
  content::NavigationController::LoadURLParams params(page);
  params.transition_type = ui::PAGE_TRANSITION_AUTO_TOPLEVEL;
  contents->GetController().LoadURLWithParams(params);
}

}  // namespace

// static
void NexusAccessWindowThrottle::MaybeAdd(
    content::NavigationThrottleRegistry& registry,
    const base::FilePath& profile_dir) {
  if (WindowsOf(profile_dir)) {
    registry.AddThrottle(
        std::make_unique<NexusAccessWindowThrottle>(registry, profile_dir));
  }
}

NexusAccessWindowThrottle::NexusAccessWindowThrottle(
    content::NavigationThrottleRegistry& registry,
    const base::FilePath& profile_dir)
    : content::NavigationThrottle(registry), profile_dir_(profile_dir) {}

NexusAccessWindowThrottle::~NexusAccessWindowThrottle() = default;

content::NavigationThrottle::ThrottleCheckResult
NexusAccessWindowThrottle::WillStartRequest() {
  return Check();
}

content::NavigationThrottle::ThrottleCheckResult
NexusAccessWindowThrottle::WillRedirectRequest() {
  return Check();
}

const char* NexusAccessWindowThrottle::GetNameForLogging() {
  return "NexusAccessWindowThrottle";
}

content::NavigationThrottle::ThrottleCheckResult
NexusAccessWindowThrottle::Check() {
  // The hours are read at every check: the parent's change reaches the
  // provider while a tab is open.
  const AccessWindows* windows = WindowsOf(profile_dir_);
  const base::Time now = base::Time::Now();
  if (!windows || windows->IsOpen(now) ||
      IsExempt(navigation_handle()->GetURL())) {
    return PROCEED;
  }
  // A frame inside a page has no room for the page of the blocked hours; it
  // is only blocked.
  if (!navigation_handle()->IsInPrimaryMainFrame()) {
    return ThrottleCheckResult(BLOCK_REQUEST, net::ERR_BLOCKED_BY_CLIENT);
  }
  base::SequencedTaskRunner::GetCurrentDefault()->PostTask(
      FROM_HERE,
      base::BindOnce(&ShowBlocked,
                     navigation_handle()->GetWebContents()->GetWeakPtr(),
                     BlockedUrl(windows->NextOpening(now))));
  return CANCEL_AND_IGNORE;
}

// static
GURL NexusAccessWindowThrottle::BlockedUrl(base::Time next_opening) {
  GURL page(base::StrCat(
      {content::kChromeUIScheme, "://", kNexusAccessBlockedHost, "/"}));
  if (next_opening.is_null()) {
    return page;
  }
  return net::AppendQueryParameter(
      page, "next",
      base::NumberToString(
          next_opening.InMillisecondsSinceUnixEpoch()));
}

// static
bool NexusAccessWindowThrottle::IsExempt(const GURL& url) {
  if (url.IsAboutBlank() || url.SchemeIs(content::kChromeErrorScheme)) {
    return true;
  }
  if (!url.SchemeIs(content::kChromeUIScheme)) {
    return false;
  }
  const std::string_view host = url.host_piece();
  return host == kNexusAccessBlockedHost || host == kNexusNewTabHost ||
         host == kNexusSettingsHost || host == kNexusWelcomeHost;
}

}  // namespace nexus
