// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusAccountManagerDelegate.java
// Responsibility:   Implements NexusAccountManagerDelegate.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import android.accounts.Account;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Bundle;

import org.chromium.base.Callback;
import org.chromium.base.ContextUtils;
import org.chromium.base.ObserverList;
import org.chromium.base.ThreadUtils;
import org.chromium.build.annotations.NullMarked;
import org.chromium.build.annotations.Nullable;
import org.chromium.build.annotations.ServiceImpl;
import org.chromium.components.signin.AccessTokenData;
import org.chromium.components.signin.AccountManagerDelegate;
import org.chromium.components.signin.AccountUtils;
import org.chromium.components.signin.AccountsChangeObserver;
import org.chromium.components.signin.AuthException;
import org.chromium.google_apis.gaia.GaiaId;

import java.io.IOException;

/**
 * The accounts of Chromium's identity stack on Android. The system account manager lists Google
 * accounts, which Nexus One does not use (ADR-0010); this delegate lists the one account of the
 * Nexus One Account session the Nexus sign-in was traded for (NexusAccountCore keeps its refresh
 * token) and hands out access tokens from that session. Chromium's Sync and account services read
 * their tokens here.
 */
@NullMarked
@ServiceImpl(AccountManagerDelegate.class)
public class NexusAccountManagerDelegate implements AccountManagerDelegate {
    private static final String PREFERENCES = "nexus_account";
    private static final String KEY_ACCOUNT_ID = "account_id";
    private static final String KEY_EMAIL = "email";
    private static final String SIGN_IN_ACTIVITY =
            "org.chromium.chrome.browser.nexus.NexusSignInActivity";

    // Tokens of the browser session are short-lived (15 minutes) and not cached here; the
    // identity stack asks again a little before this time.
    private static final long TOKEN_LIFETIME_SECONDS = 5 * 60;

    private static final ObserverList<AccountsChangeObserver> sObservers = new ObserverList<>();

    private static SharedPreferences preferences() {
        return ContextUtils.getApplicationContext().getSharedPreferences(
                PREFERENCES, Context.MODE_PRIVATE);
    }

    static void storeAccount(String accountId, String email) {
        preferences()
                .edit()
                .putString(KEY_ACCOUNT_ID, accountId)
                .putString(KEY_EMAIL, email)
                .apply();
    }

    static void clearAccount() {
        preferences().edit().clear().apply();
    }

    private static @Nullable String storedEmail() {
        return preferences().getString(KEY_EMAIL, null);
    }

    /** Tells the identity stack that the account list changed; on the UI thread. */
    static void notifyAccountsChanged() {
        ThreadUtils.assertOnUiThread();
        for (AccountsChangeObserver observer : sObservers) {
            observer.onAccountsChanged();
        }
    }

    @Override
    public void attachAccountsChangeObserver(AccountsChangeObserver observer) {
        sObservers.addObserver(observer);
    }

    @Override
    public Account[] getAccountsSynchronous() {
        String email = storedEmail();
        return email == null || email.isEmpty()
                ? new Account[0]
                : new Account[] {AccountUtils.createAccountFromEmail(email)};
    }

    @Override
    public AccessTokenData getAccessToken(Account account, String authTokenScope)
            throws AuthException {
        if (!account.name.equals(storedEmail())) {
            throw new AuthException(
                    AuthException.NONTRANSIENT, new IOException("Unknown Nexus account"));
        }
        // Whatever the scope (Sync, user info), Nexus One Account answers with its own token.
        String token = NexusAccountBridge.browserTokenBlocking(authTokenScope);
        if (token == null) {
            // A revoked session has signed the account out in native code; any other failure
            // is a connection problem the identity stack retries.
            throw new AuthException(
                    storedEmail() == null ? AuthException.NONTRANSIENT : AuthException.TRANSIENT,
                    new IOException("Nexus One Account gave no token"));
        }
        return new AccessTokenData(
                token, System.currentTimeMillis() / 1000 + TOKEN_LIFETIME_SECONDS);
    }

    @Override
    public void invalidateAccessToken(String authToken) {}

    @Override
    public int hasCapability(@Nullable Account account, String capability) {
        // Nexus One Account has no account capabilities; Chromium uses its defaults.
        return CapabilityResponse.EXCEPTION;
    }

    @Override
    public void createAddAccountIntent(
            @Nullable String prefilledEmail, Callback<@Nullable Intent> callback) {
        Context context = ContextUtils.getApplicationContext();
        // The activity is in screens_java, which depends on this library: addressed by name.
        Intent intent = new Intent().setClassName(context, SIGN_IN_ACTIVITY);
        callback.onResult(intent);
    }

    @Override
    public void updateCredentials(
            Account account, Activity activity, @Nullable Callback<Boolean> callback) {
        NexusSignIn.start(activity);
        if (callback != null) {
            // The new sign-in is a Custom Tab away; the credentials are not updated yet.
            callback.onResult(false);
        }
    }

    @Override
    public @Nullable GaiaId getAccountGaiaId(String accountEmail) {
        SharedPreferences preferences = preferences();
        String accountId = preferences.getString(KEY_ACCOUNT_ID, null);
        if (accountId == null || !accountEmail.equals(preferences.getString(KEY_EMAIL, null))) {
            return null;
        }
        return new GaiaId(accountId);
    }

    @Override
    public void confirmCredentials(
            Account account, @Nullable Activity activity, Callback<@Nullable Bundle> callback) {
        // The session has no password to confirm.
        callback.onResult(null);
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
