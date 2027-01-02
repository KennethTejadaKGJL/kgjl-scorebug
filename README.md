# 🏆 KGJL Scorebug

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

**KGJL Scorebug** is a standalone, web-based basketball scorebug, arena TV scoreboard, and live control panel powered by a single authoritative Rust engine, designed for OBS Studio and browser-source live sports broadcasts.

> **Design Inspiration & Disclaimer:** The overlay layout and visual styling are inspired by the **NBA on NBC** broadcast scorebug. This is an independent, non-commercial/community project created for local and amateur live sports broadcasts. It is not affiliated with, endorsed by, or sponsored by the NBA, NBC, or NBCUniversal, and no copyright or trademark infringement is intended. All trademarks and broadcast designs belong to their respective owners.

---

## 🆕 What's New in v0.6.2 (Beta)

- **Pro Playout Broadcast Panel & 16:9 Dynamic Program Multi-Viewer**: Upgraded `/BroadcastPanel` into a full control-room workstation with a default **16:9 Dynamic Program Monitor** (switchable to `O1`/`O2`/`O3`/`AUX`) paired with all 4 live 16:9 side monitors in a resizable 2×2 grid (`Program`, `4-Up`, `2×2`, `Single`, `Hide`), pixel-snapped crisp small previews, compact `14px` GUI scaling, full-height left **Rundown Rail** (`Live` / `Playlist` with `▶ FIRE NEXT` & `.json` Game Packs / `History`), **Safe PVW / PGM Staging**, built-in **Quick Team Roster** with 1-click autofill, permanent **Bottom Broadcast Status & On-Air Dock** with live auto-hide countdowns & `📌 Hold`, operator-confirmed **Smart Live Moments**, toggleable keyboard hotkeys (`F1–F8`, `Alt+Space`), and a native mobile/narrow-screen warning dialog.
- **4K Frosted-Glass Broadcast Side Slab**: Added a semi-transparent **Broadcast Side Slab** graphic deployable across `O1`/`O2`/`O3` with editable event title or uploaded `.png`/`.svg` artwork, optional presenter/sponsor logo, protruding metallic score plaque, live period/clock footer, saved Break Profiles, `↻ Replay In`, and dynamic IN/OUT choreography.
- **Scorebug Team Records, Hide Timeouts & Fouls & Full-Width Condensed Bottom Ticker**: Added persisted **Show Team Records** (with editable Away/Home W–L records) and **Show Timeouts & Fouls** toggles across Settings and `/BroadcastPanel`, restored exact condensed bottom-bar font parity on the live Center Bottom Ticker, and automatically hid Timeouts & Fouls while the Bottom Ticker is active so it spans the full `1324px` width seamlessly.
- **Decoupled Zero-Stall Settings Modal & Broadcast Panel Settings**: Extracted Settings, Confirm Dialog, Color Picker, and Scoreboard Preview into standalone stylesheets, eliminated Settings open stalls, and added `⚙ Settings` directly to `/BroadcastPanel` with context-aware tabs.
- **Redesigned Desktop Launcher, Native App Windows & Clean Task Manager Presence**: Reworked the host-only Desktop Launcher (`1080×820`) with unified topbar navigation (`Dashboard` / `Clients` / `Logs`), native Tauri desktop windows (`▣`) alongside External Browser (`↗`) and Copy URL (`⎘`) options for every workspace and overlay (fixing Control Panel native window routing via `/ControlPanel`), and clean Windows Task Manager **Apps** visibility (`minimizeToTray` defaults `false`).

---

## 📸 Screenshots

### Broadcast Overlay (`/MainOverlay`)
![OBS Broadcast Overlay](docs/screenshots/overlay.png)

### TV / Arena Scoreboard (`/TVScoreboard`)
![TV / Arena Scoreboard](docs/screenshots/tv-scoreboard.png)

### Control Panel (Desktop & Mobile LAN)
| Desktop | Mobile (`<= 640px`) |
| :---: | :---: |
| ![Control Panel Desktop](docs/screenshots/control-panel.png) | ![Control Panel Mobile](docs/screenshots/control-panel-mobile.png) |

### Desktop Launcher, Settings & Stats Panel (Beta)
| Desktop Launcher (Tauri v2) | Settings (4 Tabs + Live Preview) |
| :---: | :---: |
| ![Desktop Launcher](docs/screenshots/launcher.png) | ![Settings Modal](docs/screenshots/settings.png) |

![Experimental Stats Panel — Official FIBA 28m × 15m Court](docs/screenshots/stats-panel.png)

---

## 🏗 Architecture

```mermaid
flowchart LR
  subgraph Host["Single Authoritative Rust Engine (src-tauri)"]
    ENG["game_engine.rs\nClock · Fouls · Timeouts · Graphics"]
    SRV["http_server.rs\nAxum HTTP + /sync WebSocket"]
    FS[("gameState.json\nLogs/Game_Log_*.txt")]
    ENG <--> SRV
    ENG --> FS
  end

  subgraph Clients["Real-Time Synchronized Views"]
    CP["Control Panel (/)\nDesktop / Mobile / Tablet"]
    BP["Broadcast Panel (/BroadcastPanel)\n4-Output Multi-Viewer · Playout"]
    OV["Main Overlay (/MainOverlay)\n3840×2160 (4K) Transparent"]
    OV2["Overlay 2 & 3 (/Overlay2, /Overlay3)\n1920×1080 Broadcast Graphics"]
    TV["TV Scoreboard (/TVScoreboard)\n1920×1080 LED / HDMI Projector"]
    ST["Stats Panel (/StatsPanel)\nFIBA Court · Opt-in Sync"]
    LN["Desktop Launcher (/Launcher)\nTauri v2 · Host-Only Admin"]
  end

  SRV <-->|WebSocket /sync| CP
  SRV <-->|WebSocket /sync| BP
  SRV -->|State Push| OV
  SRV -->|State Push| OV2
  SRV -->|State Push| TV
  SRV <-->|Opt-in Sync| ST
  SRV <-->|IPC & Admin| LN
```

```mermaid
flowchart LR
  P1["1ST / 2ND / 3RD / 4TH"] -->|"Clock hits 0:00"| END["End of Period / Halftime"]
  END -->|"Start Next Period"| P1
  P1 -->|"Final Reg 0:00 (Tied)"| OT["Overtime (OT)"]
  OT -->|"End of OT (Tied)"| OT
  P1 -->|"Final Reg 0:00 (Lead)"| FIN["FINAL / FINAL/OT"]
  OT -->|"End of OT (Lead)"| FIN
  FIN -.->|"Unlock Period Controls"| P1
```

---

## ✨ Features

- **3840×2160 (4K) Unified Broadcast Overlays (`/MainOverlay`, `/Overlay2`, `/Overlay3`)**: Native 4K 16:9 transparent OBS/vMix Browser Sources (auto-fits smaller viewports cleanly) capable of displaying the Scorebug and/or any of the 6 Lower-Third formats independently on every output (`O2`/`O3` start in clean transparent standby):
  - Choreographed multi-stage Scorebug In/Out animations across compact and expanded states, smooth score flip animations, dynamic team-colored **CSS 3D Extruded 3-Point Foam Glove** `+3` celebration, dynamic team-name fitting, and customizable 4-slot team colors
  - **Team-Colored Center Bottom Ticker & Seamless Wings**: Broadcast live stats/alerts through the center bottom ticker with dynamic Away/Home/Neutral team-color morphing, a directional luminous gradient sweep, optional lead tag, auto-hide, and zero-seam wing convergence
  - **Integrated Dual-Wing & 6 Standalone Lower-Thirds**: All 6 formats (**Player Stat Card**, **Half / Quarter Splits**, **Player Fact / Bio**, **Head-to-Head Matchup**, **Scoring Run**, **Coach / Headline ID**) can deploy both as **Away/Home Wings** integrated seamlessly into the scorebug or as **Standalone Lower-Thirds** on `/MainOverlay`, `/Overlay2`, or `/Overlay3` with **Away / Home / Neutral** themes and **Left / Center / Right** positioning
  - **Team Fouls & Automatic `BONUS` Indicator** with configurable foul threshold (default `4` FIBA)
  - **Animated Timeout Bars** with 4-second blink animation when used, dynamic slot sizing, half/OT resets, and automatic 4th-quarter / final-regulation 2-Minute Rule cap
  - **Possession Arrows** (`🞀` / `🞂`) with live toggle in Settings
  - **End-of-Period & Final States** (`END OF 1ST`, `HALFTIME`, `END OF REG`, `FINAL`, `FINAL/OT`)
- **Broadcast Playout Workstation (`/BroadcastPanel`)**: Dedicated desktop graphics control desk with OBS-style resizable splitters, a 4-output live Multi-Viewer (`PGM 1–3` + `AUX`), rundown cue stack, and 4-tab PVW/PGM Inspector (**Lower-Thirds Studio**, **Dual Wings Deck**, **Bottom Ticker** with live preview & idle banner, and **Overlay Routing O1–O3**).
- **Full-Screen TV / Arena Scoreboard (`/TVScoreboard`, alias `/?scoreboard=true`) & HDMI Projector**: High-contrast 1920×1080 LED scoreboard view with offline-safe fonts, logos, possession arrows, fouls, BONUS indicators, timeouts remaining (`T.O.L.`), configurable sponsor boxes, and one-click borderless HDMI fullscreen projection from the Desktop Launcher (`Esc` to close).
- **Experimental Stats Panel (`/StatsPanel`, alias `/?stats=true`)**: Interactive official **FIBA 28m × 15m** SVG basketball court with exact 3PT/2PT geometry (`6.75m` arc + `0.90m` corners), inline roster management, play-by-play action log, and an opt-in **Sync Scores & Fouls to Live Scorebug** toggle (OFF by default for broadcast safety).
- **Single Authoritative Rust Clock Engine (`src-tauri`)**: Monotonic high-precision server clock shared by both the desktop Tauri launcher and headless CLI server:
  - Strict shot-clock coupling (shot clock stays armed at `0.0` while game clock runs so live `24`/`14` resets immediately resume countdown; `STOP SC` stops the game clock)
  - Independent **Timeout / Interval Clock** with Official & Broadcast timeout triggers and auto-stopping of Game & Shot clocks on `USE TO`
  - Configurable period formats (`4 Quarters`, `2 Halves`, `1 Period`), default period duration, and full/short shot clock (`24s` / `14s`)
  - Configurable overlay shot-clock tenths display: **Under 10.0s** (default), **Under 5.0s** (FIBA/NBA), or **Full Shot Clock Duration**
  - Automatic shot-clock warning/expired color alerts (`≤ 5.0s` amber, `0.0` red)
- **Studio Obsidian Adaptive Broadcast Desk & Synced Themes**: Real-time WebSocket synchronization with exponential-backoff reconnection, **Dark / Light / AMOLED** color modes + **Hardware Console** look toggle synced across all operator views, integrated thin scrollbars, a zero-scroll 2-column desktop desk (`1460px` max-width) with zero-waste team cards & split clock stack, and a compact mobile layout (`<= 640px`) with an opaque sticky header+preview dock and above-the-fold scores and clocks.
- **Operator Guardrails**:
  - **Edit Mode (`✎ Edit ON / OFF`)** protects manual score/clock/name typing from accidental live taps
  - **Guided Period Lifecycle** (`End of 1ST` / `Halftime` / `End of Reg` / `FINAL` → `Start Next Period`), plus an **Unlock Period Controls** option in Settings for manual period jumps and `Undo Final / Resume`
  - Confirmation dialog before **End Game**, one-click **Swap Teams**, and toggleable keyboard shortcuts
- **Persistence & Game Logs**: Active game state is saved atomically to `gameState.json` and restored on restart; ending a game exports a timestamped play/event log to `Logs/`.
- **Host-Only Desktop Launcher GUI (Tauri v2 + Rust)**: Native desktop Broadcast Command Center (`KGJL Scorebug` in Windows Task Manager Apps) for **Windows (`x64`)** and **macOS (Apple Silicon)** with unified `Dashboard` / `Clients` / `Logs` navigation, server Start/Stop/Restart, native app window + external browser (`↗`) launchers for all workspaces & overlays, HDMI TV Projector display picker, **Clients** admin page (disconnect / block IP), built-in Settings modal, live scorebug monitor, offline LAN QR code, full-page live log console, and opt-in minimize-to-tray.

---

## 🚀 Quick Start (Desktop App)

1. Download the latest release for your platform from the [Releases](https://github.com/KennethTejadaKGJL/kgjl-scorebug/releases) page:
   - **Windows (`x64`)**: Run `kgjl-scorebug-v<version>-win-x64.exe` (portable) or install via `kgjl-scorebug-v<version>-win-x64-setup.exe`.
   - **macOS (Apple Silicon)**: Open `kgjl-scorebug-v<version>-macos-arm64.dmg` and drag **KGJL Scorebug** to Applications.
2. Launch **KGJL Scorebug** — the desktop GUI starts the embedded Rust scorebug server automatically (default port `5173`).
3. From the launcher window:
   - Click **Open Control Panel** (or scan the **LAN QR Code** from a phone or tablet on the same Wi-Fi) for scoring & clocks, and **Broadcast Panel** (`/BroadcastPanel`) for lower-thirds and graphics playout.
   - Click **Copy /MainOverlay** and add a **Browser Source** in OBS pointing to `http://localhost:5173/MainOverlay` at resolution **3840 × 2160** (4K, 16:9).
   - Optionally add **Overlay 2** (`/Overlay2`) and **Overlay 3** (`/Overlay3`) at **3840 × 2160** (4K, auto-fits smaller viewports), launch the **HDMI TV Projector** (`/TVScoreboard`) onto a connected display, or open **Stats Panel (Beta)** (`/StatsPanel`).

---

## ⌨️ Keyboard Shortcuts (Control Panel)

Shortcuts are enabled by default (toggleable in **Settings → Controls**) and automatically pause while typing in inputs or when a modal is open:

| Key | Action |
| --- | --- |
| `Space` | Start / Stop All Clocks |
| `G` | Start / Stop Game Clock |
| `S` | Start / Stop Shot Clock |
| `R` or `4` | Reset Shot Clock to Full (default `24`) |
| `1` | Reset Shot Clock to Short (default `14`) |
| `0` or `O` | Turn Shot Clock `OFF` |

---

## ⚙️ Settings & Files

Open **⚙ Settings** in the Control Panel or Desktop Launcher header to configure four tabs with a live cropped preview:
- **Appearance**: Away/Home team names, Swap Teams, 4 color slots per team, synced Dark/Light/AMOLED & Obsidian/Console operator preferences, custom team & center logo uploads (auto-compressed) with Reset Default, and TV Scoreboard sponsor banners
- **Game**: Period Format (`4 Quarters`, `2 Halves`, `1 Period`), Default Period Time, Full/Short Shot Clock duration, Bonus Foul Threshold, Overlay Shot Clock Tenths, and Overlay Possession Arrows visibility
- **Timeouts**: Team/Official/Media timeout durations, 1st Half / 2nd Half / Overtime allocations, and Last 2:00 Cap (`0` = disabled)
- **Controls**: Unlock Period Controls (manual jumps + `Undo Final / Resume`), Show Inline Team Color Pickers, and Enable Keyboard Shortcuts

Runtime files created next to the server / app data folder:
- `gameState.json` — Automatically persisted active game state (restored on startup, cleared on **End Game**)
- `Logs/Game_Log_<timestamp>.txt` — Exported game summary and activity log created when a game ends

---

## 💻 Development & Building from Source

Requires **Node.js 20+** and **Rust (stable)** (`cargo`).

```bash
git clone https://github.com/KennethTejadaKGJL/kgjl-scorebug.git
cd kgjl-scorebug
npm install
```

> **Windows PowerShell note:** If PowerShell blocks `npm.ps1`, use `npm.cmd` instead (e.g. `npm.cmd install`, `npm.cmd run build`, `npm.cmd run server`).

### Run Headless Rust Server (Single Port `5173`)
```bash
npm run build
npm run server
```

### Run in Development Mode (Hot Reload)
Start the headless Rust backend and Vite dev server in two terminals (Vite proxies `/api` and `/sync` to port `3001`):
```bash
# Terminal 1 (Rust backend on port 3001)
npm run dev:server

# Terminal 2 (Vite frontend)
npm run dev
```

### Lint & Tests (Frontend + Rust)
```bash
npm run lint
npm test
npm run build
cargo test --manifest-path src-tauri/Cargo.toml
```

### Build Desktop App (Tauri v2)
Supported targets: **Windows (`x64`)** and **macOS (Apple Silicon / `arm64`)**:
```bash
npm run tauri:build
```

---

## 🗂 Project Structure

```text
kgjl-scorebug/
├── src-tauri/
│   ├── src/
│   │   ├── lib.rs              # Tauri v2 desktop app, HDMI projector, client admin & system tray
│   │   ├── game_engine.rs      # Single authoritative Rust clock, fouls, timeouts & broadcast graphics engine
│   │   ├── http_server.rs      # Embedded Axum HTTP/WebSocket server + host-only guard + embedded dist assets
│   │   └── bin/
│   │       └── scorebug-server.rs  # Headless CLI binary for dev/web-only hosting
│   └── tauri.conf.json         # Tauri v2 window & bundle configuration
├── src/
│   ├── App.jsx                 # Path & query-param router (Control, Broadcast, Overlays, TV, Stats, Launcher)
│   ├── ControlPanel.jsx        # Operator control panel UI, Edit Mode & keyboard shortcuts
│   ├── BroadcastPanel.jsx      # Desktop broadcast playout workstation with 4-output live Multi-Viewer
│   ├── Overlay.jsx             # 3840x2160 (4K) /MainOverlay OBS viewport with auto-fit
│   ├── SecondaryOverlay.jsx    # 3840x2160 (4K) /Overlay2 & /Overlay3 unified overlay wrapper
│   ├── Scoreboard.jsx          # 1920x1080 full-screen TV/arena LED scoreboard
│   ├── StatsPanel.jsx          # Experimental FIBA court stats logger & play-by-play
│   ├── Launcher.jsx            # Host-only Desktop GUI server launcher, HDMI projector, Clients & logs
│   ├── components/
│   │   ├── ColorPicker.jsx         # Top-layer popover HSV color picker
│   │   ├── ScoreboardUI.jsx        # Memoized 4K scorebug, In/Out rig, integrated wings & 3PT choreography
│   │   ├── ThreePointGlove.jsx     # Dynamic team-colored 3-Point Foam Glove & floating +3 stickers
│   │   ├── StandaloneLowerThird.jsx # 6 standalone broadcast lower-third formats (Away/Home/Neutral)
│   │   ├── OutputMonitors.jsx      # Zero-iframe ResizeObserver live Multi-Viewer output monitors
│   │   ├── ScoreboardPreview.jsx   # Responsive cropped live scorebug preview
│   │   ├── SettingsModal.jsx       # 4-tab native <dialog> settings modal
│   │   ├── ConfirmDialog.jsx       # Native <dialog> confirmation prompt
│   │   └── FibaCourtSvg.jsx        # Official FIBA 28m × 15m basketball court SVG
│   ├── hooks/
│   │   └── useScorebugSync.js  # Auto-reconnecting WebSocket sync hook
│   ├── constants/
│   │   ├── defaultState.js         # Shared default state, hydration tag & merge helpers
│   │   └── lowerThirdFormats.js    # Standalone lower-third metadata & default payloads
│   └── utils/
│       ├── clock.js            # Basketball clock formatting, parsing & period lifecycle helpers
│       ├── color.js            # Hex/HSV conversion & dynamic 3PT palette engine
│       ├── displayCompare.js   # Display equality comparator skipping invisible 10Hz ticks
│       ├── fibaCourt.js        # FIBA 28x15m geometry & 3PT classifier
│       ├── image.js            # Client-side logo resize/compression
│       └── uiPreferences.js    # Operator surface & synced theme/style preferences
└── tests/
    ├── clock.test.mjs          # Clock, period lifecycle & color unit tests
    ├── displayCompare.test.mjs # Scoreboard display equality unit tests
    ├── fibaCourt.test.mjs      # FIBA 3PT court classification tests
    └── threePoint.test.mjs     # Dynamic 3PT palette & hydration guard tests
```

---

## 📄 License

Copyright © 2026 **Kenneth Tejada**.

This project is licensed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)** — see the [LICENSE](LICENSE) file for details.

> The bundled **Google Sans Flex** variable font (`@fontsource-variable/google-sans-flex`) is licensed separately under the **SIL Open Font License 1.1**.

