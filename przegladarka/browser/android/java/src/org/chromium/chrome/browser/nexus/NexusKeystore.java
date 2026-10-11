// Copyright 2026 Danaco. All rights reserved.
// Use of this source code is governed by the license in the LICENSE file.

package org.chromium.chrome.browser.nexus;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;

import org.jni_zero.CalledByNative;
import org.jni_zero.JNINamespace;
import org.jni_zero.JniType;

import org.chromium.base.Log;
import org.chromium.build.annotations.NullMarked;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.security.KeyStore;
import java.util.Arrays;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/**
 * Seals the refresh tokens of the Nexus account with a key that never leaves the Android Keystore
 * (nexus/browser/android/keystore_token_sealer.cc). OSCrypt has no key provider on Android, so
 * this is the key that protects the tokens at rest.
 */
@NullMarked
@JNINamespace("nexus")
final class NexusKeystore {
    private static final String TAG = "NexusKeystore";
    private static final String PROVIDER = "AndroidKeyStore";
    private static final String KEY_ALIAS = "pl.danaco.nexusone.account.tokens";
    private static final String TRANSFORMATION = "AES/GCM/NoPadding";
    private static final int KEY_BITS = 256;
    private static final int TAG_BITS = 128;
    private static final int IV_BYTES = 12;

    private NexusKeystore() {}

    /** The sealed form of {@code plain} (IV and ciphertext, Base64); empty when sealing fails. */
    @CalledByNative
    static @JniType("std::string") String seal(@JniType("std::string") String plain) {
        try {
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(Cipher.ENCRYPT_MODE, key());
            byte[] iv = cipher.getIV();
            byte[] ciphertext = cipher.doFinal(plain.getBytes(StandardCharsets.UTF_8));
            byte[] sealed = Arrays.copyOf(iv, iv.length + ciphertext.length);
            System.arraycopy(ciphertext, 0, sealed, iv.length, ciphertext.length);
            return Base64.encodeToString(sealed, Base64.NO_WRAP);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            Log.e(TAG, "Sealing a token failed", e);
            return "";
        }
    }

    /** The token sealed by {@link #seal}; empty when the data is damaged or the key is gone. */
    @CalledByNative
    static @JniType("std::string") String unseal(@JniType("std::string") String sealed) {
        try {
            byte[] bytes = Base64.decode(sealed, Base64.NO_WRAP);
            if (bytes.length <= IV_BYTES) {
                return "";
            }
            Cipher cipher = Cipher.getInstance(TRANSFORMATION);
            cipher.init(
                    Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(TAG_BITS, bytes, 0, IV_BYTES));
            return new String(cipher.doFinal(bytes, IV_BYTES, bytes.length - IV_BYTES),
                    StandardCharsets.UTF_8);
        } catch (GeneralSecurityException | IllegalArgumentException e) {
            Log.e(TAG, "Unsealing a token failed", e);
            return "";
        }
    }

    private static SecretKey key() throws GeneralSecurityException {
        try {
            KeyStore store = KeyStore.getInstance(PROVIDER);
            store.load(null);
            if (store.getKey(KEY_ALIAS, null) instanceof SecretKey existing) {
                return existing;
            }
            KeyGenerator generator =
                    KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, PROVIDER);
            generator.init(new KeyGenParameterSpec
                            .Builder(KEY_ALIAS,
                                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                            .setKeySize(KEY_BITS)
                            .build());
            return generator.generateKey();
        } catch (IOException e) {
            throw new GeneralSecurityException("The Android Keystore cannot be opened", e);
        }
    }
}
