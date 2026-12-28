# KGJL Scorebug — Project Guidelines

## Supported Platforms & Release Targets
- **Standalone executables**: Release for **Windows (`x64`)** and **macOS (Apple Silicon / `arm64`)** only (`node20-win-x64`, `node20-macos-arm64`).
- **Do not** add or build Intel macOS (`macos-x64`) targets in `package.json`, `.github/workflows/release.yml`, or release assets.
- **Web dashboard**: Always maintain full **mobile and tablet device support** (responsive layouts, touch/pointer event support, and LAN multi-device usability) across the Control Panel web dashboard.
- **OBS Overlay**: Maintain clean 1920×1080 transparent browser-source rendering at `/?overlay=true`.

## Branding & Attribution
- Project name and branding: **KGJL Scorebug** (`kgjl-scorebug`). Do not reintroduce legacy `SKBL` branding.
- Keep the README note crediting the **NBA on NBC** scorebug as design inspiration with the non-affiliation / no copyright infringement disclaimer.

## Verification
- Run `npm run lint`, `npm test`, and `npm run build` before committing changes.
