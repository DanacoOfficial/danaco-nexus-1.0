// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/nexus_account_bridge.h
// Responsibility:   Implements nexus_account_bridge.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

#ifndef NEXUS_BROWSER_ANDROID_NEXUS_ACCOUNT_BRIDGE_H_
#define NEXUS_BROWSER_ANDROID_NEXUS_ACCOUNT_BRIDGE_H_

#include <string>

class Profile;

namespace nexus {

// Calls from native code into NexusAccountBridge.java. The generated JNI header
// is included only by nexus_account_bridge.cc, which defines the JNI glue once
// (DEFINE_JNI); other files go through these functions.
void NotifyBrowserAccountReady(Profile* profile,
                               const std::string& account_id,
                               const std::string& email);
void NotifyBrowserAccountCleared(Profile* profile);
void NotifyAccountChanged(Profile* profile);
void NotifySignInCallback(Profile* profile);

}  // namespace nexus

#endif  // NEXUS_BROWSER_ANDROID_NEXUS_ACCOUNT_BRIDGE_H_

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
