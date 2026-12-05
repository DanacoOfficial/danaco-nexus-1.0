// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusAssistantActivity.java
// Responsibility:   Implements NexusAssistantActivity.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import android.app.AlertDialog;
import android.content.Intent;
import android.text.InputType;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.Switch;
import android.widget.TextView;

import org.chromium.build.annotations.Initializer;
import org.chromium.build.annotations.NullMarked;
import org.chromium.build.annotations.Nullable;
import org.chromium.chrome.browser.nexus.NexusApiClient.ApiException;
import org.chromium.chrome.browser.nexus.NexusConversations.Summary;
import org.chromium.chrome.browser.nexus.NexusConversations.Turn;

import java.io.IOException;
import java.util.List;

/**
 * The Nexus assistant on Android (ADR-0043): the same conversations as the Nexus app and the
 * browser's side panel. Text shared from another app (a page address, a selection) lands in the
 * question field. The files screen starts a conversation about a file with {@link
 * #EXTRA_CONVERSATION_ID} and {@link #EXTRA_RUN_ID}.
 */
@NullMarked
public class NexusAssistantActivity extends NexusScreenActivity {
    static final String EXTRA_CONVERSATION_ID = "org.chromium.chrome.browser.nexus.CONVERSATION_ID";
    static final String EXTRA_RUN_ID = "org.chromium.chrome.browser.nexus.RUN_ID";

    private final NexusConversations mConversations = new NexusConversations();

    private LinearLayout mMessages;
    private ScrollView mScroll;
    private TextView mEmpty;
    private EditText mQuestion;
    private Button mSend;
    private Switch mIncognito;

    private @Nullable String mConversationId;
    private boolean mConversationIncognito;
    private boolean mAnswering;
    private @Nullable TextView mAnswer;

    @Override
    @Initializer
    protected View createContent() {
        LinearLayout root = column();
        root.setPadding(dp(16), dp(12), dp(16), dp(12));

        TextView title = text(getString(R.string.nexus_assistant_title), 20);
        title.setPadding(0, 0, 0, dp(8));
        root.addView(title);

        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        actions.addView(action(R.string.nexus_assistant_new, view -> startNewConversation()));
        actions.addView(action(R.string.nexus_assistant_history, view -> showHistory()));
        actions.addView(action(R.string.nexus_assistant_delete, view -> deleteConversation()));
        root.addView(actions);

        mIncognito = new Switch(this);
        mIncognito.setText(R.string.nexus_assistant_incognito);
        root.addView(mIncognito);

        mScroll = new ScrollView(this);
        mMessages = new LinearLayout(this);
        mMessages.setOrientation(LinearLayout.VERTICAL);
        mScroll.addView(mMessages);
        root.addView(mScroll,
                new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, 0, /* weight= */ 1));

        mEmpty = text(getString(R.string.nexus_assistant_empty), 16);
        mEmpty.setGravity(Gravity.CENTER);
        mMessages.addView(mEmpty);

        LinearLayout inputRow = new LinearLayout(this);
        inputRow.setOrientation(LinearLayout.HORIZONTAL);
        mQuestion = new EditText(this);
        mQuestion.setHint(R.string.nexus_assistant_hint);
        mQuestion.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_MULTI_LINE
                | InputType.TYPE_TEXT_FLAG_CAP_SENTENCES);
        mQuestion.setMaxLines(5);
        inputRow.addView(mQuestion,
                new LinearLayout.LayoutParams(
                        0, ViewGroup.LayoutParams.WRAP_CONTENT, /* weight= */ 1));
        mSend = new Button(this);
        mSend.setText(R.string.nexus_assistant_send);
        mSend.setOnClickListener(view -> ask());
        inputRow.addView(mSend);
        root.addView(inputRow);

        Intent intent = getIntent();
        if (Intent.ACTION_SEND.equals(intent.getAction())) {
            CharSequence shared = intent.getCharSequenceExtra(Intent.EXTRA_TEXT);
            if (shared != null) {
                mQuestion.setText(shared);
            }
        }
        return root;
    }

    @Override
    protected void onAccountReady() {
        String conversationId = getIntent().getStringExtra(EXTRA_CONVERSATION_ID);
        String runId = getIntent().getStringExtra(EXTRA_RUN_ID);
        if (conversationId != null) {
            open(conversationId, runId);
        }
    }

    @Override
    protected void onDestroy() {
        // An incognito conversation leaves no trace: it goes with the screen.
        discardIncognito();
        super.onDestroy();
    }

    private Button action(int label, View.OnClickListener listener) {
        Button button = new Button(this, null, android.R.attr.borderlessButtonStyle);
        button.setText(label);
        button.setOnClickListener(listener);
        return button;
    }

    private void discardIncognito() {
        String conversationId = mConversationId;
        if (conversationId != null && mConversationIncognito) {
            runInBackground(() -> {
                try {
                    mConversations.delete(conversationId);
                } catch (IOException | ApiException e) {
                    // Nexus deletes an incognito conversation after two hours anyway.
                }
            });
        }
    }

    private void startNewConversation() {
        discardIncognito();
        mConversationId = null;
        mConversationIncognito = false;
        mMessages.removeAllViews();
        mMessages.addView(mEmpty);
    }

    private TextView addMessage(boolean fromUser, String message) {
        mMessages.removeView(mEmpty);
        TextView view = text(message, 16);
        view.setPadding(dp(fromUser ? 24 : 0), dp(8), dp(fromUser ? 0 : 24), dp(8));
        view.setGravity(fromUser ? Gravity.END : Gravity.START);
        view.setTextIsSelectable(true);
        mMessages.addView(view);
        mScroll.post(() -> mScroll.fullScroll(View.FOCUS_DOWN));
        return view;
    }

    private void ask() {
        String question = mQuestion.getText().toString().trim();
        if (question.isEmpty() || mAnswering) {
            return;
        }
        mQuestion.setText("");
        addMessage(/* fromUser= */ true, question);
        mAnswer = addMessage(/* fromUser= */ false, getString(R.string.nexus_assistant_answering));
        setAnswering(true);
        boolean incognito = mIncognito.isChecked();
        runInBackground(() -> {
            try {
                String conversationId = mConversationId;
                if (conversationId == null) {
                    conversationId = mConversations.create(incognito);
                    mConversationId = conversationId;
                    mConversationIncognito = incognito;
                }
                follow(mConversations.send(conversationId, question));
            } catch (IOException | ApiException e) {
                failed(e);
            }
        });
    }

    /** Shows the answer of {@code runId} as it is written; on a worker thread. */
    private void follow(String runId) {
        StringBuilder written = new StringBuilder();
        try {
            mConversations.stream(runId, delta -> {
                written.append(delta);
                String soFar = written.toString();
                runOnUiThread(() -> {
                    if (mAnswer != null) {
                        mAnswer.setText(soFar);
                        mScroll.fullScroll(View.FOCUS_DOWN);
                    }
                });
            });
            runOnUiThread(() -> setAnswering(false));
        } catch (IOException | ApiException e) {
            failed(e);
        }
    }

    private void failed(Exception error) {
        showError(error);
        runOnUiThread(() -> {
            if (mAnswer != null
                    && mAnswer.getText().toString().equals(
                            getString(R.string.nexus_assistant_answering))) {
                mMessages.removeView(mAnswer);
            }
            setAnswering(false);
        });
    }

    private void setAnswering(boolean answering) {
        mAnswering = answering;
        mSend.setEnabled(!answering);
    }

    /** Opens a past conversation and, when {@code runId} is given, follows its answer. */
    private void open(String conversationId, @Nullable String runId) {
        mConversationId = conversationId;
        mConversationIncognito = false;
        mMessages.removeAllViews();
        mMessages.addView(mEmpty);
        runInBackground(() -> {
            try {
                List<Turn> turns = mConversations.load(conversationId);
                runOnUiThread(() -> {
                    for (Turn turn : turns) {
                        addMessage(turn.fromUser, turn.text);
                    }
                    if (runId != null) {
                        mAnswer = addMessage(
                                /* fromUser= */ false,
                                getString(R.string.nexus_assistant_answering));
                        setAnswering(true);
                    }
                });
                if (runId != null) {
                    follow(runId);
                }
            } catch (IOException | ApiException e) {
                failed(e);
            }
        });
    }

    private void showHistory() {
        runInBackground(() -> {
            try {
                List<Summary> summaries = mConversations.list();
                runOnUiThread(() -> showHistoryDialog(summaries));
            } catch (IOException | ApiException e) {
                showError(e);
            }
        });
    }

    private void showHistoryDialog(List<Summary> summaries) {
        String[] titles = new String[summaries.size()];
        for (int i = 0; i < titles.length; i++) {
            titles[i] = summaries.get(i).title;
        }
        new AlertDialog.Builder(this)
                .setTitle(R.string.nexus_assistant_history)
                .setItems(titles,
                        (dialog, which) -> {
                            discardIncognito();
                            open(summaries.get(which).id, /* runId= */ null);
                        })
                .show();
    }

    private void deleteConversation() {
        String conversationId = mConversationId;
        if (conversationId == null) {
            return;
        }
        runInBackground(() -> {
            try {
                mConversations.delete(conversationId);
                runOnUiThread(() -> {
                    mConversationIncognito = false;
                    startNewConversation();
                });
            } catch (IOException | ApiException e) {
                showError(e);
            }
        });
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
