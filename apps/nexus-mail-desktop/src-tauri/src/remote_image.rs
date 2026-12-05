// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-desktop/src-tauri/src/remote_image.rs
// Responsibility:   Implements remote_image.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
//! Remote images of a message, loaded only after the person allowed them. The webmail does
//! this through its image proxy; the desktop app has no server of its own, so the shell fetches the image
//! without cookies and without a referrer and serves it to the message frame under the `nmimg:` scheme.
//! Only public https hosts are fetched, images only, at most `MAX_IMAGE_BYTES`.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr, ToSocketAddrs};
use std::sync::Arc;
use std::time::Duration;

use percent_encoding::percent_decode_str;
use tauri::http::{header, Response, StatusCode};
use tauri_plugin_http::reqwest;
use url::{Host, Url};

pub const SCHEME: &str = "nmimg";
const MAX_IMAGE_BYTES: usize = 10 * 1024 * 1024;
const MAX_REDIRECTS: usize = 3;

fn private_v4(address: Ipv4Addr) -> bool {
    let [a, b, ..] = address.octets();
    address.is_loopback()
        || address.is_private()
        || address.is_link_local()
        || address.is_unspecified()
        || address.is_broadcast()
        || a == 0
        || (a == 100 && (64..128).contains(&b))
        || a >= 224
}

fn private_v6(address: Ipv6Addr) -> bool {
    if let Some(mapped) = address.to_ipv4_mapped() {
        return private_v4(mapped);
    }
    let first = address.segments()[0];
    address.is_loopback()
        || address.is_unspecified()
        || (first & 0xfe00) == 0xfc00
        || (first & 0xffc0) == 0xfe80
}

/// True for everything the shell must not fetch for a message: other schemes than https, names of the local
/// network and addresses that are not public.
pub fn is_blocked(target: &Url) -> bool {
    if target.scheme() != "https" {
        return true;
    }
    match target.host() {
        None => true,
        Some(Host::Ipv4(address)) => private_v4(address),
        Some(Host::Ipv6(address)) => private_v6(address),
        Some(Host::Domain(name)) => {
            let name = name.trim_end_matches('.').to_ascii_lowercase();
            !name.contains('.')
                || name.ends_with(".local")
                || name.ends_with(".localhost")
                || name.ends_with(".internal")
                || name.ends_with(".lan")
                || name.ends_with(".home.arpa")
        }
    }
}

/// The address a request for `nmimg://localhost/<encoded address>` asks for.
pub fn requested_address(path: &str) -> Option<Url> {
    let decoded = percent_decode_str(path.trim_start_matches('/'))
        .decode_utf8()
        .ok()?;
    Url::parse(&decoded).ok()
}

fn failure(status: StatusCode) -> Response<Vec<u8>> {
    Response::builder()
        .status(status)
        .header(header::CACHE_CONTROL, "no-store")
        .body(Vec::new())
        .unwrap_or_default()
}

/// The addresses of a name that are public; a name that resolves to the local network (a name set up to
/// point inside, or one that changes its answer between the check and the request) gets none.
fn public_only(found: Vec<SocketAddr>) -> Vec<SocketAddr> {
    found
        .into_iter()
        .filter(|address| match address.ip() {
            IpAddr::V4(v4) => !private_v4(v4),
            IpAddr::V6(v6) => !private_v6(v6),
        })
        .collect()
}

/// Resolver of the client: the connection goes only to the addresses `public_only` left, so the check of the
/// address cannot be bypassed by a name.
struct PublicResolver;

impl reqwest::dns::Resolve for PublicResolver {
    fn resolve(&self, name: reqwest::dns::Name) -> reqwest::dns::Resolving {
        let host = name.as_str().to_string();
        Box::pin(async move {
            let found = tauri::async_runtime::spawn_blocking(move || {
                (host.as_str(), 0u16)
                    .to_socket_addrs()
                    .map(Iterator::collect::<Vec<_>>)
            })
            .await
            .map_err(|error| Box::<dyn std::error::Error + Send + Sync>::from(error.to_string()))?
            .map_err(|error| Box::<dyn std::error::Error + Send + Sync>::from(error.to_string()))?;
            let public = public_only(found);
            if public.is_empty() {
                return Err(Box::<dyn std::error::Error + Send + Sync>::from(
                    "the name resolves only to non-public addresses",
                ));
            }
            Ok(Box::new(public.into_iter()) as reqwest::dns::Addrs)
        })
    }
}

/// A client that connects only to public addresses and follows only redirects to public https hosts; used for
/// everything the shell fetches on behalf of content that is not ours (remote images, key directories).
pub fn public_client() -> Result<reqwest::Client, reqwest::Error> {
    reqwest::Client::builder()
        .dns_resolver(Arc::new(PublicResolver))
        .timeout(Duration::from_secs(15))
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if is_blocked(attempt.url()) || attempt.previous().len() >= MAX_REDIRECTS {
                attempt.stop()
            } else {
                attempt.follow()
            }
        }))
        .build()
}

async fn fetch(target: Url) -> Result<(String, Vec<u8>), StatusCode> {
    let client = public_client().map_err(|_| StatusCode::BAD_GATEWAY)?;
    let mut response = client
        .get(target)
        .header(reqwest::header::ACCEPT, "image/*")
        .send()
        .await
        .map_err(|_| StatusCode::BAD_GATEWAY)?;
    if !response.status().is_success() {
        return Err(StatusCode::BAD_GATEWAY);
    }
    let kind = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|value| value.to_str().ok())
        .map(|value| {
            value
                .split(';')
                .next()
                .unwrap_or_default()
                .trim()
                .to_ascii_lowercase()
        })
        .unwrap_or_default();
    if !kind.starts_with("image/") {
        return Err(StatusCode::UNSUPPORTED_MEDIA_TYPE);
    }
    let mut body = Vec::new();
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|_| StatusCode::BAD_GATEWAY)?
    {
        if body.len() + chunk.len() > MAX_IMAGE_BYTES {
            return Err(StatusCode::PAYLOAD_TOO_LARGE);
        }
        body.extend_from_slice(&chunk);
    }
    Ok((kind, body))
}

/// Answers one request of the message frame.
pub async fn serve(path: String) -> Response<Vec<u8>> {
    let Some(target) = requested_address(&path) else {
        return failure(StatusCode::BAD_REQUEST);
    };
    if is_blocked(&target) {
        return failure(StatusCode::FORBIDDEN);
    }
    match fetch(target).await {
        Ok((kind, body)) => Response::builder()
            .status(StatusCode::OK)
            .header(header::CONTENT_TYPE, kind)
            .header(header::CACHE_CONTROL, "private, max-age=3600")
            .header("x-content-type-options", "nosniff")
            .body(body)
            .unwrap_or_default(),
        Err(status) => failure(status),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn blocked(address: &str) -> bool {
        is_blocked(&Url::parse(address).unwrap())
    }

    #[test]
    fn allows_public_https_hosts() {
        assert!(!blocked("https://cdn.example.com/a.png"));
        assert!(!blocked("https://93.184.216.34/a.png"));
        assert!(!blocked(
            "https://[2606:2800:220:1:248:1893:25c8:1946]/a.png"
        ));
    }

    #[test]
    fn blocks_other_schemes_and_the_local_network() {
        assert!(blocked("http://cdn.example.com/a.png"));
        assert!(blocked("file:///etc/passwd"));
        assert!(blocked("https://localhost/a.png"));
        assert!(blocked("https://printer/a.png"));
        assert!(blocked("https://nas.local/a.png"));
        assert!(blocked("https://router.home.arpa/a.png"));
        assert!(blocked("https://127.0.0.1/a.png"));
        assert!(blocked("https://10.1.2.3/a.png"));
        assert!(blocked("https://192.168.0.1/a.png"));
        assert!(blocked("https://172.16.5.5/a.png"));
        assert!(blocked("https://169.254.169.254/latest"));
        assert!(blocked("https://100.64.0.1/a.png"));
        assert!(blocked("https://[::1]/a.png"));
        assert!(blocked("https://[fd00::1]/a.png"));
        assert!(blocked("https://[fe80::1]/a.png"));
        assert!(blocked("https://[::ffff:10.0.0.1]/a.png"));
    }

    #[test]
    fn keeps_only_public_addresses_of_a_name() {
        let found: Vec<SocketAddr> = vec![
            "10.0.0.5:0".parse().unwrap(),
            "93.184.216.34:0".parse().unwrap(),
            "[fd00::1]:0".parse().unwrap(),
        ];
        let public = public_only(found);
        assert_eq!(
            public,
            vec!["93.184.216.34:0".parse::<SocketAddr>().unwrap()]
        );
        assert!(public_only(vec!["127.0.0.1:0".parse().unwrap()]).is_empty());
    }

    #[test]
    fn reads_the_requested_address_from_the_path() {
        let path = "/https%3A%2F%2Fcdn.example.com%2Fa.png%3Fv%3D1";
        assert_eq!(
            requested_address(path).unwrap().as_str(),
            "https://cdn.example.com/a.png?v=1"
        );
        assert!(requested_address("/nie%20adres").is_none());
        assert!(requested_address("/%FF").is_none());
    }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
