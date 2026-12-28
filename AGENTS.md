# KGJL Scorebug — Project Guidelines

## Supported Platforms & Release Targets
- **Desktop app & executables (Tauri v2 + Rust)**: Release for **Windows (`x64`)** and **macOS (Apple Silicon / `arm64`)** only.
- **Versioned executable filenames (strict)**: Always include the release version tag (`v<version>`) in every published executable and installer filename:
  - `kgjl-scorebug-v<version>-win-x64.exe` (Windows portable)
  - `kgjl-scorebug-v<version>-win-x64-setup.exe` (Windows NSIS installer)
  - `kgjl-scorebug-v<version>-macos-arm64.dmg` (macOS Apple Silicon DMG)
- **Do not** add or build Intel macOS (`macos-x64`) targets in `package.json`, `src-tauri/`, `.github/workflows/release.yml`, or release assets.
- **Web dashboard**: Always maintain full **mobile and tablet device support** (responsive layouts, touch/pointer event support, and LAN multi-device usability) across the Control Panel web dashboard.
- **OBS Overlay**: Maintain clean 1920×1080 transparent browser-source rendering at `/?overlay=true`.

## Release & README Hygiene
- **Update README on every version release (strict)**: Before committing and publishing any new version, update `README.md` with any relevant changes and include a **What's New** section (`## 🆕 What's New in v<version>`) directly under the main description that matches (or closely mirrors) the GitHub Releases page notes.
- Keep version numbers synchronized across `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, and `src/Launcher.jsx` before tagging a release.

## Branding & Attribution
- Project name and branding: **KGJL Scorebug** (`kgjl-scorebug`). Do not reintroduce legacy `SKBL` branding.
- Keep the README note crediting the **NBA on NBC** scorebug as design inspiration with the non-affiliation / no copyright infringement disclaimer.

## Verification
- Run `npm run lint`, `npm test`, `npm run build`, and `cargo test --manifest-path src-tauri/Cargo.toml` before committing changes.
