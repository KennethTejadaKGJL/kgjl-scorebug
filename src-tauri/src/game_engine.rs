use chrono::Local;
use serde::{Deserialize, Serialize};
use serde_json::{Map, Value};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct TeamState {
    pub name: String,
    #[serde(default)]
    pub record: String,
    pub score: u32,
    pub fouls: u32,
    pub timeouts: u32,
    pub possession: bool,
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
pub struct StatItem {
    #[serde(default)]
    pub label: String,
    #[serde(default)]
    pub value: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct PlayerLowerThirdState {
    #[serde(default)]
    pub visible: bool,
    #[serde(default = "default_standalone_format")]
    pub format: String,
    #[serde(default = "default_lt_position")]
    pub position: String,
    #[serde(default)]
    pub player_number: String,
    #[serde(default)]
    pub player_name: String,
    #[serde(default = "default_lt_header_tag")]
    pub header_tag: String,
    #[serde(default)]
    pub headshot: Option<String>,
    #[serde(default = "default_lt_stats")]
    pub stats: Vec<StatItem>,
    #[serde(default)]
    pub ticker_note: String,
    #[serde(default)]
    pub auto_hide_sec: u32,
    #[serde(default = "default_empty_object")]
    pub payload: Value,
}

fn default_lt_position() -> String {
    "F".to_string()
}

fn default_lt_header_tag() -> String {
    "TONIGHT".to_string()
}

fn default_lt_stats() -> Vec<StatItem> {
    vec![
        StatItem {
            label: "PTS".to_string(),
            value: "0".to_string(),
        },
        StatItem {
            label: "3-PT FG".to_string(),
            value: "0-0".to_string(),
        },
        StatItem {
            label: "AST".to_string(),
            value: "0".to_string(),
        },
        StatItem {
            label: "REB".to_string(),
            value: "0".to_string(),
        },
    ]
}

impl Default for PlayerLowerThirdState {
    fn default() -> Self {
        Self {
            visible: false,
            format: default_standalone_format(),
            position: default_lt_position(),
            player_number: String::new(),
            player_name: String::new(),
            header_tag: default_lt_header_tag(),
            headshot: None,
            stats: default_lt_stats(),
            ticker_note: String::new(),
            auto_hide_sec: 0,
            payload: default_empty_object(),
        }
    }
}

fn default_empty_object() -> Value {
    Value::Object(Map::new())
}

fn default_true() -> bool {
    true
}

fn default_standalone_format() -> String {
    "player_card".to_string()
}

fn default_standalone_theme() -> String {
    "away".to_string()
}

fn default_standalone_position() -> String {
    "center".to_string()
}

fn default_ticker_label() -> String {
    "STAT ALERT".to_string()
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct CenterTickerState {
    #[serde(default)]
    pub active: bool,
    #[serde(default = "default_standalone_theme")]
    pub theme: String,
    #[serde(default = "default_ticker_label")]
    pub label: String,
    #[serde(default)]
    pub text: String,
    #[serde(default = "default_true")]
    pub gradient_sweep: bool,
    #[serde(default)]
    pub auto_hide_sec: u32,
    #[serde(default)]
    pub pulse_key: u32,
}

impl Default for CenterTickerState {
    fn default() -> Self {
        Self {
            active: false,
            theme: default_standalone_theme(),
            label: default_ticker_label(),
            text: String::new(),
            gradient_sweep: true,
            auto_hide_sec: 0,
            pulse_key: 0,
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct StandaloneLowerThirdState {
    #[serde(default)]
    pub visible: bool,
    #[serde(default = "default_standalone_format")]
    pub format: String,
    #[serde(default = "default_standalone_theme")]
    pub theme: String,
    #[serde(default = "default_standalone_position")]
    pub position: String,
    #[serde(default = "default_true")]
    pub replace_scorebug: bool,
    #[serde(default)]
    pub auto_hide_sec: u32,
    #[serde(default = "default_empty_object")]
    pub payload: Value,
}

impl Default for StandaloneLowerThirdState {
    fn default() -> Self {
        Self {
            visible: false,
            format: default_standalone_format(),
            theme: default_standalone_theme(),
            position: default_standalone_position(),
            replace_scorebug: true,
            auto_hide_sec: 0,
            payload: default_empty_object(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct SideSlabState {
    #[serde(default = "default_slab_title1")]
    pub title_line1: String,
    #[serde(default = "default_slab_title2")]
    pub title_line2: String,
    #[serde(default)]
    pub title_image: Option<String>,
    #[serde(default = "default_true")]
    pub show_league_logo: bool,
    #[serde(default = "default_slab_presenter")]
    pub presenter_label: String,
    #[serde(default)]
    pub sponsor_text: String,
    #[serde(default)]
    pub sponsor_image: Option<String>,
    #[serde(default = "default_slab_position")]
    pub position: String,
    #[serde(default = "default_true")]
    pub replace_scorebug: bool,
    #[serde(default = "default_slab_glass_opacity")]
    pub glass_opacity: f64,
}

fn default_slab_title1() -> String {
    "GAME NIGHT".to_string()
}

fn default_slab_title2() -> String {
    "LIVE".to_string()
}

fn default_slab_presenter() -> String {
    "presented by".to_string()
}

fn default_slab_position() -> String {
    "left".to_string()
}

fn default_slab_glass_opacity() -> f64 {
    0.78
}

impl Default for SideSlabState {
    fn default() -> Self {
        Self {
            title_line1: default_slab_title1(),
            title_line2: default_slab_title2(),
            title_image: None,
            show_league_logo: true,
            presenter_label: default_slab_presenter(),
            sponsor_text: String::new(),
            sponsor_image: None,
            position: default_slab_position(),
            replace_scorebug: true,
            glass_opacity: default_slab_glass_opacity(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct OverlayOutputState {
    #[serde(default)]
    pub scorebug_visible: bool,
    #[serde(default)]
    pub side_slab_visible: bool,
    #[serde(default)]
    pub standalone_lower_third: StandaloneLowerThirdState,
}

impl Default for OverlayOutputState {
    fn default() -> Self {
        Self {
            scorebug_visible: false,
            side_slab_visible: false,
            standalone_lower_third: StandaloneLowerThirdState::default(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct BroadcastGraphicsState {
    #[serde(default = "default_true")]
    pub scorebug_visible: bool,
    #[serde(default)]
    pub side_slab_visible: bool,
    #[serde(default)]
    pub side_slab: SideSlabState,
    #[serde(default)]
    pub center_ticker: CenterTickerState,
    #[serde(default)]
    pub left_lower_third: PlayerLowerThirdState,
    #[serde(default = "default_right_lower_third")]
    pub right_lower_third: PlayerLowerThirdState,
    #[serde(default)]
    pub standalone_lower_third: StandaloneLowerThirdState,
    #[serde(default)]
    pub overlay2: OverlayOutputState,
    #[serde(default = "default_overlay3_state")]
    pub overlay3: OverlayOutputState,
}

fn default_right_lower_third() -> PlayerLowerThirdState {
    PlayerLowerThirdState {
        position: "G".to_string(),
        ..PlayerLowerThirdState::default()
    }
}

fn default_overlay3_state() -> OverlayOutputState {
    OverlayOutputState {
        scorebug_visible: false,
        side_slab_visible: false,
        standalone_lower_third: StandaloneLowerThirdState {
            theme: "home".to_string(),
            ..StandaloneLowerThirdState::default()
        },
    }
}

impl Default for BroadcastGraphicsState {
    fn default() -> Self {
        Self {
            scorebug_visible: true,
            side_slab_visible: false,
            side_slab: SideSlabState::default(),
            center_ticker: CenterTickerState::default(),
            left_lower_third: PlayerLowerThirdState::default(),
            right_lower_third: default_right_lower_third(),
            standalone_lower_third: StandaloneLowerThirdState::default(),
            overlay2: OverlayOutputState::default(),
            overlay3: default_overlay3_state(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "camelCase")]
pub struct GameState {
    pub left_team: TeamState,
    pub right_team: TeamState,
    pub main_logo: Option<String>,
    pub clock: String,
    pub period: String,
    pub period_format: String,
    pub default_period_time_ms: f64,
    pub is_end_of_period: bool,
    pub is_final: bool,
    pub shot_clock: String,
    pub shot_clock_tenths_mode: String,
    pub full_shot_clock_ms: f64,
    pub short_shot_clock_ms: f64,
    pub timeout_clock: String,
    pub timeout_clock_ms: f64,
    pub timeout_clock_running: bool,
    pub team_timeout_duration_ms: f64,
    pub official_timeout_duration_ms: f64,
    pub broadcast_timeout_duration_ms: f64,
    pub timeouts_first_half: u32,
    pub timeouts_second_half: u32,
    pub timeouts_ot: u32,
    pub last_two_min_timeout_cap: u32,
    pub bonus_foul_threshold: u32,
    pub show_possession_arrows: bool,
    #[serde(default = "default_true")]
    pub show_timeouts_and_fouls: bool,
    #[serde(default)]
    pub show_team_records: bool,
    pub show_tv_sponsors: bool,
    pub tv_sponsor_left: String,
    pub tv_sponsor_right: String,
    pub game_title: String,
    pub banner: String,
    pub game_time_ms: f64,
    pub shot_clock_ms: f64,
    pub clock_running: bool,
    pub shot_clock_running: bool,
    pub is_game_active: bool,
    #[serde(default = "default_ui_theme")]
    pub ui_theme: String,
    #[serde(default = "default_ui_style")]
    pub ui_style: String,
    #[serde(default)]
    pub broadcast_graphics: BroadcastGraphicsState,
    pub log_entries: Vec<LogEntry>,
}

fn default_ui_theme() -> String {
    "dark".to_string()
}

fn default_ui_style() -> String {
    "obsidian".to_string()
}

impl Default for GameState {
    fn default() -> Self {
        Self {
            left_team: TeamState {
                name: "AWAY".to_string(),
                record: "0-0".to_string(),
                score: 0,
                fouls: 0,
                timeouts: 2,
                possession: false,
                color_main: "#73110a".to_string(),
                color_secondary: "#ffecae".to_string(),
                color_tertiary: "#ffecae".to_string(),
                color_quaternary: "#efefef".to_string(),
                logo: None,
            },
            right_team: TeamState {
                name: "HOME".to_string(),
                record: "0-0".to_string(),
                score: 0,
                fouls: 0,
                timeouts: 2,
                possession: false,
                color_main: "#e9e9e9".to_string(),
                color_secondary: "#0a285b".to_string(),
                color_tertiary: "#0a285b".to_string(),
                color_quaternary: "#0a285b".to_string(),
                logo: None,
            },
            main_logo: None,
            clock: "10:00".to_string(),
            period: "1ST".to_string(),
            period_format: "4quarters".to_string(),
            default_period_time_ms: 10.0 * 60.0 * 1000.0,
            is_end_of_period: false,
            is_final: false,
            shot_clock: "24".to_string(),
            shot_clock_tenths_mode: "under10".to_string(),
            full_shot_clock_ms: 24000.0,
            short_shot_clock_ms: 14000.0,
            timeout_clock: "1:00".to_string(),
            timeout_clock_ms: 60000.0,
            timeout_clock_running: false,
            team_timeout_duration_ms: 60000.0,
            official_timeout_duration_ms: 60000.0,
            broadcast_timeout_duration_ms: 60000.0,
            timeouts_first_half: 2,
            timeouts_second_half: 3,
            timeouts_ot: 1,
            last_two_min_timeout_cap: 2,
            bonus_foul_threshold: 4,
            show_possession_arrows: true,
            show_timeouts_and_fouls: true,
            show_team_records: false,
            show_tv_sponsors: true,
            tv_sponsor_left: "YOUR AD HERE".to_string(),
            tv_sponsor_right: "YOUR AD HERE".to_string(),
            game_title: String::new(),
            banner: "KGJL SCOREBUG".to_string(),
            game_time_ms: 10.0 * 60.0 * 1000.0,
            shot_clock_ms: 24000.0,
            clock_running: false,
            shot_clock_running: false,
            is_game_active: false,
            ui_theme: default_ui_theme(),
            ui_style: default_ui_style(),
            broadcast_graphics: BroadcastGraphicsState::default(),
            log_entries: Vec::new(),
        }
    }
}

impl GameState {
    /// Serializes the game state for WebSocket / IPC clients without `logEntries`
    /// (which only grows for server-side disk persistence and `Logs/` export).
    pub fn to_wire_value(&self) -> Result<Value, serde_json::Error> {
        let mut val = serde_json::to_value(self)?;
        if let Some(obj) = val.as_object_mut() {
            obj.remove("logEntries");
        }
        Ok(val)
    }

    pub fn to_wire_envelope(&self, msg_type: &str) -> Result<String, serde_json::Error> {
        let state_val = self.to_wire_value()?;
        serde_json::to_string(&serde_json::json!({
            "type": msg_type,
            "state": state_val
        }))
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

pub fn format_timeout_clock(ms: f64) -> String {
    let safe_ms = if ms.is_finite() { ms.max(0.0) } else { 0.0 };
    let seconds = (safe_ms / 1000.0).ceil() as i64;
    let m = seconds / 60;
    let s = seconds % 60;
    format!("{m}:{s:02}")
}

fn is_valid_tenths_mode(mode: &str) -> bool {
    matches!(mode, "under10" | "under5" | "always")
}

fn is_valid_period_format(fmt: &str) -> bool {
    matches!(fmt, "4quarters" | "2halves" | "1period")
}

fn is_final_regulation_period(period_format: &str, period: &str) -> bool {
    let p = period.to_uppercase();
    (period_format == "4quarters" && p == "4TH") || (period_format == "2halves" && p == "2ND")
}

fn truncate_chars(s: &str, max_chars: usize) -> String {
    s.chars().take(max_chars).collect()
}

fn is_stale_vite_asset(logo: &str) -> bool {
    if !logo.starts_with("/assets/") && !logo.starts_with("/src/assets/") {
        return false;
    }
    if logo.starts_with("/src/assets/") {
        return true;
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
    if let Some(record) = obj.get("record").and_then(|v| v.as_str()) {
        let trimmed = truncate_chars(record, 16);
        target.record = trimmed.clone();
        clean.insert("record".to_string(), Value::String(trimmed));
    }
    if let Some(score_val) = obj.get("score").and_then(|v| v.as_f64()) {
        if score_val.is_finite() {
            let clamped = score_val.floor().clamp(0.0, 999.0) as u32;
            target.score = clamped;
            clean.insert("score".to_string(), Value::from(clamped));
        }
    }
    if let Some(fouls_val) = obj.get("fouls").and_then(|v| v.as_f64()) {
        if fouls_val.is_finite() {
            let clamped = fouls_val.floor().clamp(0.0, 99.0) as u32;
            target.fouls = clamped;
            clean.insert("fouls".to_string(), Value::from(clamped));
        }
    }
    if let Some(to_val) = obj.get("timeouts").and_then(|v| v.as_f64()) {
        if to_val.is_finite() {
            let clamped = to_val.floor().clamp(0.0, 9.0) as u32;
            target.timeouts = clamped;
            clean.insert("timeouts".to_string(), Value::from(clamped));
        }
    }
    if let Some(poss) = obj.get("possession").and_then(|v| v.as_bool()) {
        target.possession = poss;
        clean.insert("possession".to_string(), Value::Bool(poss));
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

fn apply_standalone_lt_patch(
    slt: &mut StandaloneLowerThirdState,
    slt_obj: &Map<String, Value>,
) -> bool {
    let mut slt_changed = false;
    if let Some(v) = slt_obj.get("visible").and_then(|v| v.as_bool()) {
        if v != slt.visible {
            slt.visible = v;
            slt_changed = true;
        }
    }
    if let Some(v) = slt_obj.get("format").and_then(|v| v.as_str()) {
        if matches!(
            v,
            "player_card"
                | "player_splits"
                | "player_note"
                | "head_to_head"
                | "scoring_run"
                | "coach_official"
        ) && v != slt.format
        {
            slt.format = v.to_string();
            slt_changed = true;
        }
    }
    if let Some(v) = slt_obj.get("theme").and_then(|v| v.as_str()) {
        if matches!(v, "away" | "home" | "neutral") && v != slt.theme {
            slt.theme = v.to_string();
            slt_changed = true;
        }
    }
    if let Some(v) = slt_obj.get("position").and_then(|v| v.as_str()) {
        if matches!(v, "left" | "center" | "right") && v != slt.position {
            slt.position = v.to_string();
            slt_changed = true;
        }
    }
    if let Some(v) = slt_obj.get("replaceScorebug").and_then(|v| v.as_bool()) {
        if v != slt.replace_scorebug {
            slt.replace_scorebug = v;
            slt_changed = true;
        }
    }
    if let Some(v) = slt_obj.get("autoHideSec").and_then(|v| v.as_u64()) {
        let clamped = (v as u32).min(60);
        if clamped != slt.auto_hide_sec {
            slt.auto_hide_sec = clamped;
            slt_changed = true;
        }
    }
    if let Some(payload) = slt_obj.get("payload") {
        if payload.is_object() && payload != &slt.payload {
            slt.payload = payload.clone();
            slt_changed = true;
        }
    }
    slt_changed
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
    if let Some(fmt) = obj.get("periodFormat").and_then(|v| v.as_str()) {
        if is_valid_period_format(fmt) {
            base.period_format = fmt.to_string();
        }
    }
    if let Some(ms) = obj.get("defaultPeriodTimeMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 1000.0 {
            base.default_period_time_ms = ms.min(24.0 * 60.0 * 60.0 * 1000.0);
        }
    }
    if let Some(v) = obj.get("isEndOfPeriod").and_then(|v| v.as_bool()) {
        base.is_end_of_period = v;
    }
    if let Some(v) = obj.get("isFinal").and_then(|v| v.as_bool()) {
        base.is_final = v;
    }
    if let Some(title) = obj.get("gameTitle").and_then(|v| v.as_str()) {
        base.game_title = truncate_chars(title, 100);
    }
    if let Some(banner) = obj.get("banner").and_then(|v| v.as_str()) {
        base.banner = truncate_chars(banner, 200);
    }
    if let Some(theme) = obj.get("uiTheme").and_then(|v| v.as_str()) {
        if matches!(theme, "dark" | "light" | "amoled") {
            base.ui_theme = theme.to_string();
        }
    }
    if let Some(style) = obj.get("uiStyle").and_then(|v| v.as_str()) {
        if matches!(style, "obsidian" | "console") {
            base.ui_style = style.to_string();
        }
    }
    if let Some(bg_val) = obj.get("broadcastGraphics") {
        if let Ok(mut bg) = serde_json::from_value::<BroadcastGraphicsState>(bg_val.clone()) {
            bg.side_slab_visible = false;
            bg.center_ticker.active = false;
            bg.left_lower_third.visible = false;
            bg.right_lower_third.visible = false;
            bg.standalone_lower_third.visible = false;
            bg.overlay2.side_slab_visible = false;
            bg.overlay2.standalone_lower_third.visible = false;
            bg.overlay3.side_slab_visible = false;
            bg.overlay3.standalone_lower_third.visible = false;
            base.broadcast_graphics = bg;
        }
    }
    if let Some(mode) = obj.get("shotClockTenthsMode").and_then(|v| v.as_str()) {
        if is_valid_tenths_mode(mode) {
            base.shot_clock_tenths_mode = mode.to_string();
        }
    }
    if let Some(ms) = obj.get("fullShotClockMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 1000.0 {
            base.full_shot_clock_ms = ms.min(120000.0);
        }
    }
    if let Some(ms) = obj.get("shortShotClockMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 1000.0 {
            base.short_shot_clock_ms = ms.min(120000.0);
        }
    }
    if let Some(ms) = obj.get("timeoutClockMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 0.0 {
            base.timeout_clock_ms = ms.min(2.0 * 60.0 * 60.0 * 1000.0);
        }
    }
    if let Some(ms) = obj.get("teamTimeoutDurationMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 1000.0 {
            base.team_timeout_duration_ms = ms.min(3600000.0);
        }
    }
    if let Some(ms) = obj.get("officialTimeoutDurationMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 1000.0 {
            base.official_timeout_duration_ms = ms.min(3600000.0);
        }
    }
    if let Some(ms) = obj.get("broadcastTimeoutDurationMs").and_then(|v| v.as_f64()) {
        if ms.is_finite() && ms >= 1000.0 {
            base.broadcast_timeout_duration_ms = ms.min(3600000.0);
        }
    }
    if let Some(n) = obj.get("timeoutsFirstHalf").and_then(|v| v.as_f64()) {
        if n.is_finite() {
            base.timeouts_first_half = n.floor().clamp(0.0, 9.0) as u32;
        }
    }
    if let Some(n) = obj.get("timeoutsSecondHalf").and_then(|v| v.as_f64()) {
        if n.is_finite() {
            base.timeouts_second_half = n.floor().clamp(0.0, 9.0) as u32;
        }
    }
    if let Some(n) = obj.get("timeoutsOT").and_then(|v| v.as_f64()) {
        if n.is_finite() {
            base.timeouts_ot = n.floor().clamp(0.0, 9.0) as u32;
        }
    }
    if let Some(n) = obj.get("lastTwoMinTimeoutCap").and_then(|v| v.as_f64()) {
        if n.is_finite() {
            base.last_two_min_timeout_cap = n.floor().clamp(0.0, 9.0) as u32;
        }
    }
    if let Some(n) = obj.get("bonusFoulThreshold").and_then(|v| v.as_f64()) {
        if n.is_finite() {
            base.bonus_foul_threshold = n.floor().clamp(1.0, 20.0) as u32;
        }
    }
    if let Some(v) = obj.get("showPossessionArrows").and_then(|v| v.as_bool()) {
        base.show_possession_arrows = v;
    }
    if let Some(v) = obj.get("showTimeoutsAndFouls").and_then(|v| v.as_bool()) {
        base.show_timeouts_and_fouls = v;
    }
    if let Some(v) = obj.get("showTeamRecords").and_then(|v| v.as_bool()) {
        base.show_team_records = v;
    }
    if let Some(v) = obj.get("showTvSponsors").and_then(|v| v.as_bool()) {
        base.show_tv_sponsors = v;
    }
    if let Some(s) = obj.get("tvSponsorLeft").and_then(|v| v.as_str()) {
        base.tv_sponsor_left = truncate_chars(s, 60);
    }
    if let Some(s) = obj.get("tvSponsorRight").and_then(|v| v.as_str()) {
        base.tv_sponsor_right = truncate_chars(s, 60);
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
    base.timeout_clock = format_timeout_clock(base.timeout_clock_ms);
    base.clock_running = false;
    base.shot_clock_running = false;
    base.timeout_clock_running = false;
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
        format!(
            "Away Team: {away_name} (Score: {}, Fouls: {}, Timeouts Left: {})",
            state.left_team.score, state.left_team.fouls, state.left_team.timeouts
        ),
        format!(
            "Home Team: {home_name} (Score: {}, Fouls: {}, Timeouts Left: {})",
            state.right_team.score, state.right_team.fouls, state.right_team.timeouts
        ),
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
    pub is_graphics_only: bool,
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

    pub fn is_any_clock_running(&self) -> bool {
        self.state.clock_running
            || self.state.shot_clock_running
            || self.state.timeout_clock_running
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
            // Preserve live broadcastGraphics so starting a game from a non-graphics
            // client (e.g. Control Panel) never clobbers active lower-thirds or overlays.
            if let Some(obj) = v.as_object() {
                if obj.contains_key("broadcastGraphics") {
                    let mut filtered = obj.clone();
                    filtered.remove("broadcastGraphics");
                    self.apply_patch(&Value::Object(filtered), now_ms, true);
                } else {
                    self.apply_patch(v, now_ms, true);
                }
            }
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

    fn enforce_two_minute_rule(&mut self) -> (bool, bool) {
        let cap = self.state.last_two_min_timeout_cap;
        if cap == 0 {
            return (false, false);
        }
        if !is_final_regulation_period(&self.state.period_format, &self.state.period) {
            return (false, false);
        }
        if !(self.state.game_time_ms <= 120000.0 && self.state.game_time_ms > 0.0) {
            return (false, false);
        }

        let mut left_capped = false;
        let mut right_capped = false;
        if self.state.left_team.timeouts > cap {
            self.state.left_team.timeouts = cap;
            left_capped = true;
        }
        if self.state.right_team.timeouts > cap {
            self.state.right_team.timeouts = cap;
            right_capped = true;
        }
        (left_capped, right_capped)
    }

    pub fn apply_patch(&mut self, patch: &Value, now_ms: f64, skip_logging: bool) -> PatchResult {
        let Some(obj) = patch.as_object() else {
            return PatchResult {
                changed: false,
                broadcast_patch: None,
                force_save: false,
                is_graphics_only: false,
                logged_events: Vec::new(),
            };
        };

        let was_any_running = self.state.clock_running
            || self.state.shot_clock_running
            || self.state.timeout_clock_running;
        let was_clock_running = self.state.clock_running;
        let old_left_score = self.state.left_team.score;
        let old_right_score = self.state.right_team.score;
        let old_left_fouls = self.state.left_team.fouls;
        let old_right_fouls = self.state.right_team.fouls;
        let old_left_to = self.state.left_team.timeouts;
        let old_right_to = self.state.right_team.timeouts;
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

        if let Some(fmt) = obj.get("periodFormat").and_then(|v| v.as_str()) {
            if is_valid_period_format(fmt) && fmt != self.state.period_format {
                self.state.period_format = fmt.to_string();
                broadcast.insert("periodFormat".to_string(), Value::String(fmt.to_string()));
                changed = true;
                force_save = true;
            }
        }

        if let Some(ms) = obj.get("defaultPeriodTimeMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 1000.0 {
                let clamped = ms.min(24.0 * 60.0 * 60.0 * 1000.0);
                self.state.default_period_time_ms = clamped;
                broadcast.insert("defaultPeriodTimeMs".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(v) = obj.get("isEndOfPeriod").and_then(|v| v.as_bool()) {
            if v != self.state.is_end_of_period {
                self.state.is_end_of_period = v;
                broadcast.insert("isEndOfPeriod".to_string(), Value::Bool(v));
                changed = true;
                force_save = true;
            }
        }

        if let Some(v) = obj.get("isFinal").and_then(|v| v.as_bool()) {
            if v != self.state.is_final {
                self.state.is_final = v;
                broadcast.insert("isFinal".to_string(), Value::Bool(v));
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

        if let Some(theme) = obj.get("uiTheme").and_then(|v| v.as_str()) {
            if matches!(theme, "dark" | "light" | "amoled") && theme != self.state.ui_theme {
                self.state.ui_theme = theme.to_string();
                broadcast.insert("uiTheme".to_string(), Value::String(theme.to_string()));
                changed = true;
                force_save = true;
            }
        }

        if let Some(style) = obj.get("uiStyle").and_then(|v| v.as_str()) {
            if matches!(style, "obsidian" | "console") && style != self.state.ui_style {
                self.state.ui_style = style.to_string();
                broadcast.insert("uiStyle".to_string(), Value::String(style.to_string()));
                changed = true;
                force_save = true;
            }
        }

        if let Some(bg_obj) = obj.get("broadcastGraphics").and_then(|v| v.as_object()) {
            let mut bg_broadcast = Map::new();

            if let Some(v) = bg_obj.get("scorebugVisible").and_then(|v| v.as_bool()) {
                if v != self.state.broadcast_graphics.scorebug_visible {
                    self.state.broadcast_graphics.scorebug_visible = v;
                    bg_broadcast.insert("scorebugVisible".to_string(), Value::Bool(v));
                    changed = true;
                }
            }

            if let Some(v) = bg_obj.get("sideSlabVisible").and_then(|v| v.as_bool()) {
                if v != self.state.broadcast_graphics.side_slab_visible {
                    self.state.broadcast_graphics.side_slab_visible = v;
                    bg_broadcast.insert("sideSlabVisible".to_string(), Value::Bool(v));
                    changed = true;
                }
            }

            if let Some(ss_obj) = bg_obj.get("sideSlab").and_then(|v| v.as_object()) {
                let ss = &mut self.state.broadcast_graphics.side_slab;
                let mut ss_changed = false;
                if let Some(v) = ss_obj.get("titleLine1").and_then(|v| v.as_str()) {
                    let s = truncate_chars(v, 36);
                    if s != ss.title_line1 {
                        ss.title_line1 = s;
                        ss_changed = true;
                    }
                }
                if let Some(v) = ss_obj.get("titleLine2").and_then(|v| v.as_str()) {
                    let s = truncate_chars(v, 36);
                    if s != ss.title_line2 {
                        ss.title_line2 = s;
                        ss_changed = true;
                    }
                }
                if let Some(img_val) = ss_obj.get("titleImage") {
                    let next_img = if img_val.is_null() {
                        None
                    } else if let Some(s) = img_val.as_str() {
                        if s.is_empty() {
                            None
                        } else if s.starts_with("data:image/") && s.len() <= 600_000 {
                            Some(s.to_string())
                        } else {
                            ss.title_image.clone()
                        }
                    } else {
                        ss.title_image.clone()
                    };
                    if next_img != ss.title_image {
                        ss.title_image = next_img;
                        ss_changed = true;
                    }
                }
                if let Some(v) = ss_obj.get("showLeagueLogo").and_then(|v| v.as_bool()) {
                    if v != ss.show_league_logo {
                        ss.show_league_logo = v;
                        ss_changed = true;
                    }
                }
                if let Some(v) = ss_obj.get("presenterLabel").and_then(|v| v.as_str()) {
                    let s = truncate_chars(v, 28);
                    if s != ss.presenter_label {
                        ss.presenter_label = s;
                        ss_changed = true;
                    }
                }
                if let Some(v) = ss_obj.get("sponsorText").and_then(|v| v.as_str()) {
                    let s = truncate_chars(v, 36);
                    if s != ss.sponsor_text {
                        ss.sponsor_text = s;
                        ss_changed = true;
                    }
                }
                if let Some(img_val) = ss_obj.get("sponsorImage") {
                    let next_img = if img_val.is_null() {
                        None
                    } else if let Some(s) = img_val.as_str() {
                        if s.is_empty() {
                            None
                        } else if s.starts_with("data:image/") && s.len() <= 600_000 {
                            Some(s.to_string())
                        } else {
                            ss.sponsor_image.clone()
                        }
                    } else {
                        ss.sponsor_image.clone()
                    };
                    if next_img != ss.sponsor_image {
                        ss.sponsor_image = next_img;
                        ss_changed = true;
                    }
                }
                if let Some(v) = ss_obj.get("position").and_then(|v| v.as_str()) {
                    if matches!(v, "left" | "right") && v != ss.position {
                        ss.position = v.to_string();
                        ss_changed = true;
                    }
                }
                if let Some(v) = ss_obj.get("replaceScorebug").and_then(|v| v.as_bool()) {
                    if v != ss.replace_scorebug {
                        ss.replace_scorebug = v;
                        ss_changed = true;
                    }
                }
                if let Some(v) = ss_obj.get("glassOpacity").and_then(|v| v.as_f64()) {
                    if v.is_finite() {
                        let clamped = (v.clamp(0.45, 0.95) * 100.0).round() / 100.0;
                        if (clamped - ss.glass_opacity).abs() > f64::EPSILON {
                            ss.glass_opacity = clamped;
                            ss_changed = true;
                        }
                    }
                }
                if ss_changed {
                    if let Ok(val) = serde_json::to_value(&*ss) {
                        bg_broadcast.insert("sideSlab".to_string(), val);
                    }
                    changed = true;
                }
            }

            if let Some(ct_obj) = bg_obj.get("centerTicker").and_then(|v| v.as_object()) {
                let ct = &mut self.state.broadcast_graphics.center_ticker;
                let mut ct_changed = false;
                if let Some(v) = ct_obj.get("active").and_then(|v| v.as_bool()) {
                    if v != ct.active {
                        ct.active = v;
                        ct_changed = true;
                    }
                }
                if let Some(v) = ct_obj.get("theme").and_then(|v| v.as_str()) {
                    if matches!(v, "away" | "home" | "neutral") && v != ct.theme {
                        ct.theme = v.to_string();
                        ct_changed = true;
                    }
                }
                if let Some(v) = ct_obj.get("label").and_then(|v| v.as_str()) {
                    let s = truncate_chars(v, 24);
                    if s != ct.label {
                        ct.label = s;
                        ct_changed = true;
                    }
                }
                if let Some(v) = ct_obj.get("text").and_then(|v| v.as_str()) {
                    let s = truncate_chars(v, 140);
                    if s != ct.text {
                        ct.text = s;
                        ct_changed = true;
                    }
                }
                if let Some(v) = ct_obj.get("gradientSweep").and_then(|v| v.as_bool()) {
                    if v != ct.gradient_sweep {
                        ct.gradient_sweep = v;
                        ct_changed = true;
                    }
                }
                if let Some(v) = ct_obj.get("autoHideSec").and_then(|v| v.as_u64()) {
                    let clamped = (v as u32).min(60);
                    if clamped != ct.auto_hide_sec {
                        ct.auto_hide_sec = clamped;
                        ct_changed = true;
                    }
                }
                if let Some(v) = ct_obj.get("pulseKey").and_then(|v| v.as_u64()) {
                    let next_key = v as u32;
                    if next_key != ct.pulse_key {
                        ct.pulse_key = next_key;
                        ct_changed = true;
                    }
                }
                if ct_changed {
                    if let Ok(val) = serde_json::to_value(&*ct) {
                        bg_broadcast.insert("centerTicker".to_string(), val);
                    }
                    changed = true;
                }
            }

            if let Some(slt_obj) = bg_obj
                .get("standaloneLowerThird")
                .and_then(|v| v.as_object())
            {
                let slt = &mut self.state.broadcast_graphics.standalone_lower_third;
                if apply_standalone_lt_patch(slt, slt_obj) {
                    if let Ok(val) = serde_json::to_value(&*slt) {
                        bg_broadcast.insert("standaloneLowerThird".to_string(), val);
                    }
                    changed = true;
                }
            }

            for (key, is_left) in [("leftLowerThird", true), ("rightLowerThird", false)] {
                if let Some(lt_obj) = bg_obj.get(key).and_then(|v| v.as_object()) {
                    let lt = if is_left {
                        &mut self.state.broadcast_graphics.left_lower_third
                    } else {
                        &mut self.state.broadcast_graphics.right_lower_third
                    };
                    let mut lt_changed = false;
                    if let Some(v) = lt_obj.get("visible").and_then(|v| v.as_bool()) {
                        if v != lt.visible {
                            lt.visible = v;
                            lt_changed = true;
                        }
                    }
                    if let Some(v) = lt_obj.get("format").and_then(|v| v.as_str()) {
                        if matches!(
                            v,
                            "player_card"
                                | "player_splits"
                                | "player_note"
                                | "head_to_head"
                                | "scoring_run"
                                | "coach_official"
                        ) && v != lt.format
                        {
                            lt.format = v.to_string();
                            lt_changed = true;
                        }
                    }
                    if let Some(v) = lt_obj.get("position").and_then(|v| v.as_str()) {
                        let s = truncate_chars(v, 6);
                        if s != lt.position {
                            lt.position = s;
                            lt_changed = true;
                        }
                    }
                    if let Some(v) = lt_obj.get("playerNumber").and_then(|v| v.as_str()) {
                        let s = truncate_chars(v, 6);
                        if s != lt.player_number {
                            lt.player_number = s;
                            lt_changed = true;
                        }
                    }
                    if let Some(v) = lt_obj.get("playerName").and_then(|v| v.as_str()) {
                        let s = truncate_chars(v, 48);
                        if s != lt.player_name {
                            lt.player_name = s;
                            lt_changed = true;
                        }
                    }
                    if let Some(v) = lt_obj.get("headerTag").and_then(|v| v.as_str()) {
                        let s = truncate_chars(v, 28);
                        if s != lt.header_tag {
                            lt.header_tag = s;
                            lt_changed = true;
                        }
                    }
                    if let Some(hs_val) = lt_obj.get("headshot") {
                        let next_hs = if hs_val.is_null() {
                            None
                        } else if let Some(s) = hs_val.as_str() {
                            if s.is_empty() || s.len() > 600_000 {
                                None
                            } else {
                                Some(s.to_string())
                            }
                        } else {
                            lt.headshot.clone()
                        };
                        if next_hs != lt.headshot {
                            lt.headshot = next_hs;
                            lt_changed = true;
                        }
                    }
                    if let Some(arr) = lt_obj.get("stats").and_then(|v| v.as_array()) {
                        let mut next_stats = Vec::with_capacity(4);
                        for item in arr.iter().take(4) {
                            let label = item
                                .get("label")
                                .and_then(|v| v.as_str())
                                .map(|s| truncate_chars(s, 14))
                                .unwrap_or_default();
                            let value = item
                                .get("value")
                                .and_then(|v| v.as_str())
                                .map(|s| truncate_chars(s, 12))
                                .unwrap_or_default();
                            next_stats.push(StatItem { label, value });
                        }
                        if next_stats != lt.stats {
                            lt.stats = next_stats;
                            lt_changed = true;
                        }
                    }
                    if let Some(v) = lt_obj.get("tickerNote").and_then(|v| v.as_str()) {
                        let s = truncate_chars(v, 110);
                        if s != lt.ticker_note {
                            lt.ticker_note = s;
                            lt_changed = true;
                        }
                    }
                    if let Some(v) = lt_obj.get("autoHideSec").and_then(|v| v.as_u64()) {
                        let clamped = (v as u32).min(60);
                        if clamped != lt.auto_hide_sec {
                            lt.auto_hide_sec = clamped;
                            lt_changed = true;
                        }
                    }
                    if let Some(payload) = lt_obj.get("payload") {
                        if payload.is_object() && payload != &lt.payload {
                            lt.payload = payload.clone();
                            lt_changed = true;
                        }
                    }
                    if lt_changed {
                        if let Ok(val) = serde_json::to_value(&*lt) {
                            bg_broadcast.insert(key.to_string(), val);
                        }
                        changed = true;
                    }
                }
            }

            for (key, is_overlay2) in [("overlay2", true), ("overlay3", false)] {
                if let Some(ov_obj) = bg_obj.get(key).and_then(|v| v.as_object()) {
                    let ov = if is_overlay2 {
                        &mut self.state.broadcast_graphics.overlay2
                    } else {
                        &mut self.state.broadcast_graphics.overlay3
                    };
                    let mut ov_changed = false;
                    if let Some(v) = ov_obj.get("scorebugVisible").and_then(|v| v.as_bool()) {
                        if v != ov.scorebug_visible {
                            ov.scorebug_visible = v;
                            ov_changed = true;
                        }
                    }
                    if let Some(v) = ov_obj.get("sideSlabVisible").and_then(|v| v.as_bool()) {
                        if v != ov.side_slab_visible {
                            ov.side_slab_visible = v;
                            ov_changed = true;
                        }
                    }
                    if let Some(slt_obj) = ov_obj
                        .get("standaloneLowerThird")
                        .and_then(|v| v.as_object())
                    {
                        if apply_standalone_lt_patch(&mut ov.standalone_lower_third, slt_obj) {
                            ov_changed = true;
                        }
                    }
                    if ov_changed {
                        if let Ok(val) = serde_json::to_value(&*ov) {
                            bg_broadcast.insert(key.to_string(), val);
                        }
                        changed = true;
                    }
                }
            }

            if !bg_broadcast.is_empty() {
                broadcast.insert("broadcastGraphics".to_string(), Value::Object(bg_broadcast));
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

        if let Some(ms) = obj.get("fullShotClockMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 1000.0 {
                let clamped = ms.min(120000.0);
                self.state.full_shot_clock_ms = clamped;
                broadcast.insert("fullShotClockMs".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(ms) = obj.get("shortShotClockMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 1000.0 {
                let clamped = ms.min(120000.0);
                self.state.short_shot_clock_ms = clamped;
                broadcast.insert("shortShotClockMs".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(ms) = obj.get("teamTimeoutDurationMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 1000.0 {
                let clamped = ms.min(3600000.0);
                self.state.team_timeout_duration_ms = clamped;
                broadcast.insert("teamTimeoutDurationMs".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(ms) = obj.get("officialTimeoutDurationMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 1000.0 {
                let clamped = ms.min(3600000.0);
                self.state.official_timeout_duration_ms = clamped;
                broadcast.insert("officialTimeoutDurationMs".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(ms) = obj.get("broadcastTimeoutDurationMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 1000.0 {
                let clamped = ms.min(3600000.0);
                self.state.broadcast_timeout_duration_ms = clamped;
                broadcast.insert(
                    "broadcastTimeoutDurationMs".to_string(),
                    Value::from(clamped),
                );
                changed = true;
            }
        }

        if let Some(n) = obj.get("timeoutsFirstHalf").and_then(|v| v.as_f64()) {
            if n.is_finite() {
                let clamped = n.floor().clamp(0.0, 9.0) as u32;
                self.state.timeouts_first_half = clamped;
                broadcast.insert("timeoutsFirstHalf".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(n) = obj.get("timeoutsSecondHalf").and_then(|v| v.as_f64()) {
            if n.is_finite() {
                let clamped = n.floor().clamp(0.0, 9.0) as u32;
                self.state.timeouts_second_half = clamped;
                broadcast.insert("timeoutsSecondHalf".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(n) = obj.get("timeoutsOT").and_then(|v| v.as_f64()) {
            if n.is_finite() {
                let clamped = n.floor().clamp(0.0, 9.0) as u32;
                self.state.timeouts_ot = clamped;
                broadcast.insert("timeoutsOT".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(n) = obj.get("lastTwoMinTimeoutCap").and_then(|v| v.as_f64()) {
            if n.is_finite() {
                let clamped = n.floor().clamp(0.0, 9.0) as u32;
                self.state.last_two_min_timeout_cap = clamped;
                broadcast.insert("lastTwoMinTimeoutCap".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(n) = obj.get("bonusFoulThreshold").and_then(|v| v.as_f64()) {
            if n.is_finite() {
                let clamped = n.floor().clamp(1.0, 20.0) as u32;
                self.state.bonus_foul_threshold = clamped;
                broadcast.insert("bonusFoulThreshold".to_string(), Value::from(clamped));
                changed = true;
            }
        }

        if let Some(v) = obj.get("showPossessionArrows").and_then(|v| v.as_bool()) {
            if v != self.state.show_possession_arrows {
                self.state.show_possession_arrows = v;
                broadcast.insert("showPossessionArrows".to_string(), Value::Bool(v));
                changed = true;
            }
        }

        if let Some(v) = obj.get("showTimeoutsAndFouls").and_then(|v| v.as_bool()) {
            if v != self.state.show_timeouts_and_fouls {
                self.state.show_timeouts_and_fouls = v;
                broadcast.insert("showTimeoutsAndFouls".to_string(), Value::Bool(v));
                changed = true;
                force_save = true;
            }
        }

        if let Some(v) = obj.get("showTeamRecords").and_then(|v| v.as_bool()) {
            if v != self.state.show_team_records {
                self.state.show_team_records = v;
                broadcast.insert("showTeamRecords".to_string(), Value::Bool(v));
                changed = true;
                force_save = true;
            }
        }

        if let Some(v) = obj.get("showTvSponsors").and_then(|v| v.as_bool()) {
            if v != self.state.show_tv_sponsors {
                self.state.show_tv_sponsors = v;
                broadcast.insert("showTvSponsors".to_string(), Value::Bool(v));
                changed = true;
            }
        }

        if let Some(s) = obj.get("tvSponsorLeft").and_then(|v| v.as_str()) {
            let next = truncate_chars(s, 60);
            if next != self.state.tv_sponsor_left {
                self.state.tv_sponsor_left = next.clone();
                broadcast.insert("tvSponsorLeft".to_string(), Value::String(next));
                changed = true;
            }
        }

        if let Some(s) = obj.get("tvSponsorRight").and_then(|v| v.as_str()) {
            let next = truncate_chars(s, 60);
            if next != self.state.tv_sponsor_right {
                self.state.tv_sponsor_right = next.clone();
                broadcast.insert("tvSponsorRight".to_string(), Value::String(next));
                changed = true;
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
                if clamped == 0.0 && self.state.game_time_ms <= self.state.full_shot_clock_ms {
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
                if clamped < 0.0 && self.state.shot_clock_running {
                    self.state.shot_clock_running = false;
                    broadcast.insert("shotClockRunning".to_string(), Value::Bool(false));
                }
                changed = true;
            }
        }

        if let Some(ms) = obj.get("timeoutClockMs").and_then(|v| v.as_f64()) {
            if ms.is_finite() && ms >= 0.0 {
                let clamped = ms.min(2.0 * 60.0 * 60.0 * 1000.0);
                self.state.timeout_clock_ms = clamped;
                self.state.timeout_clock = format_timeout_clock(clamped);
                broadcast.insert("timeoutClockMs".to_string(), Value::from(clamped));
                broadcast.insert(
                    "timeoutClock".to_string(),
                    Value::String(self.state.timeout_clock.clone()),
                );
                changed = true;
            }
        }

        // Process clockRunning BEFORE shotClockRunning so coupling is enforced consistently
        if let Some(running) = obj.get("clockRunning").and_then(|v| v.as_bool()) {
            let target = running && self.state.game_time_ms > 0.0 && !self.state.is_final;
            if target != self.state.clock_running {
                self.state.clock_running = target;
                broadcast.insert("clockRunning".to_string(), Value::Bool(target));
                changed = true;
            }
        }

        if let Some(running) = obj.get("shotClockRunning").and_then(|v| v.as_bool()) {
            let target =
                running && self.state.clock_running && self.state.shot_clock_ms >= 0.0 && !self.state.is_final;
            if target != self.state.shot_clock_running {
                self.state.shot_clock_running = target;
                broadcast.insert("shotClockRunning".to_string(), Value::Bool(target));
                changed = true;
            }
        }

        // Strict coupling invariant: shot clock cannot stay running while game clock is stopped
        if !self.state.clock_running && self.state.shot_clock_running {
            self.state.shot_clock_running = false;
            broadcast.insert("shotClockRunning".to_string(), Value::Bool(false));
            changed = true;
        }

        if let Some(running) = obj.get("timeoutClockRunning").and_then(|v| v.as_bool()) {
            let target = running && self.state.timeout_clock_ms > 0.0 && !self.state.is_final;
            if target != self.state.timeout_clock_running {
                self.state.timeout_clock_running = target;
                broadcast.insert("timeoutClockRunning".to_string(), Value::Bool(target));
                changed = true;
            }
        }

        // Enforce 2-Minute Rule on manual patches as well
        let (left_capped, right_capped) = self.enforce_two_minute_rule();
        if left_capped {
            let entry = broadcast
                .entry("leftTeam".to_string())
                .or_insert_with(|| Value::Object(Map::new()));
            if let Some(m) = entry.as_object_mut() {
                m.insert(
                    "timeouts".to_string(),
                    Value::from(self.state.left_team.timeouts),
                );
            }
            changed = true;
            force_save = true;
        }
        if right_capped {
            let entry = broadcast
                .entry("rightTeam".to_string())
                .or_insert_with(|| Value::Object(Map::new()));
            if let Some(m) = entry.as_object_mut() {
                m.insert(
                    "timeouts".to_string(),
                    Value::from(self.state.right_team.timeouts),
                );
            }
            changed = true;
            force_save = true;
        }

        let is_any_running = self.state.clock_running
            || self.state.shot_clock_running
            || self.state.timeout_clock_running;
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
            if self.state.left_team.fouls != old_left_fouls && self.state.period == old_period {
                let name = if self.state.left_team.name.is_empty() {
                    "AWAY".to_string()
                } else {
                    self.state.left_team.name.clone()
                };
                let fouls = self.state.left_team.fouls;
                if let Some(ev) =
                    self.add_log_entry(format!("{name} Fouls: {old_left_fouls} -> {fouls}"))
                {
                    logged_events.push(ev);
                }
                force_save = true;
            }
            if self.state.right_team.fouls != old_right_fouls && self.state.period == old_period {
                let name = if self.state.right_team.name.is_empty() {
                    "HOME".to_string()
                } else {
                    self.state.right_team.name.clone()
                };
                let fouls = self.state.right_team.fouls;
                if let Some(ev) =
                    self.add_log_entry(format!("{name} Fouls: {old_right_fouls} -> {fouls}"))
                {
                    logged_events.push(ev);
                }
                force_save = true;
            }
            if self.state.left_team.timeouts < old_left_to && !left_capped {
                let name = if self.state.left_team.name.is_empty() {
                    "AWAY".to_string()
                } else {
                    self.state.left_team.name.clone()
                };
                let rem = self.state.left_team.timeouts;
                if let Some(ev) =
                    self.add_log_entry(format!("{name} Timeout Called ({rem} remaining)"))
                {
                    logged_events.push(ev);
                }
                force_save = true;
            }
            if self.state.right_team.timeouts < old_right_to && !right_capped {
                let name = if self.state.right_team.name.is_empty() {
                    "HOME".to_string()
                } else {
                    self.state.right_team.name.clone()
                };
                let rem = self.state.right_team.timeouts;
                if let Some(ev) =
                    self.add_log_entry(format!("{name} Timeout Called ({rem} remaining)"))
                {
                    logged_events.push(ev);
                }
                force_save = true;
            }
            if left_capped || right_capped {
                let cap = self.state.last_two_min_timeout_cap;
                if let Some(ev) =
                    self.add_log_entry(format!("Timeouts reduced to {cap} (2-Minute Rule)"))
                {
                    logged_events.push(ev);
                }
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

        let is_graphics_only =
            changed && broadcast.len() == 1 && broadcast.contains_key("broadcastGraphics");

        PatchResult {
            changed,
            broadcast_patch: if changed {
                Some(Value::Object(broadcast))
            } else {
                None
            },
            force_save,
            is_graphics_only,
            logged_events,
        }
    }

    pub fn tick(&mut self, now_ms: f64) -> TickResult {
        if !self.state.clock_running
            && !self.state.shot_clock_running
            && !self.state.timeout_clock_running
        {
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
        let prev_to_secs = (self.state.timeout_clock_ms / 1000.0).ceil() as i64;
        let prev_clock_running = self.state.clock_running;
        let prev_shot_clock_running = self.state.shot_clock_running;
        let prev_to_running = self.state.timeout_clock_running;

        let mut force_save = false;
        let mut logged_events = Vec::new();
        let mut left_capped = false;
        let mut right_capped = false;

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

            let (lc, rc) = self.enforce_two_minute_rule();
            left_capped = lc;
            right_capped = rc;
            if lc || rc {
                force_save = true;
                let cap = self.state.last_two_min_timeout_cap;
                if let Some(ev) =
                    self.add_log_entry(format!("Timeouts reduced to {cap} (2-Minute Rule)"))
                {
                    logged_events.push(ev);
                }
            }
        }

        // Strict coupling: shot clock only ticks while game clock is running.
        // Keep shot_clock_running = true at 0.0 so pressing 24/14 immediately resumes countdown.
        if self.state.shot_clock_running && self.state.clock_running && self.state.shot_clock_ms > 0.0 {
            let mut new_shot_ms = self.state.shot_clock_ms - delta;
            if new_shot_ms <= 0.0 {
                if self.state.game_time_ms <= self.state.full_shot_clock_ms {
                    new_shot_ms = -1.0;
                    self.state.shot_clock_running = false;
                } else {
                    new_shot_ms = 0.0;
                }
                force_save = true;
            }
            self.state.shot_clock_ms = new_shot_ms;
            self.state.shot_clock =
                format_shot_clock(new_shot_ms, &self.state.shot_clock_tenths_mode);
        }

        if self.state.timeout_clock_running {
            let mut new_to_ms = self.state.timeout_clock_ms - delta;
            if new_to_ms <= 0.0 {
                new_to_ms = 0.0;
                self.state.timeout_clock_running = false;
                force_save = true;
            }
            self.state.timeout_clock_ms = new_to_ms;
            self.state.timeout_clock = format_timeout_clock(new_to_ms);
        }

        if self.state.game_time_ms <= self.state.full_shot_clock_ms && self.state.shot_clock_ms == 0.0
        {
            self.state.shot_clock_ms = -1.0;
            self.state.shot_clock = format_shot_clock(-1.0, &self.state.shot_clock_tenths_mode);
        }

        if !self.state.clock_running
            && !self.state.shot_clock_running
            && !self.state.timeout_clock_running
        {
            self.last_tick_ms = None;
        }

        let new_game_tenths = (self.state.game_time_ms / 100.0).ceil() as i64;
        let new_shot_tenths = if self.state.shot_clock_ms < 0.0 {
            -1
        } else {
            (self.state.shot_clock_ms / 100.0).ceil() as i64
        };
        let new_to_secs = (self.state.timeout_clock_ms / 1000.0).ceil() as i64;

        let should_broadcast = new_game_tenths != prev_game_tenths
            || new_shot_tenths != prev_shot_tenths
            || new_to_secs != prev_to_secs
            || self.state.clock_running != prev_clock_running
            || self.state.shot_clock_running != prev_shot_clock_running
            || self.state.timeout_clock_running != prev_to_running
            || left_capped
            || right_capped;

        let sync_payload = if should_broadcast {
            let mut map = Map::new();
            map.insert("gameTimeMs".to_string(), Value::from(self.state.game_time_ms));
            map.insert("shotClockMs".to_string(), Value::from(self.state.shot_clock_ms));
            map.insert(
                "timeoutClockMs".to_string(),
                Value::from(self.state.timeout_clock_ms),
            );
            map.insert("clock".to_string(), Value::String(self.state.clock.clone()));
            map.insert(
                "shotClock".to_string(),
                Value::String(self.state.shot_clock.clone()),
            );
            map.insert(
                "timeoutClock".to_string(),
                Value::String(self.state.timeout_clock.clone()),
            );
            map.insert(
                "clockRunning".to_string(),
                Value::Bool(self.state.clock_running),
            );
            map.insert(
                "shotClockRunning".to_string(),
                Value::Bool(self.state.shot_clock_running),
            );
            map.insert(
                "timeoutClockRunning".to_string(),
                Value::Bool(self.state.timeout_clock_running),
            );
            if left_capped {
                map.insert(
                    "leftTeam".to_string(),
                    serde_json::json!({ "timeouts": self.state.left_team.timeouts }),
                );
            }
            if right_capped {
                map.insert(
                    "rightTeam".to_string(),
                    serde_json::json!({ "timeouts": self.state.right_team.timeouts }),
                );
            }
            Some(Value::Object(map))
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

        assert_eq!(format_timeout_clock(60000.0), "1:00");
        assert_eq!(format_timeout_clock(59100.0), "1:00");
        assert_eq!(format_timeout_clock(59000.0), "0:59");
        assert_eq!(format_timeout_clock(0.0), "0:00");
    }

    #[test]
    fn test_shot_clock_coupling_and_live_reset() {
        let mut engine = GameEngine::new(None);
        engine.start_game(None, 0.0);

        // Cannot start shot clock while game clock is stopped
        engine.apply_patch(&json!({ "shotClockRunning": true }), 100.0, false);
        assert!(!engine.state.shot_clock_running);

        // Starting both works
        engine.apply_patch(
            &json!({ "clockRunning": true, "shotClockRunning": true }),
            200.0,
            false,
        );
        assert!(engine.state.clock_running);
        assert!(engine.state.shot_clock_running);

        // Resetting shot clock while live keeps it running
        engine.apply_patch(&json!({ "shotClockMs": 14000.0 }), 300.0, false);
        assert_eq!(engine.state.shot_clock_ms, 14000.0);
        assert!(engine.state.shot_clock_running);

        // Stopping game clock automatically stops shot clock
        engine.apply_patch(&json!({ "clockRunning": false }), 400.0, false);
        assert!(!engine.state.clock_running);
        assert!(!engine.state.shot_clock_running);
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
    fn test_two_minute_rule_caps_timeouts_and_broadcasts() {
        let mut engine = GameEngine::new(None);
        engine.start_game(
            Some(&json!({
                "period": "4TH",
                "periodFormat": "4quarters",
                "gameTimeMs": 120050.0,
                "lastTwoMinTimeoutCap": 2,
                "leftTeam": { "timeouts": 3 },
                "rightTeam": { "timeouts": 3 }
            })),
            0.0,
        );
        engine.apply_patch(&json!({ "clockRunning": true }), 1000.0, false);

        let t = engine.tick(1100.0); // crosses <= 120000ms
        assert!(t.should_broadcast);
        assert!(t.force_save);
        assert_eq!(engine.state.left_team.timeouts, 2);
        assert_eq!(engine.state.right_team.timeouts, 2);
        let payload = t.sync_payload.expect("expected sync payload");
        assert_eq!(payload["leftTeam"]["timeouts"], 2);
        assert_eq!(payload["rightTeam"]["timeouts"], 2);
        assert!(t.logged_events.iter().any(|e| e.contains("2-Minute Rule")));
    }

    #[test]
    fn test_timeout_clock_ticks_independently_and_stops_at_zero() {
        let mut engine = GameEngine::new(None);
        engine.apply_patch(
            &json!({ "timeoutClockMs": 1200.0, "timeoutClockRunning": true }),
            500.0,
            false,
        );
        assert!(!engine.state.clock_running);
        assert!(engine.state.timeout_clock_running);

        let t1 = engine.tick(1000.0); // 1200 -> 700ms (2s -> 1s)
        assert!(t1.should_broadcast);
        assert_eq!(engine.state.timeout_clock, "0:01");

        let t2 = engine.tick(1800.0); // 700 -> 0ms
        assert!(t2.should_broadcast);
        assert!(t2.force_save);
        assert_eq!(engine.state.timeout_clock_ms, 0.0);
        assert_eq!(engine.state.timeout_clock, "0:00");
        assert!(!engine.state.timeout_clock_running);
    }

    #[test]
    fn test_sanitize_loaded_state_backward_compatible_with_v021() {
        let loaded = sanitize_loaded_state(&json!({
            "leftTeam": { "name": "AWAY", "score": 12, "logo": "/assets/left-team-logo-DCtpf8Ga.png" },
            "rightTeam": { "name": "HOME", "score": 15, "logo": "data:image/png;base64,AAA" },
            "mainLogo": "/src/assets/logo.png",
            "clockRunning": true,
            "shotClockRunning": true
        }));
        assert_eq!(loaded.left_team.logo, None);
        assert_eq!(loaded.left_team.fouls, 0);
        assert_eq!(loaded.left_team.timeouts, 2);
        assert_eq!(
            loaded.right_team.logo,
            Some("data:image/png;base64,AAA".to_string())
        );
        assert_eq!(loaded.main_logo, None);
        assert!(!loaded.clock_running);
        assert!(!loaded.shot_clock_running);
        assert!(!loaded.timeout_clock_running);
        assert_eq!(loaded.bonus_foul_threshold, 4);
        assert_eq!(loaded.period_format, "4quarters");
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
            &json!({ "leftTeam": { "score": 2, "fouls": 1 }, "rightTeam": { "score": 3 } }),
            100.0,
            false,
        );
        assert!(res.logged_events.len() >= 3);
        let (_state, log_text, _) = engine.reset_game();
        let text = log_text.expect("expected log text");
        assert!(text.contains("Away Team: EAGLES (Score: 2, Fouls: 1"));
        assert!(text.contains("Home Team: TIGERS (Score: 3, Fouls: 0"));
        assert!(text.contains("FINAL SCORE: EAGLES 2 - 3 TIGERS"));
    }

    #[test]
    fn test_is_any_clock_running_transitions() {
        let mut engine = GameEngine::new(None);
        assert!(!engine.is_any_clock_running());

        engine.apply_patch(&json!({ "clockRunning": true }), 0.0, true);
        assert!(engine.is_any_clock_running());

        engine.apply_patch(&json!({ "clockRunning": false }), 100.0, true);
        assert!(!engine.is_any_clock_running());

        engine.apply_patch(&json!({ "timeoutClockRunning": true }), 200.0, true);
        assert!(engine.is_any_clock_running());

        engine.apply_patch(&json!({ "timeoutClockRunning": false }), 300.0, true);
        assert!(!engine.is_any_clock_running());
    }

    #[test]
    fn test_wire_serialization_omits_log_entries() {
        let mut engine = GameEngine::new(None);
        engine.start_game(None, 0.0);
        engine.apply_patch(&json!({ "leftTeam": { "score": 3 } }), 100.0, false);
        assert!(!engine.state.log_entries.is_empty());

        let disk_json = serde_json::to_string(&engine.state).expect("disk serialize");
        assert!(disk_json.contains("\"logEntries\""));

        let wire_val = engine.state.to_wire_value().expect("wire value");
        assert!(wire_val.get("logEntries").is_none());
        assert_eq!(wire_val["leftTeam"]["score"], 3);

        let envelope = engine
            .state
            .to_wire_envelope("LOAD_STATE")
            .expect("wire envelope");
        assert!(envelope.contains("\"type\":\"LOAD_STATE\""));
        assert!(!envelope.contains("\"logEntries\""));
    }

    #[test]
    fn test_broadcast_scorebug_toggle_and_standalone_lower_third() {
        let mut engine = GameEngine::new(None);
        assert!(engine.state.broadcast_graphics.scorebug_visible);
        assert!(!engine.state.broadcast_graphics.standalone_lower_third.visible);
        assert_eq!(
            engine.state.broadcast_graphics.standalone_lower_third.format,
            "player_card"
        );
        assert_eq!(
            engine.state.broadcast_graphics.standalone_lower_third.theme,
            "away"
        );

        let res = engine.apply_patch(
            &json!({
                "broadcastGraphics": {
                    "scorebugVisible": false,
                    "standaloneLowerThird": {
                        "visible": true,
                        "format": "player_splits",
                        "theme": "neutral",
                        "position": "center",
                        "replaceScorebug": true,
                        "autoHideSec": 10,
                        "payload": {
                            "firstName": "JUAN",
                            "lastName": "SANTOS",
                            "row1Label": "1ST HALF:",
                            "row2Label": "2ND HALF:"
                        }
                    }
                }
            }),
            200.0,
            false,
        );
        assert!(res.changed);
        assert!(res.broadcast_patch.is_some());
        assert!(!engine.state.broadcast_graphics.scorebug_visible);
        let slt = &engine.state.broadcast_graphics.standalone_lower_third;
        assert!(slt.visible);
        assert_eq!(slt.format, "player_splits");
        assert_eq!(slt.theme, "neutral");
        assert_eq!(slt.position, "center");
        assert!(slt.replace_scorebug);
        assert_eq!(slt.auto_hide_sec, 10);
        assert_eq!(slt.payload["firstName"], "JUAN");
    }

    #[test]
    fn test_multi_format_wing_lower_thirds_patch() {
        let mut engine = GameEngine::new(None);
        assert_eq!(
            engine.state.broadcast_graphics.left_lower_third.format,
            "player_card"
        );
        assert_eq!(
            engine.state.broadcast_graphics.right_lower_third.format,
            "player_card"
        );

        let res = engine.apply_patch(
            &json!({
                "broadcastGraphics": {
                    "leftLowerThird": {
                        "visible": true,
                        "format": "player_splits",
                        "payload": {
                            "firstName": "MARCO",
                            "lastName": "REYES",
                            "row1Label": "1ST HALF:",
                            "row2Label": "2ND HALF:"
                        }
                    },
                    "rightLowerThird": {
                        "visible": true,
                        "format": "scoring_run",
                        "payload": {
                            "runScore": "14-2",
                            "runLabel": "RUN",
                            "headline": "HOME SURGE"
                        }
                    }
                }
            }),
            300.0,
            false,
        );
        assert!(res.changed);
        assert!(res.broadcast_patch.is_some());
        assert!(engine.state.broadcast_graphics.left_lower_third.visible);
        assert_eq!(
            engine.state.broadcast_graphics.left_lower_third.format,
            "player_splits"
        );
        assert_eq!(
            engine.state.broadcast_graphics.left_lower_third.payload["lastName"],
            "REYES"
        );
        assert!(engine.state.broadcast_graphics.right_lower_third.visible);
        assert_eq!(
            engine.state.broadcast_graphics.right_lower_third.format,
            "scoring_run"
        );
        assert_eq!(
            engine.state.broadcast_graphics.right_lower_third.payload["runScore"],
            "14-2"
        );

        // Invalid wing format is safely ignored
        let bad = engine.apply_patch(
            &json!({
                "broadcastGraphics": {
                    "leftLowerThird": {
                        "format": "invalid_format_name"
                    }
                }
            }),
            350.0,
            false,
        );
        assert!(!bad.changed);
        assert_eq!(
            engine.state.broadcast_graphics.left_lower_third.format,
            "player_splits"
        );
    }

    #[test]
    fn test_center_ticker_and_multi_overlay_routing_patch() {
        let mut engine = GameEngine::new(None);
        assert!(!engine.state.broadcast_graphics.center_ticker.active);
        assert!(!engine.state.broadcast_graphics.overlay2.scorebug_visible);
        assert!(!engine.state.broadcast_graphics.overlay3.scorebug_visible);

        let res = engine.apply_patch(
            &json!({
                "broadcastGraphics": {
                    "centerTicker": {
                        "active": true,
                        "theme": "home",
                        "label": "HOT HAND",
                        "text": "REYES 18 PTS ON 6-7 FG IN 2ND HALF",
                        "gradientSweep": true,
                        "autoHideSec": 120,
                        "pulseKey": 3
                    },
                    "overlay2": {
                        "scorebugVisible": true,
                        "standaloneLowerThird": {
                            "visible": true,
                            "format": "scoring_run",
                            "theme": "away",
                            "position": "center",
                            "replaceScorebug": false,
                            "payload": { "runScore": "12-0", "headline": "AWAY SURGE" }
                        }
                    },
                    "overlay3": {
                        "scorebugVisible": false,
                        "standaloneLowerThird": {
                            "visible": true,
                            "format": "head_to_head",
                            "theme": "neutral",
                            "position": "center",
                            "payload": { "leftLastName": "CRUZ", "rightLastName": "REYES" }
                        }
                    }
                }
            }),
            400.0,
            false,
        );
        assert!(res.changed);
        assert!(res.broadcast_patch.is_some());

        let ct = &engine.state.broadcast_graphics.center_ticker;
        assert!(ct.active);
        assert_eq!(ct.theme, "home");
        assert_eq!(ct.label, "HOT HAND");
        assert_eq!(ct.text, "REYES 18 PTS ON 6-7 FG IN 2ND HALF");
        assert!(ct.gradient_sweep);
        assert_eq!(ct.auto_hide_sec, 60); // clamped to 60
        assert_eq!(ct.pulse_key, 3);

        let ov2 = &engine.state.broadcast_graphics.overlay2;
        assert!(ov2.scorebug_visible);
        assert!(ov2.standalone_lower_third.visible);
        assert_eq!(ov2.standalone_lower_third.format, "scoring_run");
        assert!(!ov2.standalone_lower_third.replace_scorebug);

        let ov3 = &engine.state.broadcast_graphics.overlay3;
        assert!(!ov3.scorebug_visible);
        assert!(ov3.standalone_lower_third.visible);
        assert_eq!(ov3.standalone_lower_third.format, "head_to_head");
        assert_eq!(ov3.standalone_lower_third.theme, "neutral");

        // Legacy v0.6.0 overlay2/overlay3 JSON still loads cleanly and clears transient visibility
        let loaded = sanitize_loaded_state(&json!({
            "broadcastGraphics": {
                "centerTicker": { "active": true, "theme": "away", "text": "STREAK" },
                "standaloneLowerThird": { "visible": true, "format": "player_note" },
                "overlay2": { "visible": true, "template": "lineups", "title": "STARTERS" },
                "overlay3": { "scorebugVisible": true, "standaloneLowerThird": { "visible": true } }
            }
        }));
        assert!(!loaded.broadcast_graphics.center_ticker.active);
        assert!(!loaded.broadcast_graphics.standalone_lower_third.visible);
        assert!(!loaded.broadcast_graphics.overlay2.scorebug_visible);
        assert!(!loaded.broadcast_graphics.overlay2.standalone_lower_third.visible);
        assert!(loaded.broadcast_graphics.overlay3.scorebug_visible);
        assert!(!loaded.broadcast_graphics.overlay3.standalone_lower_third.visible);
    }

    #[test]
    fn test_broadcast_graphics_isolation_from_clocks_and_scores() {
        let mut engine = GameEngine::new(None);

        // Start live clocks and set scores
        let start = engine.apply_patch(
            &json!({
                "leftTeam": { "score": 42 },
                "rightTeam": { "score": 39 },
                "clockRunning": true,
                "shotClockRunning": true
            }),
            1_000.0,
            false,
        );
        assert!(start.changed);
        assert!(!start.is_graphics_only);

        let before_game_ms = engine.state.game_time_ms;
        let before_shot_ms = engine.state.shot_clock_ms;

        // Hammer graphics-only patches (wings, standalone L3, center ticker, O2/O3)
        let gfx = engine.apply_patch(
            &json!({
                "broadcastGraphics": {
                    "scorebugVisible": false,
                    "leftLowerThird": { "visible": true, "format": "player_splits", "playerName": "SANTOS" },
                    "rightLowerThird": { "visible": true, "format": "scoring_run" },
                    "standaloneLowerThird": { "visible": true, "format": "head_to_head", "replaceScorebug": true },
                    "centerTicker": { "active": true, "theme": "away", "label": "RUN", "text": "14-2 RUN", "pulseKey": 7 },
                    "overlay2": { "scorebugVisible": true }
                }
            }),
            1_050.0,
            false,
        );
        assert!(gfx.changed);
        assert!(gfx.is_graphics_only);
        assert!(!gfx.force_save);
        assert_eq!(engine.state.game_time_ms, before_game_ms);
        assert_eq!(engine.state.shot_clock_ms, before_shot_ms);
        assert!(engine.state.clock_running);
        assert!(engine.state.shot_clock_running);
        assert_eq!(engine.state.left_team.score, 42);
        assert_eq!(engine.state.right_team.score, 39);

        // Next monotonic tick advances clocks by exact elapsed wall delta (1000ms -> 1500ms = 500ms)
        let tick = engine.tick(1_500.0);
        assert!(tick.changed);
        assert_eq!(engine.state.game_time_ms, before_game_ms - 500.0);
        assert_eq!(engine.state.shot_clock_ms, before_shot_ms - 500.0);

        // Starting a game from a Control Panel snapshot must NEVER clobber live broadcastGraphics
        engine.start_game(
            Some(&json!({
                "leftTeam": { "score": 45 },
                "broadcastGraphics": {
                    "scorebugVisible": true,
                    "centerTicker": { "active": false }
                }
            })),
            1_550.0,
        );
        assert_eq!(engine.state.left_team.score, 45);
        assert!(!engine.state.broadcast_graphics.scorebug_visible);
        assert!(engine.state.broadcast_graphics.center_ticker.active);
        assert!(engine.state.broadcast_graphics.overlay2.scorebug_visible);
    }

    #[test]
    fn test_side_slab_patch_and_multi_overlay_routing() {
        let mut engine = GameEngine::new(None);
        assert!(!engine.state.broadcast_graphics.side_slab_visible);
        assert!(!engine.state.broadcast_graphics.overlay2.side_slab_visible);
        assert!(!engine.state.broadcast_graphics.overlay3.side_slab_visible);

        let svg_url = "data:image/svg+xml;charset=utf-8,%3Csvg%3E%3C/svg%3E";
        let res = engine.apply_patch(
            &json!({
                "broadcastGraphics": {
                    "sideSlabVisible": true,
                    "sideSlab": {
                        "titleLine1": "CHAMPIONSHIP",
                        "titleLine2": "FINALS",
                        "titleImage": svg_url,
                        "showLeagueLogo": false,
                        "presenterLabel": "brought to you by",
                        "sponsorText": "KGJL SPORTS",
                        "position": "right",
                        "replaceScorebug": true,
                        "glassOpacity": 0.68
                    },
                    "overlay2": { "sideSlabVisible": true },
                    "overlay3": { "sideSlabVisible": false }
                }
            }),
            2_000.0,
            false,
        );

        assert!(res.changed);
        assert!(res.is_graphics_only);
        assert!(engine.state.broadcast_graphics.side_slab_visible);
        assert!(engine.state.broadcast_graphics.overlay2.side_slab_visible);
        assert!(!engine.state.broadcast_graphics.overlay3.side_slab_visible);

        let ss = &engine.state.broadcast_graphics.side_slab;
        assert_eq!(ss.title_line1, "CHAMPIONSHIP");
        assert_eq!(ss.title_line2, "FINALS");
        assert_eq!(ss.title_image.as_deref(), Some(svg_url));
        assert!(!ss.show_league_logo);
        assert_eq!(ss.presenter_label, "brought to you by");
        assert_eq!(ss.sponsor_text, "KGJL SPORTS");
        assert_eq!(ss.position, "right");
        assert!((ss.glass_opacity - 0.68).abs() < 1e-6);

        // Persisted state clears transient visibility on reload while keeping title/branding
        let serialized = serde_json::to_value(&engine.state).unwrap();
        let loaded = sanitize_loaded_state(&serialized);
        assert!(!loaded.broadcast_graphics.side_slab_visible);
        assert!(!loaded.broadcast_graphics.overlay2.side_slab_visible);
        assert_eq!(loaded.broadcast_graphics.side_slab.title_line1, "CHAMPIONSHIP");
        assert_eq!(loaded.broadcast_graphics.side_slab.title_image.as_deref(), Some(svg_url));
    }

    #[test]
    fn test_scorebug_display_options_and_team_records() {
        let mut engine = GameEngine::new(None);
        assert!(engine.state.show_timeouts_and_fouls);
        assert!(!engine.state.show_team_records);
        assert_eq!(engine.state.left_team.record, "0-0");
        assert_eq!(engine.state.right_team.record, "0-0");

        let res = engine.apply_patch(
            &json!({
                "showTimeoutsAndFouls": false,
                "showTeamRecords": true,
                "leftTeam": { "record": "12-4" },
                "rightTeam": { "record": "10-6 (2ND PLACE EXTRA LONG)" }
            }),
            500.0,
            false,
        );
        assert!(res.changed);
        assert!(!res.is_graphics_only);
        assert!(res.force_save);
        assert!(!engine.state.show_timeouts_and_fouls);
        assert!(engine.state.show_team_records);
        assert_eq!(engine.state.left_team.record, "12-4");
        assert_eq!(engine.state.right_team.record.chars().count(), 16);

        let serialized = serde_json::to_value(&engine.state).unwrap();
        let loaded = sanitize_loaded_state(&serialized);
        assert!(!loaded.show_timeouts_and_fouls);
        assert!(loaded.show_team_records);
        assert_eq!(loaded.left_team.record, "12-4");
        assert_eq!(loaded.right_team.record, engine.state.right_team.record);
    }
}
