pub mod game_engine;
pub mod http_server;

use chrono::Local;
use game_engine::{sanitize_loaded_state, GameState};
use http_server::{
    detect_local_ip, load_saved_state, start_http_server, RunningServer, ServerCallbacks,
    ServerLogEvent,
};
use serde::Serialize;
use std::{
    collections::VecDeque,
    path::PathBuf,
    sync::{
        atomic::{AtomicBool, AtomicU16, AtomicU64, AtomicUsize, Ordering},
        Arc,
    },
};
use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    AppHandle, Emitter, Manager, State, WindowEvent,
};
use tauri_plugin_opener::OpenerExt;
use tokio::sync::Mutex;

const MAX_LOG_BUFFER: usize = 500;
const DEFAULT_PORT: u16 = 5173;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerStatus {
    pub running: bool,
    pub port: u16,
    pub local_ip: String,
    pub client_count: usize,
    pub error: Option<String>,
    pub data_dir: String,
    pub logs_dir: String,
    pub minimize_to_tray: bool,
    pub version: String,
}

pub struct AppManager {
    app: AppHandle,
    data_dir: PathBuf,
    logs_dir: PathBuf,
    running: Mutex<Option<RunningServer>>,
    port: AtomicU16,
    client_count: AtomicUsize,
    minimize_to_tray: AtomicBool,
    window_visible: AtomicBool,
    last_error: std::sync::Mutex<Option<String>>,
    logs: std::sync::Mutex<VecDeque<ServerLogEvent>>,
    next_log_id: AtomicU64,
    latest_state: std::sync::Mutex<GameState>,
}

impl AppManager {
    fn new(app: AppHandle, data_dir: PathBuf) -> Arc<Self> {
        let logs_dir = data_dir.join("Logs");
        let initial_state = load_saved_state(&data_dir)
            .map(|v| sanitize_loaded_state(&v))
            .unwrap_or_default();

        Arc::new(Self {
            app,
            data_dir,
            logs_dir,
            running: Mutex::new(None),
            port: AtomicU16::new(DEFAULT_PORT),
            client_count: AtomicUsize::new(0),
            minimize_to_tray: AtomicBool::new(true),
            window_visible: AtomicBool::new(true),
            last_error: std::sync::Mutex::new(None),
            logs: std::sync::Mutex::new(VecDeque::with_capacity(MAX_LOG_BUFFER)),
            next_log_id: AtomicU64::new(1),
            latest_state: std::sync::Mutex::new(initial_state),
        })
    }

    fn is_window_visible(&self) -> bool {
        self.window_visible.load(Ordering::Relaxed)
    }

    fn push_log(&self, level: &str, message: &str) {
        let entry = ServerLogEvent {
            id: self.next_log_id.fetch_add(1, Ordering::Relaxed),
            timestamp: Local::now().format("%H:%M:%S").to_string(),
            level: level.to_string(),
            message: message.to_string(),
        };
        if let Ok(mut buf) = self.logs.lock() {
            if buf.len() >= MAX_LOG_BUFFER {
                buf.pop_front();
            }
            buf.push_back(entry.clone());
        }
        if self.is_window_visible() {
            let _ = self.app.emit("server-log", &entry);
        }
    }

    async fn build_status(&self) -> ServerStatus {
        let guard = self.running.lock().await;
        let (running, port, local_ip, client_count) = match guard.as_ref() {
            Some(srv) => (true, srv.port, srv.local_ip.clone(), srv.client_count()),
            None => (
                false,
                self.port.load(Ordering::Relaxed),
                detect_local_ip(),
                0,
            ),
        };
        let error = self.last_error.lock().ok().and_then(|g| g.clone());
        ServerStatus {
            running,
            port,
            local_ip,
            client_count,
            error,
            data_dir: self.data_dir.display().to_string(),
            logs_dir: self.logs_dir.display().to_string(),
            minimize_to_tray: self.minimize_to_tray.load(Ordering::Relaxed),
            version: env!("CARGO_PKG_VERSION").to_string(),
        }
    }

    async fn emit_status(&self) -> ServerStatus {
        let status = self.build_status().await;
        let _ = self.app.emit("server-status", &status);
        status
    }

    async fn start(self: &Arc<Self>, requested_port: Option<u16>) -> Result<ServerStatus, String> {
        let target_port = requested_port.unwrap_or_else(|| self.port.load(Ordering::Relaxed));
        if target_port < 1024 {
            let msg = "Please choose a port between 1024 and 65535.".to_string();
            if let Ok(mut err) = self.last_error.lock() {
                *err = Some(msg.clone());
            }
            self.push_log("ERROR", &msg);
            self.emit_status().await;
            return Err(msg);
        }

        // Stop any existing instance first
        let existing = self.running.lock().await.take();
        if let Some(srv) = existing {
            srv.stop().await;
        }

        self.port.store(target_port, Ordering::Relaxed);
        if let Ok(mut err) = self.last_error.lock() {
            *err = None;
        }

        let callbacks: Arc<dyn ServerCallbacks> = self.clone();
        match start_http_server(target_port, self.data_dir.clone(), callbacks).await {
            Ok(srv) => {
                let state = srv.current_state().await;
                if let Ok(mut latest) = self.latest_state.lock() {
                    *latest = state.clone();
                }
                let _ = self.app.emit("game-state", &state);
                *self.running.lock().await = Some(srv);
                Ok(self.emit_status().await)
            }
            Err(err_msg) => {
                if let Ok(mut err) = self.last_error.lock() {
                    *err = Some(err_msg.clone());
                }
                self.push_log("ERROR", &err_msg);
                self.emit_status().await;
                Err(err_msg)
            }
        }
    }

    async fn stop(self: &Arc<Self>) -> ServerStatus {
        let existing = self.running.lock().await.take();
        if let Some(srv) = existing {
            let port = srv.port;
            let final_state = srv.current_state().await;
            if let Ok(mut latest) = self.latest_state.lock() {
                *latest = final_state;
            }
            srv.stop().await;
            self.push_log("WARN", &format!("Server on port {port} stopped."));
        }
        self.client_count.store(0, Ordering::Relaxed);
        if let Ok(mut err) = self.last_error.lock() {
            *err = None;
        }
        self.emit_status().await
    }

    async fn restart(self: &Arc<Self>, requested_port: Option<u16>) -> Result<ServerStatus, String> {
        let port = requested_port.unwrap_or_else(|| self.port.load(Ordering::Relaxed));
        self.push_log("INFO", &format!("Restarting server on port {port}..."));
        self.stop().await;
        self.start(Some(port)).await
    }
}

impl ServerCallbacks for AppManager {
    fn on_log(&self, level: &str, message: &str) {
        self.push_log(level, message);
    }

    fn on_state_changed(&self, state: &GameState) {
        if let Ok(mut latest) = self.latest_state.lock() {
            *latest = state.clone();
        }
        if self.is_window_visible() {
            if let Ok(wire) = state.to_wire_value() {
                let _ = self.app.emit("game-state", &wire);
            }
        }
    }

    fn on_state_patch(&self, patch: &serde_json::Value) {
        if self.is_window_visible() {
            let _ = self.app.emit("game-patch", patch);
        }
    }

    fn on_clients_changed(&self, count: usize) {
        self.client_count.store(count, Ordering::Relaxed);
        if self.is_window_visible() {
            let _ = self.app.emit("client-count", count);
        }
    }
}

#[tauri::command]
async fn get_server_status(manager: State<'_, Arc<AppManager>>) -> Result<ServerStatus, String> {
    Ok(manager.build_status().await)
}

#[tauri::command]
async fn get_game_state(manager: State<'_, Arc<AppManager>>) -> Result<serde_json::Value, String> {
    let state = {
        let guard = manager.running.lock().await;
        if let Some(srv) = guard.as_ref() {
            srv.current_state().await
        } else {
            drop(guard);
            manager
                .latest_state
                .lock()
                .map(|g| g.clone())
                .map_err(|_| "Failed to read game state".to_string())?
        }
    };
    state
        .to_wire_value()
        .map_err(|_| "Failed to serialize game state".to_string())
}

#[tauri::command]
fn get_logs(manager: State<'_, Arc<AppManager>>) -> Result<Vec<ServerLogEvent>, String> {
    manager
        .logs
        .lock()
        .map(|g| g.iter().cloned().collect())
        .map_err(|_| "Failed to read logs".to_string())
}

#[tauri::command]
fn clear_logs(manager: State<'_, Arc<AppManager>>) -> Result<(), String> {
    if let Ok(mut buf) = manager.logs.lock() {
        buf.clear();
    }
    Ok(())
}

#[tauri::command]
async fn start_server(
    manager: State<'_, Arc<AppManager>>,
    port: Option<u16>,
) -> Result<ServerStatus, String> {
    manager.inner().start(port).await
}

#[tauri::command]
async fn stop_server(manager: State<'_, Arc<AppManager>>) -> Result<ServerStatus, String> {
    Ok(manager.inner().stop().await)
}

#[tauri::command]
async fn restart_server(
    manager: State<'_, Arc<AppManager>>,
    port: Option<u16>,
) -> Result<ServerStatus, String> {
    manager.inner().restart(port).await
}

#[tauri::command]
async fn set_minimize_to_tray(
    manager: State<'_, Arc<AppManager>>,
    enabled: bool,
) -> Result<ServerStatus, String> {
    manager.minimize_to_tray.store(enabled, Ordering::Relaxed);
    Ok(manager.emit_status().await)
}

#[tauri::command]
fn open_external_url(app: AppHandle, url: String) -> Result<(), String> {
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|e| format!("Failed to open URL: {e}"))
}

#[tauri::command]
fn open_data_dir(app: AppHandle, manager: State<'_, Arc<AppManager>>) -> Result<(), String> {
    std::fs::create_dir_all(&manager.data_dir)
        .map_err(|e| format!("Failed to create data directory: {e}"))?;
    app.opener()
        .open_path(manager.data_dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open data folder: {e}"))
}

#[tauri::command]
fn open_logs_dir(app: AppHandle, manager: State<'_, Arc<AppManager>>) -> Result<(), String> {
    std::fs::create_dir_all(&manager.logs_dir)
        .map_err(|e| format!("Failed to create logs directory: {e}"))?;
    app.opener()
        .open_path(manager.logs_dir.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| format!("Failed to open logs folder: {e}"))
}

fn show_main_window(app: &AppHandle) {
    let mgr = app.state::<Arc<AppManager>>().inner().clone();
    let was_hidden = !mgr.window_visible.swap(true, Ordering::Relaxed);

    if let Some(win) = app.get_webview_window("main") {
        let _ = win.unminimize();
        let _ = win.show();
        let _ = win.set_focus();
    }

    if was_hidden {
        let app_clone = app.clone();
        tauri::async_runtime::spawn(async move {
            let status = mgr.build_status().await;
            let _ = app_clone.emit("server-status", &status);

            let state = {
                let guard = mgr.running.lock().await;
                if let Some(srv) = guard.as_ref() {
                    srv.current_state().await
                } else {
                    drop(guard);
                    mgr.latest_state
                        .lock()
                        .map(|g| g.clone())
                        .unwrap_or_default()
                }
            };
            if let Ok(wire) = state.to_wire_value() {
                let _ = app_clone.emit("game-state", &wire);
            }

            if let Ok(buf) = mgr.logs.lock() {
                let all_logs: Vec<ServerLogEvent> = buf.iter().cloned().collect();
                let _ = app_clone.emit("server-logs-sync", &all_logs);
            }
        });
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .setup(|app| {
            let data_dir = app
                .path()
                .app_data_dir()
                .unwrap_or_else(|_| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));
            let _ = std::fs::create_dir_all(&data_dir);

            let manager = AppManager::new(app.handle().clone(), data_dir);
            app.manage(manager.clone());

            // Build System Tray / Menu Bar icon
            let show_item = MenuItem::with_id(app, "show", "Show Launcher", true, None::<&str>)?;
            let open_cp_item =
                MenuItem::with_id(app, "open_cp", "Open Control Panel", true, None::<&str>)?;
            let restart_item =
                MenuItem::with_id(app, "restart", "Restart Server", true, None::<&str>)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit KGJL Scorebug", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[&show_item, &open_cp_item, &restart_item, &quit_item],
            )?;

            let mut tray_builder = TrayIconBuilder::new()
                .menu(&menu)
                .tooltip("KGJL Scorebug Server")
                .show_menu_on_left_click(false)
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        show_main_window(tray.app_handle());
                    }
                })
                .on_menu_event(|app_handle, event| {
                    let mgr = app_handle.state::<Arc<AppManager>>().inner().clone();
                    match event.id.as_ref() {
                        "show" => show_main_window(app_handle),
                        "open_cp" => {
                            let port = mgr.port.load(Ordering::Relaxed);
                            let url = format!("http://localhost:{port}/");
                            let _ = app_handle.opener().open_url(url, None::<&str>);
                        }
                        "restart" => {
                            tauri::async_runtime::spawn(async move {
                                let _ = mgr.restart(None).await;
                            });
                        }
                        "quit" => {
                            let app_clone = app_handle.clone();
                            tauri::async_runtime::spawn(async move {
                                mgr.stop().await;
                                app_clone.exit(0);
                            });
                        }
                        _ => {}
                    }
                });

            if let Some(icon) = app.default_window_icon() {
                tray_builder = tray_builder.icon(icon.clone());
            }
            let _ = tray_builder.build(app)?;

            // Auto-start server on launch
            let startup_mgr = manager.clone();
            tauri::async_runtime::spawn(async move {
                let _ = startup_mgr.start(Some(DEFAULT_PORT)).await;
            });

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let app_handle = window.app_handle().clone();
                let win_clone = window.clone();
                let mgr = app_handle.state::<Arc<AppManager>>().inner().clone();
                let minimize_enabled = mgr.minimize_to_tray.load(Ordering::Relaxed);

                api.prevent_close();
                tauri::async_runtime::spawn(async move {
                    let is_running = mgr.running.lock().await.is_some();
                    if minimize_enabled && is_running {
                        mgr.window_visible.store(false, Ordering::Relaxed);
                        let _ = win_clone.hide();
                        mgr.push_log(
                            "INFO",
                            "Launcher minimized to system tray. Server is still running.",
                        );
                    } else {
                        mgr.stop().await;
                        app_handle.exit(0);
                    }
                });
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_server_status,
            get_game_state,
            get_logs,
            clear_logs,
            start_server,
            stop_server,
            restart_server,
            set_minimize_to_tray,
            open_external_url,
            open_data_dir,
            open_logs_dir,
        ])
        .run(tauri::generate_context!())
        .expect("error while running KGJL Scorebug desktop app");
}
