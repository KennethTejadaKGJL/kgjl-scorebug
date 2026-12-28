# KGJL Scorebug — Project Guidelines

## AI Context Index (Read On-Demand to Save Tokens)
Before grepping or reading multiple source files, read only the relevant doc below:
- `docs/ai/ARCHITECTURE.md` — File map, URL query modes, Rust/React invariants, and known gotchas.
- `docs/ai/STATE_SCHEMA.md` — Exact `GameState` / `TeamState` JSON keys, `/sync` WebSocket protocol, and Tauri IPC commands/events.
- `docs/ai/RELEASE_RUNBOOK.md` — Version sync checklist, release notes template, and CI release steps.
- `CHANGELOG.md` — Full version & feature history (`v0.1.0-alpha.1` → latest) + auto-logged `main` commits via `.github/workflows/changelog.yml`.
- **Always keep markdown docs in sync (strict)**: Whenever any code, file structure, state field, protocol, IPC command, or feature changes, update the relevant markdown files (`docs/ai/ARCHITECTURE.md`, `docs/ai/STATE_SCHEMA.md`, `docs/ai/RELEASE_RUNBOOK.md`, `CHANGELOG.md`, and `README.md`) before committing.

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
- **Update README on every version release (strict)**: Before committing and publishing any new version, update `README.md` with any relevant changes and include a **short, concise** What's New section (`## 🆕 What's New in v<version>`) directly under the main description that matches (or closely mirrors) the GitHub Releases page notes.
- Keep version numbers synchronized across `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `src/Launcher.jsx` before tagging a release.
- **Do NOT wait for GitHub Actions release builds to finish**: After `gh release create`, check once (`gh run list --workflow release.yml --limit 1`) to confirm the workflow is queued, then stop and return the GitHub Release URL + Actions run URL to the user. Never run `gh run watch` or poll CI to completion.

## Branding & Attribution
- Project name and branding: **KGJL Scorebug** (`kgjl-scorebug`). Do not reintroduce legacy `SKBL` branding.
- Developer / Publisher attribution: **Kenneth Tejada**.
- Keep the README note crediting the **NBA on NBC** scorebug as design inspiration with the non-affiliation / no copyright infringement disclaimer.

## Verification
- Run `npm run lint`, `npm test`, `npm run build`, and `cargo test --manifest-path src-tauri/Cargo.toml` before committing changes.
