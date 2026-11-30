// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
package pl.danaco.nexus.assist

import android.os.Bundle
import android.service.voice.VoiceInteractionService
import android.service.voice.VoiceInteractionSession
import android.service.voice.VoiceInteractionSessionService

/**
 * Nexus jako asystent cyfrowy (Ustawienia → Aplikacje domyślne → Asystent cyfrowy).
 * Usługa główna nie nasłuchuje słowa aktywującego – sesję otwiera gest lub przycisk asystenta.
 */
class NexusInteractionService : VoiceInteractionService()

/** Tworzy sesje asystenta (panel Nexusa). */
class NexusSessionService : VoiceInteractionSessionService() {
    override fun onNewSession(args: Bundle?): VoiceInteractionSession = NexusSession(this)
}
