// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/account/nexus_account_service.h
// Responsibility:   Implements nexus_account_service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_UI_ACCOUNT_NEXUS_ACCOUNT_SERVICE_H_
#define NEXUS_BROWSER_UI_ACCOUNT_NEXUS_ACCOUNT_SERVICE_H_

#include <memory>
#include <string>

#include "base/callback_list.h"
#include "base/functional/callback.h"
#include "base/memory/raw_ref.h"
#include "base/supports_user_data.h"
#include "nexus/browser/account/nexus_account_core.h"

class GURL;
class Profile;

namespace nexus {

// The profile's Nexus account on the desktop (ADR-0043): a thin layer over
// NexusAccountCore (//nexus/browser/account) that hands the browser account
// to Chromium's identity stack and leaves the opening of the sign-in page to
// nexus_signin_navigation.h. Android has its own layer
// (//nexus/browser/android).
class NexusAccountService : public base::SupportsUserData::Data,
                            private NexusAccountCore::Delegate {
 public:
  using TokenCallback = NexusAccountCore::TokenCallback;

  // The service of `profile` (the original profile of an incognito one).
  static NexusAccountService& Get(Profile* profile);

  // Issuer of the Nexus OIDC provider (//nexus/services, --nexus-issuer).
  static std::string Issuer();

  explicit NexusAccountService(Profile& profile);
  NexusAccountService(const NexusAccountService&) = delete;
  NexusAccountService& operator=(const NexusAccountService&) = delete;
  ~NexusAccountService() override;

  bool IsSignedIn() const { return core_->IsSignedIn(); }
  std::string Email() const { return core_->Email(); }
  std::string Name() const { return core_->Name(); }

  // See NexusAccountCore. The sign-in page is opened in a tab.
  GURL BeginSignIn();
  bool MaybeCompleteSignIn(const GURL& url);
  void GetAccessToken(const std::string& resource,
                      const std::string& rejected_token,
                      TokenCallback callback);
  void SignOut();
  void EnsureSyncConnected();
  base::CallbackListSubscription AddAccountChangedCallback(
      base::RepeatingClosure callback);
  void RefreshProfilePolicy();

 private:
  // NexusAccountCore::Delegate:
  bool HasBrowserAccount() override;
  void SignInBrowserAccount(const BrowserAccount& account) override;
  void SignOutBrowserAccount() override;

  const raw_ref<Profile> profile_;
  std::unique_ptr<NexusAccountCore> core_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_ACCOUNT_NEXUS_ACCOUNT_SERVICE_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
