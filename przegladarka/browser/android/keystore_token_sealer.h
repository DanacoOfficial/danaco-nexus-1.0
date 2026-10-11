// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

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
