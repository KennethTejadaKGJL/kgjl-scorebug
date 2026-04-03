# 🏆 SKBL Scorebug - Version 0.1.0 alpha 1

SKBL Scorebug is a professional-grade, standalone web-based scorebug application designed for live sports broadcasts. It provides a real-time control panel and a dynamic overlay that can be easily integrated into OBS or any other broadcast software.

## 🚀 Features

- **Standalone Executable**: No Node.js installation required. Run the server directly on Windows or macOS.
- **Real-time Synchronization**: Instant updates between the Control Panel and the Overlay via WebSockets.
- **Modular Overlay**: Clean, modern design with support for team logos, color branding, and automated animations.
- **Game & Shot Clock**: Precise control with automatic shot clock resets and color alerts.
- **Activity Logging**: Automated game logs saved to disk for post-match analysis.
- **Multi-Device Support**: Access the control panel from any device on your local network (phones, tablets, laptops).

## 🛠 Quick Start

1. **Download the Executable** for your platform (Windows/macOS) from the [Releases](https://github.com/USER/scorebug/releases) page.
2. **Run the file**:
   - **Windows**: Double-click `scorebug-win-x64.exe`.
   - **macOS**: Run the binary in your terminal (requires ad-hoc signing if transferred from another device: `codesign --sign - <executable>`).
3. **Access the Application**:
   - **Control Panel**: Open `http://localhost:5173/` in your browser.
   - **OBS Overlay**: Add a Browser Source with the URL `http://localhost:5173/?overlay=true` (Resolution: 1920x1080).

## 📋 Configuration

- **Team Branding**: Customize colors and logos directly from the Control Panel settings.
- **Persistence**: Game state is automatically saved to `gameState.json` and restored on startup.
- **Logs**: Detailed activity logs are stored in the `Logs/` directory.

## 💻 Development

If you wish to contribute or build from source:

1. Clone the repository.
2. Install dependencies: `npm install`.
3. Start dev server: `npm run dev`.
4. Build executables: `npm run build-exe`.

---
*Developed for professional live production.*
