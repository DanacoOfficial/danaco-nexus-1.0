// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
package pl.danaco.nexus

import android.app.Application
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import pl.danaco.nexus.notify.Notifications
import pl.danaco.nexus.overlay.EdgeTabService

class NexusApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        Notifications.createChannels(this)
    }
}

/** Po uruchomieniu telefonu (lub aktualizacji aplikacji) przywraca języczek, jeśli był włączony. */
class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED || intent.action == Intent.ACTION_MY_PACKAGE_REPLACED) {
            EdgeTabService.startIfEnabled(context)
        }
    }
}
