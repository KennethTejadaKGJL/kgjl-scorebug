# KGJL Scorebug — Operator UI/UX Design System

> Canonical visual & ergonomic specification for all operator UI surfaces (`ControlPanel`, `Launcher`, `SettingsModal`, `ConfirmDialog`, `ColorPicker`, and `StatsPanel`).
> **Strict Exclusion**: Never apply operator UI themes, scrollbars, or visual reworks to the **OBS Overlay** (`Overlay.jsx/.css`, `ScoreboardUI.jsx`) or **TV Scoreboard** (`Scoreboard.jsx/.css`).

## 1. Unified Token Architecture (`src/styles/tokens.css` + `src/utils/uiPreferences.js`)
All operator surfaces mount `useOperatorSurface()`, which sets `data-ui-surface="operator"` on `<html>` and syncs persisted `localStorage` preferences across tabs (`kgjl.uiTheme`, `kgjl.uiStyle`):

- **Color Modes (`data-ui-theme`)**:
  - `dark` *(default)* — **Studio Obsidian** deep charcoal-slate canvas (`#090b10`), layered elevated cards (`#12151e` / `#191e2b`), `#0b0d14` inset wells, and `color-scheme: dark`.
  - `light` — Crisp studio daylight canvas (`#eef1f6`), pure white cards (`#ffffff`), `#e8ecf3` inset wells, dark slate ink (`#0f172a`), and `color-scheme: light`.
  - `amoled` — True `#000000` OLED canvas & inset wells with `#08090c` cards and `color-scheme: dark`.
- **Interface Style (`data-ui-style`) — Zero-Bloat Pure CSS-Token Skin**:
  - `obsidian` *(default)* — `12px` card radii, `8px` button radii, `3px` top team accent strip, crisp hairline borders, transparent hero readout backgrounds.
  - `console` — **Hardware Console** toggle (inspired by Blackmagic ATEM / Ross switchers): `7px` card / `5px` button radii, `4px` left team accent strip, physical beveled keycap gradients & press shadows, recessed dark/slate instrument wells for scores & clocks.
- **Rules**:
  - Never hardcode dark/light hex colors in `ControlPanel.css`, `Launcher.css`, or `StatsPanel.css` — always reference `var(--ui-*)` tokens.
  - For dynamic color tints (e.g., team card headers), always use `color-mix(in oklab, ...)` — **never** `color-mix(in oklch, ...)` with neutrals (avoids Chromium's low-chroma magenta hue bug).
  - Never alter `src/index.css` default `body { background-color: transparent; overflow: hidden; }` (required for OBS Browser Source transparency).

## 2. Zero-Waste Card & Layout Rules
- **Unified Studio Bar**: Single sticky `<header>` combining brand logo/title, desktop `<nav aria-label="Broadcast views">` quick links (`4K Overlay`, `TV Board`, `Stats`, `LAN`, `Copy OBS URL`), live sync status pill, `Edit ON/OFF` toggle, and `Settings`.
- **Desktop Broadcast Desk (`>= 1100px`)**: Zero-scroll 2-column grid (`minmax(0, 1.18fr) minmax(0, 0.82fr)`):
  - Left column: Live Preview → Away | Poss/Swap Rail | Home → Full-width Game Session row (Bottom Banner Text lives in `/BroadcastPanel`).
  - Right column (`.cp-clocks-stack`, `align-self: start`): Tightly stacked **Game Clock + Period**, dedicated **Shot Clock**, and **Timeout / Interval Clock** — eliminating vertical stretch dead zones.
- **Zero-Waste Team Cards (`<article className="cp-team-card">`)**:
  - Full-bleed header strip tinted via inline `--team-accent` CSS variable (`AWAY`/`HOME` pill + editable team name + zero-shift `★ BONUS` badge).
  - Score Hero paired side-by-side with a 2×2 quick-increment grid (`−1`, `+1`, `+2`, `+3`).
  - Side-by-side **Timeouts** & **Fouls** telemetry tiles (`cp-telemetry-pair`) with zero blank middle gaps.
- **Mobile (`<= 640px`)**:
  - Solid opaque sticky Header + Live Scorebug Preview dock (`ResizeObserver` `--cp-header-h`) with zero translucent bleed-through and zero title/status overlap.
  - Compact side-by-side Away/Home cards (showing short `TO` label), horizontal Possession/Swap strip, and above-the-fold Game Clock & Shot Clock accessible without scrolling.
- **Desktop Launcher (`Launcher.jsx/.css`, `1080×820` default, `minWidth: 760px`)**:
  - Single unified sticky topbar combining brand/version, 3-page `<nav aria-label="Launcher Pages">` (`Dashboard` / `Clients` / `Logs` using `aria-current="page"` + `::after` shape-based underline, never `role="tablist"`), live server status pill, and `Settings`.
  - Tight 2-column Dashboard (`minmax(0, 1.38fr) minmax(0, 1fr)`): Live Monitor + Server Engine on Row 1; Operator Workspaces & Broadcast Outputs (each offering native `▣ Window`, `↗ Browser`, and `⎘ Copy` actions) paired with HDMI Projector & horizontal Mobile LAN QR card on Row 2; compact bottom Latest Activity strip linking to the full-height `Logs` page.
- **Broadcast Playout Workstation (`BroadcastPanel.jsx/.css` & `components/playout/*`)**:
  - Strictly built on `--ui-*` semantic tokens (Dark / Light / AMOLED + Hardware Console) with compact `14px` control-room GUI scaling (`html:has(.po-desk)`, strictly isolated from `/ControlPanel`, `/Launcher`, `/MainOverlay`, and `/TVScoreboard`), zero-truncation `44px` topbar telemetry, interactive tally lamps, a **full top-to-bottom left 3-tab Rundown Rail** (`Live` / `Playlist` / `History` with `overscroll-behavior: contain` and `scrollbar-gutter: stable`) beside a right Main Stage stacking the unified **Multi-Viewer Panel** (default **`Program`** view: 1 large **16:9 Dynamic Program Monitor** switchable to `O1`/`O2`/`O3`/`AUX` + draggable vertical splitter + crisp 2×2 live 16:9 side monitors for all 4 outputs; plus **`4-Up`**, **`2×2`**, **`Single`**, and **`Hide`** views; integer-pixel `useFittedStage` `.mv-frame` scaling with `transform-origin: 0 0` for sharp small previews, 16:9-aligned preview-only `93%`/`90%` Safe Guides, Preview Backdrop Switcher, Low-CPU off-air pause) above the **Graphic Inspector** (Safe PVW vs Live Sync Lower-Thirds Studio, live tally dots on Inspector Tabs), bottom-docked Smart Live Moments bar, and an always-visible fixed-height `34px` **Bottom Broadcast Status & On-Air Dock** (`<footer>`) housing active layer chips (countdowns & `📌 Hold`), standby `▶ Next` / `↺ Recall` shortcuts, Scorebug display toggles (`TO & Fouls`, `Records`), `⌨ Hotkeys` / `?` popover, and `↺ Layout` reset for zero layout shift.
  - Preview-only Safe Guides and Backdrop Switcher apply exclusively inside `.mv-frame` / `.pvw-l3-viewport` and NEVER touch actual `/MainOverlay`, `/Overlay2`, `/Overlay3`, or `/TVScoreboard` outputs.
  - Opening `/BroadcastPanel` on phones, portrait tablets, or narrow screens (`< 1024px` or coarse-pointer small displays) displays a native `<dialog>` desktop-recommended warning (`MobileWarningDialog`) with `44px` touch actions (`← Open Mobile Control Panel` + session-scoped `Continue Anyway`).

## 3. Integrated Scrollbars & Modern Web Guidance Standards
- **Integrated Scrollbars**: Scoped strictly to `html[data-ui-surface="operator"]` and internal scrollers (`.cp-modal-body`, `.ln-log-stream`, `.sp-history-list`, `.po-rail-scroll`, `.po-tabpanel`):
  - Standard `scrollbar-width: thin` + `scrollbar-color: var(--ui-scrollbar-thumb) var(--ui-scrollbar-track)` (never animate `scrollbar-color`).
  - Legacy `@supports not (scrollbar-color: auto)` WebKit pill fallback with `scrollbar-width: auto` reset.
- **Dialogs & Popovers (`SettingsModal`, `ConfirmDialog`, `RosterManagerModal`, `ColorPicker`, `HotkeysPopover`)**:
  - Native `<dialog>` opened via `.showModal()`, no redundant `role="dialog"`/`aria-modal`, mandatory scroll containment (`dialog:modal { overscroll-behavior: contain; }` + `dialog::backdrop { overflow: hidden; overscroll-behavior: contain; }`).
  - `SettingsModal` uses a uniform fixed frame (`width: min(720px, 94vw); height: min(740px, 88dvh);` + `scrollbar-gutter: stable`) on desktop/tablet so switching tabs never resizes or jumps the modal, and transitions to a full-screen edge-to-edge sheet (`100dvw × 100dvh`, safe-area padded) on mobile (`<= 640px`).
  - `ColorPicker` and `HotkeysPopover` use the native Top Layer Popover API (`popover="auto"` + `popoverTarget`) so they float above dialogs and scroll containers with zero clipping.
  - Single-row `role="tablist"` with arrow-key navigation, `role="tabpanel"` + `aria-labelledby`, and shape-based underline (`::after` `border-block-end`) keyed to `[aria-selected="true"]`.
  - Apply `content-visibility: auto` (with `@supports not (content-visibility: auto)` containment fallback) on complex layout columns (`.po-rundown`) to prevent global reflows during rapid edits.
- **Accessibility & Ergonomics**:
  - WCAG AA 4.5:1 text contrast & 3:1 interactive border contrast; never convey state by color alone.
  - High-contrast `:focus-visible` outline (`2px solid var(--ui-focus-ring)`), `touch-action: manipulation` on rapid-tap buttons, `font-size: max(1rem, 1em)` on mobile editable inputs, `@media (prefers-reduced-motion: reduce)`, and `@media (forced-colors: active)` fallbacks.
  - Keep all 6 variable axes of `Google Sans Flex Variable` (`latin` + `latin-ext`).

## 4. Stats Panel Official FIBA Court (`src/utils/fibaCourt.js` & `src/components/FibaCourtSvg.jsx`)
- Mathematically exact **FIBA 28.0 m × 15.0 m** full basketball court (`viewBox="0 0 2800 1500"`, 1 SVG unit = 1 cm):
  - Rectangular keys: `5.80 m × 4.90 m` with `1.80 m` free-throw semi-circles, lane rebound hashes, and `40 cm` neutral zone blocks.
  - 3-Point line: `6.75 m` arc from basket center (`1.575 m` from endline) meeting `0.90 m` straight corner segments at `2.99 m`.
  - No-charge semi-circle: `1.25 m` radius from basket center back to `1.20 m` backboard (`1.80 m` wide) and `0.45 m` orange rim.
  - Exact 3-point shot classification via `isFibaThreePoint(xPercent, yPercent)` (covered by `tests/fibaCourt.test.mjs`).
