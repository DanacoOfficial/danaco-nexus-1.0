// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/ui/signin/nexus_signin.h"

#include "base/logging.h"
#include "chrome/browser/profiles/profile.h"
#include "chrome/browser/signin/identity_manager_factory.h"
#include "chrome/browser/sync/sync_service_factory.h"
#include "components/signin/public/base/signin_metrics.h"
#include "components/signin/public/identity_manager/accounts_mutator.h"
#include "components/signin/public/identity_manager/identity_manager.h"
#include "components/signin/public/identity_manager/primary_account_mutator.h"
#include "components/sync/service/sync_service.h"
#include "components/sync/service/sync_user_settings.h"
#include "google_apis/gaia/gaia_id.h"

namespace nexus {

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

void SignOutNexusAccount(Profile* profile) {
  IdentityManagerFactory::GetForProfile(profile)
      ->GetPrimaryAccountMutator()
      ->ClearPrimaryAccount(
          signin_metrics::ProfileSignout::kUserClickedSignoutSettings);
}

}  // namespace nexus
