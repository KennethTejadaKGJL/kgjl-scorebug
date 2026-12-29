# KGJL Scorebug — Architecture & Codebase Map (AI Quick Reference)

> Read this before grepping or scanning multiple source files. All paths are repo-relative.

## Stack & Core Invariants
- **Single authoritative Rust backend** (`src-tauri/src/`): Shared by the Tauri v2 desktop app (`kgjl-scorebug`) and headless CLI binary (`scorebug-server`, `npm run server`). No Node.js backend exists.
- **Embedded frontend**: `http_server.rs` embeds `../dist` via `rust-embed`. **Always run `npm run build` before `cargo build` / `cargo run`** or the binary serves stale assets.
- **Dev hot reload**: `npm run dev:server` (Rust on `:3001`) + `npm run dev` (Vite proxies `/api` and `/sync` to `:3001`).
- **Fonts**: `src/index.css` imports full-axis Google Sans Flex (`wght`, `wdth`, `opsz`, `slnt`, `GRAD`, `ROND`) for `latin` + `latin-ext` only — **keep all 6 variable axes** for future UI flexibility.
- **Developer/Publisher**: `Kenneth Tejada` (in `package.json`, `Cargo.toml`, `tauri.conf.json`, `Launcher.jsx`).

## URL Modes (`src/App.jsx` — all `React.lazy` split)
| URL | Component | Purpose |
| --- | --- | --- |
| `/` | `ControlPanel.jsx` | Desktop + mobile (`<= 640px`) LAN operator dashboard |
| `/?overlay=true` | `Overlay.jsx` → `ScoreboardUI.jsx` | 3840×2160 (4K, 16:9) native transparent OBS Browser Source with auto-fit (~17 KB JS chunk) |
| `/?scoreboard=true` | `Scoreboard.jsx` | 1920×1080 full-screen TV/arena LED scoreboard |
| `/?stats=true` | `StatsPanel.jsx` | Experimental court shot/event logger (opt-in live sync, OFF by default) |
| `/?launcher=true` or Tauri | `Launcher.jsx` | Desktop server GUI, live preview, offline LAN QR, live logs |

## File Map
### Rust Backend (`src-tauri/src/`)
| File | Responsibility |
| --- | --- |
| `game_engine.rs` | Authoritative state (`GameState`, `TeamState`), wire-safe serialization (`to_wire_value` / `to_wire_envelope` omitting `logEntries`), monotonic `tick()`, `apply_patch()`, `start_game()`, `reset_game()`, `is_any_clock_running()`, strict shot-clock coupling, 2-Minute Rule timeout cap, log export formatting, 9 unit tests. |
| `http_server.rs` | Axum HTTP (`/api/ip`, lock-free atomic `/api/health`, `/sync` WS, static `DistAssets` with `Cache-Control` + SHA-256 `ETag` / `304 Not Modified`), `Notify`-parked zero-idle-CPU tick loop (50ms when running) with lock-free `AtomicU64` save throttling & pre-clone patch gating, `Arc<str>` WS broadcast fan-out, background coalesced compact JSON persistence (`gameState.json.tmp` → `gameState.json`), `ServerCallbacks` trait (`on_log`, `on_state_changed`, `on_state_patch`, `on_clients_changed`). |
| `lib.rs` | Tauri v2 `AppManager`, system tray, IPC commands, `window_visible` atomic gate that pauses IPC emits while minimized to tray and pushes catch-up `server-status` + wire `game-state` + `server-logs-sync` on restore. |
| `bin/scorebug-server.rs` | Headless CLI wrapper around `start_http_server` (`PORT`, `DATA_DIR` env vars). |

### Frontend (`src/`)
| File | Responsibility |
| --- | --- |
| `styles/tokens.css` | Unified operator design tokens (`Dark` default, `Light`, `AMOLED` + pure-CSS `Studio Obsidian` / `Hardware Console` look toggle), integrated slim scrollbars, native `<dialog>` scroll containment, `:focus-visible`, reduced-motion & forced-colors rules. |
| `utils/uiPreferences.js` | `useOperatorSurface()` (`data-ui-surface="operator"` on `<html>`, excluding OBS Overlay & TV Scoreboard) and `useUiPreferences()` (`localStorage` + cross-tab synced `uiTheme` & `uiStyle`). |
| `App.jsx` | Query-param mode router with `React.lazy` + `Suspense`, fetches `/api/ip` and passes broadcast view URLs/copy handler to `ControlPanel`. |
| `hooks/useScorebugSync.js` | Auto-reconnecting WS client (`/sync`), exponential backoff (500ms–5s), visibility/online re-sync, optional `shouldCommitState(prev, next)` predicate to skip invisible 10Hz React commits while keeping `gameStateRef` exact, optimistic `sendPatch`, `startGame`, `resetGame`, `sendLogEvent`. |
| `constants/defaultState.js` | `createDefaultGameState()`, `mergeGameState()`, `PERIOD_FORMATS`, `SHOT_CLOCK_TENTHS_MODES`. |
| `utils/clock.js` | `formatGameClock`, `formatShotClock`, `formatGameClockCP`, `formatShotClockCP`, `formatTimeoutClock`, `parseTimeInput`, `getPeriodDisplayState`, `getNextPeriodInfo`. |
| `utils/displayCompare.js` | `areScoreboardDisplayEqual` comparator for `ScoreboardUI`, `ScoreboardPreview`, `Overlay`, and `Launcher` to skip invisible 10Hz clock renders. |
| `utils/color.js` | `hexToHsv`, `hsvToHex`. |
| `utils/fibaCourt.js` | Official FIBA 28.0m × 15.0m court constants (1 unit = 1 cm) and exact `isFibaThreePoint(xPercent, yPercent)` classifier (6.75m arc + 0.90m corners). |
| `utils/image.js` | `compressLogoFile(file, maxSize=512)` — WebP (`0.88`) with PNG fallback for crisp 4K rendering; default assets (`src/assets/*.webp`) are pre-compressed WebP (~60 KB total). |
| `components/ScoreboardUI.jsx` | Memoized (`areScoreboardDisplayEqual`) native 3840×2160 (4K) scorebug (`AnimatedScore`, zero-reflow Canvas 2D `FittedTeamName`, `FormattedPeriod`, `TimeoutsIndicator`, `FoulIndicator`, inline SVG `PossessionArrow`). Untouched by operator UI themes. |
| `components/ScoreboardPreview.jsx` | Memoized (`areScoreboardDisplayEqual`) `ResizeObserver`-scaled wrapper around `ScoreboardUI` (1364px crop width on 4K canvas). |
| `components/SettingsModal.jsx` | Memoized (closed-state bailout) 4-tab native `<dialog>` (`Appearance` incl. Dark/Light/AMOLED + Obsidian/Console toggles, `Game`, `Timeouts`, `Controls`) with arrow-key tab navigation & ARIA tabpanels; inner DOM unmounts when `open === false`. |
| `components/ColorPicker.jsx` | Memoized native Top Layer (`popover="auto"` + `popoverTarget`) HSV color picker (`touch-action: none`) with 40ms trailing drag throttle, CSS Anchor Positioning edge-flip on desktop/tablet, and centered dimmed-backdrop popup on mobile (`<= 640px`). |
| `components/ConfirmDialog.jsx` | Memoized native `<dialog>` confirmation modal (skips renders when closed). |
| `components/FibaCourtSvg.jsx` | Memoized official FIBA 28m × 15m SVG basketball court (`viewBox="0 0 2800 1500"`) with hardwood grain, painted keys, 6.75m 3PT arcs, 1.25m no-charge semi-circles, lane marks, backboards & rims. |
| `ControlPanel.jsx` / `.css` | Unified Studio Bar + zero-scroll Broadcast Desk (`1100px+` 2-col grid, memoized `TeamControlCard` zero-waste team-accent cards, split Game/Shot/Timeout clock stack, `@container` queries) + mobile (`<= 640px`) opaque sticky header+preview with compact side-by-side score cards & above-the-fold clocks. |
| `Launcher.jsx` / `.css` | Token-unified Desktop GUI with header Dark/Light/AMOLED & Obsidian/Console toggles, Tauri IPC (`game-state` + `game-patch` + `server-logs-sync`), visible-change render gating, offline QR (`qrcode`), memoized `LogStream`. |
| `Scoreboard.jsx` / `.css` | 1920×1080 TV LED scoreboard (`ResizeObserver` viewport fit, visual-change tick filter). Untouched by operator UI themes. |
| `StatsPanel.jsx` / `.css` | Token-unified experimental court logger with official FIBA 28m × 15m SVG court, exact FIBA 3PT/2PT detection, visual-change tick filter, roster, and action log (sandbox by default). |
| `tests/*.test.mjs` | 11 Node built-in unit tests (`clock.test.mjs`, `fibaCourt.test.mjs`, `displayCompare.test.mjs` via `npm test`). |

## Engine Invariants & Known Gotchas
- **Shot-clock coupling**: Shot clock stops when game clock stops; cannot start while game clock is stopped; live resets stay running; auto-hides (`-1`) when `gameTimeMs <= fullShotClockMs` and `shotClockMs == 0`.
- **2-Minute Rule**: In final regulation period (`4TH` in 4Q, `2ND` in 2H), when `0 < gameTimeMs <= 120_000` and `lastTwoMinTimeoutCap > 0`, team timeouts are capped automatically.
- **React 19 ESLint**: Never call `setState` inside `useEffect` synchronously (`react-hooks/set-state-in-effect`); use render-phase state adjustment (see `AnimatedScore`, `TimeoutsIndicator`, `FadingLabel`). Keep non-component helpers in `src/utils/` (`react-refresh/only-export-components`).
- **Remote VM / GitHub**: `uploads.github.com` returns 401 from remote devboxes — always rely on GitHub Actions (`release.yml`) for binary uploads, and commit docs/screenshots into the repo.
