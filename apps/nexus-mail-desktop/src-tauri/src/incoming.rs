// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/incoming.rs
// Responsibility:   Implements incoming.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! What the operating system hands to the app from outside: `mailto:` links, the return address of the
//! browser sign-in and `.eml` / `.ics` files. Everything is classified here and delivered to the
//! interface, or kept until the interface has started.

use std::path::{Path, PathBuf};
use std::sync::Mutex;

use serde::Serialize;
use tauri::{AppHandle, Emitter, Manager};

use crate::files::AllowedFiles;
use crate::windows;

/// Scheme registered for the return address of the sign-in (RFC 8252 section 7.1).
pub const AUTH_SCHEME: &str = "pl.danaco-core.nexus-mail";

pub const EVENT_NAME: &str = "incoming";

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum Incoming {
    Mailto { url: String },
    AuthCallback { url: String },
    File { path: String, extension: String },
}

/// Files the app opens from the file manager.
fn supported_extension(path: &Path) -> Option<String> {
    let extension = path.extension()?.to_str()?.to_ascii_lowercase();
    matches!(extension.as_str(), "eml" | "ics").then_some(extension)
}

/// Classifies one command-line argument or URL; `None` for anything the app does not handle.
pub fn classify(argument: &str) -> Option<Incoming> {
    let lower = argument.to_ascii_lowercase();
    if lower.starts_with("mailto:") {
        return Some(Incoming::Mailto {
            url: argument.to_string(),
        });
    }
    if lower.starts_with(&format!("{AUTH_SCHEME}:")) {
        return Some(Incoming::AuthCallback {
            url: argument.to_string(),
        });
    }
    let path = match url::Url::parse(argument) {
        Ok(parsed) if parsed.scheme() == "file" => parsed.to_file_path().ok()?,
        // A Windows path such as `C:\Poczta\a.eml` parses as a URL with a one-letter scheme.
        Ok(parsed) if parsed.scheme().len() == 1 => PathBuf::from(argument),
        Ok(_) => return None,
        Err(_) => PathBuf::from(argument),
    };
    let extension = supported_extension(&path)?;
    path.is_file().then(|| Incoming::File {
        path: path.to_string_lossy().into_owned(),
        extension,
    })
}

/// Interface readiness and the items that arrived before it.
#[derive(Default)]
pub struct IncomingQueue {
    state: Mutex<QueueState>,
}

#[derive(Default)]
struct QueueState {
    ready: bool,
    waiting: Vec<Incoming>,
}

impl IncomingQueue {
    /// Marks the interface as listening and hands over everything that waited.
    pub fn open(&self) -> Vec<Incoming> {
        let mut state = self.state.lock().unwrap_or_else(|e| e.into_inner());
        state.ready = true;
        std::mem::take(&mut state.waiting)
    }

    /// Delivers at once when the interface listens (returns the item back), keeps it otherwise.
    pub fn push(&self, item: Incoming) -> Option<Incoming> {
        let mut state = self.state.lock().unwrap_or_else(|e| e.into_inner());
        if state.ready {
            Some(item)
        } else {
            state.waiting.push(item);
            None
        }
    }
}

/// Classifies the arguments, remembers files the interface may read later and delivers the items.
pub fn deliver_arguments(app: &AppHandle, arguments: &[String]) {
    let allowed = app.state::<AllowedFiles>();
    let queue = app.state::<IncomingQueue>();
    for item in arguments.iter().filter_map(|argument| classify(argument)) {
        if let Incoming::File { path, .. } = &item {
            allowed.allow(PathBuf::from(path));
        }
        if let Some(ready) = queue.push(item) {
            let _ = app.emit_to(windows::MAIN_LABEL, EVENT_NAME, ready);
        }
    }
    windows::show_main(app);
}

#[tauri::command]
pub fn ui_ready(queue: tauri::State<'_, IncomingQueue>) -> Vec<Incoming> {
    queue.open()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn recognises_mailto_and_the_sign_in_return_address() {
        assert_eq!(
            classify("MAILTO:anna@example.com?subject=Hej"),
            Some(Incoming::Mailto {
                url: "MAILTO:anna@example.com?subject=Hej".into()
            })
        );
        assert_eq!(
            classify("pl.danaco-core.nexus-mail://callback?code=1&state=2"),
            Some(Incoming::AuthCallback {
                url: "pl.danaco-core.nexus-mail://callback?code=1&state=2".into()
            })
        );
    }

    #[test]
    fn opens_only_existing_eml_and_ics_files() {
        let directory =
            std::env::temp_dir().join(format!("nexus-mail-incoming-{}", std::process::id()));
        std::fs::create_dir_all(&directory).unwrap();
        let eml = directory.join("Wiadomosc.EML");
        let text = directory.join("notatki.txt");
        std::fs::write(&eml, "From: a@example.com").unwrap();
        std::fs::write(&text, "x").unwrap();
        assert_eq!(
            classify(eml.to_str().unwrap()),
            Some(Incoming::File {
                path: eml.to_string_lossy().into_owned(),
                extension: "eml".into()
            })
        );
        let as_url = url::Url::from_file_path(&eml).unwrap();
        assert!(matches!(
            classify(as_url.as_str()),
            Some(Incoming::File { .. })
        ));
        assert_eq!(classify(text.to_str().unwrap()), None);
        assert_eq!(classify(directory.join("brak.ics").to_str().unwrap()), None);
        std::fs::remove_dir_all(&directory).unwrap();
    }

    #[test]
    fn ignores_flags_and_foreign_urls() {
        assert_eq!(classify("--minimized"), None);
        assert_eq!(classify("https://example.com/a.eml"), None);
        assert_eq!(classify(""), None);
    }

    #[test]
    fn keeps_items_until_the_interface_listens() {
        let queue = IncomingQueue::default();
        let first = Incoming::Mailto {
            url: "mailto:a@example.com".into(),
        };
        assert_eq!(queue.push(first.clone()), None);
        assert_eq!(queue.open(), vec![first]);
        let second = Incoming::Mailto {
            url: "mailto:b@example.com".into(),
        };
        assert_eq!(queue.push(second.clone()), Some(second));
        assert!(queue.open().is_empty());
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
