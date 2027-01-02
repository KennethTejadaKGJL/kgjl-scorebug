pub mod game_engine;
pub mod http_server;

use chrono::Local;
use game_engine::{sanitize_loaded_state, GameState};
use http_server::{
    detect_local_ip, load_saved_state, start_http_server, ConnectedClient, RunningServer,
    ServerCallbacks, ServerLogEvent,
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
    AppHandle, Emitter, Manager, Position, Size, State, WebviewUrl, WebviewWindowBuilder,
    WindowEvent,
};
use tauri_plugin_opener::OpenerExt;
use tokio::sync::Mutex;

const MAX_LOG_BUFFER: usize = 500;
const DEFAULT_PORT: u16 = 5173;
const PROJECTOR_WINDOW_LABEL: &str = "tv-projector";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct MonitorInfo {
    pub index: usize,
    pub name: String,
    pub width: u32,
    pub height: u32,
    pub x: i32,
    pub y: i32,
    pub scale_factor: f64,
    pub is_primary: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectorStatus {
    pub open: bool,
    pub monitor_index: Option<usize>,
    pub monitor_name: Option<String>,
}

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
    projector_monitor: std::sync::Mutex<Option<(usize, String)>>,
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
            minimize_to_tray: AtomicBool::new(false),
            window_visible: AtomicBool::new(true),
            last_error: std::sync::Mutex::new(None),
            logs: std::sync::Mutex::new(VecDeque::with_capacity(MAX_LOG_BUFFER)),
            next_log_id: AtomicU64::new(1),
            latest_state: std::sync::Mutex::new(initial_state),
            projector_monitor: std::sync::Mutex::new(None),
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

    fn on_clients_list_changed(&self, clients: &[ConnectedClient]) {
        if self.is_window_visible() {
            let _ = self.app.emit("clients-updated", clients);
        }
    }

    fn on_close_projector(&self) {
        let app_clone = self.app.clone();
        tauri::async_runtime::spawn(async move {
            let mgr = app_clone.state::<Arc<AppManager>>().inner().clone();
            close_projector_window(&app_clone, &mgr);
        });
    }
}

#[tauri::command]
async fn get_clients(manager: State<'_, Arc<AppManager>>) -> Result<Vec<ConnectedClient>, String> {
    let guard = manager.running.lock().await;
    Ok(guard.as_ref().map(|s| s.list_clients()).unwrap_or_default())
}

#[tauri::command]
async fn get_blocked_ips(manager: State<'_, Arc<AppManager>>) -> Result<Vec<String>, String> {
    let guard = manager.running.lock().await;
    Ok(guard
        .as_ref()
        .map(|s| s.list_blocked_ips())
        .unwrap_or_default())
}

#[tauri::command]
async fn kick_client(manager: State<'_, Arc<AppManager>>, client_id: u64) -> Result<bool, String> {
    let guard = manager.running.lock().await;
    Ok(guard
        .as_ref()
        .map(|s| s.kick_client(client_id))
        .unwrap_or(false))
}

#[tauri::command]
async fn block_client_ip(
    manager: State<'_, Arc<AppManager>>,
    ip: String,
) -> Result<Vec<String>, String> {
    let guard = manager.running.lock().await;
    match guard.as_ref() {
        Some(srv) => srv.block_ip(ip),
        None => Err("Server is not running.".to_string()),
    }
}

#[tauri::command]
async fn unblock_client_ip(
    manager: State<'_, Arc<AppManager>>,
    ip: String,
) -> Result<Vec<String>, String> {
    let guard = manager.running.lock().await;
    Ok(guard
        .as_ref()
        .map(|s| s.unblock_ip(&ip))
        .unwrap_or_default())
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
async fn patch_game_state(
    manager: State<'_, Arc<AppManager>>,
    patch: serde_json::Value,
) -> Result<bool, String> {
    let guard = manager.running.lock().await;
    if let Some(srv) = guard.as_ref() {
        Ok(srv.apply_patch(patch).await)
    } else {
        Ok(false)
    }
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

#[derive(Debug, Clone, Copy, PartialEq)]
struct AppWindowSpec {
    label: &'static str,
    path: &'static str,
    title: &'static str,
    width: f64,
    height: f64,
    min_width: f64,
    min_height: f64,
}

const APP_WINDOW_SPECS: &[(&str, AppWindowSpec)] = &[
    (
        "control",
        AppWindowSpec {
            label: "app-control-panel",
            path: "/ControlPanel",
            title: "KGJL Scorebug — Control Panel",
            width: 1380.0,
            height: 860.0,
            min_width: 420.0,
            min_height: 620.0,
        },
    ),
    (
        "broadcast",
        AppWindowSpec {
            label: "app-broadcast-panel",
            path: "/BroadcastPanel",
            title: "KGJL Scorebug — Broadcast Panel",
            width: 1520.0,
            height: 920.0,
            min_width: 1024.0,
            min_height: 680.0,
        },
    ),
    (
        "stats",
        AppWindowSpec {
            label: "app-stats-panel",
            path: "/StatsPanel",
            title: "KGJL Scorebug — Stats Panel (Beta)",
            width: 1260.0,
            height: 820.0,
            min_width: 720.0,
            min_height: 580.0,
        },
    ),
    (
        "scoreboard",
        AppWindowSpec {
            label: "app-tv-scoreboard",
            path: "/TVScoreboard",
            title: "KGJL Scorebug — TV Scoreboard",
            width: 1280.0,
            height: 720.0,
            min_width: 640.0,
            min_height: 360.0,
        },
    ),
    (
        "main-overlay",
        AppWindowSpec {
            label: "app-main-overlay",
            path: "/MainOverlay",
            title: "KGJL Scorebug — Main Overlay",
            width: 1280.0,
            height: 720.0,
            min_width: 640.0,
            min_height: 360.0,
        },
    ),
    (
        "overlay2",
        AppWindowSpec {
            label: "app-overlay-2",
            path: "/Overlay2",
            title: "KGJL Scorebug — Overlay 2",
            width: 1280.0,
            height: 720.0,
            min_width: 640.0,
            min_height: 360.0,
        },
    ),
    (
        "overlay3",
        AppWindowSpec {
            label: "app-overlay-3",
            path: "/Overlay3",
            title: "KGJL Scorebug — Overlay 3",
            width: 1280.0,
            height: 720.0,
            min_width: 640.0,
            min_height: 360.0,
        },
    ),
];

fn resolve_app_window_spec(view: &str) -> Option<AppWindowSpec> {
    let key = view.trim().to_ascii_lowercase();
    APP_WINDOW_SPECS
        .iter()
        .find(|(k, _)| *k == key)
        .map(|(_, spec)| *spec)
}

fn open_or_focus_app_window(
    app: &AppHandle,
    manager: &AppManager,
    port: u16,
    view: &str,
) -> Result<(), String> {
    let spec = resolve_app_window_spec(view)
        .ok_or_else(|| format!("Unknown desktop window view: '{view}'"))?;

    if let Some(existing) = app.get_webview_window(spec.label) {
        let _ = existing.unminimize();
        let _ = existing.show();
        let _ = existing.set_focus();
        return Ok(());
    }

    let url = tauri::Url::parse(&format!("http://127.0.0.1:{port}{}", spec.path))
        .map_err(|e| format!("Invalid window URL: {e}"))?;

    let mut builder = WebviewWindowBuilder::new(app, spec.label, WebviewUrl::External(url))
        .title(spec.title)
        .inner_size(spec.width, spec.height)
        .min_inner_size(spec.min_width, spec.min_height)
        .resizable(true)
        .center();

    if let Some(icon) = app.default_window_icon() {
        builder = builder
            .icon(icon.clone())
            .map_err(|e| format!("Failed to attach window icon: {e}"))?;
    }

    let win = builder
        .build()
        .map_err(|e| format!("Failed to open {} window: {e}", spec.title))?;
    let _ = win.show();
    let _ = win.set_focus();

    manager.push_log("INFO", &format!("Opened native window: {}", spec.title));
    Ok(())
}

fn close_all_child_windows(app: &AppHandle) {
    if let Some(proj) = app.get_webview_window(PROJECTOR_WINDOW_LABEL) {
        let _ = proj.set_always_on_top(false);
        let _ = proj.set_fullscreen(false);
        let _ = proj.hide();
        let _ = proj.close();
    }
    for (_, spec) in APP_WINDOW_SPECS {
        if let Some(win) = app.get_webview_window(spec.label) {
            let _ = win.close();
        }
    }
}

#[tauri::command]
async fn open_app_window(
    app: AppHandle,
    manager: State<'_, Arc<AppManager>>,
    view: String,
) -> Result<(), String> {
    let port = {
        let guard = manager.running.lock().await;
        match guard.as_ref() {
            Some(srv) => srv.port,
            None => return Err("Start the server before opening this window.".to_string()),
        }
    };
    open_or_focus_app_window(&app, manager.inner(), port, &view)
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

fn build_projector_status(app: &AppHandle, manager: &AppManager) -> ProjectorStatus {
    let open = app.get_webview_window(PROJECTOR_WINDOW_LABEL).is_some();
    if !open {
        if let Ok(mut guard) = manager.projector_monitor.lock() {
            *guard = None;
        }
        return ProjectorStatus {
            open: false,
            monitor_index: None,
            monitor_name: None,
        };
    }
    let (monitor_index, monitor_name) = manager
        .projector_monitor
        .lock()
        .ok()
        .and_then(|g| g.clone())
        .map(|(i, n)| (Some(i), Some(n)))
        .unwrap_or((None, None));
    ProjectorStatus {
        open: true,
        monitor_index,
        monitor_name,
    }
}

#[tauri::command]
fn list_monitors(app: AppHandle) -> Result<Vec<MonitorInfo>, String> {
    let monitors = app
        .available_monitors()
        .map_err(|e| format!("Failed to list displays: {e}"))?;
    let primary_pos = app
        .primary_monitor()
        .ok()
        .flatten()
        .map(|m| (*m.position(), *m.size()));

    let mut result = Vec::with_capacity(monitors.len());
    for (index, mon) in monitors.into_iter().enumerate() {
        let pos = *mon.position();
        let size = *mon.size();
        let is_primary = primary_pos
            .map(|(p, s)| p == pos && s == size)
            .unwrap_or(index == 0);
        let raw_name = mon
            .name()
            .map(|s| s.trim().to_string())
            .filter(|s| !s.is_empty());
        let name = match raw_name {
            Some(n) => format!("Display {} ({n})", index + 1),
            None => format!("Display {}", index + 1),
        };
        result.push(MonitorInfo {
            index,
            name,
            width: size.width,
            height: size.height,
            x: pos.x,
            y: pos.y,
            scale_factor: mon.scale_factor(),
            is_primary,
        });
    }
    Ok(result)
}

#[tauri::command]
fn get_projector_status(
    app: AppHandle,
    manager: State<'_, Arc<AppManager>>,
) -> Result<ProjectorStatus, String> {
    Ok(build_projector_status(&app, manager.inner()))
}

#[tauri::command]
async fn open_tv_projector(
    app: AppHandle,
    manager: State<'_, Arc<AppManager>>,
    monitor_index: usize,
) -> Result<ProjectorStatus, String> {
    let port = {
        let guard = manager.running.lock().await;
        match guard.as_ref() {
            Some(srv) => srv.port,
            None => return Err("Start the server before opening the TV projector.".to_string()),
        }
    };

    let monitors = app
        .available_monitors()
        .map_err(|e| format!("Failed to enumerate displays: {e}"))?;
    let target = monitors
        .get(monitor_index)
        .ok_or_else(|| format!("Display #{} is no longer connected.", monitor_index + 1))?;

    let pos = *target.position();
    let size = *target.size();
    let display_name = target
        .name()
        .map(|s| s.trim().to_string())
        .filter(|s| !s.is_empty())
        .map(|n| format!("Display {} ({n})", monitor_index + 1))
        .unwrap_or_else(|| format!("Display {}", monitor_index + 1));

    // Reuse existing projector window when switching displays to avoid WebView2 destroy/create races
    if let Some(existing) = app.get_webview_window(PROJECTOR_WINDOW_LABEL) {
        let _ = existing.set_fullscreen(false);
        let _ = existing.set_position(Position::Physical(pos));
        let _ = existing.set_size(Size::Physical(size));
        let _ = existing.set_always_on_top(true);
        let _ = existing.set_fullscreen(true);
        let _ = existing.show();
        let _ = existing.set_focus();
    } else {
        let url = tauri::Url::parse(&format!("http://127.0.0.1:{port}/TVScoreboard"))
            .map_err(|e| format!("Invalid scoreboard URL: {e}"))?;

        let win = WebviewWindowBuilder::new(&app, PROJECTOR_WINDOW_LABEL, WebviewUrl::External(url))
            .title("KGJL Scorebug — TV Projector")
            .decorations(false)
            .always_on_top(true)
            .resizable(false)
            .skip_taskbar(true)
            .visible(false)
            .initialization_script(
                "window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); fetch('/api/projector/close', { method: 'POST' }).catch(() => {}); } });",
            )
            .build()
            .map_err(|e| format!("Failed to open TV projector window: {e}"))?;

        let _ = win.set_position(Position::Physical(pos));
        let _ = win.set_size(Size::Physical(size));
        let _ = win.set_fullscreen(true);
        let _ = win.show();
        let _ = win.set_focus();
    }

    if let Ok(mut guard) = manager.projector_monitor.lock() {
        *guard = Some((monitor_index, display_name.clone()));
    }

    manager.push_log(
        "INFO",
        &format!(
            "TV Scoreboard Projector opened fullscreen on {display_name} ({}×{}).",
            size.width, size.height
        ),
    );

    let status = build_projector_status(&app, manager.inner());
    let _ = app.emit("projector-status", &status);
    Ok(status)
}

fn close_projector_window(app: &AppHandle, manager: &AppManager) -> ProjectorStatus {
    if let Some(win) = app.get_webview_window(PROJECTOR_WINDOW_LABEL) {
        let _ = win.set_always_on_top(false);
        let _ = win.set_fullscreen(false);
        let _ = win.hide();
        let _ = win.close();
        manager.push_log("INFO", "TV Scoreboard Projector closed.");
    }
    if let Ok(mut guard) = manager.projector_monitor.lock() {
        *guard = None;
    }
    let status = ProjectorStatus {
        open: false,
        monitor_index: None,
        monitor_name: None,
    };
    let _ = app.emit("projector-status", &status);
    status
}

#[tauri::command]
async fn close_tv_projector(
    app: AppHandle,
    manager: State<'_, Arc<AppManager>>,
) -> Result<ProjectorStatus, String> {
    Ok(close_projector_window(&app, manager.inner()))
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

            let projector = build_projector_status(&app_clone, &mgr);
            let _ = app_clone.emit("projector-status", &projector);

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
            let open_bp_item =
                MenuItem::with_id(app, "open_bp", "Open Broadcast Panel", true, None::<&str>)?;
            let restart_item =
                MenuItem::with_id(app, "restart", "Restart Server", true, None::<&str>)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit KGJL Scorebug", true, None::<&str>)?;
            let menu = Menu::with_items(
                app,
                &[
                    &show_item,
                    &open_cp_item,
                    &open_bp_item,
                    &restart_item,
                    &quit_item,
                ],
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
                            let app_clone = app_handle.clone();
                            let port = mgr.port.load(Ordering::Relaxed);
                            let _ = open_or_focus_app_window(&app_clone, &mgr, port, "control");
                        }
                        "open_bp" => {
                            let app_clone = app_handle.clone();
                            let port = mgr.port.load(Ordering::Relaxed);
                            let _ = open_or_focus_app_window(&app_clone, &mgr, port, "broadcast");
                        }
                        "restart" => {
                            tauri::async_runtime::spawn(async move {
                                let _ = mgr.restart(None).await;
                            });
                        }
                        "quit" => {
                            let app_clone = app_handle.clone();
                            tauri::async_runtime::spawn(async move {
                                close_all_child_windows(&app_clone);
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
            let label = window.label();
            if label == PROJECTOR_WINDOW_LABEL {
                if matches!(event, WindowEvent::CloseRequested { .. } | WindowEvent::Destroyed) {
                    let app_handle = window.app_handle();
                    let mgr = app_handle.state::<Arc<AppManager>>();
                    if let Ok(mut guard) = mgr.projector_monitor.lock() {
                        *guard = None;
                    }
                    let _ = app_handle.emit(
                        "projector-status",
                        &ProjectorStatus {
                            open: false,
                            monitor_index: None,
                            monitor_name: None,
                        },
                    );
                }
                return;
            }

            if label == "main" {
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
                            close_all_child_windows(&app_handle);
                            mgr.stop().await;
                            app_handle.exit(0);
                        }
                    });
                }
            }
        })
        .invoke_handler(tauri::generate_handler![
            get_server_status,
            get_game_state,
            patch_game_state,
            get_logs,
            clear_logs,
            start_server,
            stop_server,
            restart_server,
            set_minimize_to_tray,
            open_external_url,
            open_app_window,
            open_data_dir,
            open_logs_dir,
            list_monitors,
            get_projector_status,
            open_tv_projector,
            close_tv_projector,
            get_clients,
            get_blocked_ips,
            kick_client,
            block_client_ip,
            unblock_client_ip,
        ])
        .run(tauri::generate_context!())
        .expect("error while running KGJL Scorebug desktop app");
}

#[cfg(test)]
mod tests {
    use super::resolve_app_window_spec;

    #[test]
    fn test_resolve_app_window_spec_all_views() {
        for (key, expected_path) in [
            ("control", "/ControlPanel"),
            ("broadcast", "/BroadcastPanel"),
            ("stats", "/StatsPanel"),
            ("scoreboard", "/TVScoreboard"),
            ("main-overlay", "/MainOverlay"),
            ("overlay2", "/Overlay2"),
            ("overlay3", "/Overlay3"),
        ] {
            let spec = resolve_app_window_spec(key).expect("expected valid window spec");
            assert_eq!(spec.path, expected_path);
            assert!(spec.title.starts_with("KGJL Scorebug"));
        }
        assert!(resolve_app_window_spec("unknown").is_none());
    }
}
