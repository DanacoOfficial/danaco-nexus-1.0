// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusFiles.java
// Responsibility:   Implements NexusFiles.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import org.chromium.build.annotations.NullMarked;
import org.chromium.chrome.browser.nexus.NexusApiClient.ApiException;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.util.ArrayList;
import java.util.List;

/**
 * The user's files in Nexus (ADR-0041, ADR-0047): the API the Nexus app and the browser's side
 * panel use. Every call blocks and belongs on a worker thread.
 */
@NullMarked
final class NexusFiles {
    /** Size above which an upload goes in parts, as in the Nexus app. */
    static final long CHUNK_SIZE = 10L * 1024 * 1024;

    private static final int READ_TIMEOUT_MS = 120_000;

    /** A file or a folder. */
    static final class Entry {
        final String path;
        final String name;
        final boolean isFolder;
        final long size;
        final String mime;

        Entry(String path, String name, boolean isFolder, long size, String mime) {
            this.path = path;
            this.name = name;
            this.isFolder = isFolder;
            this.size = size;
            this.mime = mime;
        }
    }

    /** Opens the content of a file to upload; called again for every attempt and part. */
    interface Source {
        InputStream open() throws IOException;
    }

    /** Result of handing a file to the assistant. */
    static final class Handover {
        final String conversationId;
        final String runId;

        Handover(String conversationId, String runId) {
            this.conversationId = conversationId;
            this.runId = runId;
        }
    }

    private final NexusApiClient mApi = NexusApiClient.forCloud();

    static String parentOf(String path) {
        int slash = path.lastIndexOf('/');
        return slash <= 0 ? "/" : path.substring(0, slash);
    }

    static String join(String folder, String name) {
        return folder.endsWith("/") ? folder + name : folder + "/" + name;
    }

    List<Entry> list(String path) throws IOException, ApiException {
        JSONObject listing = mApi.getObject("/api/cloud/lista?path=" + NexusApiClient.encode(path));
        JSONArray entries = listing.optJSONArray("entries");
        List<Entry> result = new ArrayList<>();
        for (int i = 0; entries != null && i < entries.length(); i++) {
            JSONObject entry = entries.optJSONObject(i);
            if (entry != null) {
                result.add(new Entry(entry.optString("path"), entry.optString("name"),
                        "folder".equals(entry.optString("type")), entry.optLong("size", 0),
                        entry.isNull("mime") ? "" : entry.optString("mime")));
            }
        }
        return result;
    }

    /** Writes the file at {@code path} to {@code out}. */
    void download(String path, OutputStream out) throws IOException, ApiException {
        HttpURLConnection connection =
                mApi.execute("GET", "/api/cloud/pobierz?path=" + NexusApiClient.encode(path), null,
                        null, -1, READ_TIMEOUT_MS, null);
        try (InputStream in = connection.getInputStream()) {
            copy(in, out, Long.MAX_VALUE);
        } finally {
            connection.disconnect();
        }
    }

    /**
     * Uploads a file of {@code size} bytes as {@code target}: in one request when it is small, in
     * parts otherwise. {@code modifiedSeconds} is the modification time kept on the file.
     */
    void upload(String target, long size, long modifiedSeconds, Source source)
            throws IOException, ApiException {
        String query = "?path=" + NexusApiClient.encode(target);
        if (size <= CHUNK_SIZE) {
            finish(mApi.execute("PUT", "/api/cloud/plik" + query, "application/octet-stream",
                    out -> copyFrom(source, 0, size, out), size, READ_TIMEOUT_MS, null));
            return;
        }
        String id;
        try {
            id = mApi.postObject("/api/cloud/przesylanie", new JSONObject().put("path", target))
                         .getString("upload_id");
        } catch (JSONException e) {
            throw new IOException("The Nexus API gave no upload id", e);
        }
        String base = "/api/cloud/przesylanie/" + NexusApiClient.encode(id);
        try {
            int part = 1;
            for (long start = 0; start < size; start += CHUNK_SIZE, part++) {
                long from = start;
                long length = Math.min(CHUNK_SIZE, size - start);
                finish(mApi.execute("PUT", base + "/" + part + query, "application/octet-stream",
                        out -> copyFrom(source, from, length, out), length, READ_TIMEOUT_MS, null));
            }
            mApi.send("POST", base + "/zakoncz",
                    new JSONObject()
                            .put("path", target)
                            .put("size", size)
                            .put("mtime", modifiedSeconds));
        } catch (IOException | ApiException | JSONException e) {
            try {
                mApi.send("DELETE", base, null);
            } catch (IOException | ApiException ignored) {
                // The unfinished upload expires on the server.
            }
            if (e instanceof IOException io) {
                throw io;
            }
            if (e instanceof ApiException api) {
                throw api;
            }
            throw new IOException("Finishing the upload failed", e);
        }
    }

    /** A public link to the file or folder, read-only. */
    String share(String path) throws IOException, ApiException {
        try {
            return mApi
                    .postObject("/api/cloud/udostepnienia",
                            new JSONObject().put("path", path).put("allow_edit", false))
                    .getString("url");
        } catch (JSONException e) {
            throw new IOException("The Nexus API gave no link", e);
        }
    }

    /** Moves the file or folder to the trash of the cloud. */
    void trash(String path) throws IOException, ApiException {
        try {
            mApi.send("POST", "/api/cloud/usun",
                    new JSONObject().put("paths", new JSONArray().put(path)));
        } catch (JSONException e) {
            throw new IOException("The request could not be built", e);
        }
    }

    /** Hands the file to a new conversation of the assistant with {@code text}. */
    Handover toConversation(String path, String text) throws IOException, ApiException {
        try {
            JSONObject answer = mApi.postObject("/api/cloud/do-rozmowy",
                    new JSONObject()
                            .put("paths", new JSONArray().put(path))
                            .put("text", text)
                            .put("send", true));
            return new Handover(answer.getString("conversation_id"),
                    answer.isNull("run_id") ? "" : answer.getString("run_id"));
        } catch (JSONException e) {
            throw new IOException("The Nexus API gave no conversation", e);
        }
    }

    private static void finish(HttpURLConnection connection) throws IOException {
        try (InputStream in = connection.getInputStream()) {
            NexusApiClient.readAll(in);
        } finally {
            connection.disconnect();
        }
    }

    private static void copyFrom(Source source, long skip, long length, OutputStream out)
            throws IOException {
        try (InputStream in = source.open()) {
            for (long left = skip; left > 0;) {
                long skipped = in.skip(left);
                if (skipped <= 0) {
                    throw new IOException("The file ended before the part began");
                }
                left -= skipped;
            }
            copy(in, out, length);
        }
    }

    private static void copy(InputStream in, OutputStream out, long limit) throws IOException {
        byte[] buffer = new byte[64 * 1024];
        long left = limit;
        while (left > 0) {
            int read = in.read(buffer, 0, (int) Math.min(buffer.length, left));
            if (read < 0) {
                break;
            }
            out.write(buffer, 0, read);
            left -= read;
        }
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
