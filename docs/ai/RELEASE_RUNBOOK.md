# KGJL Scorebug — Release Runbook (AI Quick Reference)

## 1. Sync Version (`<NEW>`) Across All Files
Update these 5 files (plus `Cargo.lock` via `cargo test` and example tag in `release.yml`):
1. `package.json` (`"version"`)
2. `package-lock.json` (top-level `"version"` and `packages[""].version`)
3. `src-tauri/Cargo.toml` (`version`)
4. `src-tauri/tauri.conf.json` (`"version"`)
5. `src/Launcher.jsx` (`version: '<NEW>'` default state)

## 2. Update Markdown Docs (`README.md`, `CHANGELOG.md` & `docs/ai/`) (Strict)
- Replace `## 🆕 What's New in v<OLD>` directly under the main description with a **short, concise** `## 🆕 What's New in v<NEW>` (4–6 one-line bullets) matching the GitHub Release notes.
- Promote items from `## Unreleased` in `CHANGELOG.md` into a new `## [v<NEW>] — YYYY-MM-DD` section (keep the `<!-- AUTO-COMMIT-LOG-START -->` / `<!-- AUTO-COMMIT-LOG-END -->` markers intact under `## Unreleased`).
- Update `docs/ai/ARCHITECTURE.md`, `docs/ai/STATE_SCHEMA.md`, and `docs/ai/RELEASE_RUNBOOK.md` to reflect any changed files, fields, protocols, or workflows.
- Preserve **KGJL Scorebug** branding (never `SKBL`) and the **NBA on NBC** inspiration disclaimer.

## 3. Local Verification (Mandatory Before Commit)
```bash
npm run lint && npm test && npm run build && cargo test --manifest-path src-tauri/Cargo.toml
```

## 4. Commit, Push & Queue GitHub Release
```bash
git add -A
git commit -m "release: v<NEW> — <short summary>"
git push origin main
gh release create v<NEW> --target main --title "KGJL Scorebug v<NEW>" --notes-file <notes.md>
```
Release notes must list only the 3 supported versioned assets:
- `kgjl-scorebug-v<NEW>-win-x64.exe` (Windows portable)
- `kgjl-scorebug-v<NEW>-win-x64-setup.exe` (Windows NSIS installer)
- `kgjl-scorebug-v<NEW>-macos-arm64.dmg` (macOS Apple Silicon DMG — **never `macos-x64`**)

## 5. Fire-and-Forget CI Rule (Save AI Credits!)
- Run **one** quick check after `gh release create`:
  ```bash
  sleep 4 && gh run list --workflow release.yml --limit 1
  ```
- Confirm the `Build and Upload Desktop App Releases` run is **queued / in_progress**, bookmark the release page, and **STOP immediately** — **do NOT run `gh run watch` or poll CI until completion**.
- Provide the user with both the **GitHub Release URL** and the **GitHub Actions run URL** so they can monitor and download once builds finish.
