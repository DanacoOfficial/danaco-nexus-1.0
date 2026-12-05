// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/account/token_sealer.h
// Responsibility:   Implements token_sealer.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_ACCOUNT_TOKEN_SEALER_H_
#define NEXUS_BROWSER_ACCOUNT_TOKEN_SEALER_H_

#include <string>

#include "base/functional/callback.h"

namespace nexus {

// Protects the refresh tokens of the Nexus account at rest with a key the
// platform keeps outside the profile: OSCrypt on the desktop, the Android
// Keystore on Android (OSCrypt has no key provider there).
class TokenSealer {
 public:
  virtual ~TokenSealer() = default;

  // Runs `ready` once sealing works, at once when it already does. The key of
  // some platforms arrives asynchronously.
  virtual void WhenReady(base::OnceClosure ready) = 0;

  virtual bool IsReady() const = 0;

  // False when the platform refuses; `sealed` is then untouched.
  virtual bool Seal(const std::string& plain, std::string* sealed) = 0;
  virtual bool Unseal(const std::string& sealed, std::string* plain) = 0;
};

}  // namespace nexus

#endif  // NEXUS_BROWSER_ACCOUNT_TOKEN_SEALER_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
