// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/account/axis_crypt_token_sealer.h
// Responsibility:   Implements axis_crypt_token_sealer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
