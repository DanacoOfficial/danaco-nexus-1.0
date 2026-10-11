// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

package org.chromium.chrome.browser.nexus;

import org.chromium.base.supplier.OneshotSupplier;
import org.chromium.build.annotations.NullMarked;
import org.chromium.chrome.browser.init.ActivityProfileProvider;
import org.chromium.chrome.browser.init.AsyncInitializationActivity;
import org.chromium.chrome.browser.profiles.ProfileProvider;

/**
 * Opens the Nexus sign-in. Chromium's own entry points to adding an account (the account picker,
 * the sync promos) start this activity; it brings the native code up, opens the sign-in page in a
 * Custom Tab and finishes.
 */
@NullMarked
public class NexusSignInActivity extends AsyncInitializationActivity {
    @Override
    protected void triggerLayoutInflation() {
        onInitialLayoutInflationComplete();
    }

    @Override
    protected OneshotSupplier<ProfileProvider> createProfileProvider() {
        return new ActivityProfileProvider(getLifecycleDispatcher());
    }

    @Override
    public boolean shouldStartGpuProcess() {
        return false;
    }

    @Override
    public void finishNativeInitialization() {
        super.finishNativeInitialization();
        NexusSignIn.start(this);
        finish();
    }
}
