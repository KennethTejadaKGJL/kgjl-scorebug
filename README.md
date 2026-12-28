# 🏆 KGJL Scorebug - Version 0.1.0 alpha 1

KGJL Scorebug is a standalone web-based basketball scorebug application designed for live sports broadcasts. It provides a real-time control panel and a dynamic 1920×1080 overlay built for OBS or any browser-source broadcast software.

## 🚀 Features

- **Standalone Executable**: No Node.js installation required. Build and run directly on Windows or macOS (`release/`).
- **Resilient Real-time Sync**: WebSocket synchronization between Control Panels and OBS Overlays with automatic exponential-backoff reconnection, heartbeat monitoring, and a live connection indicator.
- **Authoritative Game & Shot Clock**: Server-driven monotonic clock ticking with quick presets (`10:00`, `12:00`, `5:00`), fine-tuning (`±1s`, `±0.1s`), configurable shot-clock tenths (`Under 10.0s`, `Under 5.0s`, or `Full Duration`), and low-time color alerts.
- **Operator Guardrails & Shortcuts**: `End Game` confirmation dialog, period-change lock at `> 0:00` (with an optional override in Settings), one-click team swap, and toggleable keyboard shortcuts.
- **Custom Branding**: Team colors (mouse & touch color picker), compressed team/center logo uploads with default reset, and bottom banner ticker.
- **Activity Logging**: Automated game logs saved to `Logs/` when a game ends, with atomic state persistence in `gameState.json`.
- **Multi-Device Support**: Control the scoreboard from any phone, tablet, or laptop on your local network.

## 🛠 Quick Start

1. **Download the Executable** for your platform (Windows/macOS) from the [Releases](https://github.com/KennethTejadaKGJL/skbl-scorebug/releases) page.
2. **Run the file**:
   - **Windows**: Double-click `kgjl-scorebug-win-x64.exe`.
   - **macOS**: Run the binary in your terminal (requires ad-hoc signing if transferred from another device: `codesign --sign - <executable>`).
3. **Access the Application**:
   - **Control Panel**: Open `http://localhost:5173/` in your browser.
   - **OBS Overlay**: Add a Browser Source with the URL `http://localhost:5173/?overlay=true` (Resolution: `1920×1080`).

## ⌨️ Keyboard Shortcuts (Control Panel)

Keyboard shortcuts are enabled by default (toggleable in **Settings**) and automatically pause while typing in any input field or when a modal is open:

| Key | Action |
| --- | --- |
| `Space` | Start / Stop All Clocks |
| `G` | Start / Stop Game Clock |
| `S` | Start / Stop Shot Clock |
| `R` or `4` | Reset Shot Clock to `24` |
| `1` | Reset Shot Clock to `14` |
| `0` or `O` | Turn Shot Clock `OFF` |

## 📋 Configuration

- **Settings Modal**: Configure overlay shot-clock tenths display (`Under 10.0s`, `Under 5.0s`, or `Full Shot Clock Duration`), unlock period controls while clock > `0:00`, toggle team color pickers and keyboard shortcuts, and upload/reset logos.
- **Persistence**: Active game state is automatically saved atomically to `gameState.json` and restored on startup.
- **Logs**: Detailed activity logs are written to the `Logs/` directory when a game ends.

## 💻 Development

1. Clone the repository and install dependencies:
   ```bash
   npm install
   ```
2. Run the backend and Vite dev server in two terminals (Vite proxies `/api` and `/sync` to port `3001`):
   ```bash
   npm run dev:server
   npm run dev
   ```
3. Or build the frontend and run the production server directly on port `5173`:
   ```bash
   npm run build
   npm run server
   ```
4. Run linter and unit tests:
   ```bash
   npm run lint
   npm test
   ```
5. Build standalone executables into `release/`:
   ```bash
   npm run build-exe
   ```

---
*Developed for professional live production.*
