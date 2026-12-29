use crate::game_engine::{GameEngine, GameState};
use axum::{
    extract::{
        ws::{Message, WebSocket, WebSocketUpgrade},
        State,
    },
    http::{header, HeaderMap, StatusCode, Uri},
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use chrono::Local;
use futures_util::{SinkExt, StreamExt};
use rust_embed::RustEmbed;
use serde::Serialize;
use serde_json::{json, Value};
use std::{
    path::{Path, PathBuf},
    sync::{
        atomic::{AtomicBool, AtomicU64, AtomicUsize, Ordering},
        Arc,
    },
    time::{Duration, Instant},
};
use tokio::{
    net::TcpListener,
    sync::{broadcast, watch, Mutex, Notify},
    time::MissedTickBehavior,
};

#[derive(RustEmbed)]
#[folder = "../dist"]
struct DistAssets;

const SAVE_EPOCH_OFFSET_MS: u64 = 10_000;

fn format_etag(sha256: &[u8; 32]) -> String {
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut out = String::with_capacity(34);
    out.push('"');
    for &b in &sha256[..16] {
        out.push(HEX[(b >> 4) as usize] as char);
        out.push(HEX[(b & 0x0f) as usize] as char);
    }
    out.push('"');
    out
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ServerLogEvent {
    pub id: u64,
    pub timestamp: String,
    pub level: String,
    pub message: String,
}

pub trait ServerCallbacks: Send + Sync + 'static {
    fn on_log(&self, level: &str, message: &str);
    fn on_state_changed(&self, state: &GameState);
    fn on_state_patch(&self, patch: &Value);
    fn on_clients_changed(&self, count: usize);
}

struct SharedState {
    engine: Mutex<GameEngine>,
    broadcast_tx: broadcast::Sender<(Option<u64>, Arc<str>)>,
    tick_wake: Notify,
    persist_tx: watch::Sender<Option<Arc<GameState>>>,
    local_ip: String,
    data_dir: PathBuf,
    logs_dir: PathBuf,
    state_file: PathBuf,
    state_tmp_file: PathBuf,
    client_count: AtomicUsize,
    next_client_id: AtomicU64,
    is_game_active: AtomicBool,
    start_instant: Instant,
    last_save_ms: AtomicU64,
    callbacks: Arc<dyn ServerCallbacks>,
}

impl SharedState {
    fn now_ms(&self) -> f64 {
        self.start_instant.elapsed().as_secs_f64() * 1000.0
    }

    fn save_clock_ms(&self) -> u64 {
        (self.start_instant.elapsed().as_millis() as u64).saturating_add(SAVE_EPOCH_OFFSET_MS)
    }

    fn is_save_due(&self, min_interval_ms: u64) -> bool {
        let now = self.save_clock_ms();
        let last = self.last_save_ms.load(Ordering::Relaxed);
        now.saturating_sub(last) >= min_interval_ms
    }

    fn mark_saved_now(&self) {
        self.last_save_ms
            .store(self.save_clock_ms(), Ordering::Relaxed);
    }

    async fn persist_state_now(&self, state: &GameState) {
        if !state.is_game_active {
            return;
        }
        if let Err(e) = tokio::fs::create_dir_all(&self.data_dir).await {
            self.callbacks
                .on_log("ERROR", &format!("Failed to create data directory: {e}"));
            return;
        }
        match serde_json::to_string(state) {
            Ok(serialized) => {
                if let Err(e) = tokio::fs::write(&self.state_tmp_file, serialized).await {
                    self.callbacks
                        .on_log("ERROR", &format!("Failed writing temp gameState: {e}"));
                    return;
                }
                if let Err(e) = tokio::fs::rename(&self.state_tmp_file, &self.state_file).await {
                    self.callbacks
                        .on_log("ERROR", &format!("Failed renaming gameState.json: {e}"));
                    return;
                }
                self.mark_saved_now();
            }
            Err(e) => {
                self.callbacks
                    .on_log("ERROR", &format!("Failed serializing game state: {e}"));
            }
        }
    }

    fn enqueue_persist(&self, state: GameState) {
        if !state.is_game_active {
            return;
        }
        self.mark_saved_now();
        let _ = self.persist_tx.send(Some(Arc::new(state)));
    }

    async fn write_session_log(&self, log_text: String) {
        if let Err(e) = tokio::fs::create_dir_all(&self.logs_dir).await {
            self.callbacks
                .on_log("ERROR", &format!("Failed to create Logs directory: {e}"));
            return;
        }
        let stamp = Local::now().format("%Y-%m-%dT%H-%M-%S").to_string();
        let file_path = self.logs_dir.join(format!("Game_Log_{stamp}.txt"));
        match tokio::fs::write(&file_path, log_text).await {
            Ok(_) => {
                self.callbacks.on_log(
                    "INFO",
                    &format!("Session log saved to {}", file_path.display()),
                );
            }
            Err(e) => {
                self.callbacks
                    .on_log("ERROR", &format!("Failed to write session log: {e}"));
            }
        }
    }
}

pub struct RunningServer {
    pub port: u16,
    pub local_ip: String,
    shutdown_tx: watch::Sender<bool>,
    shared: Arc<SharedState>,
    server_task: tokio::task::JoinHandle<()>,
    tick_task: tokio::task::JoinHandle<()>,
    persist_task: tokio::task::JoinHandle<()>,
}

impl RunningServer {
    pub async fn stop(self) {
        let _ = self.shutdown_tx.send(true);
        self.shared.tick_wake.notify_waiters();
        let _ = self.tick_task.await;
        let _ = self.server_task.await;
        let _ = self.persist_task.await;
        let state_snapshot = {
            let guard = self.shared.engine.lock().await;
            guard.state.clone()
        };
        self.shared.persist_state_now(&state_snapshot).await;
        self.shared.callbacks.on_clients_changed(0);
    }

    pub async fn current_state(&self) -> GameState {
        self.shared.engine.lock().await.state.clone()
    }

    pub fn client_count(&self) -> usize {
        self.shared.client_count.load(Ordering::Relaxed)
    }
}

pub fn detect_local_ip() -> String {
    local_ip_address::local_ip()
        .map(|ip| ip.to_string())
        .unwrap_or_else(|_| "localhost".to_string())
}

pub fn load_saved_state(data_dir: &Path) -> Option<Value> {
    let state_file = data_dir.join("gameState.json");
    if !state_file.exists() {
        return None;
    }
    let content = std::fs::read_to_string(&state_file).ok()?;
    serde_json::from_str(&content).ok()
}

pub async fn start_http_server(
    port: u16,
    data_dir: PathBuf,
    callbacks: Arc<dyn ServerCallbacks>,
) -> Result<RunningServer, String> {
    let addr = format!("0.0.0.0:{port}");
    let listener = TcpListener::bind(&addr).await.map_err(|e| {
        if e.kind() == std::io::ErrorKind::AddrInUse {
            format!(
                "Port {port} is already in use by another application. Choose another port or stop the conflicting process."
            )
        } else {
            format!("Failed to bind port {port}: {e}")
        }
    })?;

    let local_ip = detect_local_ip();
    let initial = load_saved_state(&data_dir);
    if initial.is_some() {
        callbacks.on_log(
            "INFO",
            &format!(
                "Loaded saved game state from {}",
                data_dir.join("gameState.json").display()
            ),
        );
    }

    let engine = GameEngine::new(initial);
    let initial_active = engine.state.is_game_active;
    let initial_snapshot = engine.state.clone();
    let (broadcast_tx, _) = broadcast::channel::<(Option<u64>, Arc<str>)>(256);
    let (persist_tx, mut persist_rx) = watch::channel::<Option<Arc<GameState>>>(None);

    let shared = Arc::new(SharedState {
        engine: Mutex::new(engine),
        broadcast_tx,
        tick_wake: Notify::new(),
        persist_tx,
        local_ip: local_ip.clone(),
        logs_dir: data_dir.join("Logs"),
        state_file: data_dir.join("gameState.json"),
        state_tmp_file: data_dir.join("gameState.json.tmp"),
        data_dir,
        client_count: AtomicUsize::new(0),
        next_client_id: AtomicU64::new(1),
        is_game_active: AtomicBool::new(initial_active),
        start_instant: Instant::now(),
        last_save_ms: AtomicU64::new(0),
        callbacks: callbacks.clone(),
    });

    callbacks.on_state_changed(&initial_snapshot);
    callbacks.on_clients_changed(0);

    let app = Router::new()
        .route("/api/ip", get(api_ip))
        .route("/api/health", get(api_health))
        .route("/sync", get(ws_handler))
        .fallback(get(static_handler))
        .with_state(shared.clone());

    let (shutdown_tx, mut shutdown_rx_server) = watch::channel(false);
    let mut shutdown_rx_tick = shutdown_tx.subscribe();
    let mut shutdown_rx_persist = shutdown_tx.subscribe();

    // Background coalesced disk persistence task (never blocks clock tick or WS handlers)
    let persist_shared = shared.clone();
    let persist_task = tokio::spawn(async move {
        loop {
            tokio::select! {
                res = persist_rx.changed() => {
                    if res.is_err() {
                        break;
                    }
                    let latest = persist_rx.borrow_and_update().clone();
                    if let Some(snap) = latest {
                        persist_shared.persist_state_now(&snap).await;
                    }
                }
                _ = shutdown_rx_persist.changed() => {
                    if *shutdown_rx_persist.borrow() {
                        break;
                    }
                }
            }
        }
    });

    // Zero-idle-CPU tick loop: parks completely while all clocks are stopped
    let tick_shared = shared.clone();
    let tick_task = tokio::spawn(async move {
        loop {
            if *shutdown_rx_tick.borrow() {
                break;
            }

            let is_running = tick_shared.engine.lock().await.is_any_clock_running();
            if !is_running {
                tokio::select! {
                    _ = tick_shared.tick_wake.notified() => continue,
                    _ = shutdown_rx_tick.changed() => {
                        if *shutdown_rx_tick.borrow() {
                            break;
                        }
                    }
                }
            }

            let mut interval = tokio::time::interval(Duration::from_millis(50));
            interval.set_missed_tick_behavior(MissedTickBehavior::Skip);
            interval.tick().await; // consume immediate first tick

            loop {
                tokio::select! {
                    _ = interval.tick() => {
                        let now_ms = tick_shared.now_ms();
                        let save_due = tick_shared.is_save_due(10_000);
                        let (result, persist_snap, still_running) = {
                            let mut engine = tick_shared.engine.lock().await;
                            let r = engine.tick(now_ms);
                            let still = engine.is_any_clock_running();
                            let snap = if engine.state.is_game_active
                                && (r.force_save || (r.changed && save_due))
                            {
                                Some(engine.state.clone())
                            } else {
                                None
                            };
                            (r, snap, still)
                        };

                        if result.changed {
                            for ev in &result.logged_events {
                                tick_shared.callbacks.on_log("GAME", ev);
                            }

                            if let Some(snap) = persist_snap {
                                tick_shared.enqueue_persist(snap);
                            }

                            if result.should_broadcast {
                                if let Some(payload) = result.sync_payload {
                                    tick_shared.callbacks.on_state_patch(&payload);
                                    if let Ok(text) = serde_json::to_string(&payload) {
                                        let shared_text: Arc<str> = Arc::from(text);
                                        let _ = tick_shared.broadcast_tx.send((None, shared_text));
                                    }
                                }
                            }
                        }

                        if !still_running {
                            break;
                        }
                    }
                    _ = shutdown_rx_tick.changed() => {
                        if *shutdown_rx_tick.borrow() {
                            return;
                        }
                    }
                }
            }
        }
    });

    let server_task = tokio::spawn(async move {
        let server = axum::serve(listener, app).with_graceful_shutdown(async move {
            let _ = shutdown_rx_server.changed().await;
        });
        let _ = server.await;
    });

    callbacks.on_log(
        "INFO",
        &format!("Server listening on http://localhost:{port}/ (LAN: http://{local_ip}:{port}/)"),
    );

    Ok(RunningServer {
        port,
        local_ip,
        shutdown_tx,
        shared,
        server_task,
        tick_task,
        persist_task,
    })
}

async fn api_ip(State(state): State<Arc<SharedState>>) -> Json<Value> {
    Json(json!({ "ip": state.local_ip }))
}

async fn api_health(State(state): State<Arc<SharedState>>) -> Json<Value> {
    let is_game_active = state.is_game_active.load(Ordering::Relaxed);
    let clients = state.client_count.load(Ordering::Relaxed);
    Json(json!({
        "status": "ok",
        "isGameActive": is_game_active,
        "clients": clients
    }))
}

async fn static_handler(uri: Uri, headers: HeaderMap) -> Response {
    let path = uri.path().trim_start_matches('/');
    let requested = if path.is_empty() { "index.html" } else { path };

    let (asset, mime_path, is_hashed) = match DistAssets::get(requested) {
        Some(content) => (Some(content), requested, requested.starts_with("assets/")),
        None => (DistAssets::get("index.html"), "index.html", false),
    };

    match asset {
        Some(content) => {
            let etag = format_etag(&content.metadata.sha256_hash());
            let cache_control = if is_hashed {
                "public, max-age=31536000, immutable"
            } else {
                "no-cache"
            };

            if headers
                .get(header::IF_NONE_MATCH)
                .and_then(|v| v.to_str().ok())
                .is_some_and(|v| v == etag || v == "*")
            {
                return (
                    StatusCode::NOT_MODIFIED,
                    [
                        (header::ETAG, etag),
                        (header::CACHE_CONTROL, cache_control.to_string()),
                    ],
                )
                    .into_response();
            }

            let mime = mime_guess::from_path(mime_path).first_or_octet_stream();
            (
                [
                    (header::CONTENT_TYPE, mime.as_ref().to_string()),
                    (header::CACHE_CONTROL, cache_control.to_string()),
                    (header::ETAG, etag),
                ],
                content.data,
            )
                .into_response()
        }
        None => (
            StatusCode::NOT_FOUND,
            "Frontend build not found. Run `npm run build` first.",
        )
            .into_response(),
    }
}

async fn ws_handler(
    ws: WebSocketUpgrade,
    State(state): State<Arc<SharedState>>,
) -> impl IntoResponse {
    ws.max_message_size(2 * 1024 * 1024)
        .on_upgrade(move |socket| handle_socket(socket, state))
}

async fn handle_socket(socket: WebSocket, state: Arc<SharedState>) {
    let client_id = state.next_client_id.fetch_add(1, Ordering::Relaxed);
    let count = state.client_count.fetch_add(1, Ordering::Relaxed) + 1;
    state.callbacks.on_clients_changed(count);
    state
        .callbacks
        .on_log("INFO", &format!("Client connected (active clients: {count})"));

    let (mut sender, mut receiver) = socket.split();
    let mut rx = state.broadcast_tx.subscribe();
    let (direct_tx, mut direct_rx) = tokio::sync::mpsc::unbounded_channel::<String>();

    let write_task = tokio::spawn(async move {
        loop {
            tokio::select! {
                Some(direct_msg) = direct_rx.recv() => {
                    if sender.send(Message::Text(direct_msg.into())).await.is_err() {
                        break;
                    }
                }
                result = rx.recv() => {
                    match result {
                        Ok((origin_id, msg)) => {
                            if origin_id == Some(client_id) {
                                continue;
                            }
                            if sender.send(Message::Text(msg.as_ref().into())).await.is_err() {
                                break;
                            }
                        }
                        Err(broadcast::error::RecvError::Lagged(_)) => continue,
                        Err(broadcast::error::RecvError::Closed) => break,
                    }
                }
            }
        }
    });

    while let Some(Ok(msg)) = receiver.next().await {
        let text = match msg {
            Message::Text(t) => t.to_string(),
            Message::Close(_) => break,
            _ => continue,
        };

        let Ok(data) = serde_json::from_str::<Value>(&text) else {
            continue;
        };

        let msg_type = data.get("type").and_then(|v| v.as_str());

        if msg_type == Some("REQUEST_STATE") {
            let payload = {
                let engine = state.engine.lock().await;
                engine.state.to_wire_envelope("LOAD_STATE")
            };
            if let Ok(payload) = payload {
                let _ = direct_tx.send(payload);
            }
            continue;
        }

        if msg_type == Some("SAVE_STATE") {
            let now_ms = state.now_ms();
            let (snapshot, events, any_running, wire_payload) = {
                let mut engine = state.engine.lock().await;
                let events = engine.start_game(data.get("state"), now_ms);
                let any = engine.is_any_clock_running();
                let wire = engine.state.to_wire_envelope("LOAD_STATE");
                (engine.state.clone(), events, any, wire)
            };
            state
                .is_game_active
                .store(snapshot.is_game_active, Ordering::Relaxed);
            if any_running {
                state.tick_wake.notify_one();
            }
            for ev in events {
                state.callbacks.on_log("GAME", &ev);
            }
            state.callbacks.on_state_changed(&snapshot);
            state.enqueue_persist(snapshot);
            state
                .callbacks
                .on_log("INFO", "Game started and state saved.");
            if let Ok(payload) = wire_payload {
                let shared_text: Arc<str> = Arc::from(payload);
                let _ = state.broadcast_tx.send((None, shared_text));
            }
            continue;
        }

        if msg_type == Some("RESET_STATE") {
            let (snapshot, log_text, events, wire_payload) = {
                let mut engine = state.engine.lock().await;
                let (snap, log_text, events) = engine.reset_game();
                let wire = snap.to_wire_envelope("RESET_STATE");
                (snap, log_text, events, wire)
            };
            state
                .is_game_active
                .store(snapshot.is_game_active, Ordering::Relaxed);
            for ev in events {
                state.callbacks.on_log("GAME", &ev);
            }
            if let Some(text) = log_text {
                state.write_session_log(text).await;
            }
            // Clear any pending queued persist before removing files
            let _ = state.persist_tx.send(None);
            let _ = tokio::fs::remove_file(&state.state_file).await;
            let _ = tokio::fs::remove_file(&state.state_tmp_file).await;
            state.callbacks.on_state_changed(&snapshot);
            state
                .callbacks
                .on_log("INFO", "Game ended and scoreboard reset.");
            if let Ok(payload) = wire_payload {
                let shared_text: Arc<str> = Arc::from(payload);
                let _ = state.broadcast_tx.send((None, shared_text));
            }
            continue;
        }

        if msg_type == Some("LOG_EVENT") {
            if let Some(message) = data.get("message").and_then(|v| v.as_str()) {
                let (logged, snapshot) = {
                    let mut engine = state.engine.lock().await;
                    let ev = engine.add_log_entry(message);
                    let snap = if ev.is_some() && engine.state.is_game_active {
                        Some(engine.state.clone())
                    } else {
                        None
                    };
                    (ev, snap)
                };
                if let Some(ev) = logged {
                    state.callbacks.on_log("GAME", &ev);
                }
                if let Some(snap) = snapshot {
                    state.enqueue_persist(snap);
                }
            }
            continue;
        }

        // Partial state patch — check 2s persist throttle BEFORE cloning full GameState
        let now_ms = state.now_ms();
        let save_due = state.is_save_due(2_000);
        let (result, persist_snap, any_running) = {
            let mut engine = state.engine.lock().await;
            let res = engine.apply_patch(&data, now_ms, false);
            let any = engine.is_any_clock_running();
            let snap = if res.changed
                && engine.state.is_game_active
                && (res.force_save || save_due)
            {
                Some(engine.state.clone())
            } else {
                None
            };
            (res, snap, any)
        };

        if !result.changed {
            continue;
        }

        if any_running {
            state.tick_wake.notify_one();
        }

        for ev in result.logged_events {
            state.callbacks.on_log("GAME", &ev);
        }

        if let Some(snap) = persist_snap {
            state.enqueue_persist(snap);
        }

        if let Some(patch_val) = result.broadcast_patch {
            state.callbacks.on_state_patch(&patch_val);
            if let Ok(payload) = serde_json::to_string(&patch_val) {
                let shared_text: Arc<str> = Arc::from(payload);
                let _ = state.broadcast_tx.send((Some(client_id), shared_text));
            }
        }
    }

    write_task.abort();
    let remaining = state
        .client_count
        .fetch_sub(1, Ordering::Relaxed)
        .saturating_sub(1);
    state.callbacks.on_clients_changed(remaining);
    state.callbacks.on_log(
        "INFO",
        &format!("Client disconnected (active clients: {remaining})"),
    );
}
