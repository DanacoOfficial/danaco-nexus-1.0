// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/files.rs
// Responsibility:   Implements files.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! Files the interface works with: attachments to upload, attachments and messages to save. The
//! interface never gets a path it chose itself: a file can be read only after the person picked it in
//! a system dialog (or the system handed it over to the app), and is written only where the person
//! chose in the save dialog.

use std::collections::HashSet;
use std::path::PathBuf;
use std::sync::Mutex;

use percent_encoding::percent_decode_str;
use serde::Serialize;
use tauri::ipc::{InvokeBody, Request, Response};
use tauri::{AppHandle, State};
use tauri_plugin_dialog::DialogExt;

/// A file that must fit in memory to be uploaded as a JMAP blob.
const MAX_READ_BYTES: u64 = 100 * 1024 * 1024;

/// Extensions the system would run or install when opened; they can be saved, never opened from the app.
const RUNNABLE_EXTENSIONS: &[&str] = &[
    "exe", "msi", "bat", "cmd", "com", "scr", "pif", "ps1", "psm1", "vbs", "vbe", "js", "jse",
    "wsf", "wsh", "lnk", "reg", "hta", "cpl", "jar", "sh", "bash", "run", "bin", "appimage",
    "desktop", "command", "app", "dmg", "pkg", "deb", "rpm", "apk",
];

#[derive(Default)]
pub struct AllowedFiles {
    paths: Mutex<HashSet<PathBuf>>,
}

impl AllowedFiles {
    pub fn allow(&self, path: PathBuf) {
        self.paths
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(path);
    }

    pub fn is_allowed(&self, path: &PathBuf) -> bool {
        self.paths
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .contains(path)
    }
}

pub fn is_openable(name: &str) -> bool {
    match name.rsplit_once('.') {
        Some((stem, extension)) => {
            !stem.is_empty()
                && !RUNNABLE_EXTENSIONS.contains(&extension.to_ascii_lowercase().as_str())
        }
        None => false,
    }
}

#[derive(Serialize)]
pub struct PickedFile {
    path: String,
    name: String,
    size: u64,
}

#[tauri::command]
pub async fn pick_files(
    app: AppHandle,
    allowed: State<'_, AllowedFiles>,
) -> Result<Vec<PickedFile>, String> {
    let picked =
        tauri::async_runtime::spawn_blocking(move || app.dialog().file().blocking_pick_files())
            .await
            .map_err(|error| error.to_string())?
            .unwrap_or_default();
    let mut files = Vec::new();
    for entry in picked {
        let path = entry.into_path().map_err(|error| error.to_string())?;
        let metadata = std::fs::metadata(&path).map_err(|error| error.to_string())?;
        let name = path
            .file_name()
            .map_or_else(String::new, |name| name.to_string_lossy().into_owned());
        allowed.allow(path.clone());
        files.push(PickedFile {
            path: path.to_string_lossy().into_owned(),
            name,
            size: metadata.len(),
        });
    }
    Ok(files)
}

#[tauri::command]
pub async fn read_file(path: String, allowed: State<'_, AllowedFiles>) -> Result<Response, String> {
    let path = PathBuf::from(path);
    if !allowed.is_allowed(&path) {
        return Err("the file was not chosen by the person".into());
    }
    let size = std::fs::metadata(&path)
        .map_err(|error| error.to_string())?
        .len();
    if size > MAX_READ_BYTES {
        return Err("the file is too large".into());
    }
    let bytes = tauri::async_runtime::spawn_blocking(move || std::fs::read(path))
        .await
        .map_err(|error| error.to_string())?
        .map_err(|error| error.to_string())?;
    Ok(Response::new(bytes))
}

fn header(request: &Request<'_>, name: &str) -> Option<String> {
    let value = request.headers().get(name)?.to_str().ok()?;
    Some(percent_decode_str(value).decode_utf8().ok()?.into_owned())
}

/// Saves the bytes of the request body where the person chooses; with `x-open: 1` the saved file is
/// opened afterwards unless its type could run code. Returns the chosen path, or nothing when the dialog was dismissed.
#[tauri::command]
pub async fn save_file(app: AppHandle, request: Request<'_>) -> Result<Option<String>, String> {
    let InvokeBody::Raw(bytes) = request.body() else {
        return Err("the request carries no file".into());
    };
    let name = header(&request, "x-file-name").unwrap_or_else(|| "attachment".into());
    let open = request
        .headers()
        .get("x-open")
        .is_some_and(|value| value == "1");
    let bytes = bytes.clone();
    let dialog_app = app.clone();
    let dialog_name = name.clone();
    let chosen = tauri::async_runtime::spawn_blocking(move || {
        dialog_app
            .dialog()
            .file()
            .set_file_name(dialog_name)
            .blocking_save_file()
    })
    .await
    .map_err(|error| error.to_string())?;
    let Some(chosen) = chosen else {
        return Ok(None);
    };
    let path = chosen.into_path().map_err(|error| error.to_string())?;
    std::fs::write(&path, bytes).map_err(|error| error.to_string())?;
    if open && is_openable(&name) {
        tauri_plugin_opener::open_path(path.to_string_lossy().as_ref(), None::<&str>)
            .map_err(|error| error.to_string())?;
    }
    Ok(Some(path.to_string_lossy().into_owned()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn opens_documents_but_not_programs() {
        assert!(is_openable("umowa.pdf"));
        assert!(is_openable("Zdjecie.JPG"));
        assert!(!is_openable("setup.exe"));
        assert!(!is_openable("skrypt.SH"));
        assert!(!is_openable("Nexus.AppImage"));
        assert!(!is_openable("bez-rozszerzenia"));
        assert!(!is_openable(".bashrc"));
    }

    #[test]
    fn remembers_only_the_files_it_was_given() {
        let allowed = AllowedFiles::default();
        allowed.allow(PathBuf::from("/tmp/a.pdf"));
        assert!(allowed.is_allowed(&PathBuf::from("/tmp/a.pdf")));
        assert!(!allowed.is_allowed(&PathBuf::from("/tmp/b.pdf")));
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
