// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

#include "nexus/browser/account/nexus_account_prefs.h"

#include <string>

#include "components/prefs/pref_registry_simple.h"

namespace nexus {

void RegisterAccountProfilePrefs(PrefRegistrySimple* registry) {
  for (const char* name :
       {kAccountRefreshTokenPref, kAccountSubPref, kAccountEmailPref,
        kAccountNamePref, kAccountDeviceIdPref, kAccountBrowserIdPref,
        kAccountBrowserEmailPref, kAccountBrowserSessionPref}) {
    registry->RegisterStringPref(name, std::string());
  }
}

}  // namespace nexus
