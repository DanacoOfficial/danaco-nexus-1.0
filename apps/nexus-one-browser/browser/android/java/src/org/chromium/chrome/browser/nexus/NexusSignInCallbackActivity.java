// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusSignInCallbackActivity.java
// Responsibility:   Implements NexusSignInCallbackActivity.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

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

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
