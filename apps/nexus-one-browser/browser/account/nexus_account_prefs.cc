// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl

#include "nexus/browser/account/nexus_account_prefs.h"

#include <string>

#include "components/prefs/pref_registry_simple.h"

namespace nexus {

void RegisterAccountProfilePrefs(PrefRegistrySimple* registry) {
  for (const char* name :
       {kAccountRefreshTokenPref, kAccountSubPref, kAccountEmailPref,
        kAccountNamePref, kAccountDeviceIdPref, kAccountBrowserSessionPref}) {
    registry->RegisterStringPref(name, std::string());
  }
}

}  // namespace nexus
