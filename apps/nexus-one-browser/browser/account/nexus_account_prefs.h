// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/account/nexus_account_prefs.h
// Responsibility:   Implements nexus_account_prefs.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_ACCOUNT_NEXUS_ACCOUNT_PREFS_H_
#define NEXUS_BROWSER_ACCOUNT_NEXUS_ACCOUNT_PREFS_H_

class PrefRegistrySimple;

namespace nexus {

// Nexus account of the profile (ADR-0043). The refresh token is stored
// encrypted with the OS key (OSCrypt), base64.
inline constexpr char kAccountRefreshTokenPref[] =
    "nexus.account.refresh_token";
inline constexpr char kAccountSubPref[] = "nexus.account.sub";
inline constexpr char kAccountEmailPref[] = "nexus.account.email";
inline constexpr char kAccountNamePref[] = "nexus.account.name";
// Identifier of this browser installation as a Nexus device.
inline constexpr char kAccountDeviceIdPref[] = "nexus.account.device_id";
// Refresh token of the browser session of Nexus One Account on Android, where
// Chromium has no token service to hold it (sealed like the one above).
inline constexpr char kAccountBrowserSessionPref[] =
    "nexus.account.browser_session";

void RegisterAccountProfilePrefs(PrefRegistrySimple* registry);

}  // namespace nexus

#endif  // NEXUS_BROWSER_ACCOUNT_NEXUS_ACCOUNT_PREFS_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
