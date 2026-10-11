// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_ACCOUNT_OS_CRYPT_TOKEN_SEALER_H_
#define NEXUS_BROWSER_ACCOUNT_OS_CRYPT_TOKEN_SEALER_H_

#include <string>

#include "base/functional/callback.h"
#include "base/memory/scoped_refptr.h"
#include "base/memory/weak_ptr.h"
#include "nexus/browser/account/token_sealer.h"

namespace os_crypt_async {
class Encryptor;
class OSCryptAsync;
}  // namespace os_crypt_async

namespace nexus {

// TokenSealer over the key of the operating system (DPAPI, Keychain, the
// freedesktop secret service) through OSCrypt.
class OsCryptTokenSealer : public TokenSealer {
 public:
  explicit OsCryptTokenSealer(os_crypt_async::OSCryptAsync* os_crypt);
  OsCryptTokenSealer(const OsCryptTokenSealer&) = delete;
  OsCryptTokenSealer& operator=(const OsCryptTokenSealer&) = delete;
  ~OsCryptTokenSealer() override;

  // TokenSealer:
  void WhenReady(base::OnceClosure ready) override;
  bool IsReady() const override;
  bool Seal(const std::string& plain, std::string* sealed) override;
  bool Unseal(const std::string& sealed, std::string* plain) override;

 private:
  void OnEncryptor(scoped_refptr<os_crypt_async::Encryptor> encryptor);

  scoped_refptr<os_crypt_async::Encryptor> encryptor_;
  base::OnceClosure ready_;
  base::WeakPtrFactory<OsCryptTokenSealer> weak_factory_{this};
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_ACCOUNT_OS_CRYPT_TOKEN_SEALER_H_
