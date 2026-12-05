// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-android/android/app/src/main/java/pl/danaco/nexus/config/DeviceKeyStore.kt
// Responsibility:   Implements DeviceKeyStore.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
package pl.danaco.nexus.config

import android.annotation.SuppressLint
import android.content.Context
import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import android.util.Log
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Magazyn klucza urządzenia (`nxd_…`): wartości szyfruje AES-256-GCM kluczem z Android Keystore
 * (klucz nie opuszcza Keystore), a zaszyfrowane dane leżą w zwykłych preferencjach. Nazwa pola jest
 * danymi uwierzytelnianymi, więc zaszyfrowanej wartości nie da się podstawić pod inne pole.
 * Klucz nigdy nie trafia do logów ani do preferencji jawnym tekstem.
 *
 * Zastępuje bibliotekę security-crypto (oznaczoną jako przestarzała). Magazyn tej biblioteki nie jest
 * przenoszony: przy pierwszym otwarciu zostaje usunięty, a urządzenie prosi o nowy klucz, jak przy
 * pierwszym uruchomieniu (klucz urządzenia wydaje się ponownie w module Urządzenia).
 */
class DeviceKeyStore private constructor(
    private val prefs: SharedPreferences?,
    private val key: SecretKey?,
) {
    val token: String? get() = read(KEY_TOKEN)

    val deviceId: String? get() = read(KEY_ID)

    val hasKey: Boolean get() = token != null

    val available: Boolean get() = prefs != null && key != null

    // Zapis synchroniczny: klucz musi być dostępny od razu dla usług uruchamianych zaraz po nim.
    @SuppressLint("ApplySharedPref")
    fun save(token: String, id: String?): Boolean {
        if (!isValidToken(token)) return false
        val editor = prefs?.edit() ?: return false
        editor.putString(KEY_TOKEN, encrypt(KEY_TOKEN, token) ?: return false)
        if (id == null) {
            editor.remove(KEY_ID)
        } else {
            editor.putString(KEY_ID, encrypt(KEY_ID, id) ?: return false)
        }
        return editor.commit()
    }

    @SuppressLint("ApplySharedPref")
    fun clear() {
        prefs?.edit()?.clear()?.commit()
    }

    private fun encrypt(field: String, value: String): String? {
        val secret = key ?: return null
        return try {
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.ENCRYPT_MODE, secret)
            cipher.updateAAD(field.toByteArray(Charsets.UTF_8))
            val encrypted = cipher.doFinal(value.toByteArray(Charsets.UTF_8))
            Base64.encodeToString(cipher.iv + encrypted, Base64.NO_WRAP)
        } catch (error: Exception) {
            Log.e(TAG, "Nie udało się zaszyfrować pola $field", error)
            null
        }
    }

    private fun read(field: String): String? {
        val secret = key ?: return null
        val stored = prefs?.getString(field, null) ?: return null
        return try {
            val bytes = Base64.decode(stored, Base64.NO_WRAP)
            if (bytes.size <= IV_BYTES) return null
            val cipher = Cipher.getInstance(TRANSFORMATION)
            cipher.init(Cipher.DECRYPT_MODE, secret, GCMParameterSpec(TAG_BITS, bytes, 0, IV_BYTES))
            cipher.updateAAD(field.toByteArray(Charsets.UTF_8))
            String(cipher.doFinal(bytes, IV_BYTES, bytes.size - IV_BYTES), Charsets.UTF_8)
        } catch (error: Exception) {
            // Klucz Keystore zniknął albo dane są uszkodzone: urządzenie prosi o nowy klucz.
            Log.e(TAG, "Nie udało się odczytać pola $field", error)
            null
        }
    }

    companion object {
        private const val TAG = "NexusKlucz"
        private const val FILE = "nexus_klucz_urzadzenia"
        private const val KEY_TOKEN = "token"
        private const val KEY_ID = "id"
        private const val ANDROID_KEYSTORE = "AndroidKeyStore"
        private const val KEY_ALIAS = "nexus_klucz_urzadzenia_v2"
        private const val OLD_MASTER_ALIAS = "_androidx_security_master_key_"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
        private const val IV_BYTES = 12
        private const val TAG_BITS = 128
        private val TOKEN_PATTERN = Regex("^nxd_[A-Za-z0-9_-]{20,200}$")

        @Volatile
        private var instance: DeviceKeyStore? = null

        fun get(context: Context): DeviceKeyStore =
            instance ?: synchronized(this) {
                instance ?: open(context.applicationContext).also { instance = it }
            }

        /** Format klucza wydawanego przez `POST /api/urzadzenia` (`nxd_` + token_urlsafe). */
        fun isValidToken(token: String?): Boolean = token != null && TOKEN_PATTERN.matches(token)

        private fun open(context: Context): DeviceKeyStore =
            try {
                val keystore = KeyStore.getInstance(ANDROID_KEYSTORE).apply { load(null) }
                removeOldStore(context, keystore)
                val secret = (keystore.getKey(KEY_ALIAS, null) as? SecretKey) ?: createKey()
                DeviceKeyStore(context.getSharedPreferences(FILE, Context.MODE_PRIVATE), secret)
            } catch (error: Exception) {
                // Keystore niedostępny: bez zapisu jawnego klucza.
                Log.e(TAG, "Magazyn klucza urządzenia jest niedostępny", error)
                context.deleteSharedPreferences(FILE)
                DeviceKeyStore(null, null)
            }

        /** Usuwa magazyn z biblioteki security-crypto (ten sam plik preferencji i jej klucz główny). */
        private fun removeOldStore(context: Context, keystore: KeyStore) {
            if (keystore.containsAlias(OLD_MASTER_ALIAS)) {
                context.deleteSharedPreferences(FILE)
                keystore.deleteEntry(OLD_MASTER_ALIAS)
            }
        }

        private fun createKey(): SecretKey {
            val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, ANDROID_KEYSTORE)
            generator.init(
                KeyGenParameterSpec.Builder(
                    KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT,
                )
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setKeySize(256)
                    .build(),
            )
            return generator.generateKey()
        }
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
