// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/directory.rs
// Responsibility:   Implements directory.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! Lookup of OpenPGP keys in the key directories of other domains (Web Key Directory). The webview may not
//! connect anywhere but to the shell, and the HTTP plugin reaches only the Nexus hosts, so the shell fetches the
//! key itself: public https hosts only, nothing but a key file, at most `MAX_KEY_BYTES`.

use tauri_plugin_http::reqwest;
use url::Url;

use crate::remote_image::{is_blocked, public_client};

const MAX_KEY_BYTES: usize = 256 * 1024;

/// A key directory serves files under this path; nothing else is fetched through the command.
const WELL_KNOWN: &str = "/.well-known/openpgpkey/";

/// True for an address the directory lookup may fetch.
pub fn allowed(target: &Url) -> bool {
    !is_blocked(target) && target.path().starts_with(WELL_KNOWN) && target.username().is_empty()
}

async fn fetch_key(target: Url) -> Result<Option<Vec<u8>>, String> {
    let client = public_client().map_err(|error| error.to_string())?;
    let mut response = client
        .get(target)
        .header(reqwest::header::ACCEPT, "application/octet-stream")
        .send()
        .await
        .map_err(|error| error.to_string())?;
    if !response.status().is_success() {
        return Ok(None);
    }
    let mut body = Vec::new();
    while let Some(chunk) = response.chunk().await.map_err(|error| error.to_string())? {
        if body.len() + chunk.len() > MAX_KEY_BYTES {
            return Ok(None);
        }
        body.extend_from_slice(&chunk);
    }
    Ok(Some(body))
}

/// The binary key a directory serves at `address`, or none when it serves nothing there.
#[tauri::command]
pub async fn directory_key(address: String) -> Result<Option<Vec<u8>>, String> {
    let target = Url::parse(&address).map_err(|_| "not an address".to_string())?;
    if !allowed(&target) {
        return Err("address not allowed".to_string());
    }
    fetch_key(target).await
}

#[cfg(test)]
mod tests {
    use super::*;

    fn allowed_address(address: &str) -> bool {
        allowed(&Url::parse(address).unwrap())
    }

    #[test]
    fn allows_only_key_directory_paths_on_public_hosts() {
        assert!(allowed_address(
            "https://openpgpkey.example.org/.well-known/openpgpkey/example.org/hu/abc?l=anna"
        ));
        assert!(allowed_address("https://example.org/.well-known/openpgpkey/hu/abc"));
        assert!(!allowed_address("https://example.org/other"));
        assert!(!allowed_address("http://example.org/.well-known/openpgpkey/hu/abc"));
        assert!(!allowed_address("https://192.168.0.1/.well-known/openpgpkey/hu/abc"));
        assert!(!allowed_address("https://user@example.org/.well-known/openpgpkey/hu/abc"));
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
