// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/nexus_account_service_android.h
// Responsibility:   Implements nexus_account_service_android.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_ANDROID_NEXUS_ACCOUNT_SERVICE_ANDROID_H_
#define NEXUS_BROWSER_ANDROID_NEXUS_ACCOUNT_SERVICE_ANDROID_H_

#include <memory>

#include "base/callback_list.h"
#include "base/memory/raw_ref.h"
#include "base/supports_user_data.h"
#include "nexus/browser/account/nexus_account_core.h"

class Profile;

namespace nexus {

// The profile's Nexus account on Android (docs/android-plan.md, stage B): a
// NexusAccountCore with the Android OIDC client ("nexus-one-android"), tokens
// sealed by the Android Keystore and the browser session kept for the account
// manager of Chromium's identity stack (NexusAccountManagerDelegate.java).
// Signing Chromium in and out is done in Java, where the sign-in manager lives.
class NexusAccountServiceAndroid : public base::SupportsUserData::Data,
                                   private NexusAccountCore::Delegate {
 public:
  // The service of `profile` (the original profile of an incognito one).
  static NexusAccountServiceAndroid& Get(Profile* profile);

  explicit NexusAccountServiceAndroid(Profile& profile);
  NexusAccountServiceAndroid(const NexusAccountServiceAndroid&) = delete;
  NexusAccountServiceAndroid& operator=(const NexusAccountServiceAndroid&) =
      delete;
  ~NexusAccountServiceAndroid() override;

  NexusAccountCore& core() { return *core_; }

 private:
  // NexusAccountCore::Delegate:
  bool HasBrowserAccount() override;
  void SignInBrowserAccount(const BrowserAccount& account) override;
  void SignOutBrowserAccount() override;

  void OnAccountChanged();

  const raw_ref<Profile> profile_;
  std::unique_ptr<NexusAccountCore> core_;
  base::CallbackListSubscription account_changed_subscription_;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_ANDROID_NEXUS_ACCOUNT_SERVICE_ANDROID_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
