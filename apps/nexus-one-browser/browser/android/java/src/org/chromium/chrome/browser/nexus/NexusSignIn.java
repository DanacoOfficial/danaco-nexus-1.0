// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusSignIn.java
// Responsibility:   Implements NexusSignIn.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.widget.Toast;

import androidx.browser.customtabs.CustomTabsIntent;

import org.chromium.base.ApplicationStatus;
import org.chromium.base.Log;
import org.chromium.base.ThreadUtils;
import org.chromium.build.annotations.NullMarked;
import org.chromium.chrome.browser.profiles.Profile;
import org.chromium.chrome.browser.signin.services.IdentityServicesProvider;
import org.chromium.chrome.browser.signin.services.SigninManager;
import org.chromium.components.signin.AccountManagerFacadeProvider;
import org.chromium.components.signin.AccountUtils;
import org.chromium.components.signin.base.AccountInfo;
import org.chromium.components.signin.metrics.SigninAccessPoint;
import org.chromium.components.signin.metrics.SignoutReason;

/**
 * Signs the profile in to the Nexus account (ADR-0043, ADR-0051): the authorize page of Nexus Home
 * opens in a Custom Tab of this browser, the callback of the "nexus-one-android" client is
 * recognised by the navigation throttle (nexus_signin_throttle.cc) and completed by the native
 * account (nexus_account_core.h). Chromium's own account is then the Nexus One Account session
 * that Nexus trades for the sign-in, announced through {@link #onBrowserAccountReady}.
 */
@NullMarked
public final class NexusSignIn {
    private static final String TAG = "NexusSignIn";
    private static final String CUSTOM_TAB_ACTIVITY_NAME = "CustomTabActivity";

    private NexusSignIn() {}

    /** Opens the Nexus sign-in page in a Custom Tab of this browser. */
    public static void start(Context context) {
        String url = NexusAccountBridge.beginSignIn(NexusAccountBridge.profile());
        CustomTabsIntent customTab = new CustomTabsIntent.Builder().setShowTitle(true).build();
        // The page must open in this browser: its throttle completes the sign-in.
        customTab.intent.setPackage(context.getPackageName());
        if (!(context instanceof Activity)) {
            customTab.intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        }
        customTab.launchUrl(context, Uri.parse(url));
    }

    /**
     * Native signed the Nexus account in and traded it for a browser session: Chromium gets the
     * account from {@link NexusAccountManagerDelegate} and signs it in.
     */
    static void onBrowserAccountReady(Profile profile, String accountId, String email) {
        ThreadUtils.assertOnUiThread();
        NexusAccountManagerDelegate.storeAccount(accountId, email);
        NexusAccountManagerDelegate.notifyAccountsChanged();
        AccountManagerFacadeProvider.getInstance().getAccounts().then(accounts -> {
            AccountInfo account = AccountUtils.findAccountByEmail(accounts, email);
            SigninManager manager = IdentityServicesProvider.get().getSigninManager(profile);
            if (account == null || manager == null || !manager.isSigninAllowed()) {
                Log.w(TAG, "Chromium did not take the Nexus account");
                return;
            }
            manager.signin(account, SigninAccessPoint.SETTINGS, new SigninManager.SignInCallback() {
                @Override
                public void onSignInAborted() {
                    Log.w(TAG, "Signing in to Chromium was aborted");
                }
            });
        });
    }

    /** The Nexus account signed out: Chromium signs out with it. */
    static void onBrowserAccountCleared(Profile profile) {
        ThreadUtils.assertOnUiThread();
        NexusAccountManagerDelegate.clearAccount();
        NexusAccountManagerDelegate.notifyAccountsChanged();
        SigninManager manager = IdentityServicesProvider.get().getSigninManager(profile);
        if (manager != null && manager.isSignOutAllowed()) {
            manager.signOut(SignoutReason.ACCOUNT_REMOVED_FROM_DEVICE);
        }
    }

    /** The callback of the sign-in reached the browser: the Custom Tab has nothing to show. */
    static void onCallbackReached() {
        ThreadUtils.assertOnUiThread();
        for (Activity activity : ApplicationStatus.getRunningActivities()) {
            if (activity.getClass().getSimpleName().equals(CUSTOM_TAB_ACTIVITY_NAME)) {
                activity.finish();
            }
        }
    }

    /** Tells the user that a screen needs the Nexus account and opens the sign-in. */
    static void requestSignIn(Activity activity, int messageId) {
        Toast.makeText(activity, messageId, Toast.LENGTH_LONG).show();
        start(activity);
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
