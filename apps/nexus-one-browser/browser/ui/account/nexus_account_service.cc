// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/account/nexus_account_service.h"

#include <utility>

#include "chrome/browser/browser_process.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/signin/identity_manager_factory.h"
#include "components/signin/public/identity_manager/identity_manager.h"
#include "content/public/browser/storage_partition.h"
#include "nexus/browser/account/axis_crypt_token_sealer.h"
#include "nexus/browser/ui/signin/nexus_signin.h"
#include "nexus/services/buildflags.h"
#include "nexus/services/service_endpoints.h"
#include "url/gurl.h"

namespace nexus {

namespace {
constexpr char kUserDataKey[] = "nexus.account_service";
}  // namespace

// static
NexusAccountService& NexusAccountService::Get(Profile* profile) {
  Profile* original = profile->GetOriginalProfile();
  auto* service =
      static_cast<NexusAccountService*>(original->GetUserData(kUserDataKey));
  if (!service) {
    auto created = std::make_unique<NexusAccountService>(*original);
    service = created.get();
    original->SetUserData(kUserDataKey, std::move(created));
  }
  return *service;
}

// static
std::string NexusAccountService::Issuer() {
  return GetServiceEndpoints().issuer;
}

NexusAccountService::NexusAccountService(Profile& profile) : profile_(profile) {
  NexusAccountCore::Params params;
  params.prefs = profile.GetPrefs();
  params.profile_path = profile.GetPath();
  params.url_loader_factory = profile.GetDefaultStoragePartition()
                                  ->GetURLLoaderFactoryForBrowserProcess();
  params.sealer =
      std::make_unique<OsCryptTokenSealer>(g_browser_process->os_crypt_async());
  params.delegate = this;
  params.endpoints = GetServiceEndpoints();
  params.client = kDesktopClient;
  params.browser_client_id = BUILDFLAG(NEXUS_BROWSER_CLIENT_ID);
  core_ = std::make_unique<NexusAccountCore>(std::move(params));
}

NexusAccountService::~NexusAccountService() = default;

GURL NexusAccountService::BeginSignIn() {
  return core_->BeginSignIn();
}

bool NexusAccountService::MaybeCompleteSignIn(const GURL& url) {
  return core_->MaybeCompleteSignIn(url);
}

void NexusAccountService::GetAccessToken(const std::string& resource,
                                         const std::string& rejected_token,
                                         TokenCallback callback) {
  core_->GetAccessToken(resource, rejected_token, std::move(callback));
}

void NexusAccountService::SignOut() {
  core_->SignOut();
}

void NexusAccountService::EnsureSyncConnected() {
  core_->EnsureSyncConnected();
}

base::CallbackListSubscription NexusAccountService::AddAccountChangedCallback(
    base::RepeatingClosure callback) {
  return core_->AddAccountChangedCallback(std::move(callback));
}

void NexusAccountService::RefreshProfilePolicy() {
  core_->RefreshProfilePolicy();
}

bool NexusAccountService::HasBrowserAccount() {
  return IdentityManagerFactory::GetForProfile(&profile_.get())
      ->HasPrimaryAccount(signin::ConsentLevel::kSignin);
}

void NexusAccountService::SignInBrowserAccount(const BrowserAccount& account) {
  SignInNexusAccount(&profile_.get(), {.account_id = account.account_id,
                                       .email = account.email,
                                       .refresh_token = account.refresh_token});
}

void NexusAccountService::SignOutBrowserAccount() {
  SignOutNexusAccount(&profile_.get());
}

}  // namespace nexus
