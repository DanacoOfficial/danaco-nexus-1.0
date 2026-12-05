// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

package org.chromium.chrome.browser.nexus;

import android.content.Context;
import android.content.Intent;
import android.content.pm.ShortcutInfo;
import android.content.pm.ShortcutManager;
import android.graphics.drawable.Icon;

import org.chromium.build.annotations.NullMarked;

import java.util.List;

/**
 * Launcher shortcuts to the Nexus screens (assistant, files): shown on the app icon while a Nexus
 * account is signed in, removed when it signs out. Android has no side panel to open them from.
 */
@NullMarked
final class NexusShortcuts {
    private static final String PACKAGE = "org.chromium.chrome.browser.nexus.";

    private NexusShortcuts() {}

    static void update(Context context, boolean signedIn) {
        ShortcutManager manager = context.getSystemService(ShortcutManager.class);
        if (manager == null) {
            return;
        }
        if (!signedIn) {
            manager.removeAllDynamicShortcuts();
            return;
        }
        manager.setDynamicShortcuts(
                List.of(shortcut(context, "nexus_assistant", R.string.nexus_assistant_title,
                                "NexusAssistantActivity"),
                        shortcut(context, "nexus_files", R.string.nexus_files_title,
                                "NexusFilesActivity")));
    }

    private static ShortcutInfo shortcut(Context context, String id, int label, String activity) {
        Intent intent = new Intent(Intent.ACTION_VIEW).setClassName(context, PACKAGE + activity);
        return new ShortcutInfo.Builder(context, id)
                .setShortLabel(context.getString(label))
                .setIcon(Icon.createWithResource(context, context.getApplicationInfo().icon))
                .setIntent(intent)
                .build();
    }
}
