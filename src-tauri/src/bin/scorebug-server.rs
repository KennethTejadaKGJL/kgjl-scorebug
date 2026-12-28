use kgjl_scorebug_lib::{
    game_engine::GameState,
    http_server::{start_http_server, ServerCallbacks},
};
use std::{path::PathBuf, sync::Arc};

struct ConsoleCallbacks;

impl ServerCallbacks for ConsoleCallbacks {
    fn on_log(&self, level: &str, message: &str) {
        println!("[{level}] {message}");
    }

    fn on_state_changed(&self, _state: &GameState) {}

    fn on_state_patch(&self, _patch: &serde_json::Value) {}

    fn on_clients_changed(&self, _count: usize) {}
}

#[tokio::main]
async fn main() {
    let port: u16 = std::env::var("PORT")
        .ok()
        .and_then(|v| v.parse().ok())
        .unwrap_or(5173);

    let data_dir = std::env::var("DATA_DIR")
        .map(PathBuf::from)
        .unwrap_or_else(|_| std::env::current_dir().unwrap_or_else(|_| PathBuf::from(".")));

    let callbacks: Arc<dyn ServerCallbacks> = Arc::new(ConsoleCallbacks);

    match start_http_server(port, data_dir, callbacks).await {
        Ok(running) => {
            println!("====================================================");
            println!("🏆 KGJL SCOREBUG v{} (Headless Rust Server)", env!("CARGO_PKG_VERSION"));
            println!("----------------------------------------------------");
            println!("Control Panel:  http://localhost:{}/", running.port);
            println!("OBS Overlay:    http://localhost:{}/?overlay=true", running.port);
            println!("TV Scoreboard:  http://localhost:{}/?scoreboard=true", running.port);
            println!("Stats (Beta):   http://localhost:{}/?stats=true", running.port);
            println!("LAN Mobile CP:  http://{}:{}/", running.local_ip, running.port);
            println!("====================================================");

            if tokio::signal::ctrl_c().await.is_ok() {
                println!("\n[INFO] Shutting down server and flushing state...");
            }
            running.stop().await;
        }
        Err(err) => {
            eprintln!("[ERROR] {err}");
            std::process::exit(1);
        }
    }
}
