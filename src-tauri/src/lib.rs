use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager};

struct CloseToTrayState(AtomicBool);

#[tauri::command]
fn set_close_to_tray(enabled: bool, state: tauri::State<'_, CloseToTrayState>) {
  state.0.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
fn get_close_to_tray(state: tauri::State<'_, CloseToTrayState>) -> bool {
  state.0.load(Ordering::Relaxed)
}

fn restore_main_window(app: &tauri::AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
  }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  tauri::Builder::default()
    .manage(CloseToTrayState(AtomicBool::new(true)))
    // single-instance must be registered before deep-link so secondary instance argv URLs
    // are forwarded to the primary instance's deep-link onOpenUrl listener.
    .plugin(tauri_plugin_single_instance::init(|app, _args, _cwd| {
      restore_main_window(app);
    }))
    .plugin(tauri_plugin_deep_link::init())
    .plugin(tauri_plugin_notification::init())
    .plugin(tauri_plugin_shell::init())
    // R110: signed self-update from GitHub Releases (latest.json) and restart after install.
    .plugin(tauri_plugin_updater::Builder::new().build())
    .plugin(tauri_plugin_process::init())
    .invoke_handler(tauri::generate_handler![set_close_to_tray, get_close_to_tray])
    .on_window_event(|window, event| {
      if window.label() == "main" {
        if let tauri::WindowEvent::CloseRequested { api, .. } = event {
          let close_to_tray = window
            .app_handle()
            .state::<CloseToTrayState>()
            .0
            .load(Ordering::Relaxed);
          if close_to_tray {
            api.prevent_close();
            let _ = window.hide();
          }
        }
      }
    })
    .setup(|app| {
      if cfg!(debug_assertions) {
        app.handle().plugin(
          tauri_plugin_log::Builder::default()
            .level(log::LevelFilter::Info)
            .build(),
        )?;
      }

      #[cfg(any(windows, target_os = "linux"))]
      {
        use tauri_plugin_deep_link::DeepLinkExt;
        if let Err(err) = app.deep_link().register_all() {
          log::warn!("Failed to register deep-link schemes: {err}");
        }
      }

      #[cfg(desktop)]
      {
        use tauri::menu::{Menu, MenuItem};
        use tauri::tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent};

        let tray_setup: tauri::Result<()> = (|| {
          let open_item = MenuItem::with_id(app, "open", "ChronoLedger 열기", true, None::<&str>)?;
          let quit_item = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
          let menu = Menu::with_items(app, &[&open_item, &quit_item])?;

          let mut builder = TrayIconBuilder::with_id("main-tray")
            .tooltip("ChronoLedger")
            .menu(&menu)
            .show_menu_on_left_click(false)
            .on_menu_event(|app_handle, event| match event.id.as_ref() {
              "open" => restore_main_window(app_handle),
              "quit" => app_handle.exit(0),
              _ => {}
            })
            .on_tray_icon_event(|tray, event| {
              if let TrayIconEvent::Click {
                button: MouseButton::Left,
                button_state: MouseButtonState::Up,
                ..
              } = event
              {
                restore_main_window(tray.app_handle());
              }
            });

          if let Some(icon) = app.default_window_icon() {
            builder = builder.icon(icon.clone());
          } else {
            log::warn!("Default window icon is missing; tray icon created without explicit icon");
          }

          let _tray = builder.build(app)?;
          Ok(())
        })();

        if let Err(err) = tray_setup {
          log::warn!("Failed to initialize system tray icon: {err}");
        }

        // R119 (B4): Background 60s poll event so hidden WebView2 windows still check notifications on schedule.
        let poll_handle = app.handle().clone();
        std::thread::spawn(move || loop {
          std::thread::sleep(std::time::Duration::from_secs(60));
          if let Err(err) = poll_handle.emit("chronoledger://poll-notifications", ()) {
            log::warn!("Failed to emit background notification poll event: {err}");
          }
        });
      }

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}
