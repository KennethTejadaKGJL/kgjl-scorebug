use chrono::Local;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TeamState {
    pub name: String,
    pub score: u32,
    pub color_main: String,
    pub color_secondary: String,
    pub color_tertiary: String,
    pub color_quaternary: String,
    pub logo: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct LogEntry {
    pub system_time: String,
    pub game_clock: String,
    pub event: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GameState {
    pub left_team: TeamState,
    pub right_team: TeamState,
    pub main_logo: Option<String>,
    pub clock: String,
    pub period: String,
    pub shot_clock: String,
    pub shot_clock_tenths_mode: String,
    pub game_title: String,
    pub banner: String,
    pub game_time_ms: f64,
    pub shot_clock_ms: f64,
    pub clock_running: bool,
    pub shot_clock_running: bool,
    pub is_game_active: bool,
    pub log_entries: Vec<LogEntry>,
}

impl Default for GameState {
    fn default() -> Self {
        Self {
            left_team: TeamState {
                name: "AWAY".to_string(),
                score: 0,
                color_main: "#73110a".to_string(),
                color_secondary: "#ffecae".to_string(),
                color_tertiary: "#ffecae".to_string(),
                color_quaternary: "#efefef".to_string(),
                logo: None,
            },
            right_team: TeamState {
                name: "HOME".to_string(),
                score: 0,
                color_main: "#e9e9e9".to_string(),
                color_secondary: "#0a285b".to_string(),
                color_tertiary: "#0a285b".to_string(),
                color_quaternary: "#0a285b".to_string(),
                logo: None,
            },
            main_logo: None,
            clock: "10:00".to_string(),
            period: "1ST".to_string(),
            shot_clock: "24".to_string(),
            shot_clock_tenths_mode: "under10".to_string(),
            game_title: String::new(),
            banner: "KGJL SCOREBUG".to_string(),
            game_time_ms: 10.0 * 60.0 * 1000.0,
            shot_clock_ms: 24000.0,
            clock_running: false,
            shot_clock_running: false,
            is_game_active: false,
            log_entries: Vec::new(),
        }
    }
}

pub fn format_game_clock(ms: f64) -> String {
    let safe_ms = if ms.is_finite() { ms.max(0.0) } else { 0.0 };
    let ceiled_tenths = (safe_ms / 100.0).ceil() as i64;
    if ceiled_tenths < 600 {
        return format!("{:.1}", ceiled_tenths as f64 / 10.0);
    }
    let seconds = (safe_ms / 1000.0).ceil() as i64;
    let m = seconds / 60;
    let s = seconds % 60;
    format!("{m}:{s:02}")
}

pub fn format_shot_clock(ms: f64, tenths_mode: &str) -> String {
    if !ms.is_finite() || ms < 0.0 {
        return String::new();
    }
    let ceiled_tenths = (ms / 100.0).ceil() as i64;
    if tenths_mode == "always" {
        return format!("{:.1}", ceiled_tenths as f64 / 10.0);
    }
    let threshold = if tenths_mode == "under5" { 50 } else { 100 };
    if ceiled_tenths < threshold {
        return format!("{:.1}", ceiled_tenths as f64 / 10.0);
    }
    let seconds = (ms / 1000.0).ceil() as i64;
    seconds.to_string()
}

fn is_valid_tenths_mode(mode: &str) -> bool {
    matches!(mode, "under10" | "under5" | "always")
}

fn truncate_chars(s: &str, max_chars: usize) -> String {
    s.chars().take(max_chars).collect()
}

fn is_stale_vite_asset(logo: &str) -> bool {
    // Matches /assets/<name>-<hash>.<ext>
    if !logo.starts_with("/assets/") {
        return false;
    }
    let rest = &logo["/assets/".len()..];
    if let (Some(dash_idx), Some(dot_idx)) = (rest.rfind('-'), rest.rfind('.')) {
        dash_idx < dot_idx && dot_idx + 1 < rest.len()
    } else {
        false
    }
}

fn normalize_logo_value(val: &Value) -> Option<Option<String>> {
    match val {
        Value::Null => Some(None),
        Value::String(s) => {
            if s.is_empty() || is_stale_vite_asset(s) {
                Some(None)
            } else {
                Some(Some(s.clone()))
            }
        }
        _ => None,
    }
}

fn apply_team_patch(target: &mut TeamState, raw: &Value) -> Option<Value> {
    let obj = raw.as_object()?;
    let mut clean = Map::new();

    if let Some(name) = obj.get("name").and_then(|v| v.as_str()) {
        let trimmed = truncate_chars(name, 20);
        target.name = trimmed.clone();
        clean.insert("name".to_string(), Value::String(trimmed));
    }
    if let Some(score_val) = obj.get("score").and_then(|v| v.as_f64()) {
        if score_val.is_finite() {
            let clamped = score_val.floor().clamp(0.0, 999.0) as u32;
            target.score = clamped;
            clean.insert("score".to_string(), Value::from(clamped));
        }
    }
    if let Some(v) = obj.get("colorMain").and_then(|v| v.as_str()) {
        let c = truncate_chars(v, 32);
        target.color_main = c.clone();
        clean.insert("colorMain".to_string(), Value::String(c));
    }
    if let Some(v) = obj.get("colorSecondary").and_then(|v| v.as_str()) {
        let c = truncate_chars(v, 32);
        target.color_secondary = c.clone();
        clean.insert("colorSecondary".to_string(), Value::String(c));
    }
    if let Some(v) = obj.get("colorTertiary").and_then(|v| v.as_str()) {
        let c = truncate_chars(v, 32);
        target.color_tertiary = c.clone();
        clean.insert("colorTertiary".to_string(), Value::String(c));
    }
    if let Some(v) = obj.get("colorQuaternary").and_then(|v| v.as_str()) {
        let c = truncate_chars(v, 32);
        target.color_quaternary = c.clone();
        clean.insert("colorQuaternary".to_string(), Value::String(c));
    }
    if let Some(logo_val) = obj.get("logo") {
        if let Some(normalized) = normalize_logo_value(logo_val) {
            target.logo = normalized.clone();
            clean.insert(
                "logo".to_string(),
                normalized.map(Value::String).unwrap_or(Value::Null),
            );
        }
    }

    if clean.is_empty() {
        None
    } else {
        Some(Value::Object(clean))
    }
}

pub fn sanitize_loaded_state(raw: &Value) -> GameState {
    let mut base = GameState::default();
    let Some(obj) = raw.as_object() else {
        return base;
    };

    if let Some(left) = obj.get("leftTeam") {
        apply_team_patch(&mut base.left_team, left);
    }
    if let Some(right) = obj.get("rightTeam") {
        apply_team_patch(&mut base.right_team, right);
    }
    if let Some(main_logo) = obj.get("mainLogo") {
        if let Some(normalized) = normalize_logo_value(main_logo) {
            base.main_logo = normalized;
        }
    }
    if let Some(period) = obj.get("period").and_then(|v| v.as_str()) {
        base.period = truncate_chars(period, 12);
    }
    if let Some(title) = obj.get("gameTitle").and_then(|v| v.as_str()) {
        base.game_title = truncate_chars(title, 100);
    }
    if let Some(banner) = obj.get("banner").and_then(|v| v.as_str()) {
        base.banner = truncate_chars(banner, 200);
    }
    if let Some(mode) = obj.get("shotClockTenthsMode").and_then(|v| v.as_str()) {
        if is_valid_tenths_mode(mode) {
            base.shot_clock_tenths_mode = mode.to_string();
        }
    }
    if let Some(ms) = obj.get("gameTimeMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 0.0 {
            base.game_time_ms = ms.min(24.0 * 60.0 * 60.0 * 1000.0);
        }
    }
    if let Some(ms) = obj.get("shotClockMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() {
            base.shot_clock_ms = if ms < 0.0 {
                -1.0
            } else {
                ms.min(60.0 * 60.0 * 1000.0)
            };
        }
    }

    base.clock = format_game_clock(base.game_time_ms);
    base.shot_clock = format_shot_clock(base.shot_clock_ms, &base.shot_clock_tenths_mode);
    base.clock_running = false;
    base.shot_clock_running = false;
    base.is_game_active = obj
        .get("isGameActive")
        .and_then(|v| v.as_bool())
        .unwrap_or(true);

    if let Some(entries) = obj.get("logEntries") {
        if let Ok(parsed) = serde_json::from_value::<Vec<LogEntry>>(entries.clone()) {
            base.log_entries = parsed;
        }
    }

    base
}

pub fn format_game_log_text(state: &GameState) -> String {
    let now_str = Local::now().format("%Y-%m-%d %I:%M:%S %p").to_string();
    let title = if state.game_title.trim().is_empty() {
        "Unnamed Game"
    } else {
        state.game_title.as_str()
    };
    let away_name = if state.left_team.name.is_empty() {
        "AWAY"
    } else {
        state.left_team.name.as_str()
    };
    let home_name = if state.right_team.name.is_empty() {
        "HOME"
    } else {
        state.right_team.name.as_str()
    };

    let mut lines = vec![
        format!("GAME LOG: {title}"),
        format!("Generated: {now_str}"),
        "--------------------------------------------------".to_string(),
        format!("Away Team: {away_name} (Score: {})", state.left_team.score),
        format!("Home Team: {home_name} (Score: {})", state.right_team.score),
        format!("Period: {}", state.period),
        "--------------------------------------------------".to_string(),
        "ACTIVITY LOG:".to_string(),
    ];

    for entry in &state.log_entries {
        lines.push(format!(
            "[{}] [{}] {}",
            entry.system_time, entry.game_clock, entry.event
        ));
    }

    lines.push("--------------------------------------------------".to_string());
    lines.push(format!(
        "FINAL SCORE: {away_name} {} - {} {home_name}",
        state.left_team.score, state.right_team.score
    ));
    lines.push("--------------------------------------------------".to_string());

    lines.join("\n")
}

pub struct PatchResult {
    pub changed: bool,
    pub broadcast_patch: Option<Value>,
    pub force_save: bool,
    pub logged_events: Vec<String>,
}

pub struct TickResult {
    pub changed: bool,
    pub should_broadcast: bool,
    pub force_save: bool,
    pub sync_payload: Option<Value>,
    pub logged_events: Vec<String>,
}

pub struct GameEngine {
    pub state: GameState,
    last_tick_ms: Option<f64>,
}

impl GameEngine {
    pub fn new(initial: Option<Value>) -> Self {
        let state = match initial {
            Some(v) => sanitize_loaded_state(&v),
            None => GameState::default(),
        };
        Self {
            state,
            last_tick_ms: None,
        }
    }

    pub fn add_log_entry(&mut self, event: impl Into<String>) -> Option<String> {
        if !self.state.is_game_active {
            return None;
        }
        let text = event.into();
        let time_str = Local::now().format("%-I:%M:%S %p").to_string();
        self.state.log_entries.push(LogEntry {
            system_time: time_str,
            game_clock: self.state.clock.clone(),
            event: text.clone(),
        });
        Some(text)
    }

    pub fn start_game(&mut self, client_state: Option<&Value>, now_ms: f64) -> Vec<String> {
        if let Some(v) = client_state {
            self.apply_patch(v, now_ms, true);
        }
        self.state.is_game_active = true;
        let mut events = Vec::new();
        if self.state.log_entries.is_empty() {
            if let Some(ev) = self.add_log_entry("GAME STARTED") {
                events.push(ev);
            }
        }
        events
    }

    pub fn reset_game(&mut self) -> (GameState, Option<String>, Vec<String>) {
        let mut events = Vec::new();
        let mut log_text = None;
        if self.state.is_game_active {
            if let Some(ev) = self.add_log_entry("GAME ENDED") {
                events.push(ev);
            }
            if !self.state.log_entries.is_empty() {
                log_text = Some(format_game_log_text(&self.state));
            }
        }
        self.state = GameState::default();
        self.last_tick_ms = None;
        (self.state.clone(), log_text, events)
    }

    pub fn apply_patch(&mut self, patch: &Value, now_ms: f64, skip_logging: bool) -> PatchResult {
        let Some(obj) = patch.as_object() else {
            return PatchResult {
                changed: false,
                broadcast_patch: None,
                force_save: false,
                logged_events: Vec::new(),
            };
        };

        let was_any_running = self.state.clock_running || self.state.shot_clock_running;
        let was_clock_running = self.state.clock_running;
        let old_left_score = self.state.left_team.score;
        let old_right_score = self.state.right_team.score;
        let old_period = self.state.period.clone();

        let mut broadcast = Map::new();
        let mut changed = false;
        let mut force_save = false;

        if let Some(left_raw) = obj.get("leftTeam") {
            if let Some(clean_left) = apply_team_patch(&mut self.state.left_team, left_raw) {
                broadcast.insert("leftTeam".to_string(), clean_left);
                changed = true;
            }
        }

        if let Some(right_raw) = obj.get("rightTeam") {
            if let Some(clean_right) = apply_team_patch(&mut self.state.right_team, right_raw) {
                broadcast.insert("rightTeam".to_string(), clean_right);
                changed = true;
            }
        }

        if let Some(main_logo) = obj.get("mainLogo") {
            if let Some(normalized) = normalize_logo_value(main_logo) {
                self.state.main_logo = normalized.clone();
                broadcast.insert(
                    "mainLogo".to_string(),
                    normalized.map(Value::String).unwrap_or(Value::Null),
                );
                changed = true;
            }
        }

        if let Some(period) = obj.get("period").and_then(|v| v.as_str()) {
            let next_period = truncate_chars(period, 12);
            if next_period != self.state.period {
                self.state.period = next_period.clone();
                broadcast.insert("period".to_string(), Value::String(next_period));
                changed = true;
                force_save = true;
            }
        }

        if let Some(title) = obj.get("gameTitle").and_then(|v| v.as_str()) {
            let next_title = truncate_chars(title, 100);
            if next_title != self.state.game_title {
                self.state.game_title = next_title.clone();
                broadcast.insert("gameTitle".to_string(), Value::String(next_title));
                changed = true;
            }
        }

        if let Some(banner) = obj.get("banner").and_then(|v| v.as_str()) {
            let next_banner = truncate_chars(banner, 200);
            if next_banner != self.state.banner {
                self.state.banner = next_banner.clone();
                broadcast.insert("banner".to_string(), Value::String(next_banner));
                changed = true;
            }
        }

        if let Some(mode) = obj.get("shotClockTenthsMode").and_then(|v| v.as_str()) {
            if is_valid_tenths_mode(mode) && mode != self.state.shot_clock_tenths_mode {
                self.state.shot_clock_tenths_mode = mode.to_string();
                self.state.shot_clock =
                    format_shot_clock(self.state.shot_clock_ms, &self.state.shot_clock_tenths_mode);
                broadcast.insert(
                    "shotClockTenthsMode".to_string(),
                    Value::String(self.state.shot_clock_tenths_mode.clone()),
                );
                broadcast.insert(
                    "shotClock".to_string(),
                    Value::String(self.state.shot_clock.clone()),
                );
                changed = true;
                force_save = true;
            }
        }

        if let Some(ms) = obj.get("gameTimeMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 0.0 {
                let clamped = ms.min(24.0 * 60.0 * 60.0 * 1000.0);
                self.state.game_time_ms = clamped;
                self.state.clock = format_game_clock(clamped);
                broadcast.insert("gameTimeMs".to_string(), Value::from(clamped));
                broadcast.insert("clock".to_string(), Value::String(self.state.clock.clone()));
                changed = true;
            }
        }

        if let Some(ms) = obj.get("shotClockMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() {
                let mut clamped = if ms < 0.0 {
                    -1.0
                } else {
                    ms.min(60.0 * 60.0 * 1000.0)
                };
                if clamped == 0.0 && self.state.game_time_ms <= 24000.0 {
                    clamped = -1.0;
                }
                self.state.shot_clock_ms = clamped;
                self.state.shot_clock =
                    format_shot_clock(clamped, &self.state.shot_clock_tenths_mode);
                broadcast.insert("shotClockMs".to_string(), Value::from(clamped));
                broadcast.insert(
                    "shotClock".to_string(),
                    Value::String(self.state.shot_clock.clone()),
                );
                changed = true;
            }
        }

        if let Some(running) = obj.get("clockRunning").and_then(|v| v.as_bool()) {
            let target = running && self.state.game_time_ms > 0.0;
            if target != self.state.clock_running {
                self.state.clock_running = target;
                broadcast.insert("clockRunning".to_string(), Value::Bool(target));
                changed = true;
            }
        }

        if let Some(running) = obj.get("shotClockRunning").and_then(|v| v.as_bool()) {
            let target = running && self.state.shot_clock_ms > 0.0;
            if target != self.state.shot_clock_running {
                self.state.shot_clock_running = target;
                broadcast.insert("shotClockRunning".to_string(), Value::Bool(target));
                changed = true;
            }
        }

        let is_any_running = self.state.clock_running || self.state.shot_clock_running;
        if is_any_running && !was_any_running {
            self.last_tick_ms = Some(now_ms);
        } else if !is_any_running {
            self.last_tick_ms = None;
        }

        let mut logged_events = Vec::new();
        if !skip_logging && self.state.is_game_active {
            if self.state.left_team.score != old_left_score {
                let name = if self.state.left_team.name.is_empty() {
                    "AWAY".to_string()
                } else {
                    self.state.left_team.name.clone()
                };
                let score = self.state.left_team.score;
                if let Some(ev) =
                    self.add_log_entry(format!("{name} Score Changed: {old_left_score} -> {score}"))
                {
                    logged_events.push(ev);
                }
                force_save = true;
            }
            if self.state.right_team.score != old_right_score {
                let name = if self.state.right_team.name.is_empty() {
                    "HOME".to_string()
                } else {
                    self.state.right_team.name.clone()
                };
                let score = self.state.right_team.score;
                if let Some(ev) = self
                    .add_log_entry(format!("{name} Score Changed: {old_right_score} -> {score}"))
                {
                    logged_events.push(ev);
                }
                force_save = true;
            }
            if self.state.period != old_period {
                let new_period = self.state.period.clone();
                if let Some(ev) =
                    self.add_log_entry(format!("Period Changed: {old_period} -> {new_period}"))
                {
                    logged_events.push(ev);
                }
                force_save = true;
            }
            if was_clock_running && !self.state.clock_running {
                if let Some(ev) = self.add_log_entry("Game Clock Stopped") {
                    logged_events.push(ev);
                }
                force_save = true;
            } else if !was_clock_running && self.state.clock_running {
                if let Some(ev) = self.add_log_entry("Game Clock Started") {
                    logged_events.push(ev);
                }
            }
        }

        PatchResult {
            changed,
            broadcast_patch: if changed {
                Some(Value::Object(broadcast))
            } else {
                None
            },
            force_save,
            logged_events,
        }
    }

    pub fn tick(&mut self, now_ms: f64) -> TickResult {
        if !self.state.clock_running && !self.state.shot_clock_running {
            self.last_tick_ms = None;
            return TickResult {
                changed: false,
                should_broadcast: false,
                force_save: false,
                sync_payload: None,
                logged_events: Vec::new(),
            };
        }

        let raw_delta = match self.last_tick_ms {
            Some(prev) => now_ms - prev,
            None => 50.0,
        };
        let delta = raw_delta.clamp(0.0, 1000.0);
        self.last_tick_ms = Some(now_ms);

        if delta <= 0.0 {
            return TickResult {
                changed: false,
                should_broadcast: false,
                force_save: false,
                sync_payload: None,
                logged_events: Vec::new(),
            };
        }

        let prev_game_tenths = (self.state.game_time_ms / 100.0).ceil() as i64;
        let prev_shot_tenths = if self.state.shot_clock_ms < 0.0 {
            -1
        } else {
            (self.state.shot_clock_ms / 100.0).ceil() as i64
        };
        let prev_clock_running = self.state.clock_running;
        let prev_shot_clock_running = self.state.shot_clock_running;

        let mut force_save = false;
        let mut logged_events = Vec::new();

        if self.state.clock_running {
            let mut new_game_ms = self.state.game_time_ms - delta;
            if new_game_ms <= 0.0 {
                new_game_ms = 0.0;
                self.state.clock_running = false;
                self.state.shot_clock_running = false;
                force_save = true;
                if let Some(ev) = self.add_log_entry("Game Clock Expired (0.0)") {
                    logged_events.push(ev);
                }
            }
            self.state.game_time_ms = new_game_ms;
            self.state.clock = format_game_clock(new_game_ms);
        }

        if self.state.shot_clock_running {
            let mut new_shot_ms = self.state.shot_clock_ms - delta;
            if new_shot_ms <= 0.0 {
                new_shot_ms = if self.state.game_time_ms <= 24000.0 {
                    -1.0
                } else {
                    0.0
                };
                self.state.shot_clock_running = false;
                force_save = true;
            }
            self.state.shot_clock_ms = new_shot_ms;
            self.state.shot_clock =
                format_shot_clock(new_shot_ms, &self.state.shot_clock_tenths_mode);
        }

        if self.state.game_time_ms <= 24000.0 && self.state.shot_clock_ms == 0.0 {
            self.state.shot_clock_ms = -1.0;
            self.state.shot_clock = format_shot_clock(-1.0, &self.state.shot_clock_tenths_mode);
        }

        if !self.state.clock_running && !self.state.shot_clock_running {
            self.last_tick_ms = None;
        }

        let new_game_tenths = (self.state.game_time_ms / 100.0).ceil() as i64;
        let new_shot_tenths = if self.state.shot_clock_ms < 0.0 {
            -1
        } else {
            (self.state.shot_clock_ms / 100.0).ceil() as i64
        };

        let should_broadcast = new_game_tenths != prev_game_tenths
            || new_shot_tenths != prev_shot_tenths
            || self.state.clock_running != prev_clock_running
            || self.state.shot_clock_running != prev_shot_clock_running;

        let sync_payload = if should_broadcast {
            Some(serde_json::json!({
                "gameTimeMs": self.state.game_time_ms,
                "shotClockMs": self.state.shot_clock_ms,
                "clock": self.state.clock,
                "shotClock": self.state.shot_clock,
                "clockRunning": self.state.clock_running,
                "shotClockRunning": self.state.shot_clock_running,
            }))
        } else {
            None
        };

        TickResult {
            changed: true,
            should_broadcast,
            force_save,
            sync_payload,
            logged_events,
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_clock_formatting_rules() {
        assert_eq!(format_game_clock(600000.0), "10:00");
        assert_eq!(format_game_clock(59950.0), "1:00");
        assert_eq!(format_game_clock(59900.0), "59.9");
        assert_eq!(format_game_clock(2810.0), "2.9");
        assert_eq!(format_game_clock(0.0), "0.0");

        assert_eq!(format_shot_clock(24000.0, "under10"), "24");
        assert_eq!(format_shot_clock(9900.0, "under10"), "9.9");
        assert_eq!(format_shot_clock(9900.0, "under5"), "10");
        assert_eq!(format_shot_clock(4900.0, "under5"), "4.9");
        assert_eq!(format_shot_clock(24000.0, "always"), "24.0");
        assert_eq!(format_shot_clock(-1.0, "always"), "");
    }

    #[test]
    fn test_monotonic_tick_stops_both_clocks_at_zero() {
        let mut engine = GameEngine::new(None);
        engine.start_game(None, 0.0);
        engine.apply_patch(
            &json!({ "gameTimeMs": 250.0, "shotClockMs": 5000.0 }),
            0.0,
            false,
        );
        engine.apply_patch(
            &json!({ "clockRunning": true, "shotClockRunning": true }),
            1000.0,
            false,
        );

        let t1 = engine.tick(1020.0);
        assert!(t1.changed);
        assert!(!t1.should_broadcast);

        let t2 = engine.tick(1060.0);
        assert!(t2.should_broadcast);
        assert_eq!(engine.state.clock, "0.2");

        let t3 = engine.tick(1300.0);
        assert!(t3.should_broadcast);
        assert!(t3.force_save);
        assert_eq!(engine.state.game_time_ms, 0.0);
        assert!(!engine.state.clock_running);
        assert!(!engine.state.shot_clock_running);
    }

    #[test]
    fn test_sanitize_loaded_state_strips_vite_hashes() {
        let loaded = sanitize_loaded_state(&json!({
            "leftTeam": { "name": "AWAY", "score": 12, "logo": "/assets/left-team-logo-DCtpf8Ga.png" },
            "rightTeam": { "name": "HOME", "score": 15, "logo": "data:image/png;base64,AAA" },
            "mainLogo": "/assets/logo-js0bdjpb.png",
            "clockRunning": true,
            "shotClockRunning": true
        }));
        assert_eq!(loaded.left_team.logo, None);
        assert_eq!(
            loaded.right_team.logo,
            Some("data:image/png;base64,AAA".to_string())
        );
        assert_eq!(loaded.main_logo, None);
        assert!(!loaded.clock_running);
        assert!(!loaded.shot_clock_running);
        assert!(loaded.is_game_active);
    }

    #[test]
    fn test_away_home_logging_and_reset() {
        let mut engine = GameEngine::new(None);
        engine.start_game(
            Some(&json!({
                "leftTeam": { "name": "EAGLES" },
                "rightTeam": { "name": "TIGERS" }
            })),
            0.0,
        );
        let res = engine.apply_patch(
            &json!({ "leftTeam": { "score": 2 }, "rightTeam": { "score": 3 } }),
            100.0,
            false,
        );
        assert_eq!(res.logged_events.len(), 2);
        let (_state, log_text, _) = engine.reset_game();
        let text = log_text.expect("expected log text");
        assert!(text.contains("Away Team: EAGLES (Score: 2)"));
        assert!(text.contains("Home Team: TIGERS (Score: 3)"));
        assert!(text.contains("FINAL SCORE: EAGLES 2 - 3 TIGERS"));
    }
}
