// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusAccountBridge.java
// Responsibility:   Implements NexusAccountBridge.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import org.jni_zero.CalledByNative;
import org.jni_zero.JNINamespace;
import org.jni_zero.JniType;
import org.jni_zero.NativeMethods;

import org.chromium.base.Callback;
import org.chromium.base.ContextUtils;
import org.chromium.base.ObserverList;
import org.chromium.base.ThreadUtils;
import org.chromium.build.annotations.NullMarked;
import org.chromium.build.annotations.Nullable;
import org.chromium.chrome.browser.profiles.Profile;
import org.chromium.chrome.browser.profiles.ProfileManager;

import java.util.concurrent.CountDownLatch;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Java side of the profile's Nexus account (nexus/browser/android/nexus_account_bridge.cc). The
 * account itself lives in native code (nexus/browser/account/nexus_account_core.h); this class
 * forwards calls to it and tells Java observers about changes.
 */
@NullMarked
@JNINamespace("nexus")
public final class NexusAccountBridge {
    /** Receives a notification after every sign-in and sign-out of the Nexus account. */
    public interface Observer {
        void onAccountChanged();
    }

    /** Resource (audience) of the access token for the Nexus API. */
    public static final String API_RESOURCE = "nexus-api";

    private static final long BLOCKING_TIMEOUT_SECONDS = 30;
    private static final ObserverList<Observer> sObservers = new ObserverList<>();

    private NexusAccountBridge() {}

    public static void addObserver(Observer observer) {
        sObservers.addObserver(observer);
    }

    public static void removeObserver(Observer observer) {
        sObservers.removeObserver(observer);
    }

    /** Profile whose Nexus account the Android screens use. */
    public static Profile profile() {
        return ProfileManager.getLastUsedRegularProfile().getOriginalProfile();
    }

    /** Starts a sign-in and returns the authorize page the Custom Tab opens. */
    public static String beginSignIn(Profile profile) {
        return NexusAccountBridgeJni.get().beginSignIn(profile);
    }

    /** Completes the pending sign-in when {@code url} is its callback. */
    public static boolean completeSignIn(Profile profile, String url) {
        return NexusAccountBridgeJni.get().completeSignIn(profile, url);
    }

    public static boolean isSignedIn(Profile profile) {
        return NexusAccountBridgeJni.get().isSignedIn(profile);
    }

    public static String email(Profile profile) {
        return NexusAccountBridgeJni.get().email(profile);
    }

    public static void signOut(Profile profile) {
        NexusAccountBridgeJni.get().signOut(profile);
    }

    /** Origin of the Nexus API of the assistant (conversations, runs). */
    public static String assistantApi() {
        return NexusAccountBridgeJni.get().assistantApi();
    }

    /** Origin of the Nexus API of the files. */
    public static String cloudApi() {
        return NexusAccountBridgeJni.get().cloudApi();
    }

    /**
     * Access token of the Nexus API, fetched on a worker thread; null without an account or when
     * Nexus refuses. A non-empty {@code rejectedToken} was refused by the API and is replaced.
     */
    public static @Nullable String apiTokenBlocking(String rejectedToken) {
        return waitForToken((profile, callback)
                                    -> NexusAccountBridgeJni.get().getAccessToken(
                                            profile, API_RESOURCE, rejectedToken, callback));
    }

    /**
     * Access token of the browser session for the OAuth {@code scope} of a Chromium consumer
     * (Sync, user info), fetched on a worker thread; null when Nexus refuses it.
     */
    public static @Nullable String browserTokenBlocking(String scope) {
        return waitForToken((profile, callback)
                                    -> NexusAccountBridgeJni.get().getBrowserAccessToken(
                                            profile, scope, callback));
    }

    private interface TokenRequest {
        void start(Profile profile, Callback<String> callback);
    }

    private static @Nullable String waitForToken(TokenRequest request) {
        ThreadUtils.assertOnBackgroundThread();
        CountDownLatch answered = new CountDownLatch(1);
        AtomicReference<String> token = new AtomicReference<>("");
        ThreadUtils.postOnUiThread(() -> request.start(profile(), result -> {
            token.set(result);
            answered.countDown();
        }));
        try {
            if (!answered.await(BLOCKING_TIMEOUT_SECONDS, TimeUnit.SECONDS)) {
                return null;
            }
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            return null;
        }
        String value = token.get();
        return value.isEmpty() ? null : value;
    }

    /** Asks the account to bring its Chromium session up when it is missing. */
    public static void ensureSyncConnected(Profile profile) {
        NexusAccountBridgeJni.get().ensureSyncConnected(profile);
    }

    @CalledByNative
    private static void onBrowserAccountReady(@JniType("Profile*") Profile profile,
            @JniType("std::string") String accountId, @JniType("std::string") String email) {
        NexusSignIn.onBrowserAccountReady(profile, accountId, email);
    }

    @CalledByNative
    private static void onBrowserAccountCleared(@JniType("Profile*") Profile profile) {
        NexusSignIn.onBrowserAccountCleared(profile);
    }

    @CalledByNative
    private static void onAccountChanged(@JniType("Profile*") Profile profile) {
        NexusShortcuts.update(ContextUtils.getApplicationContext(),
                NexusAccountBridgeJni.get().isSignedIn(profile));
        for (Observer observer : sObservers) {
            observer.onAccountChanged();
        }
    }

    @CalledByNative
    private static void onSignInCallback(@JniType("Profile*") Profile profile) {
        NexusSignIn.onCallbackReached();
    }

    @NativeMethods
    interface Natives {
        @JniType("std::string")
        String beginSignIn(@JniType("Profile*") Profile profile);

        boolean completeSignIn(
                @JniType("Profile*") Profile profile, @JniType("std::string") String url);

        boolean isSignedIn(@JniType("Profile*") Profile profile);

        @JniType("std::string")
        String email(@JniType("Profile*") Profile profile);

        void signOut(@JniType("Profile*") Profile profile);

        void ensureSyncConnected(@JniType("Profile*") Profile profile);

        @JniType("std::string")
        String assistantApi();

        @JniType("std::string")
        String cloudApi();

        void getAccessToken(@JniType("Profile*") Profile profile,
                @JniType("std::string") String resource,
                @JniType("std::string") String rejectedToken,
                @JniType("base::OnceCallback<void(std::string)>") Callback<String> callback);

        void getBrowserAccessToken(@JniType("Profile*") Profile profile,
                @JniType("std::string") String scope,
                @JniType("base::OnceCallback<void(std::string)>") Callback<String> callback);
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
