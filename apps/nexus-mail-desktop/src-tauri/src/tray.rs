// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/tray.rs
// Responsibility:   Implements tray.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! The tray icon: unread counter on the icon, a menu to open the app or write a message, and the
//! overlay and badge counts the platforms offer for the taskbar and the dock.

use serde::Deserialize;
use tauri::image::Image;
use tauri::menu::{Menu, MenuItem};
use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};
use tauri::{AppHandle, Manager, State};

use crate::badge;
use crate::windows::{self, WindowSettings};

pub const TRAY_ID: &str = "main";
const OPEN: &str = "open";
const COMPOSE: &str = "compose";
const QUIT: &str = "quit";

/// Menu texts in the language of the interface, set by the interface after it starts.
#[derive(Debug, Clone, Deserialize)]
pub struct TrayLabels {
    open: String,
    compose: String,
    quit: String,
}

impl Default for TrayLabels {
    fn default() -> Self {
        Self {
            open: "Otwórz Nexus Mail".into(),
            compose: "Nowa wiadomość".into(),
            quit: "Zakończ".into(),
        }
    }
}

/// The icon of the app without a counter, kept to draw each new counter onto a clean copy.
pub struct BaseIcon(pub Image<'static>);

fn menu(app: &AppHandle, labels: &TrayLabels) -> tauri::Result<Menu<tauri::Wry>> {
    let open = MenuItem::with_id(app, OPEN, &labels.open, true, None::<&str>)?;
    let compose = MenuItem::with_id(app, COMPOSE, &labels.compose, true, None::<&str>)?;
    let quit = MenuItem::with_id(app, QUIT, &labels.quit, true, None::<&str>)?;
    Menu::with_items(app, &[&open, &compose, &quit])
}

pub fn create(app: &AppHandle) -> tauri::Result<()> {
    let Some(default) = app.default_window_icon() else {
        return Ok(());
    };
    // An owned copy: the state must not borrow from the app.
    let icon = Image::new_owned(default.rgba().to_vec(), default.width(), default.height());
    app.manage(BaseIcon(icon.clone()));
    TrayIconBuilder::with_id(TRAY_ID)
        .icon(icon)
        .tooltip("Nexus Mail")
        .menu(&menu(app, &TrayLabels::default())?)
        .show_menu_on_left_click(false)
        .on_menu_event(|app, event| match event.id.as_ref() {
            OPEN => windows::show_main(app),
            COMPOSE => windows::compose_from_tray(app),
            QUIT => {
                app.state::<WindowSettings>().begin_quit();
                app.exit(0);
            }
            _ => {}
        })
        .on_tray_icon_event(|tray, event| {
            if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
            } = event
            {
                windows::show_main(tray.app_handle());
            }
        })
        .build(app)?;
    Ok(())
}

#[tauri::command]
pub fn set_tray_labels(app: AppHandle, labels: TrayLabels) -> Result<(), String> {
    let Some(tray) = app.tray_by_id(TRAY_ID) else {
        return Ok(());
    };
    let menu = menu(&app, &labels).map_err(|error| error.to_string())?;
    tray.set_menu(Some(menu)).map_err(|error| error.to_string())
}

/// Shows the unread count on the tray icon, the tooltip and the window badges of the platform.
#[tauri::command]
pub fn set_unread(
    app: AppHandle,
    base: State<'_, BaseIcon>,
    count: u32,
    tooltip: String,
) -> Result<(), String> {
    let icon = &base.0;
    let image = if count == 0 {
        icon.clone()
    } else {
        Image::new_owned(
            badge::with_badge(icon.rgba(), icon.width(), icon.height(), count),
            icon.width(),
            icon.height(),
        )
    };
    if let Some(tray) = app.tray_by_id(TRAY_ID) {
        tray.set_icon(Some(image))
            .map_err(|error| error.to_string())?;
        tray.set_tooltip(Some(tooltip))
            .map_err(|error| error.to_string())?;
    }
    for window in app.webview_windows().values() {
        // Platforms without a badge or an overlay report an error that changes nothing for the person.
        let _ = window.set_badge_count((count > 0).then_some(i64::from(count)));
        #[cfg(windows)]
        let _ = window.set_overlay_icon(
            (count > 0).then(|| Image::new_owned(badge::overlay(32, count), 32, 32)),
        );
    }
    Ok(())
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
