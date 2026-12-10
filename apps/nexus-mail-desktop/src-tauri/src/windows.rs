// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/windows.rs
// Responsibility:   Implements windows.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0
// License:          see the LICENSE file or https://www.danaco-group.pl
//! The main window and the message windows. Every window shows the same local interface; a message
//! window is told what to open through a seed the shell keeps until the window asks for it.

use std::collections::HashMap;
use std::sync::atomic::{AtomicBool, AtomicU32, Ordering};
use std::sync::Mutex;

use tauri::webview::NewWindowResponse;
use tauri::{
    AppHandle, Manager, State, Url, WebviewUrl, WebviewWindow, WebviewWindowBuilder, Window,
    WindowEvent,
};

use crate::incoming;

pub const MAIN_LABEL: &str = "main";
const COMPOSE_PREFIX: &str = "compose-";

/// Behaviour switches the interface sets from its settings.
pub struct WindowSettings {
    close_to_tray: AtomicBool,
    quitting: AtomicBool,
}

impl Default for WindowSettings {
    fn default() -> Self {
        Self {
            close_to_tray: AtomicBool::new(true),
            quitting: AtomicBool::new(false),
        }
    }
}

impl WindowSettings {
    pub fn should_hide_on_close(&self) -> bool {
        self.close_to_tray.load(Ordering::Relaxed) && !self.quitting.load(Ordering::Relaxed)
    }

    pub fn begin_quit(&self) {
        self.quitting.store(true, Ordering::Relaxed);
    }
}

#[derive(Default)]
pub struct ComposeSeeds {
    seeds: Mutex<HashMap<String, String>>,
    counter: AtomicU32,
}

impl ComposeSeeds {
    fn reserve(&self, seed: String) -> String {
        let label = format!(
            "{COMPOSE_PREFIX}{}",
            self.counter.fetch_add(1, Ordering::Relaxed) + 1
        );
        self.seeds
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .insert(label.clone(), seed);
        label
    }

    fn take(&self, label: &str) -> Option<String> {
        self.seeds
            .lock()
            .unwrap_or_else(|e| e.into_inner())
            .remove(label)
    }
}

/// Addresses of the interface itself; any other navigation of a window goes to the system browser.
fn is_interface_address(target: &Url) -> bool {
    target.scheme() == "tauri"
        || target.host_str() == Some("tauri.localhost")
        || (cfg!(debug_assertions) && matches!(target.host_str(), Some("localhost" | "127.0.0.1")))
}

/// Hands a link to the system: `mailto:` opens a message window, web links open in the browser.
fn open_outside(app: &AppHandle, target: &Url) {
    match target.scheme() {
        "mailto" => incoming::deliver_arguments(app, &[target.to_string()]),
        "http" | "https" | "tel" => {
            let _ = tauri_plugin_opener::open_url(target.as_str(), None::<&str>);
        }
        _ => {}
    }
}

fn guarded<'a>(
    app: &AppHandle,
    builder: WebviewWindowBuilder<'a, tauri::Wry, AppHandle>,
) -> WebviewWindowBuilder<'a, tauri::Wry, AppHandle> {
    let navigating = app.clone();
    let opening = app.clone();
    builder
        .on_navigation(move |target| {
            if is_interface_address(target) {
                return true;
            }
            open_outside(&navigating, target);
            false
        })
        .on_new_window(move |target, _features| {
            open_outside(&opening, &target);
            NewWindowResponse::Deny
        })
}

pub fn create_main(app: &AppHandle, hidden: bool) -> tauri::Result<()> {
    guarded(
        app,
        WebviewWindowBuilder::new(app, MAIN_LABEL, WebviewUrl::App("index.html".into()))
            .title("Nexus Mail")
            .inner_size(1280.0, 820.0)
            .min_inner_size(720.0, 480.0)
            .visible(!hidden),
    )
    .build()?;
    Ok(())
}

pub fn show_main(app: &AppHandle) {
    if let Some(window) = app.get_webview_window(MAIN_LABEL) {
        let _ = window.show();
        let _ = window.unminimize();
        let _ = window.set_focus();
    }
}

/// Opens a message window for the seed (JSON the interface understands) and returns its label.
///
/// The command is async so that it runs off the main thread: a window built inside a synchronous command
/// blocks the event loop that has to load its page (deadlock on Windows, page never loaded on WebKitGTK).
#[tauri::command]
pub async fn open_compose(
    app: AppHandle,
    seeds: State<'_, ComposeSeeds>,
    seed: String,
) -> Result<String, String> {
    let label = seeds.reserve(seed);
    let built = guarded(
        &app,
        WebviewWindowBuilder::new(&app, &label, WebviewUrl::App("index.html".into()))
            .title("Nexus Mail")
            .inner_size(760.0, 640.0)
            .min_inner_size(480.0, 400.0),
    )
    .build();
    match built {
        Ok(_) => Ok(label),
        Err(error) => {
            seeds.take(&label);
            Err(error.to_string())
        }
    }
}

#[tauri::command]
pub fn take_compose_seed(window: WebviewWindow, seeds: State<'_, ComposeSeeds>) -> Option<String> {
    seeds.take(window.label())
}

#[tauri::command]
pub fn set_close_to_tray(settings: State<'_, WindowSettings>, enabled: bool) {
    settings.close_to_tray.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
pub fn quit(app: AppHandle, settings: State<'_, WindowSettings>) {
    settings.begin_quit();
    app.exit(0);
}

/// Closing the main window hides it while the app lives in the tray; message windows close for good.
pub fn on_window_event(window: &Window, event: &WindowEvent) {
    if window.label() != MAIN_LABEL {
        return;
    }
    if let WindowEvent::CloseRequested { api, .. } = event {
        let settings = window.state::<WindowSettings>();
        if settings.should_hide_on_close() {
            api.prevent_close();
            let _ = window.hide();
        }
    }
}

/// Opens a blank message window, as the tray menu asks.
pub fn compose_from_tray(app: &AppHandle) {
    incoming::deliver_arguments(app, &["mailto:".to_string()]);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn hides_the_main_window_only_while_the_app_stays_in_the_tray() {
        let settings = WindowSettings::default();
        assert!(settings.should_hide_on_close());
        settings.close_to_tray.store(false, Ordering::Relaxed);
        assert!(!settings.should_hide_on_close());
        settings.close_to_tray.store(true, Ordering::Relaxed);
        settings.begin_quit();
        assert!(!settings.should_hide_on_close());
    }

    #[test]
    fn gives_each_message_window_its_own_seed_once() {
        let seeds = ComposeSeeds::default();
        let first = seeds.reserve("{\"a\":1}".into());
        let second = seeds.reserve("{\"b\":2}".into());
        assert_ne!(first, second);
        assert!(first.starts_with(COMPOSE_PREFIX));
        assert_eq!(seeds.take(&first).as_deref(), Some("{\"a\":1}"));
        assert_eq!(seeds.take(&first), None);
        assert_eq!(seeds.take(&second).as_deref(), Some("{\"b\":2}"));
        assert!(!MAIN_LABEL.starts_with(COMPOSE_PREFIX));
    }

    #[test]
    fn keeps_navigation_inside_the_interface() {
        assert!(is_interface_address(
            &Url::parse("tauri://localhost/index.html").unwrap()
        ));
        assert!(is_interface_address(
            &Url::parse("http://tauri.localhost/").unwrap()
        ));
        assert!(!is_interface_address(
            &Url::parse("https://example.com/").unwrap()
        ));
        assert!(!is_interface_address(
            &Url::parse("mailto:a@example.com").unwrap()
        ));
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
