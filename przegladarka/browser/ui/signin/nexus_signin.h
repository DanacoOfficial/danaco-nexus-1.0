// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#ifndef NEXUS_BROWSER_UI_SIGNIN_NEXUS_SIGNIN_H_
#define NEXUS_BROWSER_UI_SIGNIN_NEXUS_SIGNIN_H_

#include <string>

class Profile;

namespace nexus {

// The browser account of Nexus One Account, the identity stack Chromium Sync
// uses (ADR-0019, ADR-0045).
struct SignedInAccount {
  // Gaia id of the identity stack: the Nexus One account id.
  std::string account_id;
  std::string email;
  std::string refresh_token;
};

// Makes `account` the primary account of `profile` with Sync turned on.
void SignInNexusAccount(Profile* profile, const SignedInAccount& account);

// Removes the primary account and every account of `profile`.
void SignOutNexusAccount(Profile* profile);

}  // namespace nexus

#endif  // NEXUS_BROWSER_UI_SIGNIN_NEXUS_SIGNIN_H_
