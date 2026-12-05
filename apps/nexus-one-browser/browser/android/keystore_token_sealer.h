// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/keystore_token_sealer.h
// Responsibility:   Implements keystore_token_sealer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_ANDROID_KEYSTORE_TOKEN_SEALER_H_
#define NEXUS_BROWSER_ANDROID_KEYSTORE_TOKEN_SEALER_H_

#include <string>

#include "base/functional/callback.h"
#include "nexus/browser/account/token_sealer.h"

namespace nexus {

// TokenSealer over a key of the Android Keystore (NexusKeystore.java). OSCrypt
// has no key provider on Android; the Keystore key never leaves the device's
// secure hardware or the system process.
class KeystoreTokenSealer : public TokenSealer {
 public:
  KeystoreTokenSealer();
  KeystoreTokenSealer(const KeystoreTokenSealer&) = delete;
  KeystoreTokenSealer& operator=(const KeystoreTokenSealer&) = delete;
  ~KeystoreTokenSealer() override;

  // TokenSealer:
  void WhenReady(base::OnceClosure ready) override;
  bool IsReady() const override;
  bool Seal(const std::string& plain, std::string* sealed) override;
  bool Unseal(const std::string& sealed, std::string* plain) override;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_ANDROID_KEYSTORE_TOKEN_SEALER_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
