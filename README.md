# 🏆 KGJL Scorebug

**KGJL Scorebug** is a standalone, web-based basketball scorebug and live control panel designed for OBS Studio and browser-source live sports broadcasts.

> **Design Inspiration & Disclaimer:** The overlay layout and visual styling are inspired by the **NBA on NBC** broadcast scorebug. This is an independent, non-commercial/community project created for local and amateur live sports broadcasts. It is not affiliated with, endorsed by, or sponsored by the NBA, NBC, or NBCUniversal, and no copyright or trademark infringement is intended. All trademarks and broadcast designs belong to their respective owners.

---

## 🆕 What's New in v0.2.1

- **Lightweight Desktop GUI Launcher (Tauri v2 + Rust + React)**: Launches directly into a clean native desktop window on **Windows (`x64`)** and **macOS (Apple Silicon)** — no terminal window popping up or closing silently.
- **Embedded Rust HTTP & WebSocket Server**: Start, Stop, and Restart the server from the GUI with live status, connected-client count, configurable port (`5173` default), and clear port-in-use (`EADDRINUSE`) error banners.
- **Live Cropped Scorebug Preview & LAN QR Code**: Monitor the live scorebug directly inside the launcher and scan the offline QR code from any phone or tablet on the same Wi-Fi to open the mobile Control Panel.
- **Live Log Viewer, Quick Actions & System Tray**: Filter/search/copy/clear live server & game logs, open Control Panel or `Logs/`/`Data` folders in one click, and optionally minimize to the system tray while live.
- **Mobile Web Dashboard & CLI Fixes**: Stacked Away/Home team cards vertically on narrow phones (`<= 640px`) to prevent horizontal overflow, and added graceful `EADDRINUSE` error handling to `server.cjs`.

---

## ✨ Features

- **1920×1080 Broadcast Overlay**: Clean, transparent OBS Browser Source (`/?overlay=true`) with smooth score flip animations, dynamic team-name fitting, tabular numerals, customizable team colors, and a bottom ticker banner.
- **Authoritative Game & Shot Clock**: Server-driven monotonic clock engine (immune to device clock skew) with:
  - Quick presets (`10:00`, `12:00`, `5:00`) and fine-tuning (`±1s`, `±0.1s`)
  - Configurable overlay shot-clock tenths display: **Under 10.0s** (default), **Under 5.0s** (FIBA/NBA), or **Full Shot Clock Duration**
  - Automatic shot-clock warning/expired color alerts (`≤ 5.0s` amber, `0.0` red) and clean `OFF` handling when under 24 seconds
- **Resilient Real-Time Sync**: WebSocket synchronization between Control Panels and OBS Overlays with automatic exponential-backoff reconnection, heartbeat monitoring, wake/online re-sync, and a live connection status badge.
- **Multi-Device LAN Control**: Control the scorebug from any laptop, tablet, or phone on your local Wi-Fi network, complete with touch-friendly color pickers and one-click OBS URL copying.
- **Operator Guardrails**:
  - Confirmation dialog before **End Game** to prevent accidental mid-game resets
  - Period controls locked while the game clock is above `0:00` (with an emergency **Unlock Period Controls** toggle in Settings)
  - One-click **Swap Teams** button
  - Toggleable keyboard shortcuts
- **Branding & Logos**: Customize 4 color slots per team and upload team/center logos (automatically resized and compressed client-side) with one-click reset to defaults.
- **Persistence & Game Logs**: Active game state is saved atomically to `gameState.json` and restored on restart; ending a game exports a timestamped play/score log to `Logs/`.
- **Lightweight Desktop Launcher GUI (Tauri + Rust)**: Native desktop app for **Windows (`x64`)** and **macOS (Apple Silicon)** — no terminal window or Node.js required:
  - **Start / Stop / Restart** the embedded Rust HTTP & WebSocket server with live status and connected-client count
  - **Live Cropped Scorebug Preview** directly inside the launcher window
  - **Configurable Port** with clear port-in-use (`EADDRINUSE`) error feedback
  - **Offline LAN QR Code** for instant phone/tablet Control Panel access over Wi-Fi
  - **Live Server & Game Log Viewer** with level filters, search, copy, and clear
  - **Quick Actions & System Tray**: Open Control Panel, Copy OBS Overlay URL, Open `Logs/` & Data folders in Explorer/Finder, and optional minimize-to-tray while broadcasting

---

## 🚀 Quick Start (Desktop App)

1. Download the latest release for your platform from the [Releases](https://github.com/KennethTejadaKGJL/kgjl-scorebug/releases) page:
   - **Windows (`x64`)**: Run `kgjl-scorebug-v<version>-win-x64.exe` (portable) or install via `kgjl-scorebug-v<version>-win-x64-setup.exe`.
   - **macOS (Apple Silicon)**: Open `kgjl-scorebug-v<version>-macos-arm64.dmg` and drag **KGJL Scorebug** to Applications.
2. Launch **KGJL Scorebug** — the desktop GUI starts the embedded scorebug server automatically (default port `5173`).
3. From the launcher window:
   - Click **Open Control Panel** (or scan the **LAN QR Code** from a phone or tablet on the same Wi-Fi).
   - Click **Copy OBS URL** and add a **Browser Source** in OBS pointing to `http://localhost:5173/?overlay=true` at resolution **1920 × 1080**.

---

## ⌨️ Keyboard Shortcuts (Control Panel)

Shortcuts are enabled by default (toggleable in **Settings**) and automatically pause while typing in inputs or when a modal is open:

| Key | Action |
| --- | --- |
| `Space` | Start / Stop All Clocks |
| `G` | Start / Stop Game Clock |
| `S` | Start / Stop Shot Clock |
| `R` or `4` | Reset Shot Clock to `24` |
| `1` | Reset Shot Clock to `14` |
| `0` or `O` | Turn Shot Clock `OFF` |

---

## ⚙️ Settings & Files

Open **⚙ Settings** in the Control Panel header to configure:
- **Overlay Shot Clock Tenths**: `Under 10.0s (Default)`, `Under 5.0s (FIBA / NBA)`, or `Full Shot Clock Duration`
- **Unlock Period Controls**: Override the `0:00` period-change lock if needed mid-quarter
- **Show Team Color Pickers**: Toggle inline color cards for a more compact operator view
- **Enable Keyboard Shortcuts**: Toggle hotkeys on/off
- **Team & Center Logos**: Upload custom PNG/JPG/WebP logos or reset back to defaults

Runtime files created next to the server/executable:
- `gameState.json` — Automatically persisted active game state (restored on startup, cleared on **End Game**)
- `Logs/Game_Log_<timestamp>.txt` — Exported game summary and activity log created when a game ends

---

## 💻 Development & Building from Source

Requires **Node.js 20+** (LTS recommended).

```bash
git clone https://github.com/KennethTejadaKGJL/kgjl-scorebug.git
cd kgjl-scorebug
npm install
```

> **Windows PowerShell note:** If PowerShell blocks `npm.ps1`, use `npm.cmd` instead (e.g. `npm.cmd install`, `npm.cmd run build`, `npm.cmd run server`).

### Run in Production Mode (Single Port `5173`)
```bash
npm run build
npm run server
```

### Run in Development Mode (Hot Reload)
Start the backend and Vite dev server in two terminals (Vite automatically proxies `/api` and `/sync` to port `3001`):
```bash
# Terminal 1
npm run dev:server

# Terminal 2
npm run dev
```

### Lint & Unit Tests
```bash
npm run lint
npm test
```

### Build Standalone Executables
Outputs **Windows (x64)** and **macOS (Apple Silicon)** binaries into the gitignored `release/` directory:
```bash
npm run build-exe
```

---

## 🗂 Project Structure

```text
kgjl-scorebug/
├── server.cjs                  # Express + WebSocket server, heartbeat, atomic persistence
├── server/
│   └── gameEngine.cjs          # Authoritative clock engine, validation, log formatting
├── src/
│   ├── App.jsx                 # Mode router (Control Panel vs Overlay) & top bar
│   ├── ControlPanel.jsx        # Operator control panel UI & keyboard shortcuts
│   ├── Overlay.jsx             # 1920x1080 broadcast overlay & animations
│   ├── components/
│   │   ├── ColorPicker.jsx     # Pointer-event HSV color picker
│   │   ├── SettingsModal.jsx   # Native <dialog> settings modal
│   │   └── ConfirmDialog.jsx   # Native <dialog> confirmation prompt
│   ├── hooks/
│   │   └── useScorebugSync.js  # Auto-reconnecting WebSocket sync hook
│   ├── constants/
│   │   └── defaultState.js     # Shared default state & merge helpers
│   └── utils/
│       ├── clock.js            # Unified basketball clock formatting & parsing
│       ├── color.js            # Hex/HSV color conversion
│       └── image.js            # Client-side logo resize/compression
└── tests/
    ├── clock.test.mjs          # Clock & color unit tests
    └── gameEngine.test.mjs     # Server engine unit tests
```
