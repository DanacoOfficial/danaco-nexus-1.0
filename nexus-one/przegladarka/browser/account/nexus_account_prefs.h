// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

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
// Browser session of Nexus One Account on Android, where Chromium has no token
// service to hold it: the account the Nexus sign-in was traded for and its
// refresh token (sealed like the one above).
inline constexpr char kAccountBrowserIdPref[] = "nexus.account.browser_id";
inline constexpr char kAccountBrowserEmailPref[] =
    "nexus.account.browser_email";
inline constexpr char kAccountBrowserSessionPref[] =
    "nexus.account.browser_session";

void RegisterAccountProfilePrefs(PrefRegistrySimple* registry);

}  // namespace nexus

#endif  // NEXUS_BROWSER_ACCOUNT_NEXUS_ACCOUNT_PREFS_H_
