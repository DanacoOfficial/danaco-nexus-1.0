// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/android/nexus_account_service_android.h"

#include <memory>
#include <utility>

#include "base/functional/bind.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/signin/identity_manager_factory.h"
#include "components/signin/public/identity_manager/identity_manager.h"
#include "content/public/browser/storage_partition.h"
#include "nexus/browser/android/keystore_token_sealer.h"
#include "nexus/browser/android/nexus_account_bridge.h"
#include "nexus/services/buildflags.h"
#include "nexus/services/service_endpoints.h"

namespace nexus {

namespace {
constexpr char kUserDataKey[] = "nexus.account_service_android";
}  // namespace

// static
NexusAccountServiceAndroid& NexusAccountServiceAndroid::Get(Profile* profile) {
  Profile* original = profile->GetOriginalProfile();
  auto* service = static_cast<NexusAccountServiceAndroid*>(
      original->GetUserData(kUserDataKey));
  if (!service) {
    auto created = std::make_unique<NexusAccountServiceAndroid>(*original);
    service = created.get();
    original->SetUserData(kUserDataKey, std::move(created));
  }
  return *service;
}

NexusAccountServiceAndroid::NexusAccountServiceAndroid(Profile& profile)
    : profile_(profile) {
  NexusAccountCore::Params params;
  params.prefs = profile.GetPrefs();
  params.profile_path = profile.GetPath();
  params.url_loader_factory = profile.GetDefaultStoragePartition()
                                  ->GetURLLoaderFactoryForBrowserProcess();
  params.sealer = std::make_unique<KeystoreTokenSealer>();
  params.delegate = this;
  params.endpoints = GetServiceEndpoints();
  params.client = kAndroidClient;
  params.browser_client_id = BUILDFLAG(NEXUS_BROWSER_CLIENT_ID);
  params.keep_browser_session = true;
  core_ = std::make_unique<NexusAccountCore>(std::move(params));
  account_changed_subscription_ = core_->AddAccountChangedCallback(
      base::BindRepeating(&NexusAccountServiceAndroid::OnAccountChanged,
                          base::Unretained(this)));
}

NexusAccountServiceAndroid::~NexusAccountServiceAndroid() = default;

bool NexusAccountServiceAndroid::HasBrowserAccount() {
  return IdentityManagerFactory::GetForProfile(&profile_.get())
      ->HasPrimaryAccount(signin::ConsentLevel::kSignin);
}

void NexusAccountServiceAndroid::SignInBrowserAccount(
    const BrowserAccount& account) {
  NotifyBrowserAccountReady(&profile_.get(), account.account_id, account.email);
}

void NexusAccountServiceAndroid::SignOutBrowserAccount() {
  NotifyBrowserAccountCleared(&profile_.get());
}

void NexusAccountServiceAndroid::OnAccountChanged() {
  NotifyAccountChanged(&profile_.get());
}

}  // namespace nexus
