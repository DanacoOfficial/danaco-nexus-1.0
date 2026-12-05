// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusScreenActivity.java
// Responsibility:   Implements NexusScreenActivity.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import android.content.res.Resources;
import android.util.TypedValue;
import android.view.View;
import android.view.ViewGroup;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import org.chromium.base.supplier.OneshotSupplier;
import org.chromium.base.task.PostTask;
import org.chromium.base.task.TaskTraits;
import org.chromium.build.annotations.NullMarked;
import org.chromium.chrome.browser.init.ActivityProfileProvider;
import org.chromium.chrome.browser.init.AsyncInitializationActivity;
import org.chromium.chrome.browser.nexus.NexusApiClient.ApiException;
import org.chromium.chrome.browser.profiles.ProfileProvider;

import java.io.IOException;

/**
 * Base of the Android screens of the Nexus apps (assistant, files). Android has no side panel, so
 * these screens are activities of the browser app: they start the browser's native code like any
 * other of its activities, then work on the Nexus account of the profile.
 */
@NullMarked
abstract class NexusScreenActivity extends AsyncInitializationActivity {
    /** Builds the views of the screen; native code is not ready yet. */
    protected abstract View createContent();

    /** Native code is ready and the profile has a Nexus account. */
    protected abstract void onAccountReady();

    @Override
    protected void triggerLayoutInflation() {
        setContentView(createContent());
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
        if (NexusAccountBridge.isSignedIn(NexusAccountBridge.profile())) {
            onAccountReady();
        } else {
            NexusSignIn.requestSignIn(this, R.string.nexus_signed_out);
            finish();
        }
    }

    /** Runs a call to the Nexus API off the UI thread. */
    protected static void runInBackground(Runnable task) {
        PostTask.postTask(TaskTraits.BEST_EFFORT_MAY_BLOCK, task);
    }

    /** Tells the user what went wrong; callable from any thread. */
    protected void showError(Exception error) {
        int message = R.string.nexus_error_generic;
        if (error instanceof ApiException api) {
            message = api.messageId();
        } else if (error instanceof IOException) {
            message = R.string.nexus_error_network;
        }
        int text = message;
        runOnUiThread(() -> Toast.makeText(this, text, Toast.LENGTH_LONG).show());
    }

    protected int dp(int value) {
        return Math.round(TypedValue.applyDimension(
                TypedValue.COMPLEX_UNIT_DIP, value, Resources.getSystem().getDisplayMetrics()));
    }

    /** A vertical container filling its parent. */
    protected LinearLayout column() {
        LinearLayout column = new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        return column;
    }

    /** A line of text with the colour of the theme's primary text. */
    protected TextView text(CharSequence value, float sizeSp) {
        TextView view = new TextView(this);
        view.setText(value);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, sizeSp);
        TypedValue color = new TypedValue();
        if (getTheme().resolveAttribute(android.R.attr.textColorPrimary, color, true)) {
            view.setTextColor(getResources().getColorStateList(color.resourceId, getTheme()));
        }
        return view;
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
