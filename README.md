# 🏆 KGJL Scorebug

**KGJL Scorebug** is a standalone, web-based basketball scorebug and live control panel designed for OBS Studio and browser-source live sports broadcasts.

> **Design Inspiration & Disclaimer:** The overlay layout and visual styling are inspired by the **NBA on NBC** broadcast scorebug. This is an independent, non-commercial/community project created for local and amateur live sports broadcasts. It is not affiliated with, endorsed by, or sponsored by the NBA, NBC, or NBCUniversal, and no copyright or trademark infringement is intended. All trademarks and broadcast designs belong to their respective owners.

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
- **Standalone Executables**: Package into single-file executables for **Windows (x64)** and **macOS (Apple Silicon)** — plus Web/LAN access from any browser (no Node.js required on the broadcast PC).

---

## 🚀 Quick Start (Standalone Executable)

1. Download the latest executable for your platform from the [Releases](https://github.com/KennethTejadaKGJL/kgjl-scorebug/releases) page.
2. Run the executable:
   - **Windows (x64)**: Double-click `kgjl-scorebug-win-x64.exe`.
   - **macOS (Apple Silicon)**: Run `./kgjl-scorebug-macos-arm64` in Terminal (if Gatekeeper blocks it, run `chmod +x ./kgjl-scorebug-macos-arm64 && codesign --sign - ./kgjl-scorebug-macos-arm64`).
3. Open the interfaces:
   - **Control Panel**: `http://localhost:5173/` (or `http://<YOUR-LOCAL-IP>:5173/` from a phone/tablet on the same network)
   - **OBS Browser Source**: Add a Browser Source pointing to `http://localhost:5173/?overlay=true` with resolution **1920 × 1080**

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
