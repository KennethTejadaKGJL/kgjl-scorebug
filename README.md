# 🏆 KGJL Scorebug

[![License: AGPL v3](https://img.shields.io/badge/License-AGPL_v3-blue.svg)](LICENSE)

**KGJL Scorebug** is a standalone, web-based basketball scorebug, arena TV scoreboard, and live control panel powered by a single authoritative Rust engine, designed for OBS Studio and browser-source live sports broadcasts.

> **Design Inspiration & Disclaimer:** The overlay layout and visual styling are inspired by the **NBA on NBC** broadcast scorebug. This is an independent, non-commercial/community project created for local and amateur live sports broadcasts. It is not affiliated with, endorsed by, or sponsored by the NBA, NBC, or NBCUniversal, and no copyright or trademark infringement is intended. All trademarks and broadcast designs belong to their respective owners.

---

## 🆕 What's New in v0.5.0 (Beta)

- **HDMI TV / LED Wall Fullscreen Projector**: Launch a borderless, 1-frame GPU-to-HDMI fullscreen TV Scoreboard directly onto any connected display from the Desktop Launcher (with display picker, refresh, move, and `Esc` / one-click close).
- **Launcher Settings & Cross-Page Theme Sync**: Replaced the Launcher header toggles with a **⚙ Settings** button opening the full 4-tab Settings modal, and synced `Dark / Light / AMOLED` + `Obsidian / Console` preferences across all operator views (`Launcher`, `Control Panel`, `Stats Panel`) while keeping OBS Overlay & TV Scoreboard untouched.
- **Clients Management Page & Host-Only Security**: Added a **Clients** page in the Desktop Launcher showing connected devices, roles, active pages, and IPs with admin **Disconnect** & **Block/Unblock IP** controls, and locked `/Launcher` (`403 Forbidden`) to the host PC only.
- **Clean Page URLs, Shot Clock Fix & AGPL-3.0 License**: Added clean routes (`/MainOverlay`, `/TVScoreboard`, `/StatsPanel`, `/Launcher` with legacy query aliases), kept the shot clock armed at `0.0` while the game clock runs (so **24**/**14** immediately resumes countdown) with **⏸ STOP SC** stopping the game clock, and licensed the project under **GNU AGPL-3.0-or-later**.

---

## 📸 Screenshots

### Broadcast Overlay (`/?overlay=true`)
![OBS Broadcast Overlay](docs/screenshots/overlay.png)

### TV / Arena Scoreboard (`/?scoreboard=true`)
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
    ENG["game_engine.rs\nClock · Fouls · Timeouts · 2-Min Rule"]
    SRV["http_server.rs\nAxum HTTP + /sync WebSocket"]
    FS[("gameState.json\nLogs/Game_Log_*.txt")]
    ENG <--> SRV
    ENG --> FS
  end

  subgraph Clients["Real-Time Synchronized Views"]
    CP["Control Panel\nDesktop / Mobile / Tablet"]
    OV["OBS Overlay\n3840×2160 (4K) Transparent"]
    TV["TV Scoreboard\n1920×1080 LED"]
    ST["Stats Panel (Beta)\nFIBA Court · Opt-in Sync"]
    LN["Desktop Launcher\nTauri v2 · QR · Logs"]
  end

  SRV <-->|WebSocket /sync| CP
  SRV -->|State Push| OV
  SRV -->|State Push| TV
  SRV <-->|Opt-in Sync| ST
  SRV <-->|Status & Preview| LN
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

- **3840×2160 (4K) Broadcast Overlay (`/?overlay=true`)**: Native 4K 16:9 transparent OBS Browser Source (auto-fits smaller viewports cleanly) with:
  - Smooth score flip animations, dynamic team-name fitting, tabular numerals, customizable 4-slot team colors, and a bottom ticker banner
  - **Team Fouls & Automatic `BONUS` Indicator** with configurable foul threshold (default `4` FIBA)
  - **Animated Timeout Bars** with 4-second blink animation when used, dynamic slot sizing, half/OT resets, and automatic 4th-quarter / final-regulation 2-Minute Rule cap
  - **Possession Arrows** (`🞀` / `🞂`) with live toggle in Settings
  - **End-of-Period & Final States** (`END OF 1ST`, `HALFTIME`, `END OF REG`, `FINAL`, `FINAL/OT`)
- **Full-Screen TV / Arena Scoreboard (`/?scoreboard=true`)**: Classic high-contrast 1920×1080 LED scoreboard view with offline-safe fonts, logos, possession arrows, fouls, BONUS indicators, timeouts remaining (`T.O.L.`), and configurable sponsor boxes.
- **Experimental Stats Panel (`/?stats=true`)**: Interactive official **FIBA 28m × 15m** SVG basketball court with exact 3PT/2PT geometry (`6.75m` arc + `0.90m` corners), inline roster management, play-by-play action log, and an opt-in **Sync Scores & Fouls to Live Scorebug** toggle (OFF by default for broadcast safety).
- **Single Authoritative Rust Clock Engine (`src-tauri`)**: Monotonic high-precision server clock shared by both the desktop Tauri launcher and headless CLI server:
  - Strict shot-clock coupling (shot clock stops when game clock stops; cannot start while game clock is stopped; live resets keep running)
  - Independent **Timeout / Interval Clock** with Official & Broadcast timeout triggers and auto-stopping of Game & Shot clocks on `USE TO`
  - Configurable period formats (`4 Quarters`, `2 Halves`, `1 Period`), default period duration, and full/short shot clock (`24s` / `14s`)
  - Configurable overlay shot-clock tenths display: **Under 10.0s** (default), **Under 5.0s** (FIBA/NBA), or **Full Shot Clock Duration**
  - Automatic shot-clock warning/expired color alerts (`≤ 5.0s` amber, `0.0` red)
- **Studio Obsidian Adaptive Broadcast Desk & Themes**: Real-time WebSocket synchronization with exponential-backoff reconnection, **Dark / Light / AMOLED** color modes + **Hardware Console** look toggle, integrated thin scrollbars, a zero-scroll 2-column desktop desk (`1460px` max-width) with zero-waste team cards & split clock stack, and a compact mobile layout (`<= 640px`) with an opaque sticky header+preview dock and above-the-fold scores and clocks.
- **Operator Guardrails**:
  - **Edit Mode (`✎ Edit ON / OFF`)** protects manual score/clock/name typing from accidental live taps
  - **Guided Period Lifecycle** (`End of 1ST` / `Halftime` / `End of Reg` / `FINAL` → `Start Next Period`), plus an **Unlock Period Controls** option in Settings for manual period jumps and `Undo Final / Resume`
  - Confirmation dialog before **End Game**, one-click **Swap Teams**, and toggleable keyboard shortcuts
- **Persistence & Game Logs**: Active game state is saved atomically to `gameState.json` and restored on restart; ending a game exports a timestamped play/event log to `Logs/`.
- **Lightweight Desktop Launcher GUI (Tauri v2 + Rust)**: Native desktop app for **Windows (`x64`)** and **macOS (Apple Silicon)** with server Start/Stop/Restart, live preview, offline LAN QR code, live log viewer, quick theme/style switcher, quick-open buttons for all views, and optional minimize-to-tray.

---

## 🚀 Quick Start (Desktop App)

1. Download the latest release for your platform from the [Releases](https://github.com/KennethTejadaKGJL/kgjl-scorebug/releases) page:
   - **Windows (`x64`)**: Run `kgjl-scorebug-v<version>-win-x64.exe` (portable) or install via `kgjl-scorebug-v<version>-win-x64-setup.exe`.
   - **macOS (Apple Silicon)**: Open `kgjl-scorebug-v<version>-macos-arm64.dmg` and drag **KGJL Scorebug** to Applications.
2. Launch **KGJL Scorebug** — the desktop GUI starts the embedded Rust scorebug server automatically (default port `5173`).
3. From the launcher window:
   - Click **Open Control Panel** (or scan the **LAN QR Code** from a phone or tablet on the same Wi-Fi).
   - Click **Copy OBS URL** and add a **Browser Source** in OBS pointing to `http://localhost:5173/?overlay=true` at resolution **3840 × 2160** (4K, 16:9).
   - Optionally open **TV Scoreboard** (`/?scoreboard=true`) on an external monitor/projector or **Stats Panel (Beta)** (`/?stats=true`).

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

Open **⚙ Settings** in the Control Panel header to configure four tabs with a live cropped preview:
- **Appearance**: Away/Home team names, Swap Teams, 4 color slots per team, custom team & center logo uploads (auto-compressed) with Reset Default, and TV Scoreboard sponsor banners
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
│   │   ├── lib.rs              # Tauri v2 desktop app, IPC commands & system tray
│   │   ├── game_engine.rs      # Single authoritative Rust clock, fouls, timeouts & 2-min rule engine
│   │   ├── http_server.rs      # Embedded Axum HTTP/WebSocket server + embedded dist assets
│   │   └── bin/
│   │       └── scorebug-server.rs  # Headless CLI binary for dev/web-only hosting
│   └── tauri.conf.json         # Tauri v2 window & bundle configuration
├── src/
│   ├── App.jsx                 # Mode router (Control Panel, Overlay, TV Scoreboard, Stats, Launcher)
│   ├── ControlPanel.jsx        # Operator control panel UI, Edit Mode & keyboard shortcuts
│   ├── Overlay.jsx             # 3840x2160 (4K) OBS overlay viewport with auto-fit
│   ├── Scoreboard.jsx          # 1920x1080 full-screen TV/arena LED scoreboard
│   ├── StatsPanel.jsx          # Experimental court-based stats logger & play-by-play
│   ├── Launcher.jsx            # Desktop GUI server launcher, QR code & live log monitor
│   ├── components/
│   │   ├── ColorPicker.jsx     # Pointer-event HSV color picker
│   │   ├── ScoreboardUI.jsx    # Memoized native 4K scorebug with fouls, timeouts & possession
│   │   ├── ScoreboardPreview.jsx # Responsive cropped live scorebug preview (1364px 4K crop)
│   │   ├── SettingsModal.jsx   # 4-tab native <dialog> settings modal
│   │   └── ConfirmDialog.jsx   # Native <dialog> confirmation prompt
│   ├── hooks/
│   │   └── useScorebugSync.js  # Auto-reconnecting WebSocket sync hook
│   ├── constants/
│   │   └── defaultState.js     # Shared default state & merge helpers
│   └── utils/
│       ├── clock.js            # Basketball clock formatting, parsing & period lifecycle helpers
│       ├── color.js            # Hex/HSV color conversion
│       └── image.js            # Client-side logo resize/compression
└── tests/
    └── clock.test.mjs          # Clock, period lifecycle & color unit tests
```

---

## 📄 License

Copyright © 2026 **Kenneth Tejada**.

This project is licensed under the **GNU Affero General Public License v3.0 or later (`AGPL-3.0-or-later`)** — see the [LICENSE](LICENSE) file for details.

> The bundled **Google Sans Flex** variable font (`@fontsource-variable/google-sans-flex`) is licensed separately under the **SIL Open Font License 1.1**.

