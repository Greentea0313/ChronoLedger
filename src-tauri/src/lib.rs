use std::path::PathBuf;
use std::sync::atomic::{AtomicBool, Ordering};
use tauri::{Emitter, Manager};

const DESKTOP_PREFS_FILE_NAME: &str = "desktop-prefs.json";
const AUTOSTART_ARG: &str = "--autostart";
const RESOLUTION_720P: &str = "720p";
const RESOLUTION_900P: &str = "900p";
const DEFAULT_STARTUP_RESOLUTION: &str = RESOLUTION_900P;

struct CloseToTrayState(AtomicBool);

#[derive(Debug, Default, serde::Serialize, serde::Deserialize)]
struct DesktopPrefs {
  #[serde(default)]
  startup_resolution: Option<String>,
}

fn normalize_startup_resolution(value: &str) -> Option<&'static str> {
  match value {
    RESOLUTION_720P => Some(RESOLUTION_720P),
    RESOLUTION_900P => Some(RESOLUTION_900P),
    _ => None,
  }
}

fn resolution_logical_size(resolution: &str) -> Option<(f64, f64)> {
  match resolution {
    RESOLUTION_720P => Some((1280.0, 720.0)),
    RESOLUTION_900P => Some((1600.0, 900.0)),
    _ => None,
  }
}

fn parse_startup_resolution_json(contents: &str) -> &'static str {
  serde_json::from_str::<DesktopPrefs>(contents)
    .ok()
    .and_then(|prefs| {
      prefs
        .startup_resolution
        .as_deref()
        .and_then(normalize_startup_resolution)
    })
    .unwrap_or(DEFAULT_STARTUP_RESOLUTION)
}

fn desktop_prefs_path(app: &tauri::AppHandle) -> Result<PathBuf, String> {
  let config_dir = app
    .path()
    .app_config_dir()
    .map_err(|err| format!("Failed to resolve app config directory: {err}"))?;
  Ok(config_dir.join(DESKTOP_PREFS_FILE_NAME))
}

fn read_startup_resolution(app: &tauri::AppHandle) -> String {
  let Ok(path) = desktop_prefs_path(app) else {
    return DEFAULT_STARTUP_RESOLUTION.to_string();
  };
  let Ok(contents) = std::fs::read_to_string(path) else {
    return DEFAULT_STARTUP_RESOLUTION.to_string();
  };
  parse_startup_resolution_json(&contents).to_string()
}

fn write_startup_resolution(app: &tauri::AppHandle, resolution: &str) -> Result<(), String> {
  let path = desktop_prefs_path(app)?;
  if let Some(parent) = path.parent() {
    std::fs::create_dir_all(parent)
      .map_err(|err| format!("Failed to create app config directory: {err}"))?;
  }
  let prefs = DesktopPrefs {
    startup_resolution: Some(resolution.to_string()),
  };
  let serialized = serde_json::to_string(&prefs)
    .map_err(|err| format!("Failed to serialize desktop prefs: {err}"))?;
  std::fs::write(&path, serialized)
    .map_err(|err| format!("Failed to write desktop prefs: {err}"))?;
  Ok(())
}

#[cfg(desktop)]
fn apply_startup_resolution_to_main(app: &tauri::AppHandle, resolution: &str) {
  let Some((width, height)) = resolution_logical_size(resolution) else {
    return;
  };
  let Some(window) = app.get_webview_window("main") else {
    return;
  };
  let is_fullscreen = window.is_fullscreen().unwrap_or(false);
  let is_maximized = window.is_maximized().unwrap_or(false);
  if !is_fullscreen && !is_maximized {
    if let Err(err) = window.set_size(tauri::Size::Logical(tauri::LogicalSize::new(width, height))) {
      log::warn!("Failed to set main window size to {width}x{height}: {err}");
    }
    if let Err(err) = window.center() {
      log::warn!("Failed to center main window: {err}");
    }
  }
}

#[cfg(not(desktop))]
fn apply_startup_resolution_to_main(_app: &tauri::AppHandle, _resolution: &str) {}

#[tauri::command]
fn set_close_to_tray(enabled: bool, state: tauri::State<'_, CloseToTrayState>) {
  state.0.store(enabled, Ordering::Relaxed);
}

#[tauri::command]
fn get_close_to_tray(state: tauri::State<'_, CloseToTrayState>) -> bool {
  state.0.load(Ordering::Relaxed)
}

#[tauri::command]
fn get_startup_resolution(app: tauri::AppHandle) -> String {
  read_startup_resolution(&app)
}

#[tauri::command]
fn set_startup_resolution(resolution: String, app: tauri::AppHandle) -> Result<String, String> {
  let Some(normalized) = normalize_startup_resolution(resolution.as_str()) else {
    return Err(format!("Unsupported startup resolution: {resolution}"));
  };
  write_startup_resolution(&app, normalized)?;
  apply_startup_resolution_to_main(&app, normalized);
  Ok(normalized.to_string())
}

/// 재시작 시 새 프로세스에 넘길 인자. 자동 시작 인자(`--autostart`)는 빼서 창이 숨겨지지 않게 함.
fn restart_args<I, S>(args: I) -> Vec<String>
where
  I: IntoIterator<Item = S>,
  S: AsRef<str>,
{
  args
    .into_iter()
    .skip(1)
    .map(|arg| arg.as_ref().to_string())
    .filter(|arg| arg != AUTOSTART_ARG)
    .collect()
}

/// `app.restart()`는 현재 인자를 그대로 넘겨 자동 시작 세션이면 창이 다시 트레이로 숨겨짐.
/// 인자에서 `--autostart`를 뺀 채 새 프로세스를 띄우고 종료함.
#[tauri::command]
fn restart_app(app: tauri::AppHandle) {
  let Ok(exe) = std::env::current_exe() else {
    app.restart();
  };
  // single-instance 잠금을 먼저 풀어야 새 프로세스가 기존 인스턴스로 오인되지 않음.
  app.cleanup_before_exit();
  if let Err(err) = std::process::Command::new(exe)
    .args(restart_args(std::env::args()))
    .spawn()
  {
    log::warn!("Failed to spawn restarted process: {err}");
  }
  std::process::exit(0);
}

fn restore_main_window(app: &tauri::AppHandle) {
  if let Some(window) = app.get_webview_window("main") {
    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
  }
}

fn has_autostart_arg<I, S>(args: I) -> bool
where
  I: IntoIterator<Item = S>,
  S: AsRef<str>,
{
  args.into_iter().any(|arg| arg.as_ref() == AUTOSTART_ARG)
}

#[cfg(any(all(windows, not(debug_assertions)), test))]
fn autostart_command_exe(command: &str) -> Option<&str> {
  let trimmed = command.trim();
  if trimmed.is_empty() {
    return None;
  }
  if let Some(rest) = trimmed.strip_prefix('"') {
    let end = rest.find('"')?;
    let exe = &rest[..end];
    return (!exe.is_empty()).then_some(exe);
  }
  trimmed.split_whitespace().next()
}

#[cfg(any(all(windows, not(debug_assertions)), test))]
fn autostart_command_matches_exe(command: &str, exe_path: &str) -> bool {
  autostart_command_exe(command)
    .is_some_and(|parsed| parsed.eq_ignore_ascii_case(exe_path))
}

#[cfg(any(all(windows, not(debug_assertions)), test))]
fn build_autostart_command(exe_path: &str) -> String {
  format!("\"{exe_path}\" {AUTOSTART_ARG}")
}

#[cfg(all(windows, not(debug_assertions)))]
fn repair_autostart_path(app: &tauri::AppHandle) {
  const RUN_SUBKEY: &str = r"Software\Microsoft\Windows\CurrentVersion\Run";
  let value_name = &app.package_info().name;

  let Ok(read_key) = windows_registry::CURRENT_USER.open(RUN_SUBKEY) else {
    return;
  };
  let Ok(existing) = read_key.get_string(value_name) else {
    return;
  };

  let exe_path = match std::env::current_exe() {
    Ok(path) => path,
    Err(err) => {
      log::warn!("Failed to resolve current executable for autostart repair: {err}");
      return;
    }
  };
  let Some(exe_str) = exe_path.to_str() else {
    log::warn!("Current executable path is not valid UTF-8; skipping autostart repair");
    return;
  };
  if exe_str.contains('"') {
    log::warn!("Current executable path contains double quote; skipping autostart repair");
    return;
  }

  if autostart_command_matches_exe(&existing, exe_str) {
    return;
  }

  let write_key = match windows_registry::CURRENT_USER
    .options()
    .read()
    .write()
    .open(RUN_SUBKEY)
  {
    Ok(key) => key,
    Err(err) => {
      log::warn!("Failed to open HKCU Run key for autostart repair: {err}");
      return;
    }
  };

  let updated = build_autostart_command(exe_str);
  if let Err(err) = write_key.set_string(value_name, &updated) {
    log::warn!("Failed to update autostart path in HKCU Run key: {err}");
  }
}

#[cfg(not(all(windows, not(debug_assertions))))]
fn repair_autostart_path(_app: &tauri::AppHandle) {}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
  let builder = tauri::Builder::default()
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
    .plugin(tauri_plugin_process::init());

  #[cfg(desktop)]
  let builder = builder.plugin(tauri_plugin_autostart::init(
    tauri_plugin_autostart::MacosLauncher::LaunchAgent,
    Some(vec![AUTOSTART_ARG]),
  ));

  builder
    .invoke_handler(tauri::generate_handler![
      set_close_to_tray,
      get_close_to_tray,
      get_startup_resolution,
      set_startup_resolution,
      restart_app
    ])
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

        let startup_resolution = read_startup_resolution(app.handle());
        if startup_resolution == RESOLUTION_720P {
          apply_startup_resolution_to_main(app.handle(), &startup_resolution);
        }

        if has_autostart_arg(std::env::args()) {
          if let Some(window) = app.get_webview_window("main") {
            let _ = window.hide();
          }
        }

        repair_autostart_path(app.handle());

        let tray_setup: tauri::Result<()> = (|| {
          let open_item = MenuItem::with_id(app, "open", "가챠노트 열기", true, None::<&str>)?;
          let restart_item = MenuItem::with_id(app, "restart", "재시작", true, None::<&str>)?;
          let quit_item = MenuItem::with_id(app, "quit", "종료", true, None::<&str>)?;
          let menu = Menu::with_items(app, &[&open_item, &restart_item, &quit_item])?;

          let mut builder = TrayIconBuilder::with_id("main-tray")
            .tooltip("가챠노트")
            .menu(&menu)
            .show_menu_on_left_click(false)
            .on_menu_event(|app_handle, event| match event.id.as_ref() {
              "open" => restore_main_window(app_handle),
              "restart" => restart_app(app_handle.clone()),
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
          if let Err(err) = poll_handle.emit("gachanote://poll-notifications", ()) {
            log::warn!("Failed to emit background notification poll event: {err}");
          }
        });
      }

      Ok(())
    })
    .run(tauri::generate_context!())
    .expect("error while building tauri application");
}

#[cfg(test)]
mod tests {
  use super::*;

  #[test]
  fn normalize_startup_resolution_accepts_only_720p_and_900p() {
    assert_eq!(normalize_startup_resolution("720p"), Some("720p"));
    assert_eq!(normalize_startup_resolution("900p"), Some("900p"));
    assert_eq!(normalize_startup_resolution("1080p"), None);
    assert_eq!(normalize_startup_resolution("720P"), None);
    assert_eq!(normalize_startup_resolution("../desktop-prefs.json"), None);
    assert_eq!(normalize_startup_resolution(""), None);
  }

  #[test]
  fn resolution_logical_size_matches_presets() {
    assert_eq!(resolution_logical_size("720p"), Some((1280.0, 720.0)));
    assert_eq!(resolution_logical_size("900p"), Some((1600.0, 900.0)));
    assert_eq!(resolution_logical_size("invalid"), None);
  }

  #[test]
  fn parse_startup_resolution_json_falls_back_to_900p_on_invalid_input() {
    assert_eq!(
      parse_startup_resolution_json(r#"{"startup_resolution":"720p"}"#),
      "720p"
    );
    assert_eq!(
      parse_startup_resolution_json(r#"{"startup_resolution":"900p"}"#),
      "900p"
    );
    assert_eq!(
      parse_startup_resolution_json(r#"{"startup_resolution":"1080p"}"#),
      "900p"
    );
    assert_eq!(parse_startup_resolution_json("not-json"), "900p");
    assert_eq!(parse_startup_resolution_json("{}"), "900p");
  }

  #[test]
  fn restart_args_drops_program_name_and_autostart_flag() {
    assert_eq!(
      restart_args(["GachaNote.exe", "--autostart", "--foo"]),
      vec!["--foo".to_string()]
    );
    assert!(restart_args(["GachaNote.exe"]).is_empty());
  }

  #[test]
  fn has_autostart_arg_detects_exact_flag() {
    assert!(!has_autostart_arg(["GachaNote.exe"]));
    assert!(has_autostart_arg(["GachaNote.exe", "--autostart"]));
    assert!(has_autostart_arg(["GachaNote.exe", "--foo", "--autostart", "--bar"]));
    assert!(!has_autostart_arg(["GachaNote.exe", "--autostart=false"]));
    assert!(!has_autostart_arg(["GachaNote.exe", "autostart"]));
  }

  #[test]
  fn autostart_command_exe_parses_quoted_unquoted_and_invalid_commands() {
    assert_eq!(
      autostart_command_exe(r#""C:\Program Files\GachaNote\GachaNote.exe" --autostart"#),
      Some(r"C:\Program Files\GachaNote\GachaNote.exe")
    );
    assert_eq!(
      autostart_command_exe(r"C:\GachaNote\app.exe --autostart"),
      Some(r"C:\GachaNote\app.exe")
    );
    assert_eq!(
      autostart_command_exe(r"  C:\GachaNote\app.exe  "),
      Some(r"C:\GachaNote\app.exe")
    );
    assert_eq!(
      autostart_command_exe(r#""C:\GachaNote\GachaNote.exe --autostart"#),
      None
    );
    assert_eq!(autostart_command_exe(""), None);
    assert_eq!(autostart_command_exe("   "), None);
    assert_eq!(autostart_command_exe(r#""""#), None);
  }

  #[test]
  fn autostart_command_matches_exe_compares_case_insensitively() {
    assert!(!autostart_command_matches_exe(
      r#""C:\Program Files\GachaNote\app.exe" --autostart"#,
      r"C:\Program Files\GachaNote\GachaNote.exe"
    ));
    assert!(autostart_command_matches_exe(
      r#""c:\program files\gachanote\gachanote.exe" --autostart"#,
      r"C:\Program Files\GachaNote\GachaNote.exe"
    ));
    assert!(!autostart_command_matches_exe(
      r#""C:\Program Files\GachaNote\GachaNote.exe"#,
      r"C:\Program Files\GachaNote\GachaNote.exe"
    ));
  }

  #[test]
  fn build_autostart_command_formats_quoted_path_with_arg() {
    assert_eq!(
      build_autostart_command(r"C:\Program Files\GachaNote\GachaNote.exe"),
      r#""C:\Program Files\GachaNote\GachaNote.exe" --autostart"#
    );
  }
}
