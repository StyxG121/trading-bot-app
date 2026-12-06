//! Read-only desktop shell for the paper dashboard.
//! The window loads the bundled UI and refuses other navigation and popups.

use tauri::webview::{NewWindowResponse, WebviewWindowBuilder};
use tauri::WebviewUrl;

fn navigation_allowed(url: &tauri::Url) -> bool {
    // The webview starts on about:blank before the bundled page loads.
    if url.as_str() == "about:blank" || url.as_str().starts_with("about:blank?") {
        return true;
    }
    if matches!(url.scheme(), "tauri" | "asset") {
        return true;
    }
    let host = url.host_str();
    if matches!(host, Some("tauri.localhost") | Some("asset.localhost")) {
        return matches!(url.scheme(), "http" | "https");
    }
    if cfg!(debug_assertions) && matches!(host, Some("localhost") | Some("127.0.0.1")) {
        return matches!(url.scheme(), "http" | "https");
    }
    false
}

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let _window = WebviewWindowBuilder::new(app, "main", WebviewUrl::App("index.html".into()))
                .title("Trading Bot")
                .inner_size(1920.0, 1080.0)
                .min_inner_size(960.0, 640.0)
                .maximized(true)
                .resizable(true)
                .center()
                .focused(true)
                .background_color(tauri::window::Color(5, 6, 5, 255))
                .disable_drag_drop_handler()
                .on_navigation(|url| navigation_allowed(url))
                .on_new_window(|_url, _features| NewWindowResponse::Deny)
                .build()?;
            Ok(())
        })
        .run(tauri::generate_context!())
        .expect("error while running Trading Bot");
}
