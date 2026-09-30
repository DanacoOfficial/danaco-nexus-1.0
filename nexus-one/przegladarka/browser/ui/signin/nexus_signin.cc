// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/ui/signin/nexus_signin.h"

#include <utility>

#include "base/logging.h"
#include "base/strings/strcat.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/signin/identity_manager_factory.h"
#include "chrome/browser/sync/sync_service_factory.h"
#include "chrome/browser/ui/browser_window/public/browser_window_interface.h"
#include "chrome/browser/ui/navigator/browser_navigator.h"
#include "chrome/browser/ui/navigator/browser_navigator_params.h"
#include "components/signin/public/base/signin_metrics.h"
#include "components/signin/public/identity_manager/accounts_mutator.h"
#include "components/signin/public/identity_manager/identity_manager.h"
#include "components/signin/public/identity_manager/primary_account_mutator.h"
#include "components/sync/service/sync_service.h"
#include "components/sync/service/sync_user_settings.h"
#include "content/public/browser/navigation_handle.h"
#include "content/public/browser/storage_partition.h"
#include "content/public/browser/web_contents.h"
#include "google_apis/gaia/gaia_id.h"
#include "net/traffic_annotation/network_traffic_annotation.h"
#include "nexus/services/buildflags.h"
#include "nexus/services/service_endpoints.h"
#include "services/network/public/cpp/resource_request.h"
#include "services/network/public/cpp/shared_url_loader_factory.h"
#include "services/network/public/cpp/simple_url_loader.h"

namespace nexus {

namespace {

constexpr size_t kMaxResponseBytes = 64 * 1024;

constexpr net::NetworkTrafficAnnotationTag kTrafficAnnotation =
    net::DefineNetworkTrafficAnnotation("nexus_signin", R"(
      semantics {
        sender: "Nexus One sign-in"
        description:
          "Finishes signing in to a Nexus account in the browser: exchanges "
          "the authorization code for tokens and reads the account's e-mail."
        trigger: "The user signs in to a Nexus account from the browser."
        data: "Authorization code, PKCE verifier and access token."
        destination: OTHER
        destination_other: "Nexus Account of the deployment."
        internal { contacts { email: "support@danaco-core.pl" } }
        user_data { type: ACCESS_TOKEN }
        last_reviewed: "2026-09-30"
      }
      policy {
        cookies_allowed: NO
        setting: "Users start this by signing in; nothing is sent otherwise."
        policy_exception_justification: "Not implemented."
      })");

}  // namespace

void StartNexusSignin(BrowserWindowInterface* browser) {
  const ServiceEndpoints endpoints = GetServiceEndpoints();
  const GURL account_origin(endpoints.account_origin);
  SigninRequest request = SigninRequest::Create();
  NavigateParams params(
      browser,
      AuthorizeUrl(GURL(endpoints.portal_origin), account_origin,
                   BUILDFLAG(NEXUS_BROWSER_CLIENT_ID), request),
      ui::PAGE_TRANSITION_AUTO_TOPLEVEL);
  params.disposition = WindowOpenDisposition::NEW_FOREGROUND_TAB;
  base::WeakPtr<content::NavigationHandle> navigation = Navigate(&params);
  if (navigation) {
    NexusSigninTabHelper::CreateForWebContents(
        navigation->GetWebContents(), std::move(request), account_origin);
  }
}

void SignInNexusAccount(Profile* profile, const SignedInAccount& account) {
  signin::IdentityManager* identity =
      IdentityManagerFactory::GetForProfile(profile);
  const signin_metrics::AccessPoint access_point =
      signin_metrics::AccessPoint::kSettings;
  // The Nexus account id is the Gaia id of the identity stack (ADR-0019).
  const CoreAccountId account_id =
      identity->GetAccountsMutator()->AddOrUpdateAccount(
          GaiaId(account.account_id), account.email, account.refresh_token,
          /*is_under_advanced_protection=*/false, access_point,
          signin_metrics::SourceForRefreshTokenOperation::kUnknown);
  const signin::PrimaryAccountMutator::PrimaryAccountError error =
      identity->GetPrimaryAccountMutator()->SetPrimaryAccount(
          account_id, signin::ConsentLevel::kSync, access_point);
  if (error != signin::PrimaryAccountMutator::PrimaryAccountError::kNoError) {
    // Policy or a disabled Sync can refuse the account; the refresh token
    // stays so a later attempt does not need a new authorization.
    LOG(ERROR) << "Nexus sign-in: primary account refused, error "
               << static_cast<int>(error);
    return;
  }
  if (syncer::SyncService* sync = SyncServiceFactory::GetForProfile(profile)) {
    sync->GetUserSettings()->SetInitialSyncFeatureSetupComplete();
  }
}

NexusSigninTabHelper::NexusSigninTabHelper(content::WebContents* contents,
                                           SigninRequest request,
                                           GURL account_origin)
    : content::WebContentsObserver(contents),
      content::WebContentsUserData<NexusSigninTabHelper>(*contents),
      request_(std::move(request)),
      account_origin_(std::move(account_origin)),
      redirect_url_(RedirectUrl(account_origin_)) {}

NexusSigninTabHelper::~NexusSigninTabHelper() = default;

void NexusSigninTabHelper::DidStartNavigation(
    content::NavigationHandle* navigation) {
  if (navigation->IsInPrimaryMainFrame()) {
    MaybeFinish(navigation->GetURL());
  }
}

void NexusSigninTabHelper::DidRedirectNavigation(
    content::NavigationHandle* navigation) {
  if (navigation->IsInPrimaryMainFrame()) {
    MaybeFinish(navigation->GetURL());
  }
}

void NexusSigninTabHelper::MaybeFinish(const GURL& url) {
  if (finishing_) {
    return;
  }
  std::optional<std::string> code =
      CodeFromRedirect(url, redirect_url_, request_);
  if (!code) {
    return;
  }
  finishing_ = true;
  Fetch(account_origin_.Resolve("/oauth2/v4/token"),
        TokenRequestBody(BUILDFLAG(NEXUS_BROWSER_CLIENT_ID), *code, request_,
                         redirect_url_),
        std::nullopt,
        base::BindOnce(&NexusSigninTabHelper::OnToken,
                       weak_factory_.GetWeakPtr()));
}

void NexusSigninTabHelper::Fetch(
    const GURL& url,
    std::optional<std::string> form_body,
    std::optional<std::string> bearer,
    base::OnceCallback<void(std::optional<std::string>)> callback) {
  auto resource = std::make_unique<network::ResourceRequest>();
  resource->url = url;
  resource->method = form_body ? "POST" : "GET";
  resource->credentials_mode = network::mojom::CredentialsMode::kOmit;
  if (bearer) {
    resource->headers.SetHeader("Authorization",
                                base::StrCat({"Bearer ", *bearer}));
  }
  loader_ =
      network::SimpleURLLoader::Create(std::move(resource), kTrafficAnnotation);
  if (form_body) {
    loader_->AttachStringForUpload(*form_body,
                                   "application/x-www-form-urlencoded");
  }
  Profile* profile =
      Profile::FromBrowserContext(web_contents()->GetBrowserContext());
  loader_->DownloadToString(profile->GetDefaultStoragePartition()
                                ->GetURLLoaderFactoryForBrowserProcess()
                                .get(),
                            std::move(callback), kMaxResponseBytes);
}

void NexusSigninTabHelper::OnToken(std::optional<std::string> body) {
  std::optional<TokenResponse> token =
      body ? ParseTokenResponse(*body) : std::nullopt;
  if (!token) {
    finishing_ = false;
    return;
  }
  Fetch(account_origin_.Resolve("/oauth2/v1/userinfo"), std::nullopt,
        token->access_token,
        base::BindOnce(&NexusSigninTabHelper::OnUserInfo,
                       weak_factory_.GetWeakPtr(), token->refresh_token));
}

void NexusSigninTabHelper::OnUserInfo(std::string refresh_token,
                                      std::optional<std::string> body) {
  std::optional<SignedInAccount> account =
      body ? ParseUserInfo(*body, std::move(refresh_token)) : std::nullopt;
  if (!account) {
    finishing_ = false;
    return;
  }
  SignInNexusAccount(
      Profile::FromBrowserContext(web_contents()->GetBrowserContext()),
      *account);
  // The tab stays on Account's "signed in" page; the helper is done.
  web_contents()->RemoveUserData(UserDataKey());
}

WEB_CONTENTS_USER_DATA_KEY_IMPL(NexusSigninTabHelper);

}  // namespace nexus
