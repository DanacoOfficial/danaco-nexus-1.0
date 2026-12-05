// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/account/axis_crypt_token_sealer.h"

#include <utility>

#include "base/functional/bind.h"
#include "components/os_crypt/async/browser/os_crypt_async.h"
#include "components/os_crypt/async/common/encryptor.h"

namespace nexus {

OsCryptTokenSealer::OsCryptTokenSealer(os_crypt_async::OSCryptAsync* os_crypt) {
  os_crypt->GetInstance(base::BindOnce(&OsCryptTokenSealer::OnEncryptor,
                                       weak_factory_.GetWeakPtr()));
}

OsCryptTokenSealer::~OsCryptTokenSealer() = default;

void OsCryptTokenSealer::WhenReady(base::OnceClosure ready) {
  if (encryptor_) {
    std::move(ready).Run();
    return;
  }
  ready_ = std::move(ready);
}

bool OsCryptTokenSealer::IsReady() const {
  return !!encryptor_;
}

bool OsCryptTokenSealer::Seal(const std::string& plain, std::string* sealed) {
  return encryptor_ && encryptor_->EncryptString(plain, sealed);
}

bool OsCryptTokenSealer::Unseal(const std::string& sealed, std::string* plain) {
  return encryptor_ && encryptor_->DecryptString(sealed, plain);
}

void OsCryptTokenSealer::OnEncryptor(
    scoped_refptr<os_crypt_async::Encryptor> encryptor) {
  encryptor_ = std::move(encryptor);
  if (ready_) {
    std::move(ready_).Run();
  }
}

}  // namespace nexus
