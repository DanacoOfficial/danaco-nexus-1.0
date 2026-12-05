// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/account/nexus_signin_navigation.h"

#include <memory>
#include <string>

#include "base/functional/bind.h"
#include "base/strings/strcat.h"
#include "base/task/sequenced_task_runner.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/ui/browser_window/public/browser_window_interface.h"
#include "chrome/browser/ui/navigator/browser_navigator.h"
#include "chrome/browser/ui/navigator/browser_navigator_params.h"
#include "content/public/browser/navigation_controller.h"
#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/navigation_throttle_registry.h"
#include "content/public/browser/web_contents.h"
#include "nexus/browser/ui/account/nexus_account_service.h"
#include "nexus/services/service_endpoints.h"

namespace nexus {

void StartNexusSignIn(BrowserWindowInterface* browser) {
  NavigateParams params(
      browser, NexusAccountService::Get(browser->GetProfile()).BeginSignIn(),
      ui::PAGE_TRANSITION_AUTO_TOPLEVEL);
  params.disposition = WindowOpenDisposition::NEW_FOREGROUND_TAB;
  Navigate(&params);
}

void StartNexusSignInIn(content::WebContents& contents) {
  contents.GetController().LoadURL(
      NexusAccountService::Get(
          Profile::FromBrowserContext(contents.GetBrowserContext()))
          .BeginSignIn(),
      content::Referrer(), ui::PAGE_TRANSITION_AUTO_TOPLEVEL, std::string());
}

// static
void NexusSignInThrottle::MaybeAdd(
    content::NavigationThrottleRegistry& registry) {
  if (registry.GetNavigationHandle().IsInPrimaryMainFrame()) {
    registry.AddThrottle(std::make_unique<NexusSignInThrottle>(registry));
  }
}

NexusSignInThrottle::NexusSignInThrottle(
    content::NavigationThrottleRegistry& registry)
    : content::NavigationThrottle(registry) {}

NexusSignInThrottle::~NexusSignInThrottle() = default;

content::NavigationThrottle::ThrottleCheckResult
NexusSignInThrottle::WillStartRequest() {
  return Check();
}

content::NavigationThrottle::ThrottleCheckResult
NexusSignInThrottle::WillRedirectRequest() {
  return Check();
}

const char* NexusSignInThrottle::GetNameForLogging() {
  return "NexusSignInThrottle";
}

content::NavigationThrottle::ThrottleCheckResult NexusSignInThrottle::Check() {
  content::WebContents* contents = navigation_handle()->GetWebContents();
  Profile* profile = Profile::FromBrowserContext(contents->GetBrowserContext());
  // Chromium's own sign-in entry points (avatar menu, "Turn on sync") open
  // Nexus One Account's authorize page, which has no sign-in of its own: the
  // account is the Nexus account (ADR-0045).
  const std::string add_account =
      base::StrCat({GetServiceEndpoints().account_origin, "/oauth2/authorize"});
  if (navigation_handle()->GetURL().spec().starts_with(add_account)) {
    base::SequencedTaskRunner::GetCurrentDefault()->PostTask(
        FROM_HERE, base::BindOnce(
                       [](base::WeakPtr<content::WebContents> contents) {
                         if (contents) {
                           StartNexusSignInIn(*contents);
                         }
                       },
                       contents->GetWeakPtr()));
    return CANCEL_AND_IGNORE;
  }
  // The Nexus page "signed in" still loads; the code is single-use and
  // already exchanged by the browser.
  NexusAccountService::Get(profile).MaybeCompleteSignIn(
      navigation_handle()->GetURL());
  return PROCEED;
}

}  // namespace nexus
