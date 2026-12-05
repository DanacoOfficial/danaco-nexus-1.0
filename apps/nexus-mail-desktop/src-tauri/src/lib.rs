// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/lib.rs
// Responsibility:   Implements lib.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! Nexus Mail desktop: the shell around the local interface (`ui/`, built to `dist/`). It adds what a
//! web page cannot do on its own: tokens in the system key store, the tray icon with the unread counter,
//! `mailto:` and file associations, message windows, remote images without leaking the reader's address,
//! and updates. Mail itself is fetched by the interface straight from the person's mail server.

mod badge;
mod directory;
mod files;
mod incoming;
mod remote_image;
mod keyring_store;
mod tray;
mod windows;

use tauri::{Manager, RunEvent};
use tauri_plugin_autostart::MacosLauncher;
use tauri_plugin_deep_link::DeepLinkExt;

fn start_hidden() -> bool {
    std::env::args().any(|argument| argument == "--minimized")
}

pub fn run() {
    let app = tauri::Builder::default()
        // Must come first: a second launch (a `mailto:` click, a double-clicked file) is forwarded
        // to the running instance together with its arguments.
        .plugin(tauri_plugin_single_instance::init(
            |app, arguments, _directory| {
                incoming::deliver_arguments(app, &arguments);
            },
        ))
        .plugin(tauri_plugin_deep_link::init())
        .plugin(
            tauri_plugin_window_state::Builder::default()
                .with_filter(|label| label == windows::MAIN_LABEL)
                .build(),
        )
        // New-mail notifications: the interface raises them when JMAP push reports mail while the
        // window is hidden. They carry no sender and no subject.
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .manage(incoming::IncomingQueue::default())
        .manage(files::AllowedFiles::default())
        .manage(windows::WindowSettings::default())
        .manage(windows::ComposeSeeds::default())
        .register_asynchronous_uri_scheme_protocol(
            remote_image::SCHEME,
            |_context, request, responder| {
                let path = request.uri().path().to_string();
                tauri::async_runtime::spawn(async move {
                    responder.respond(remote_image::serve(path).await);
                });
            },
        )
        .invoke_handler(tauri::generate_handler![
            incoming::ui_ready,
            keyring_store::secret_get,
            keyring_store::secret_set,
            keyring_store::secret_delete,
            directory::directory_key,
            files::pick_files,
            files::read_file,
            files::save_file,
            windows::open_compose,
            windows::take_compose_seed,
            windows::set_close_to_tray,
            windows::quit,
            tray::set_tray_labels,
            tray::set_unread,
        ])
        .on_window_event(windows::on_window_event)
        .setup(|app| {
            // Best effort (installers register the schemes too): Linux needs update-desktop-database for it.
            #[cfg(any(windows, target_os = "linux"))]
            let _ = app.deep_link().register_all();
            let handle = app.handle().clone();
            app.deep_link().on_open_url(move |event| {
                let urls: Vec<String> = event.urls().iter().map(ToString::to_string).collect();
                incoming::deliver_arguments(&handle, &urls);
            });
            windows::create_main(app.handle(), start_hidden())?;
            tray::create(app.handle())?;
            let arguments: Vec<String> = std::env::args().skip(1).collect();
            incoming::deliver_arguments(app.handle(), &arguments);
            if start_hidden() {
                if let Some(window) = app.get_webview_window(windows::MAIN_LABEL) {
                    let _ = window.hide();
                }
            }
            Ok(())
        })
        .build(tauri::generate_context!())
        .expect("the Nexus Mail window could not start");
    app.run(|handle, event| {
        #[cfg(target_os = "macos")]
        if let RunEvent::Opened { urls } = &event {
            let items: Vec<String> = urls.iter().map(ToString::to_string).collect();
            incoming::deliver_arguments(handle, &items);
        }
        #[cfg(not(target_os = "macos"))]
        let _ = (handle, &event);
        if let RunEvent::ExitRequested { api, code, .. } = &event {
            // Closing the last visible window must not end an app that lives in the tray.
            let settings = handle.state::<windows::WindowSettings>();
            if code.is_none() && settings.should_hide_on_close() {
                api.prevent_exit();
            }
        }
    });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
