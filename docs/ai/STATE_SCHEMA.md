# KGJL Scorebug — State Schema, WebSocket & Tauri IPC Reference

> Exact field names and wire protocols so you don't need to scan `game_engine.rs`, `defaultState.js`, or `lib.rs` to check keys.

## `GameState` JSON Schema (`camelCase` on wire ↔ `snake_case` in Rust)

### Top-Level Fields
| JSON Key | Type | Default | Notes |
| --- | --- | --- | --- |
| `leftTeam` / `rightTeam` | `TeamState` | Away / Home | See below |
| `mainLogo` | `string \| null` | `null` | Data URL (WebP/PNG) or `null` (uses bundled `src/assets/logo.webp`) |
| `clock` | `string` | `"10:00"` | Formatted game clock (computed by Rust engine) |
| `gameTimeMs` | `number` | `600000` | Authoritative game clock in ms |
| `clockRunning` | `boolean` | `false` | Game clock running state |
| `shotClock` | `string` | `"24"` | Formatted shot clock (`""` when OFF) |
| `shotClockMs` | `number` | `24000` | `-1` means OFF |
| `shotClockRunning` | `boolean` | `false` | Strictly coupled to `clockRunning` |
| `shotClockTenthsMode` | `"under10" \| "under5" \| "always"` | `"under10"` | Overlay shot clock tenths threshold |
| `fullShotClockMs` | `number` | `24000` | Full reset duration (ms) |
| `shortShotClockMs` | `number` | `14000` | Short reset duration (ms) |
| `period` | `string` | `"1ST"` | e.g. `1ST`..`4TH`, `1ST`/`2ND`, `OT`, `2OT` |
| `periodFormat` | `"4quarters" \| "2halves" \| "1period"` | `"4quarters"` | Period structure |
| `defaultPeriodTimeMs` | `number` | `600000` | Default period length (ms) |
| `isEndOfPeriod` | `boolean` | `false` | Shows `END OF 1ST` / `HALFTIME` / `END OF REG` |
| `isFinal` | `boolean` | `false` | Shows `FINAL` / `FINAL/OT` |
| `timeoutClock` | `string` | `"1:00"` | Formatted timeout/interval clock |
| `timeoutClockMs` | `number` | `60000` | Independent countdown (ms) |
| `timeoutClockRunning` | `boolean` | `false` | Runs independently of game clock |
| `teamTimeoutDurationMs` | `number` | `60000` | Team timeout preset |
| `officialTimeoutDurationMs` | `number` | `60000` | Official timeout preset |
| `broadcastTimeoutDurationMs` | `number` | `60000` | Media/broadcast timeout preset |
| `timeoutsFirstHalf` / `timeoutsSecondHalf` / `timeoutsOT` | `number` | `2` / `3` / `1` | Allocations per half/OT (`0..9`) |
| `lastTwoMinTimeoutCap` | `number` | `2` | Cap in final 2:00 of regulation (`0` = disabled) |
| `bonusFoulThreshold` | `number` | `4` | Opponent fouls required for `BONUS` (`1..20`) |
| `showPossessionArrows` | `boolean` | `true` | Overlay possession arrow visibility |
| `showTimeoutsAndFouls` | `boolean` | `true` | Scorebug timeouts & fouls visibility (auto-hides whenever `centerTicker.active` is `true`) |
| `showTeamRecords` | `boolean` | `false` | Displays Away & Home team season records (`leftTeam.record`, `rightTeam.record`) cleanly below scores |
| `showTvSponsors` | `boolean` | `true` | TV Scoreboard sponsor boxes toggle |
| `tvSponsorLeft` / `tvSponsorRight` | `string` | `"YOUR AD HERE"` | Sponsor text (max 60 chars) |
| `gameTitle` | `string` | `""` | Header/log title (max 100 chars) |
| `banner` | `string` | `"KGJL SCOREBUG"` | Idle bottom ticker text (max 200 chars; edited in `/BroadcastPanel` Bottom Ticker tab) |
| `isGameActive` | `boolean` | `false` | Enables `gameState.json` persistence & `logEntries` |
| `uiTheme` / `uiStyle` | `"dark"\|"light"\|"amoled"` / `"obsidian"\|"console"` | `"dark"` / `"obsidian"` | Operator theme synced across operator views (excluded from overlays/TV) |
| `broadcastGraphics` | `BroadcastGraphicsState` | See below | Scorebug In/Out, Center Bottom Ticker, integrated wings, standalone lower-thirds, unified `/Overlay2` & `/Overlay3` routing |
| `logEntries` | `LogEntry[]` | `[]` | `{ systemTime, gameClock, event }` (persisted to disk & `Logs/`; omitted from WS/IPC wire payloads) |

### `TeamState` Fields
| JSON Key | Type | Default (Away / Home) |
| --- | --- | --- |
| `name` | `string` | `"AWAY"` / `"HOME"` (max 20 chars) |
| `record` | `string` | `"0-0"` / `"0-0"` (max 16 chars; displayed when `showTeamRecords` is `true`) |
| `score` | `number` | `0` (`0..999`) |
| `fouls` | `number` | `0` (`0..99`) |
| `timeouts` | `number` | `2` (`0..9`) |
| `possession` | `boolean` | `false` |
| `colorMain` / `colorSecondary` / `colorTertiary` / `colorQuaternary` | `string` | Hex strings (max 32 chars) |
| `logo` | `string \| null` | `null` |

### `BroadcastGraphicsState` Fields
| JSON Key | Type | Default | Notes |
| --- | --- | --- | --- |
| `scorebugVisible` | `boolean` | `true` | Master toggleable In/Out animation for the scorebug on `/MainOverlay` across all states (including open side wings) |
| `sideSlabVisible` | `boolean` | `false` | Toggles the **Broadcast Side Slab** on `/MainOverlay` (`O1`) with multi-stage IN/OUT animation |
| `sideSlab` | `SideSlabState` | `titleLine1: "GAME NIGHT"`, `titleLine2: "LIVE"`, `position: "left"`, `glassOpacity: 0.78` | Shared Broadcast Side Slab branding & layout (`{ titleLine1, titleLine2, titleImage (PNG/SVG data URL), showLeagueLogo, presenterLabel, sponsorText, sponsorImage (PNG/SVG data URL), position ("left"\|"right"), replaceScorebug, glassOpacity (0.45..0.95) }`) |
| `centerTicker` | `CenterTickerState` | `active: false`, `theme: "away"`, `label: "STAT ALERT"`, `gradientSweep: true` | Center bottom ticker stat/alert bar (`{ active, theme ("away"\|"home"\|"neutral"), label (max 24), text (max 140), gradientSweep, autoHideSec (0..60), pulseKey }`); morphs center + converging wing ticker bars seamlessly to the chosen team color with directional gradient sweep |
| `leftLowerThird` / `rightLowerThird` | `PlayerLowerThirdState` | `visible: false`, `format: "player_card"` | Integrated Away/Home scorebug wings supporting all 6 formats (`visible`, `format`, `payload`, `position`, `playerNumber`, `playerName`, `headerTag`, `headshot`, `stats[4]`, `tickerNote`, `autoHideSec`) |
| `standaloneLowerThird` | `StandaloneLowerThirdState` | `visible: false` | `/MainOverlay` standalone lower-third (`{ visible, format ("player_card"\|"player_splits"\|"player_note"\|"head_to_head"\|"scoring_run"\|"coach_official"), theme ("away"\|"home"\|"neutral"), position ("left"\|"center"\|"right"), replaceScorebug (default true), autoHideSec, payload }`) |
| `overlay2` / `overlay3` | `OverlayOutputState` | `scorebugVisible: false`, `sideSlabVisible: false`, `standaloneLowerThird.visible: false` | Unified independent 4K outputs (`{ scorebugVisible, sideSlabVisible, standaloneLowerThird }`) — clean transparent standby by default; capable of displaying Scorebug, Side Slab, and/or any of the 6 Standalone Lower-Third formats independently |

## WebSocket Protocol (`/sync`, max message 2 MB)
- **Client → Server**:
  - `{ "type": "REQUEST_STATE" }` → Server replies directly with `{ "type": "LOAD_STATE", "state": WireGameState }` (`logEntries` omitted).
  - `{ "type": "SAVE_STATE", "state": partialOrFullState }` → Starts game (`isGameActive = true`), persists, broadcasts `LOAD_STATE` (wire state) to all clients.
  - `{ "type": "RESET_STATE" }` → Exports `Logs/Game_Log_<timestamp>.txt`, deletes `gameState.json`, resets to defaults, broadcasts `{ "type": "RESET_STATE", "state": WireGameState }`.
  - `{ "type": "LOG_EVENT", "message": "..." }` → Appends custom log entry if game active.
  - **Any object without `type`**: Partial patch (`apply_patch`) → Sanitized diff broadcast to all *other* clients (ticks broadcast to *all* clients).

## HTTP Endpoints (`http_server.rs`)
- `GET /api/ip` → `{ "ip": "<lan-ip>" }`
- `GET /api/health` → `{ "status": "ok", "isGameActive": bool, "clients": number }` (lock-free atomics)
- `POST /api/projector/close` → Loopback-only trigger to close the native HDMI TV Projector window cleanly (used on `Esc` from the projector WebView)
- `GET /*` → Embedded `dist/` with host-only loopback guard on `/Launcher` (`403 Forbidden` for remote IPs), SHA-256 `ETag` + `If-None-Match` (`304 Not Modified`), and `Cache-Control` (`public, max-age=31536000, immutable` for `/assets/*`, `no-cache` for `index.html`).

## Tauri v2 IPC (`src-tauri/src/lib.rs` ↔ `src/Launcher.jsx`)
- **Commands (`invoke`)**: `get_server_status`, `get_game_state` (wire JSON without `logEntries`), `patch_game_state(patch)`, `get_logs`, `clear_logs`, `start_server(port?)`, `stop_server`, `restart_server(port?)`, `set_minimize_to_tray(enabled)`, `list_monitors`, `get_projector_status`, `open_tv_projector(monitorIndex)`, `close_tv_projector`, `get_clients`, `get_blocked_ips`, `kick_client(clientId)`, `block_client_ip(ip)`, `unblock_client_ip(ip)`, `open_app_window(view)`, `open_external_url(url)`, `open_data_dir`, `open_logs_dir`.
- **Events (`listen`)** *(paused while Launcher window is hidden in system tray; catch-up snapshot emitted on restore)*:
  - `server-status` (`ServerStatus`)
  - `server-log` (`{ id, timestamp, level, message }`)
  - `server-logs-sync` (`ServerLogEvent[]` — full log catch-up when restored from tray)
  - `game-state` (wire `GameState` — startup, `SAVE_STATE`, `RESET_STATE`, and tray restore)
  - `game-patch` (partial JSON diff — ticks and partial patches)
  - `client-count` (`number`)
  - `clients-updated` (`ClientInfo[]`)
  - `projector-status` (`ProjectorStatus`)
