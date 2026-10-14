// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

package org.chromium.chrome.browser.nexus;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;

import org.chromium.build.annotations.NullMarked;
import org.chromium.build.annotations.Nullable;

/**
 * Receives the return of the Nexus sign-in when the system hands the callback link to the app (an
 * Android App Link of the "nexus-one-android" client, verified by the assetlinks.json of the
 * issuer) instead of the Custom Tab that opened the sign-in. The browser completes the sign-in when
 * it navigates to the callback, so the link is passed on to the browser of this app.
 */
@NullMarked
public class NexusSignInCallbackActivity extends Activity {
    @Override
    protected void onCreate(@Nullable Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        Uri callback = getIntent().getData();
        if (callback != null) {
            Intent browse = new Intent(Intent.ACTION_VIEW, callback);
            browse.setPackage(getPackageName());
            browse.addCategory(Intent.CATEGORY_BROWSABLE);
            browse.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(browse);
        }
        finish();
    }
}
