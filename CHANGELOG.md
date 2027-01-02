# Changelog — KGJL Scorebug

All notable versions, features, and commits for **KGJL Scorebug** (by **Kenneth Tejada**) are logged here.
Commits pushed to `main` are automatically appended under **Unreleased** by `.github/workflows/changelog.yml` and promoted into versioned sections on each release.

---

## Unreleased

<!-- AUTO-COMMIT-LOG-START -->
- 2027-01-02 `233da54` — release: v0.6.2 — Pro Playout Broadcast Panel, 16:9 Dynamic Program Multi-Viewer, 4K Side Slab & Team Records
<!-- AUTO-COMMIT-LOG-END -->

---

## [v0.6.2] (Beta) — 2027-01-02

**Theme:** Broadcast Panel Pro Playout Workstation, 16:9 Dynamic Program Multi-Viewer, 4K Frosted-Glass Side Slab, Team Records & Full-Width Condensed Bottom Ticker, Decoupled Zero-Stall Settings & Redesigned Native Desktop Launcher

- **Broadcast Panel Pro Playout Workstation Upgrade (`src/BroadcastPanel.jsx`, `src/BroadcastPanel.css`, `src/components/playout/*`, `src/utils/savedCues.js`, `src/utils/rosterStore.js`, `src/utils/liveMoments.js`, `tests/*.test.mjs`)**:
  - **Live-Safe PVW / PGM Staging**: Added a **`Safe PVW`** *(default)* vs **`Live Sync`** toggle in Lower-Thirds Studio with an amber **`● UNPUSHED`** indicator, 1-click **`▶ UPDATE PGM`** (`Shift+F8`), and **`↓ Pull PGM`** so live edits never leak typos onto air.
  - **Persistent Saved Cue Bank, Sequential Show Playlist & `.json` Game Packs**: Added a full top-to-bottom 3-tab left **Rundown Rail** (`Live` / `Playlist` / `History`) spanning the entire workspace height beside the right Multi-Viewer + Graphic Inspector stage, featuring unlimited saved Lower-Third, Center Ticker, and Side Slab cues organized by folder (`Pregame`, `Away`, `Home`, `Halftime`, `Sponsors`, `Custom`), search/type filters, sequential **`UP NEXT`** playback (**`▶ FIRE NEXT`** / `Alt+Space`), reordering, duplication, `.json` Game Pack Export/Import, and a 10-slot **Recent Fired History** with **`↺ Recall Last`**.
  - **Built-In Quick Team Roster & 1-Click Autofill**: Added a native `<dialog>` Away/Home **Roster Manager** (`👥 Roster`) supporting inline player entry, drag-and-drop headshots, and CSV/JSON import/export, plus **`Pick Player ▾`** 1-click autofill across Player Card, Splits, Bio Note, Head-to-Head, and Dual Wings Deck.
  - **Side Slab Break Profiles, `↻ Replay In` & Drag-and-Drop Dropzones**: Added saved Break Profiles (*Opening Tip*, *Timeout Break*, *Halftime Report*, *Sponsor Feature* + custom profiles), a **`↻ Replay In`** animation trigger, and drag-and-drop PNG/SVG `AssetDropzone` uploaders across Side Slab and Player portraits.
  - **16:9 Dynamic Program Multi-Viewer, Permanent Bottom Dock & Control-Room Tools**: Redesigned the Multi-Viewer around a default **`Program`** view pairing 1 large **16:9 Dynamic Program Monitor** (switchable to `O1`/`O2`/`O3`/`AUX`) with all 4 live 16:9 overlay monitors in a resizable 2×2 side rail, plus **`4-Up`**, **`2×2`**, **`Single`**, and **`Hide`** presets, integer-pixel `useFittedStage` frames for razor-sharp small previews, 16:9-aligned preview-only `93%`/`90%` Safe Guides, Preview Backdrop Switcher (`Dark`/`Alpha`/`Arena`/`Chroma`), Low-CPU off-air pause, and compact `14px` Broadcast Panel GUI scaling. Added an always-visible `34px` **Bottom Broadcast Status & On-Air Dock** (`<footer>`, zero layout shift) housing active layer chips (countdowns & `📌 Hold`), standby `▶ Next`/`↺ Recall` shortcuts, Scorebug quick toggles, toggleable **Broadcast Keyboard Hotkeys** (`F1–F8`, `Shift+F7/F8`, `Alt+Space`, `Shift+Esc` + native top-layer `HotkeysPopover` & 2-click `✕ CLEAR` safeguard), and `↺ Layout` reset; bottom-docked operator-confirmed **Smart Live Moments** suggestions; live red tally dots on Inspector tabs; and a native `<dialog>` **Mobile / Narrow-Screen Warning** (`< 1024px`).
- **Scorebug Team Records, Hide Timeouts & Fouls & Full-Width Condensed Bottom Ticker (`src-tauri/src/game_engine.rs`, `src/components/ScoreboardUI.jsx`, `src/Overlay.css`, `src/components/SettingsModal.jsx`)**:
  - Added persisted **`Show Timeouts & Fouls`** (`showTimeoutsAndFouls`, default `true`) and **`Show Team Records`** (`showTeamRecords`, default `false` + editable Away/Home `record` fields) options accessible across Settings Modal (`Appearance` & `Game` tabs) and Broadcast Panel quick toggles.
  - Restored exact original condensed bottom-bar font parity (`font-size: 60px; font-weight: 430; font-stretch: 25%; letter-spacing: 0.50px;`) on the active **Center Bottom Ticker**, and made activating the Center Bottom Ticker automatically hide Away & Home **Timeouts & Fouls** so the ticker expands seamlessly across the entire `1324px` bottom bar width (restoring Timeouts & Fouls smoothly when turned off, unless manually hidden).
- **Broadcast Side Slab Graphic (`/MainOverlay`, `/Overlay2`, `/Overlay3` & `/BroadcastPanel`)**:
  - Built a 4K (`3840×2160`) semi-transparent frosted-glass **Broadcast Side Slab** (`src/components/SideSlab.jsx/.css`, `src-tauri/src/game_engine.rs`, `src/utils/color.js`, `src/utils/image.js`) featuring an editable 2-line condensed event title (or uploaded crisp `.png`/`.svg` artwork), optional presenter & sponsor text/PNG/SVG logo, a protruding brushed-silver metallic score plaque with rotated vertical team codes, team logos, and contrast-safe team-colored scores, a live period/clock footer, and multi-stage GPU-composited IN/OUT choreography (`prefers-reduced-motion` aware).
  - Added a dedicated **Side Slab** studio tab (with live frosted-glass `SideSlabPreview`, PNG/SVG uploaders, glass opacity slider, Bottom Left/Right corner selector, `replaceScorebug` toggle, and quick event presets), a `SLAB` topbar tally lamp, and 1-click `O1 · O2 · O3` triggers in the Rundown Rail and Overlay Routing matrix — staying completely isolated on `graphics_tx` and excluded from `scorebugOnly` operator previews.
- **Decoupled Zero-Stall Settings Modal & Broadcast Panel Settings (`src/components/SettingsModal.jsx/.css`, `src/components/ColorPicker.css`, `src/components/ScoreboardPreview.css`, `src/hooks/useSettingsActions.js`, `src/BroadcastPanel.jsx`, `src/Launcher.jsx`, `src/ControlPanel.jsx`)**:
  - Extracted Settings, ConfirmDialog, ColorPicker, and ScoreboardPreview styles out of `ControlPanel.css` into standalone component stylesheets so `Launcher` and `BroadcastPanel` no longer load or match Control Panel CSS, and centralized Settings handlers in `useSettingsActions` (also fixing custom logo uploads from the Desktop Launcher).
  - Eliminated the Settings open stall by deferring the 4K-scaled `ScoreboardPreview` mount by one animation frame behind a zero-CLS placeholder and removing full-viewport `backdrop-filter` blur readbacks on modal/popover backdrops.
  - Added **`⚙ Settings`** to `/BroadcastPanel`'s transport bar and made the **Controls** tab context-aware (shown in Control Panel only, omitted in Launcher and Broadcast Panel where those local scorekeeper toggles don't apply).
- **Desktop Launcher Redesign, Native App Windows & Clean Windows Task Manager Presence (`src/Launcher.jsx`, `src/Launcher.css`, `src/App.jsx`, `src-tauri/src/lib.rs`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`)**:
  - **Windows Task Manager Visibility & Native Desktop Windows**: Updated Windows PE `FileDescription` (`Cargo.toml` `description = "KGJL Scorebug"`), defaulted `minimize_to_tray` to `false` (still toggleable ON) so the app stays visible under Windows Task Manager **Apps**, and added `open_app_window` (`src-tauri/src/lib.rs`) to open Control Panel (`/ControlPanel`), Broadcast Panel, Stats Panel, TV Scoreboard, and Overlays 1–3 as native Tauri desktop windows inside the `KGJL Scorebug` process (fixing Control Panel native window routing in `App.jsx` so child Tauri windows never open a second Launcher instance).
  - **Redesigned Studio Obsidian Broadcast Command Center**: Reworked `Launcher.jsx` / `Launcher.css` (`1080×820` default window) with a single unified sticky topbar (`Dashboard`, `Clients`, and dedicated `Logs` page), compact Live Monitor + Server Engine row, structured **Operator Workspaces** & **Broadcast Outputs / OBS Sources** cards where every view includes **Native Window (`▣`)**, **Open in External Browser (`↗`)**, and **Copy URL (`⎘`)** actions, side-by-side Mobile LAN QR card (also with External Browser option), HDMI Projector card, and a bottom Latest Activity strip.

---

## [v0.6.1] (Beta) — 2026-12-31

**Theme:** 6-Format Integrated Wing Lower-Thirds, Unified 4K `O1–O3` Overlay Routing, Sweeping Team-Colored Center Bottom Ticker, Multi-Stage Scorebug In/Out, CSS 3D Foam Glove, OBS-Style Resizable Broadcast Panel, Core-Only Operator Previews & Strict Clock/Score Isolation

- **Strict Clock & Score Isolation From Graphics & Animations (`http_server.rs`, `game_engine.rs`, `ControlPanel.jsx`, `ScoreboardUI.jsx`, `Overlay.css`)**: Split WebSocket fanout into dual priority lanes — high-priority `core_tx` (clocks, scores, fouls, timeouts, period, game lifecycle) and isolated `graphics_tx` (`is_graphics_only` patches) — using `tokio::select! { biased; }` so clocks and scores always preempt graphics, auto-resyncing on core lag, completely excluding `Control Panel`, `TV Scoreboard`, `Stats Panel`, and Tauri Launcher IPC from graphics-only traffic, relaxing graphics disk persistence to 10s, preserving live `broadcastGraphics` on `start_game`, decoupling `WingHeaderTab`, `WingLowerThirdContent`, and `StandaloneLowerThirdLayer` React props from clock/score ticks, and adding CSS `contain: layout style [paint]` isolation across clocks, scores, wings, ticker, 3PT burst, and standalone lower-thirds.
- **Always-Visible Core Scorebug Previews (`ControlPanel`, `SettingsModal`, `Launcher`)**: Added `scorebugOnly` mode to `ScoreboardUI`, `ScoreboardPreview`, `Launcher`, and `areScoreboardDisplayEqual` (`src/components/ScoreboardUI.jsx`, `src/components/ScoreboardPreview.jsx`, `src/Launcher.jsx`, `src/utils/displayCompare.js`) so operator previews outside `/BroadcastPanel` always display the clean core scorebug as-is — staying visible without wings, standalone lower-thirds, or center ticker overrides even when the scorebug is toggled OFF or superseded on-air (while `/MainOverlay`, `/Overlay2`, `/Overlay3`, and all `/BroadcastPanel` previews continue showing full broadcast graphics).
- **CSS 3D Extruded 3-Point Foam Glove & 3D `+3` Badges (`src/components/ThreePointGlove.jsx`, `src/utils/color.js`, `src/Overlay.css`)**: Upgraded the broadcast `+3` celebration into a true CSS 3D perspective & `preserve-3d` extruded EVA foam slab (12 sub-pixel-dense Z-layers creating `19.2px` solid foam depth at 4K — including full 3D tunnel depth inside the thumb-index cutout — plus 5-layer extruded 3D floating `+3` die-cut stickers). Added dynamic team-adaptive 3D lighting (`gloveHighlight`, `gloveShade`, 3-tier shaded extruded side walls, lifted rim fallback for ultra-dark foam, beveled front rim highlight, clipped key-light specular sweep synced to the 3D wave twist, parallax rear cast shadows on non-flattening leaf layers, and `prefers-reduced-motion` safety).
- **Team-Colored Gradient Sweep Center Bottom Ticker & Bottom Banner Migration (`/BroadcastPanel`, `/MainOverlay`)**: Moved the idle **Bottom Banner Text** control out of the Main Control Panel (`src/ControlPanel.jsx`) into a dedicated **Bottom Ticker** tab in `/BroadcastPanel` (`src/BroadcastPanel.jsx`, `src/components/OutputMonitors.jsx`), alongside a new live **Center Bottom Ticker** (`broadcastGraphics.centerTicker` in `src-tauri/src/game_engine.rs`, `src/utils/color.js`, `src/components/ScoreboardUI.jsx`, `src/Overlay.css`). Operators can push live stats, milestones, or alerts with an optional lead badge, dynamic **Away / Home / Neutral** team-color morphing across both center and wing ticker bars, GPU-composited directional luminous sweep & ambient sheen (`prefers-reduced-motion` aware), contrast-adaptive timeouts/fouls/wing arrows, dynamic live-game presets, auto-hide, and a live `CenterTickerPreview` bar.
- **Zero-Seam Scorebug Wing & Bottom Ticker Convergence (`src/Overlay.css`)**: Eliminated dark sub-pixel hairlines at every wing and bottom-ticker junction across 4K, 1080p, 720p, and preview viewports by switching `.left-box-main`, `.right-box-main`, `.lt-header-tab`, `.ticker-box`, and `.lt-ticker-wing` to opaque fills with overlap-tucked masks (`2px` header tab tuck, `3px` ticker top tuck, `6px` wing ticker horizontal tuck) and color-matched edge transitions (`--ticker-edge`).
- **Unified Multi-Output Overlay Routing Across `/MainOverlay`, `/Overlay2`, and `/Overlay3`**: Scrapped the placeholder templates on `/Overlay2` and `/Overlay3` (`src/SecondaryOverlay.jsx`, removed `src/SecondaryOverlay.css`) and unified all three outputs onto the shared 4K (`3840×2160`) `ScoreboardUI` renderer (`outputSlot: 'main' | 'overlay2' | 'overlay3'`). `/Overlay2` and `/Overlay3` now start in clean transparent standby and can independently display the **Main Scorebug** (with wings, 3PT burst, and Center Ticker) and/or **any of the 6 Standalone Lower-Third formats** via 1-click **`O1 · O2 · O3`** controls across the Multi-Viewer Wall, Rundown Cue Stack, Lower-Thirds Studio, and **Overlay Routing (O1–O3)** tab.
- **Multi-Stage Component Scorebug In/Out Animation (`/MainOverlay`)**: Upgraded the scorebug entrance and exit (`src/components/ScoreboardUI.jsx`, `src/Overlay.css`, `src/components/StandaloneLowerThird.css`) into a full GPU-composited, asset-driven choreography using zero-offset clip masks (`.bug-clip-left`, `.bug-clip-right`, `.bug-clip-ticker`), individual CSS transform properties, physics-based `linear()` spring easing with `cubic-bezier` fallback, and `prefers-reduced-motion` support. On **OUT**, open wings (if any) zip closed, the **bottom ticker** (timeouts, fouls, banner) slides straight up behind the `y=2011px` edge, both **Away & Home team boxes, logos, dividers, and scores** glide symmetrically behind the center clock box (clipped cleanly at `x=1920px`), and finally the **League Logo** tucks into the crest as the **Center Box** drops cleanly off-frame; **IN** builds smoothly in reverse from the center crest outward (with a snappier handoff when superseded by a Standalone Lower-Third).
- **OBS-Style Resizable Broadcast Playout Panels (`/BroadcastPanel`)**: Added accessible pointer-capture splitters (`src/components/PanelSplitter.jsx`, `src/utils/playoutLayout.js`, `src/BroadcastPanel.jsx`, `src/BroadcastPanel.css`) so operators can smoothly drag-resize the **Multi-Viewer Output Wall height**, individual **PGM 1 / PGM 2 / PGM 3 / AUX monitor widths**, the **Cue Rundown Rail ↔ Graphic Inspector split**, the **Studio Live PVW Stage height**, and the **Dual Wings Deck Away ↔ Home split** — with live `ResizeObserver` monitor rescaling, keyboard `Arrow`/`Home`/`End`/`Enter` support, `localStorage` persistence (`kgjl.playoutLayout.v1`), double-click divider reset, and a top-bar **`↺ Layout`** reset button (`tests/playoutLayout.test.mjs`).
- **6-Format Integrated Scorebug Wing Lower-Thirds**: Extended `leftLowerThird` and `rightLowerThird` (`src-tauri/src/game_engine.rs`, `src/components/WingLowerThird.jsx`, `src/components/ScoreboardUI.jsx`, `src/Overlay.css`) with backward-compatible `format` + `payload` fields so **all 6 lower-third formats** (**Player Stat Card**, **Half / Quarter Splits** with sub-pixel aligned top-tab column headers, **Player Fact / Bio**, **Head-to-Head Matchup**, **Scoring Run / Momentum**, and **Coach / Headline ID**) can seamlessly slide out as integrated Away or Home scorebug wings as well as standalone lower-thirds.
- **Unified Multi-Destination Broadcast Playout Desk (`/BroadcastPanel`)**: Reworked `/BroadcastPanel` (`src/BroadcastPanel.jsx`, `src/BroadcastPanel.css`, `src/components/OutputMonitors.jsx`) into a unified **Lower-Thirds Studio** with **Standalone / Away Wing / Home Wing** output routing, an instant integrated-wing PVW monitor (`WingLowerThirdPreview`), 1-click destination triggers on every format row in the rundown rail, and a multi-format **Dual Wings Deck** for running two different wing formats side-by-side.

---

## [v0.6.0] (Beta) — 2026-12-29

**Theme:** Broadcast Playout Workstation, Scorebug In/Out & 3PT Glove Animations, Integrated & 6 Standalone Lower-Thirds, and Secondary Broadcast Overlays (`/Overlay2` & `/Overlay3`)

- **Broadcast Playout Workstation (`/BroadcastPanel`)**: Built a dedicated desktop control-room playout desk (`src/BroadcastPanel.jsx`, `src/BroadcastPanel.css`, `src/components/OutputMonitors.jsx`) with a live telemetry & tally lamp transport bar, a **4-Output Live Multi-Viewer Wall** previewing `/MainOverlay` (4K L3 Crop / 16:9 Full toggle), `/Overlay2`, `/Overlay3` (with PVW standby peek), and `/TVScoreboard` simultaneously with zero iframe overhead, a left **Quick-Fire Rundown Cue Stack**, and an accessible tabbed PVW/PGM Inspector.
- **Toggleable Scorebug In/Out Animations (All States)**: Added authoritative `broadcastGraphics.scorebugVisible` (`src-tauri/src/game_engine.rs`, `src/components/ScoreboardUI.jsx`, `src/Overlay.css`) with pure GPU-composited entrance/exit animations on `.scorebug-master-rig` that work cleanly across compact, single-wing, and dual-wing scorebug states.
- **6 Standalone Broadcast Lower-Third Formats + Away / Home / Neutral Mode**: Added `StandaloneLowerThird` (`src/components/StandaloneLowerThird.jsx/.css`, `src/constants/lowerThirdFormats.js`) supporting **Player Stat Card** (portrait cutout, Pos/#, inverted PTS pill & arrow ticker), **Half / Quarter Splits** (top column tab, 2 split rows & optional sponsor badge), **Player Fact / Bio** (2-line milestone note with accent callout), **Head-to-Head Star Matchup Duel**, **Scoring Run / Momentum**, and **Coach / Headline ID** — all supporting **Away**, **Home**, and **Neutral** broadcast themes, **Left / Center / Right** positioning, and seamless scorebug fade-out replacement (or stack-above mode).
- **3-Point Foam Glove Celebration Animation on `/MainOverlay`**: Added a 1.22s GPU-composited broadcast 3-pointer celebration whenever a live `+3` is scored by Away or Home (`src/components/ThreePointGlove.jsx`, `src/utils/color.js`, `src/components/ScoreboardUI.jsx`, `src/Overlay.css`) — featuring 2-stage score anticipation exit, bottom-pill-clipped foam 3-point glove with cutout and palm `+3`, two inverted floating `+3` die-cut stickers, clockwise wrist-wave dip, post-glove 1.16× team-accent score slam, dynamic team-color adaptation (with contrast fallback & broadcast gold flash), lower-third wing compatibility, and a non-enumerable `LOAD_STATE`/`RESET_STATE` hydration guard so page reloads never false-trigger (`tests/threePoint.test.mjs`).
- **Integrated Dual-Wing Player-Stats Lower-Thirds on `/MainOverlay`**: Integrated pure GPU-composited (`transform: translate3d` + `opacity`) Away & Home extending wings directly into `ScoreboardUI` — sliding team name strips, extending main/sub bars & bottom ticker notes, rising top player-name/tag header tabs, player portrait cutouts, inverted primary stat highlight pills, and 3 additional stat columns (leaving the compact scorebug pixel-identical when closed).
- **2 Additional Broadcast Overlay Outputs (`/Overlay2` & `/Overlay3`)**: Added two independent, transparent 1920×1080 OBS/vMix overlay outputs supporting **Starting Lineups**, **Team Comparison**, **FIBA Shot Chart**, and **Player Spotlight** templates, backed by authoritative `broadcastGraphics` state in Rust (`src-tauri/src/game_engine.rs`).
- **Windows HDMI TV Projector Stability Fixes**: Resolved WebView2 close deadlocks when closing the HDMI projector from the Launcher and added a loopback `/api/projector/close` path so pressing `Esc` inside the native projector window closes it cleanly on Windows without leaving an invisible always-on-top window.

---

## [v0.5.0] (Beta) — 2026-12-28

**Theme:** HDMI TV Projector, Launcher Settings & Theme Sync, Clients Admin Page, Clean URLs, Shot Clock Fix & AGPL-3.0 License

- **Shot Clock Live-Reset & Stop SC Coupling Fix**: Kept `shotClockRunning` active when the shot clock reaches `0.0` while the game clock is still running (so pressing **24** or **14** immediately resumes countdown without pressing **Start SC**), and made **⏸ STOP SC** also stop the game clock.
- **Clean Path-Based Page URLs**: Added clean routes `/MainOverlay` (4K OBS Overlay), `/TVScoreboard` (TV / Arena Scoreboard), `/StatsPanel` (Stats Panel), and `/Launcher` (host-only Desktop Launcher), while keeping legacy query parameters (`/?overlay=true`, `/?scoreboard=true`, `/?stats=true`, `/?launcher=true`) working as backward-compatible aliases.
- **Launcher Clients Management Page & Host-Only Security**: Added a **Clients** page in the Desktop Launcher showing all connected clients, their role/page (`/MainOverlay`, `/`, etc.), parsed device/browser, IP address, and connection time, with admin **Disconnect** and **Block/Unblock IP** controls (`get_clients`, `get_blocked_ips`, `kick_client`, `block_client_ip`, `unblock_client_ip`, `clients-updated`). Enforced host-only access to `/Launcher` and `/?launcher=true` (server returns `403 Forbidden` for non-loopback IPs + client-side loopback guard in `App.jsx`).
- **Launcher Settings & Cross-Page Theme Sync**: Replaced the Launcher header theme/style toggles with a **Settings** button opening the full 4-tab `SettingsModal` directly in the Desktop Launcher (backed by `patch_game_state` IPC and `RunningServer::apply_patch`), and synced `uiTheme` & `uiStyle` through authoritative `GameState` so theme/style changes in the Launcher or Control Panel automatically sync across all operator pages (`Launcher`, `Control Panel`, `Stats Panel`) while keeping OBS Overlay & TV Scoreboard untouched.
- **HDMI TV / LED Wall Fullscreen Projector**: Added a built-in display selector and one-click fullscreen TV Scoreboard projector (`list_monitors`, `get_projector_status`, `open_tv_projector`, `close_tv_projector`, `projector-status`) in the Desktop Launcher (`src-tauri/src/lib.rs`, `src/Launcher.jsx`, `src/Launcher.css`) for direct 1-frame GPU-to-HDMI output (`Esc` or Launcher button to close).
- **License**: Licensed KGJL Scorebug under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)** (`LICENSE`, `package.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `README.md`).

<!-- AUTO-COMMIT-LOG-START -->
- 2026-12-29 `4ccbd0f` — chore: add GNU AGPL-3.0 license
- 2026-12-29 `31c64b0` — release: v0.4.1 — performance optimizations, uniform/fullscreen settings & top-layer color picker
<!-- AUTO-COMMIT-LOG-END -->

---

## [v0.4.1] — 2026-12-28

**Theme:** Runtime CPU / Rust Server Optimizations, Uniform & Full-Screen Settings, and Top-Layer Color Picker

- **React 10 Hz Render Reduction**: Added `areScoreboardDisplayEqual` (`src/utils/displayCompare.js`) and `shouldCommitState` filtering in `useScorebugSync` so `Overlay` (4K OBS), `Scoreboard` (TV), `StatsPanel`, and `Launcher` skip invisible sub-second clock renders; extracted memoized `TeamControlCard`, stabilized `ControlPanel` callbacks, and added closed-state bailouts to `SettingsModal` & `ConfirmDialog`.
- **Zero-Reflow Text Fitting & Throttled Color Dragging**: Replaced `FittedTeamName` DOM `<span>` reflows with a cached Canvas 2D `measureText` helper and added a 40 ms trailing throttle (with immediate release flush) to `ColorPicker`.
- **Rust Backend, Tray IPC & Asset Optimizations**: Gated Tauri IPC emits while minimized to the system tray (resyncing status, wire state, and `server-logs-sync` on restore); replaced `Mutex<Instant>` with lock-free `AtomicU64` save throttling and `AtomicBool` health checks; checked the 2 s save throttle before cloning `GameState`; omitted unread `logEntries` from WS/IPC wire envelopes; added SHA-256 `ETag` / `304 Not Modified` static caching; trimmed `chrono` default features; converted bundled default logos to WebP (`155.8 KB → 59.8 KB`, `-61.6%`) and restored 512 px custom logo upload compression.
- **Uniform Settings Frame & Mobile Full-Screen Settings**: Locked `dialog.cp-settings-dialog` to a uniform desktop/tablet size (`min(720px, 94vw) × min(740px, 88dvh)` + `scrollbar-gutter: stable`) with zero tab-switch jumping, and made Settings full-screen (`100dvw × 100dvh`) with safe-area padding on mobile (`<= 640px`).
- **Unclipped Top-Layer Color Picker**: Upgraded `ColorPicker` to native `popover="auto"` + `popoverTarget` so it floats above Settings with zero clipping — anchored with edge-flip fallbacks on desktop/tablet and displayed as a centered dimmed-backdrop popup on mobile (`<= 640px`).

---

## [v0.4.0] — 2026-12-28

**Theme:** Studio Obsidian UI/UX/GUI Rework, Multi-Theme Token Engine & Official FIBA Court

- **Unified Operator Design System (`src/styles/tokens.css`, `src/utils/uiPreferences.js`)**: Rebuilt the Control Panel, Desktop Launcher, Settings Modal, Confirm Dialog, Color Picker, and Stats Panel on one semantic CSS token layer grounded in modern web accessibility, contrast, and dialog scroll-containment standards — leaving the **4K OBS Overlay** and **TV Scoreboard** untouched.
- **Dark / Light / AMOLED Modes + Toggleable Hardware Console Style**: Added Color Mode (`Dark` default, `Light`, true-black `AMOLED`) and pure-CSS Interface Style (`Studio Obsidian` vs `Hardware Console` with physical beveled keycaps and recessed instrument wells) controls in **Settings → Appearance** and the Launcher header, synced across tabs via `localStorage`.
- **Zero-Waste Cards, Unified Studio Bar & Mobile Polish**: Consolidated the stacked top bars into a single Studio Bar; split right-column clocks (Game Clock/Period, dedicated Shot Clock, Timeout/Interval) to eliminate vertical dead space and fit the entire desktop workspace in a single screen (`~605px`); redesigned team cards with live team-color headers, Score Hero + 2×2 deck, and compact side-by-side Timeouts/Fouls tiles; upgraded mobile (`<= 640px`) with a solid opaque sticky preview dock and clean `TO`/`FOULS` tile layout.
- **Integrated Page Scrollbars**: Replaced jarring browser default scrollbars with subtle theme-matched thin scrollbars strictly on operator surfaces (`html[data-ui-surface="operator"]`) with progressive-enhancement WebKit fallbacks.
- **Official FIBA 28m × 15m Stats Court (`FibaCourtSvg.jsx`, `fibaCourt.js`)**: Replaced the placeholder Stats Panel court with a mathematically accurate FIBA full-court SVG (`6.75m` 3PT arc, `0.90m` corners, `5.80m × 4.90m` painted keys, `1.25m` no-charge semi-circle, lane rebound marks, neutral zone blocks, backboards & rims) and exact FIBA 2PT/3PT shot classification (`tests/fibaCourt.test.mjs`).
- **Persisted Design System Docs**: Added `docs/ai/DESIGN_SYSTEM.md` and updated `AGENTS.md` and `docs/ai/ARCHITECTURE.md` for consistent future releases.

---

## [v0.3.2] — 2026-12-28

**Theme:** Native 4K OBS Overlay & Responsive Broadcast Desk Control Panel

- **Native 4K (`3840×2160`) OBS Overlay**: Promoted `/?overlay=true` from `0.5×` downscaled 1080p to crisp native 1:1 4K (16:9) with zero design or proportional shift, automatic `ResizeObserver` scaling for 1080p/smaller viewports, updated `1364×364` 4K cropped previews, and `512px` WebP/PNG custom logo uploads.
- **Broadcast Desk Wide-Screen Control Panel**: Redesigned desktop (`>= 1160px`, up to `1440px`) and tablet/unfolded foldable (`840px–1159px`) layouts into a 2-column CSS Grid (`Preview + Teams` left, `Game & Shot Clock` right, `Timeout + Session/Banner` below) with `@container` queries and aligned `BONUS` team headers — eliminating vertical scrolling during live games.
- **Mobile Merged Sticky Preview & Compact Live Deck (`<= 640px`)**: Merged the live scorebug preview directly beneath the sticky header via `ResizeObserver` (`--cp-header-h`) so it stays visible while scrolling, and compacted Away/Home into side-by-side cards above a horizontal Game & Shot Clock card so all primary live controls stay above the fold.
- **Project Docs & Automation**: Added on-demand AI context docs (`docs/ai/ARCHITECTURE.md`, `STATE_SCHEMA.md`, `RELEASE_RUNBOOK.md`), `CHANGELOG.md` with `.github/workflows/changelog.yml` auto-logging, and updated release screenshots.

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
