// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-one-browser/browser/android/java/src/org/chromium/chrome/browser/nexus/NexusFilesActivity.java
// Responsibility:   Implements NexusFilesActivity.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl

package org.chromium.chrome.browser.nexus;

import android.app.AlertDialog;
import android.content.ContentValues;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.provider.MediaStore;
import android.provider.OpenableColumns;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.ArrayAdapter;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.TextView;
import android.widget.Toast;

import org.chromium.build.annotations.Initializer;
import org.chromium.build.annotations.NullMarked;
import org.chromium.build.annotations.Nullable;
import org.chromium.chrome.browser.nexus.NexusApiClient.ApiException;
import org.chromium.chrome.browser.nexus.NexusFiles.Entry;

import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * The user's Nexus files on Android (ADR-0041): browse folders, upload from the phone, save a file
 * in Downloads, share a public link, move to the trash and hand a file to the assistant.
 */
@NullMarked
public class NexusFilesActivity extends NexusScreenActivity {
    private static final int REQUEST_UPLOAD = 1;

    private final NexusFiles mFiles = new NexusFiles();
    private final List<Entry> mEntries = new ArrayList<>();

    private TextView mPath;
    private TextView mEmpty;
    private Button mUp;
    private ArrayAdapter<String> mAdapter;
    private String mFolder = "/";

    @Override
    @Initializer
    protected View createContent() {
        LinearLayout root = column();
        root.setPadding(dp(16), dp(12), dp(16), dp(12));

        TextView title = text(getString(R.string.nexus_files_title), 20);
        root.addView(title);
        mPath = text(mFolder, 14);
        mPath.setPadding(0, dp(4), 0, dp(4));
        root.addView(mPath);

        LinearLayout actions = new LinearLayout(this);
        actions.setOrientation(LinearLayout.HORIZONTAL);
        mUp = new Button(this, null, android.R.attr.borderlessButtonStyle);
        mUp.setText(R.string.nexus_files_up);
        mUp.setOnClickListener(view -> load(NexusFiles.parentOf(mFolder)));
        actions.addView(mUp);
        Button upload = new Button(this, null, android.R.attr.borderlessButtonStyle);
        upload.setText(R.string.nexus_files_upload);
        upload.setOnClickListener(view -> pickFileToUpload());
        actions.addView(upload);
        root.addView(actions);

        mEmpty = text(getString(R.string.nexus_files_empty), 16);
        mEmpty.setGravity(Gravity.CENTER);
        mEmpty.setVisibility(View.GONE);
        root.addView(mEmpty);

        mAdapter = new ArrayAdapter<>(this, android.R.layout.simple_list_item_1);
        ListView list = new ListView(this);
        list.setAdapter(mAdapter);
        list.setOnItemClickListener(
                (parent, view, position, id) -> onEntry(mEntries.get(position)));
        root.addView(list,
                new LinearLayout.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT, 0, /* weight= */ 1));
        return root;
    }

    @Override
    protected void onAccountReady() {
        load("/");
    }

    private void load(String folder) {
        runInBackground(() -> {
            try {
                List<Entry> entries = mFiles.list(folder);
                runOnUiThread(() -> show(folder, entries));
            } catch (IOException | ApiException e) {
                showError(e);
            }
        });
    }

    private void show(String folder, List<Entry> entries) {
        mFolder = folder;
        mPath.setText(folder);
        mUp.setEnabled(!"/".equals(folder));
        mEntries.clear();
        mEntries.addAll(entries);
        mAdapter.clear();
        for (Entry entry : entries) {
            mAdapter.add(entry.isFolder ? entry.name + "/" : entry.name);
        }
        mEmpty.setVisibility(entries.isEmpty() ? View.VISIBLE : View.GONE);
    }

    private void onEntry(Entry entry) {
        if (entry.isFolder) {
            load(entry.path);
            return;
        }
        String[] labels = {
                getString(R.string.nexus_files_download),
                getString(R.string.nexus_files_share),
                getString(R.string.nexus_files_ask),
                getString(R.string.nexus_files_delete),
        };
        new AlertDialog.Builder(this)
                .setTitle(entry.name)
                .setItems(labels,
                        (dialog, which) -> {
                            switch (which) {
                                case 0 -> saveToDownloads(entry);
                                case 1 -> shareLink(entry);
                                case 2 -> askAssistant(entry);
                                default -> moveToTrash(entry);
                            }
                        })
                .show();
    }

    private void saveToDownloads(Entry entry) {
        runInBackground(() -> {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, entry.name);
            values.put(MediaStore.MediaColumns.MIME_TYPE,
                    entry.mime.isEmpty() ? "application/octet-stream" : entry.mime);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri target =
                    getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (target == null) {
                showError(new IOException("Downloads refused the file"));
                return;
            }
            try (OutputStream out = getContentResolver().openOutputStream(target)) {
                if (out == null) {
                    throw new IOException("Downloads gave no stream");
                }
                mFiles.download(entry.path, out);
                toast(R.string.nexus_files_saved);
            } catch (IOException | ApiException e) {
                getContentResolver().delete(target, null, null);
                showError(e);
            }
        });
    }

    private void shareLink(Entry entry) {
        runInBackground(() -> {
            try {
                String link = mFiles.share(entry.path);
                Intent send = new Intent(Intent.ACTION_SEND);
                send.setType("text/plain");
                send.putExtra(Intent.EXTRA_TEXT, link);
                Intent chooser = Intent.createChooser(send, getString(R.string.nexus_files_share));
                runOnUiThread(() -> startActivity(chooser));
            } catch (IOException | ApiException e) {
                showError(e);
            }
        });
    }

    private void askAssistant(Entry entry) {
        runInBackground(() -> {
            try {
                NexusFiles.Handover handover = mFiles.toConversation(
                        entry.path, getString(R.string.nexus_files_ask_prompt));
                Intent assistant = new Intent(this, NexusAssistantActivity.class);
                assistant.putExtra(
                        NexusAssistantActivity.EXTRA_CONVERSATION_ID, handover.conversationId);
                if (!handover.runId.isEmpty()) {
                    assistant.putExtra(NexusAssistantActivity.EXTRA_RUN_ID, handover.runId);
                }
                runOnUiThread(() -> startActivity(assistant));
            } catch (IOException | ApiException e) {
                showError(e);
            }
        });
    }

    private void moveToTrash(Entry entry) {
        runInBackground(() -> {
            try {
                mFiles.trash(entry.path);
                toast(R.string.nexus_files_deleted);
                load(mFolder);
            } catch (IOException | ApiException e) {
                showError(e);
            }
        });
    }

    private void pickFileToUpload() {
        Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT);
        pick.addCategory(Intent.CATEGORY_OPENABLE);
        pick.setType("*/*");
        startActivityForResult(pick, REQUEST_UPLOAD);
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, @Nullable Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQUEST_UPLOAD && resultCode == RESULT_OK && data != null) {
            Uri uri = data.getData();
            if (uri != null) {
                upload(uri);
            }
        }
    }

    private void upload(Uri uri) {
        String folder = mFolder;
        runInBackground(() -> {
            String name = "file";
            long size = -1;
            try (Cursor cursor = getContentResolver().query(uri, null, null, null, null)) {
                if (cursor != null && cursor.moveToFirst()) {
                    int nameColumn = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME);
                    int sizeColumn = cursor.getColumnIndex(OpenableColumns.SIZE);
                    if (nameColumn >= 0 && !cursor.isNull(nameColumn)) {
                        name = cursor.getString(nameColumn);
                    }
                    if (sizeColumn >= 0 && !cursor.isNull(sizeColumn)) {
                        size = cursor.getLong(sizeColumn);
                    }
                }
            }
            if (size < 0) {
                showError(new IOException("The size of the file is unknown"));
                return;
            }
            try {
                mFiles.upload(NexusFiles.join(folder, name), size,
                        System.currentTimeMillis() / 1000, () -> openUpload(uri));
                toast(R.string.nexus_files_uploaded);
                load(folder);
            } catch (IOException | ApiException e) {
                showError(e);
            }
        });
    }

    private InputStream openUpload(Uri uri) throws IOException {
        InputStream stream = getContentResolver().openInputStream(uri);
        if (stream == null) {
            throw new IOException("The file cannot be read");
        }
        return stream;
    }

    private void toast(int message) {
        runOnUiThread(() -> Toast.makeText(this, message, Toast.LENGTH_SHORT).show());
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
