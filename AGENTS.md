# KGJL Scorebug — Project Guidelines

## AI Context Index (Read On-Demand to Save Tokens)
Before grepping or reading multiple source files, read only the relevant doc below:
- `docs/ai/ARCHITECTURE.md` — File map, URL query modes, Rust/React invariants, and known gotchas.
- `docs/ai/DESIGN_SYSTEM.md` — Canonical Studio Obsidian operator UI/UX Design System (Dark/Light/AMOLED + Hardware Console tokens, zero-waste card anatomy, integrated scrollbars, FIBA court rules, and OBS/TV exclusion).
- `docs/ai/STATE_SCHEMA.md` — Exact `GameState` / `TeamState` JSON keys, `/sync` WebSocket protocol, and Tauri IPC commands/events.
- `docs/ai/RELEASE_RUNBOOK.md` — Version sync checklist, release notes template, and CI release steps.
- `CHANGELOG.md` — Full version & feature history (`v0.1.0-alpha.1` → latest) + auto-logged `main` commits via `.github/workflows/changelog.yml`.
- **Always keep markdown docs in sync (strict)**: Whenever any code, file structure, state field, protocol, IPC command, or feature changes, update the relevant markdown files (`docs/ai/ARCHITECTURE.md`, `docs/ai/DESIGN_SYSTEM.md`, `docs/ai/STATE_SCHEMA.md`, `docs/ai/RELEASE_RUNBOOK.md`, `CHANGELOG.md`, and `README.md`) before committing.

## Operator UI/UX Design System (Strict)
- **Unified Token Layer (`src/styles/tokens.css` & `src/utils/uiPreferences.js`)**: Default operator theme is **Studio Obsidian (`Dark`)**, with user-toggleable **Light** & **AMOLED** modes (`data-ui-theme`) and pure-CSS **Hardware Console** look (`data-ui-style="console"`). Never hardcode dark/light hex colors in operator views (`ControlPanel`, `Launcher`, `StatsPanel`, modals) — always use `--ui-*` tokens and `color-mix(in oklab, ...)` (never `in oklch` with neutrals).
- **Zero-Waste Cards & Ergonomics**: Maintain the Unified Studio Bar, zero-scroll Desktop Broadcast Desk (split right-column clock stack with zero stretch dead zones), live team-accent card headers, side-by-side Timeouts/Fouls telemetry tiles, solid opaque mobile sticky header+preview dock with above-the-fold scores & clocks, integrated thin scrollbars (`html[data-ui-surface="operator"]`), and Modern Web Guidance accessibility/dialog scroll-containment standards.
- **Strict Broadcast Visual Exclusion**: Never apply operator themes, scrollbars, or layout reworks to the **OBS Overlay** (`Overlay.jsx/.css`, `ScoreboardUI.jsx`) or **TV Scoreboard** (`Scoreboard.jsx/.css`).
- **Official FIBA Stats Court**: Keep `src/components/FibaCourtSvg.jsx` and `src/utils/fibaCourt.js` mathematically compliant with official FIBA `28.0 m × 15.0 m` dimensions (`6.75 m` 3PT arc, `0.90 m` corners, `5.80 m × 4.90 m` painted keys, `1.25 m` no-charge semi-circle).

## Supported Platforms & Release Targets
- **Desktop app & executables (Tauri v2 + Rust)**: Release for **Windows (`x64`)** and **macOS (Apple Silicon / `arm64`)** only.
- **Versioned executable filenames (strict)**: Always include the release version tag (`v<version>`) in every published executable and installer filename:
  - `kgjl-scorebug-v<version>-win-x64.exe` (Windows portable)
  - `kgjl-scorebug-v<version>-win-x64-setup.exe` (Windows NSIS installer)
  - `kgjl-scorebug-v<version>-macos-arm64.dmg` (macOS Apple Silicon DMG)
- **Do not** add or build Intel macOS (`macos-x64`) targets in `package.json`, `src-tauri/`, `.github/workflows/release.yml`, or release assets.
- **Web dashboard**: Always maintain full **mobile and tablet device support** (responsive layouts, touch/pointer event support, and LAN multi-device usability) across the Control Panel web dashboard.
- **OBS Overlay**: Maintain clean 3840×2160 (4K, 16:9) transparent browser-source rendering at `/?overlay=true` (auto-fitting smaller preview viewports).

## Release & README Hygiene
- **Goal: Official Release at `v1.0.0`**: Keep `v0.1.0-alpha.1` as **Alpha** (`Pre-release`) and publish all `v0.x.x` versions as **Beta** (`--prerelease`, titled `KGJL Scorebug v0.x.x (Beta)`) until the official stable `v1.0.0` release.
- **Update README on every version release (strict)**: Before committing and publishing any new version, update `README.md` with any relevant changes and include a **short, concise** What's New section (`## 🆕 What's New in v<version>`) directly under the main description that matches (or closely mirrors) the GitHub Releases page notes.
- Keep version numbers synchronized across `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `src/Launcher.jsx` before tagging a release.
- **Do NOT wait for GitHub Actions release builds to finish**: After `gh release create`, check once (`gh run list --workflow release.yml --limit 1`) to confirm the workflow is queued, then stop and return the GitHub Release URL + Actions run URL to the user. Never run `gh run watch` or poll CI to completion.

## v1.0.0 Roadmap & Product Direction
- **4 Major Updates to `v1.0.0` (`v0.6.0` → `v0.9.0` → `v1.0.0`)**: Only **4 major Beta updates** remain before the official stable `v1.0.0` release — scope each milestone cleanly so `v0.9.0` is dedicated to stability & hardening.
- **Platform Stability First**: Prioritize rock-solid server, WebSocket, desktop (Windows x64 / macOS arm64), and mobile LAN stability before cutting the official stable `v1.0.0` release.
- **Dedicated Broadcast Control Panel**: Plan and build an additional control panel tailored for the **broadcasting / graphics side** (separate from or alongside the core game-clock/scoring operator).
- **Animated Player-Stats Lower-Thirds**: Support triggering smooth, broadcast-grade animated lower-thirds with player stats through the scorebug overlay.
- **2 Additional Broadcast Overlay Outputs**: Support at least **2 more dedicated overlay outputs** beyond the main scorebug (`/MainOverlay`) for additional broadcast graphics such as **lineups, stat graphics, shot charts, and more**.
- **Multi-Source Player Stats Ingestion**: Design player-stats ingestion to be source-agnostic — capable of receiving live stats via **WebSocket**, **Google Sheets**, other external feeds, and our own **experimental Stats Panel** (whose workflow and UX will be reworked).
- **External Clock & Score Ingestion Mode**: Support a dedicated mode to receive live **game clock, shot clock, and/or score data** from **traditional scorekeeping/broadcast devices**, **OCR software**, and **live-updating files** (`XML`, `JSON`, `TXT`, etc.).

## Branding & Attribution
- Project name and branding: **KGJL Scorebug** (`kgjl-scorebug`). Do not reintroduce legacy `SKBL` branding.
- Developer / Publisher attribution: **Kenneth Tejada**.
- Keep the README note crediting the **NBA on NBC** scorebug as design inspiration with the non-affiliation / no copyright infringement disclaimer.

## Verification
- Run `npm run lint`, `npm test`, `npm run build`, and `cargo test --manifest-path src-tauri/Cargo.toml` before committing changes.
