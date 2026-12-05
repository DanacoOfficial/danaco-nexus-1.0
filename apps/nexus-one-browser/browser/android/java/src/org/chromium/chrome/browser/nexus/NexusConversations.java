// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusConversations.java
// Responsibility:   Implements NexusConversations.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import org.chromium.build.annotations.NullMarked;
import org.chromium.build.annotations.Nullable;
import org.chromium.chrome.browser.nexus.NexusApiClient.ApiException;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;

/**
 * Conversations with the Nexus assistant (ADR-0043): the same history, models and tools as the
 * Nexus app. Conversations started incognito are kept out of the history and the knowledge base.
 * Every call blocks and belongs on a worker thread.
 */
@NullMarked
final class NexusConversations {
    /** A conversation of the account's history. */
    static final class Summary {
        final String id;
        final String title;

        Summary(String id, String title) {
            this.id = id;
            this.title = title;
        }
    }

    /** A turn of a past conversation; tool calls are left out. */
    static final class Turn {
        final boolean fromUser;
        final String text;

        Turn(boolean fromUser, String text) {
            this.fromUser = fromUser;
            this.text = text;
        }
    }

    /** Receives the text of an answer as it is written. */
    interface AnswerListener {
        void onText(String delta);
    }

    private final NexusApiClient mApi = NexusApiClient.forAssistant();

    /** The account's conversations, newest first. */
    List<Summary> list() throws IOException, ApiException {
        JSONArray items = mApi.getList("/api/conversations");
        List<JSONObject> sorted = new ArrayList<>();
        for (int i = 0; items != null && i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item != null) {
                sorted.add(item);
            }
        }
        sorted.sort((a, b) -> b.optString("updated_at").compareTo(a.optString("updated_at")));
        List<Summary> result = new ArrayList<>();
        for (JSONObject item : sorted) {
            result.add(new Summary(item.optString("id"), item.optString("title")));
        }
        return result;
    }

    /** The user's messages and the assistant's text of a past conversation. */
    List<Turn> load(String id) throws IOException, ApiException {
        JSONObject detail = mApi.getObject("/api/conversations/" + NexusApiClient.encode(id));
        JSONArray turns = detail.optJSONArray("turns");
        List<Turn> result = new ArrayList<>();
        for (int i = 0; turns != null && i < turns.length(); i++) {
            JSONObject turn = turns.optJSONObject(i);
            if (turn == null) {
                continue;
            }
            String text = turn.has("text") ? turn.optString("text") : itemsText(turn);
            if (!text.isEmpty()) {
                result.add(new Turn("user".equals(turn.optString("type")), text));
            }
        }
        return result;
    }

    private static String itemsText(JSONObject turn) {
        JSONArray items = turn.optJSONArray("items");
        StringBuilder text = new StringBuilder();
        for (int i = 0; items != null && i < items.length(); i++) {
            JSONObject item = items.optJSONObject(i);
            if (item != null && "text".equals(item.optString("kind"))) {
                if (text.length() > 0) {
                    text.append("\n\n");
                }
                text.append(item.optString("text"));
            }
        }
        return text.toString();
    }

    /** A new conversation; an incognito one is deleted when it is discarded. */
    String create(boolean incognito) throws IOException, ApiException {
        try {
            JSONObject body = new JSONObject();
            if (incognito) {
                body.put("incognito", true);
            }
            return mApi.postObject("/api/conversations", body).getString("id");
        } catch (JSONException e) {
            throw new IOException("The Nexus API gave no conversation id", e);
        }
    }

    /** Sends {@code text} to the conversation and returns the id of the run that answers. */
    String send(String conversationId, String text) throws IOException, ApiException {
        try {
            JSONObject body = new JSONObject().put("text", text);
            return mApi
                    .postObject("/api/conversations/" + NexusApiClient.encode(conversationId)
                                    + "/messages",
                            body)
                    .getString("run_id");
        } catch (JSONException e) {
            throw new IOException("The Nexus API gave no run id", e);
        }
    }

    void delete(String conversationId) throws IOException, ApiException {
        mApi.send("DELETE", "/api/conversations/" + NexusApiClient.encode(conversationId), null);
    }

    /**
     * Follows the run {@code runId} (server-sent events) and passes the assistant's text to
     * {@code listener} until the run ends.
     */
    void stream(String runId, AnswerListener listener) throws IOException, ApiException {
        HttpURLConnection connection = mApi.execute("GET",
                "/api/runs/" + NexusApiClient.encode(runId) + "/events", null, null, -1,
                /* readTimeoutMs= */ 0, "text/event-stream");
        try (BufferedReader reader = new BufferedReader(
                     new InputStreamReader(connection.getInputStream(), StandardCharsets.UTF_8))) {
            @Nullable
            String event = null;
            StringBuilder data = new StringBuilder();
            for (String line; (line = reader.readLine()) != null;) {
                if (line.isEmpty()) {
                    if (data.length() > 0 && handle(event, data.toString(), listener)) {
                        return;
                    }
                    event = null;
                    data.setLength(0);
                } else if (line.startsWith("event:")) {
                    event = line.substring(6).trim();
                } else if (line.startsWith("data:")) {
                    if (data.length() > 0) {
                        data.append('\n');
                    }
                    data.append(line.substring(5).replaceFirst("^ ", ""));
                }
            }
        } finally {
            connection.disconnect();
        }
    }

    /** Returns whether the run is over. */
    private static boolean handle(@Nullable String event, String data, AnswerListener listener)
            throws ApiException {
        if (event == null) {
            return false;
        }
        JSONObject message;
        try {
            message = new JSONObject(data);
        } catch (JSONException e) {
            return false;
        }
        switch (event) {
            case "text.delta":
                String text = message.optString("text");
                boolean topLevel = message.isNull("parent_tool_use_id")
                        || message.optString("parent_tool_use_id").isEmpty();
                if (!text.isEmpty() && topLevel) {
                    listener.onText(text);
                }
                return false;
            case "run.failed":
                throw new ApiException(
                        0, "run_failed", message.optString("error"), /* purchaseUrl= */ null);
            case "run.completed":
            case "run.cancelled":
                return true;
            default:
                return false;
        }
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
