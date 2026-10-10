//! Nexus Mail desktop: a native window around the webmail of the user's Nexus server. The webmail
//! keeps its server-side session (BFF, ADR-0021) in the window's cookie store; the shell adds what a
//! browser tab cannot do on its own: a dock/taskbar presence and opening links in the system browser.

use tauri::{WebviewUrl, WebviewWindowBuilder};
use url::Url;

/// Address of the webmail the window opens; `NEXUS_MAIL_URL` overrides it (development stacks).
pub fn webmail_url(configured: Option<&str>) -> Result<Url, url::ParseError> {
    Url::parse(configured.unwrap_or("https://mail.nexus.danaco-core.pl/"))
}

pub fn issuer_url(configured: Option<&str>) -> Result<Url, url::ParseError> {
    Url::parse(configured.unwrap_or("https://danaco-nexus.pl/"))
}

/// Other links open in the system browser; signing in at Nexus Home (`NEXUS_ISSUER`) stays here.
pub fn stays_in_window(target: &Url, webmail: &Url, issuer: &Url) -> bool {
    target.origin() == webmail.origin() || target.origin() == issuer.origin()
}

pub fn run() {
    let configured = std::env::var("NEXUS_MAIL_URL").ok();
    let webmail = webmail_url(configured.as_deref()).expect("NEXUS_MAIL_URL is not a valid URL");
    let configured_issuer = std::env::var("NEXUS_ISSUER").ok();
    let issuer = issuer_url(configured_issuer.as_deref()).expect("NEXUS_ISSUER is not a valid URL");
    tauri::Builder::default()
        // New-mail notifications: the webmail calls the plugin when JMAP push reports mail while
        // the window is hidden (capability `remote-webmail`).
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_opener::init())
        .setup(move |app| {
            let home = webmail.clone();
            WebviewWindowBuilder::new(app, "main", WebviewUrl::External(webmail.clone()))
                .title("Nexus Mail")
                .inner_size(1280.0, 820.0)
                .min_inner_size(720.0, 480.0)
                .on_navigation(move |target| {
                    if stays_in_window(target, &home, &issuer) {
                        return true;
                    }
                    // Cancelling the navigation alone would leave a dead click: hand the link over.
                    let _ = tauri_plugin_opener::open_url(target.as_str(), None::<&str>);
                    false
                })
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("the Nexus Mail window could not start");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn uses_the_configured_webmail_or_the_default() {
        assert_eq!(
            webmail_url(Some("http://127.0.0.1:13100/")).unwrap().port(),
            Some(13100)
        );
        assert_eq!(
            webmail_url(None).unwrap().host_str(),
            Some("mail.nexus.danaco-core.pl")
        );
        assert!(webmail_url(Some("not a url")).is_err());
    }

    #[test]
    fn keeps_same_origin_navigation_in_the_window() {
        let webmail = Url::parse("https://mail.example.com/").unwrap();
        let issuer = issuer_url(Some("https://konto.example.com/")).unwrap();
        assert!(stays_in_window(
            &Url::parse("https://mail.example.com/auth/login").unwrap(),
            &webmail,
            &issuer
        ));
        assert!(stays_in_window(
            &Url::parse("https://konto.example.com/oauth/authorize?client_id=x").unwrap(),
            &webmail,
            &issuer
        ));
        assert!(!stays_in_window(
            &Url::parse("https://example.org/").unwrap(),
            &webmail,
            &issuer
        ));
        assert_eq!(
            issuer_url(None).unwrap().host_str(),
            Some("danaco-nexus.pl")
        );
    }
}
