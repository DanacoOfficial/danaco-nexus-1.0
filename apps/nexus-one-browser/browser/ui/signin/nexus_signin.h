// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/ui/signin/nexus_signin.h
// Responsibility:   Implements nexus_signin.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
