#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]

use std::io::{self, BufRead};
use std::path::PathBuf;
use std::sync::atomic::{AtomicUsize, Ordering};
use tauri::webview::{DownloadEvent, NewWindowResponse, PageLoadEvent};
use tauri::{Manager, Url, WebviewUrl, WebviewWindowBuilder};

fn local_url(input: &str) -> Result<Url, &'static str> {
    let url = Url::parse(input).map_err(|_| "Geçersiz adres")?;
    if url.scheme() != "http"
        || url.host_str() != Some("127.0.0.1")
        || !matches!(url.port(), Some(1024..=65535))
        || !url.username().is_empty()
        || url.password().is_some()
    {
        return Err("Yalnızca LORN yerel sunucusu açılabilir");
    }
    Ok(url)
}

fn same_server(base: &Url, url: &Url) -> bool {
    url.origin() == base.origin() && url.username().is_empty() && url.password().is_none()
}

fn route(base: &Url, input: &str) -> Option<Url> {
    if !input.starts_with('/') || input.starts_with("//") || input.contains('\\') {
        return None;
    }
    base.join(input).ok().filter(|url| same_server(base, url))
}

// Windows shortcuts and macOS Finder launch this executable without a URL.
// Node starts a second instance with an explicit loopback URL for each webview.
#[cfg(any(target_os = "windows", target_os = "macos"))]
fn launch(setup: bool) -> Result<(), Box<dyn std::error::Error>> {
    let exe = std::env::current_exe()?;
    let dir = exe.parent().ok_or("Uygulama klasörü eksik")?;
    #[cfg(target_os = "windows")]
    let root = dir.parent().ok_or("Paket eksik")?.to_path_buf();
    #[cfg(target_os = "macos")]
    let root = dir.parent().ok_or("Paket eksik")?.join("Resources/app");
    let mut node = std::process::Command::new(root.join("bin").join(if cfg!(windows) {
        "node.exe"
    } else {
        "node"
    }));
    node.current_dir(&root).arg(root.join("desktop/start.cjs"));
    if setup {
        node.arg("--setup");
    }
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        node.creation_flags(0x08000000).spawn()?; // CREATE_NO_WINDOW
        Ok(())
    }
    #[cfg(target_os = "macos")]
    {
        use std::os::unix::process::CommandExt;
        Err(node.exec().into())
    }
}

fn main() -> Result<(), Box<dyn std::error::Error>> {
    #[cfg(any(target_os = "windows", target_os = "macos"))]
    match std::env::args().nth(1).as_deref() {
        None => return launch(false),
        Some("--setup") => return launch(true),
        Some(arg) if arg.starts_with("-psn_") => return launch(false),
        _ => {}
    }
    let mut args = std::env::args().skip(1);
    let input = args.next().ok_or("Yerel adres eksik")?;
    if input == "--version" {
        println!("LORN Tauri {}", env!("CARGO_PKG_VERSION"));
        return Ok(());
    }
    let start = local_url(&input)?;
    let profile = PathBuf::from(args.next().ok_or("Profil eksik")?);
    let setup = args.next().as_deref() == Some("--setup");
    let origin = start.clone();
    let documents = start.clone();
    let downloads = start.clone();
    let doc_profile = profile.clone();
    tauri::Builder::default()
        .setup(move |app| {
            let handle = app.handle().clone();
            let window =
                WebviewWindowBuilder::new(app, "main", WebviewUrl::External(start.clone()))
                    .title(if setup { "LORN · Kurulum" } else { "LORN" })
                    .inner_size(
                        if setup { 820.0 } else { 1360.0 },
                        if setup { 592.0 } else { 860.0 },
                    )
                    .min_inner_size(540.0, 420.0)
                    .data_directory(profile)
                    .disable_drag_drop_handler()
                    .on_navigation(move |url| same_server(&origin, url))
                    .on_new_window(move |url, _| {
                        if same_server(&documents, &url) {
                            static IDS: AtomicUsize = AtomicUsize::new(0);
                            let label = format!("source-{}", IDS.fetch_add(1, Ordering::Relaxed));
                            let allowed = documents.clone();
                            let _ = WebviewWindowBuilder::new(
                                &handle,
                                label,
                                WebviewUrl::External(url),
                            )
                            .title("LORN · Kaynak")
                            .data_directory(doc_profile.clone())
                            .on_navigation(move |u| same_server(&allowed, u))
                            .on_new_window(|_, _| NewWindowResponse::Deny)
                            .build();
                        }
                        NewWindowResponse::Deny
                    })
                    .on_download(move |_, event| match event {
                        DownloadEvent::Requested { url, .. } => same_server(&downloads, &url),
                        _ => true,
                    })
                    .on_page_load(|_, payload| {
                        if payload.event() == PageLoadEvent::Finished {
                            println!("LORN_WINDOW_READY");
                        }
                    })
                    .build()?;
            let exit = app.handle().clone();
            window.on_window_event(move |event| {
                if matches!(event, tauri::WindowEvent::Destroyed) {
                    exit.exit(0);
                }
            });
            // Only the local supervisor has the write end of this pipe.
            std::thread::spawn(move || {
                for command in io::stdin().lock().lines().map_while(Result::ok) {
                    match command.as_str() {
                        "quit" => break,
                        "focus" => (),
                        path => match route(&start, path) {
                            Some(url) => {
                                let _ = window.navigate(url);
                            }
                            None => continue,
                        },
                    }
                    let _ = window.unminimize();
                    let _ = window.set_focus();
                }
                window.app_handle().exit(0);
            });
            Ok(())
        })
        .run(tauri::generate_context!())?;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn only_local_server() {
        for url in [
            "https://example.org",
            "http://127.0.0.1:80",
            "http://127.0.0.1:3300@example.org",
            "file:///etc/hosts",
            "http://user@127.0.0.1:3300",
        ] {
            assert!(local_url(url).is_err());
        }
    }
    #[test]
    fn same_port_and_safe_routes() {
        let base = local_url("http://127.0.0.1:3300/library").unwrap();
        assert!(route(&base, "/notebooks?a=1").is_some());
        for path in [
            "//example.org",
            "/\\example.org",
            "javascript:void(0)",
            "https://example.org",
            "//127.0.0.1:3311",
        ] {
            assert!(route(&base, path).is_none());
        }
        assert!(!same_server(
            &base,
            &local_url("http://127.0.0.1:3301").unwrap()
        ));
    }
}
