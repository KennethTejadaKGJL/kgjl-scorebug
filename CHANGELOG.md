# Changelog — KGJL Scorebug

All notable versions, features, and commits for **KGJL Scorebug** (by **Kenneth Tejada**) are logged here.
Commits pushed to `main` are automatically appended under **Unreleased** by `.github/workflows/changelog.yml` and promoted into versioned sections on each release.

---

## Unreleased

<!-- AUTO-COMMIT-LOG-START -->
- 2026-12-28 `9e0d656` — docs: add CHANGELOG.md with full version history and auto-update workflow
- 2026-12-28 `23f7109` — docs: enforce always updating markdown docs on code/feature changes
- 2026-12-28 `617ddbf` — docs: add on-demand AI context index (docs/ai/) and fire-and-forget CI release rule
<!-- AUTO-COMMIT-LOG-END -->

---

## [v0.3.1] — 2026-12-28

**Theme:** Full-Stack Optimization & Developer Attribution

- **57% Smaller Embedded Web Bundle (`6.0 MB → 2.6 MB`)**: Kept full Google Sans Flex variable axes (`wght`, `wdth`, `opsz`, `slnt`, `GRAD`, `ROND`) for Latin + Latin-Ext while dropping unused non-Latin scripts; resized default `logo.png` (`681 KB → 136 KB`, `~42×` less decoded GPU/RAM bitmap memory); switched uploaded custom logos to WebP (`0.88`) with PNG fallback.
- **Lazy Per-View Code Splitting & Memoized Rendering**: Split all 5 views via `React.lazy` (`/?overlay=true` loads ~17 KB JS instead of 306 KB); unmounted closed `SettingsModal` DOM; memoized `ScoreboardUI` and Launcher `LogStream`; replaced Unicode possession arrows with crisp inline SVGs.
- **Zero-Idle-CPU Rust Tick Loop & Patch-Based IPC**: Parked the tick loop on `tokio::sync::Notify` when clocks are stopped; added `"game-patch"` Tauri IPC events instead of cloning full `GameState` 10×/sec; offloaded compact JSON persistence to a background `watch` task; added `Arc<str>` WebSocket fan-out and `Cache-Control` headers.
- **Smaller Release Binaries & Attribution**: Tuned `[profile.release]` (`opt-level = "s"`, LTO, `strip = true`, `panic = "abort"`) with trimmed `tokio` features (`win-x64.exe` dropped `23.4 MB → 9.1 MB`, `-61%`; `win-x64-setup.exe` dropped `16.0 MB → 4.2 MB`, `-74%`). Embedded **Kenneth Tejada** as developer/publisher across app metadata and the Launcher.

---

## [v0.3.0] — 2026-12-28

**Theme:** Single Authoritative Rust Engine & Isolated Update Feature Merge

- **Single Authoritative Rust Engine**: Consolidated desktop and headless server onto one Rust engine (`src-tauri/src/game_engine.rs` + `scorebug-server` CLI binary), retiring legacy Node.js `server.cjs` / `server/gameEngine.cjs`.
- **Fouls, BONUS, Timeouts & Possession**: Added team fouls with configurable automatic `BONUS` indicator, animated timeout bars with 4-second blink and automatic final 2-minute rule cap, and live possession arrows.
- **Full-Screen TV / Arena Scoreboard (`/?scoreboard=true`)**: Added 1920×1080 LED-style arena scoreboard with fouls, `T.O.L.`, BONUS, possession, logos, and configurable sponsor boxes.
- **Experimental Stats Panel (`/?stats=true`)**: Added interactive court shot/event logger, inline roster management, and play-by-play feed with opt-in live scorebug sync (OFF by default).
- **Edit Mode, 4-Tab Settings & Guided Periods**: Added `✏ Edit ON/OFF` guardrails, live cropped preview, 4-tab Settings (`Appearance`, `Game`, `Timeouts`, `Controls`), independent Timeout/Interval Clock, and guided period lifecycle (`End of Period` / `Halftime` / `FINAL`) with optional unlock.
- **Docs & Visuals**: Added live screenshots (`docs/screenshots/`) and Mermaid architecture/lifecycle charts to `README.md` and GitHub Releases.

---

## [v0.2.1] — 2026-12-28

**Theme:** Lightweight Desktop GUI Launcher (Tauri v2 + Rust)

- **Native Desktop Launcher**: Replaced silent terminal executable with a Tauri v2 + Rust + React GUI on **Windows (`x64`)** and **macOS (Apple Silicon / `arm64`)** (dropped Intel `macos-x64`).
- **Embedded Server & Controls**: Start, Stop, and Restart the embedded Axum HTTP/WebSocket server from the GUI with configurable port (`5173`), live client count, and port-in-use (`EADDRINUSE`) error banners.
- **Live Preview, LAN QR & Logs**: Added live cropped scorebug preview, offline LAN QR code for phone/tablet control, filterable/searchable live log viewer, quick-open folder buttons, and optional minimize-to-tray.
- **Mobile Dashboard Fix & Release Hygiene**: Stacked Away/Home team cards vertically on narrow phones (`<= 640px`) to prevent horizontal overflow; standardized versioned executable filenames (`kgjl-scorebug-v<version>-*`) and synced README What's New notes.

---

## [v0.2.0] — 2026-12-28

**Theme:** KGJL Rebrand, Reliability & Broadcast Polish

- **Branding**: Renamed project from SKBL to **KGJL Scorebug** (`kgjl-scorebug`) with NBA on NBC design inspiration disclaimer.
- **Clock & Sync Reliability**: Hardened monotonic clock engine, strict shot-clock coupling, exponential-backoff WebSocket auto-reconnection, and visibility/online re-sync.
- **Overlay & UX**: Added shot-clock warning/expired color alerts (`≤ 5.0s` amber, `0.0` red), configurable tenths display (`under10`, `under5`, `always`), keyboard shortcuts, native `<dialog>` Settings & Confirm modals, and client-side logo compression.
- **Testing & CI**: Added unit tests (`npm test`) and GitHub Actions release workflow (`.github/workflows/release.yml`).

---

## [v0.1.0-alpha.1] — 2026-04-03

**Theme:** Initial Alpha Release

- **1920×1080 Broadcast Overlay (`/?overlay=true`)**: Transparent OBS Browser Source with NBA on NBC-inspired layout, animated score flips, dynamic team-name fitting, 4-slot team colors, custom logos, and bottom ticker banner.
- **Control Panel & LAN Sync**: Web-based score/clock operator dashboard synced in real time over WebSocket (`/sync`) with `gameState.json` persistence and `Logs/` text export on game end.
