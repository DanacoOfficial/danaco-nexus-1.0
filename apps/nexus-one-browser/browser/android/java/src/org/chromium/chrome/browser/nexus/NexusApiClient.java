// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusApiClient.java
// Responsibility:   Implements NexusApiClient.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import android.net.Uri;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import org.chromium.build.annotations.NullMarked;
import org.chromium.build.annotations.Nullable;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;

/**
 * Client of the Nexus API (Nexus contract, ADR-0043) for the Android screens: the same
 * conversations and files as the Nexus app and the browser's side panel. Every call blocks and
 * belongs on a worker thread; the Bearer token comes from the Nexus account of the profile.
 */
@NullMarked
final class NexusApiClient {
    private static final int CONNECT_TIMEOUT_MS = 15_000;
    private static final int READ_TIMEOUT_MS = 60_000;

    /** An answer of the API with an error status or no answer at all (status 0). */
    static final class ApiException extends Exception {
        private static final long serialVersionUID = 1L;

        final int status;
        final String code;
        final @Nullable String purchaseUrl;

        ApiException(int status, String code, String message, @Nullable String purchaseUrl) {
            super(message);
            this.status = status;
            this.code = code;
            this.purchaseUrl = purchaseUrl;
        }

        /** The text the user sees for this error. */
        int messageId() {
            return switch (code) {
                case "signed_out" -> R.string.nexus_signed_out;
                case "plan_limit", "brak_kredytow", "wymagana_usluga_nexus" ->
                    R.string.nexus_error_plan;
                case "assistant_busy" -> R.string.nexus_error_busy;
                case "network_error" -> R.string.nexus_error_network;
                default -> R.string.nexus_error_generic;
            };
        }
    }

    /** Writes the body of a request; called again when the request is repeated. */
    interface BodyWriter {
        void write(OutputStream out) throws IOException;
    }

    private final String mOrigin;

    NexusApiClient(String origin) {
        mOrigin = origin;
    }

    static NexusApiClient forAssistant() {
        return new NexusApiClient(NexusAccountBridge.assistantApi());
    }

    static NexusApiClient forCloud() {
        return new NexusApiClient(NexusAccountBridge.cloudApi());
    }

    /**
     * Sends a request and returns the connection of an answer with a success status. {@code length}
     * is the size of the body, or -1 when it is not known; a read timeout of 0 waits without limit
     * (event streams).
     */
    HttpURLConnection execute(String method, String path, @Nullable String contentType,
            @Nullable BodyWriter body, long length, int readTimeoutMs, @Nullable String accept)
            throws IOException, ApiException {
        String rejected = "";
        for (int attempt = 0;; attempt++) {
            String token = NexusAccountBridge.apiTokenBlocking(rejected);
            if (token == null) {
                throw new ApiException(401, "signed_out", "Signed out of Nexus", null);
            }
            HttpURLConnection connection =
                    (HttpURLConnection) URI.create(mOrigin + path).toURL().openConnection();
            connection.setRequestMethod(method);
            connection.setConnectTimeout(CONNECT_TIMEOUT_MS);
            connection.setReadTimeout(readTimeoutMs);
            connection.setRequestProperty("Authorization", "Bearer " + token);
            if (accept != null) {
                connection.setRequestProperty("Accept", accept);
            }
            if (body != null) {
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", contentType);
                if (length >= 0) {
                    connection.setFixedLengthStreamingMode(length);
                } else {
                    connection.setChunkedStreamingMode(0);
                }
                try (OutputStream out = connection.getOutputStream()) {
                    body.write(out);
                }
            }
            int status = connection.getResponseCode();
            if (status == 401 && attempt == 0) {
                // The API refused the token: Nexus issues a new one for the retry.
                connection.disconnect();
                rejected = token;
                continue;
            }
            if (status >= 400) {
                throw error(connection, status);
            }
            return connection;
        }
    }

    private static ApiException error(HttpURLConnection connection, int status) throws IOException {
        String text = "";
        try (InputStream stream = connection.getErrorStream()) {
            if (stream != null) {
                text = readAll(stream);
            }
        } finally {
            connection.disconnect();
        }
        String code = switch (status) {
            case 401 -> "signed_out";
            case 402 -> "plan_limit";
            case 409 -> "assistant_busy";
            default -> "http_error";
        };
        String message = "HTTP " + status;
        String purchaseUrl = null;
        try {
            JSONObject body = new JSONObject(text);
            code = body.optString("kod", code);
            message = body.optString("komunikat", message);
            purchaseUrl = body.has("zakup_url") ? body.getString("zakup_url") : null;
        } catch (JSONException e) {
            // An error without a JSON body keeps the code derived from the status.
        }
        return new ApiException(status, code, message, purchaseUrl);
    }

    static String readAll(InputStream stream) throws IOException {
        ByteArrayOutputStream bytes = new ByteArrayOutputStream();
        byte[] buffer = new byte[8192];
        for (int read; (read = stream.read(buffer)) > 0;) {
            bytes.write(buffer, 0, read);
        }
        return new String(bytes.toByteArray(), StandardCharsets.UTF_8);
    }

    private String request(String method, String path, @Nullable JSONObject json)
            throws IOException, ApiException {
        byte[] body = json == null ? null : json.toString().getBytes(StandardCharsets.UTF_8);
        HttpURLConnection connection = execute(method, path, "application/json",
                body == null ? null : out
                -> out.write(body),
                body == null ? -1 : body.length, READ_TIMEOUT_MS,
                /* accept= */ null);
        try (InputStream stream = connection.getInputStream()) {
            return readAll(stream);
        } finally {
            connection.disconnect();
        }
    }

    JSONObject getObject(String path) throws IOException, ApiException {
        try {
            return new JSONObject(request("GET", path, null));
        } catch (JSONException e) {
            throw new IOException("The Nexus API answered with invalid JSON", e);
        }
    }

    /** A list that the API sends bare or wrapped in {@code {"items": [...]}}. */
    JSONArray getList(String path) throws IOException, ApiException {
        String text = request("GET", path, null);
        try {
            return text.trim().startsWith("[") ? new JSONArray(text)
                                               : new JSONObject(text).optJSONArray("items");
        } catch (JSONException e) {
            throw new IOException("The Nexus API answered with invalid JSON", e);
        }
    }

    JSONObject postObject(String path, JSONObject body) throws IOException, ApiException {
        try {
            return new JSONObject(request("POST", path, body));
        } catch (JSONException e) {
            throw new IOException("The Nexus API answered with invalid JSON", e);
        }
    }

    void send(String method, String path, @Nullable JSONObject body)
            throws IOException, ApiException {
        request(method, path, body);
    }

    /** Percent-encodes a value of a query parameter. */
    static String encode(String value) {
        return Uri.encode(value);
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
