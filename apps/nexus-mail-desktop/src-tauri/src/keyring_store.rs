// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/keyring_store.rs
// Responsibility:   Implements keyring_store.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! Tokens of the signed-in account in the system key store (Keychain, Credential Manager, Secret
//! Service). The interface never names an arbitrary entry: only the fixed names below exist.

use keyring::Entry;

const SERVICE: &str = "pl.danaco-core.nexus-mail";
/// `tokens`: the Home session; `key-wrap`: the key of the device that seals the secret keys of OpenPGP and S/MIME
/// (ADR-0096); `local-key`: the key that seals the local copy of the mailbox at rest (ADR-0099).
const ALLOWED_NAMES: &[&str] = &["tokens", "key-wrap", "local-key"];

fn entry(name: &str) -> Result<Entry, String> {
    if !ALLOWED_NAMES.contains(&name) {
        return Err(format!("unknown secret name: {name}"));
    }
    Entry::new(SERVICE, name).map_err(|error| error.to_string())
}

fn read(name: &str) -> Result<Option<String>, String> {
    match entry(name)?.get_password() {
        Ok(value) => Ok(Some(value)),
        Err(keyring::Error::NoEntry) => Ok(None),
        Err(error) => Err(error.to_string()),
    }
}

fn write(name: &str, value: &str) -> Result<(), String> {
    entry(name)?
        .set_password(value)
        .map_err(|error| error.to_string())
}

fn remove(name: &str) -> Result<(), String> {
    match entry(name)?.delete_credential() {
        Ok(()) | Err(keyring::Error::NoEntry) => Ok(()),
        Err(error) => Err(error.to_string()),
    }
}

/// Key store calls block on the platform service, so they run off the main thread.
async fn blocking<T: Send + 'static>(
    work: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    tauri::async_runtime::spawn_blocking(work)
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
pub async fn secret_get(name: String) -> Result<Option<String>, String> {
    blocking(move || read(&name)).await
}

#[tauri::command]
pub async fn secret_set(name: String, value: String) -> Result<(), String> {
    blocking(move || write(&name, &value)).await
}

#[tauri::command]
pub async fn secret_delete(name: String) -> Result<(), String> {
    blocking(move || remove(&name)).await
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_names_outside_the_list() {
        assert!(entry("tokens").is_ok());
        assert!(entry("key-wrap").is_ok());
        assert!(entry("../other").is_err());
        assert_eq!(
            read("password").unwrap_err(),
            "unknown secret name: password"
        );
        assert!(write("x", "y").is_err());
        assert!(remove("x").is_err());
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
