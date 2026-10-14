// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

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
