import React from 'react';

const HOTKEY_ROWS = [
  { keys: 'F1 / F2 / F3', desc: 'Toggle O1 / O2 / O3 Scorebug IN / OUT' },
  { keys: 'F4', desc: 'Toggle Broadcast Side Slab (O1)' },
  { keys: 'F5 / F6', desc: 'Slide Away Wing / Home Wing IN / OUT' },
  { keys: 'F7', desc: 'Take / Out Center Bottom Ticker' },
  { keys: 'Shift + F7', desc: 'Trigger Center Ticker Gradient Sweep ✦' },
  { keys: 'F8', desc: 'Take / Out Active Studio Lower-Third' },
  { keys: 'Shift + F8', desc: 'Update Live PGM from Safe PVW Stage' },
  { keys: 'Alt + Space', desc: 'Fire Next Cue in Sequential Playlist' },
  { keys: 'Shift + Esc', desc: 'Clear All Broadcast Graphics' },
];

/**
 * Native Top-Layer Popover (`popover="auto"`) cheat sheet & playout guard settings.
 * Light-dismisses automatically on Escape or outside click.
 */
const HotkeysPopover = React.memo(function HotkeysPopover({
  popoverId,
  hotkeysEnabled,
  onToggleHotkeys,
  safeClearGuard,
  onToggleSafeClearGuard,
}) {
  return (
    <div
      id={popoverId}
      popover="auto"
      className="po-hotkeys-popover"
      aria-label="Broadcast Keyboard Hotkeys and Safeguards"
    >
      <div className="po-hk-head">
        <strong>Broadcast Hotkeys &amp; Safeguards</strong>
        <button
          type="button"
          className="po-btn po-btn-xs"
          popoverTarget={popoverId}
          popoverTargetAction="hide"
          aria-label="Close hotkeys reference"
        >
          ✕
        </button>
      </div>

      <div className="po-hk-toggles">
        <label className="po-checkbox-inline">
          <input
            type="checkbox"
            checked={hotkeysEnabled}
            onChange={(e) => onToggleHotkeys(e.target.checked)}
          />
          <span>
            <strong>Enable Keyboard Hotkeys</strong> (auto-paused while typing or in modals)
          </span>
        </label>
        <label className="po-checkbox-inline">
          <input
            type="checkbox"
            checked={safeClearGuard}
            onChange={(e) => onToggleSafeClearGuard(e.target.checked)}
          />
          <span>
            <strong>2-Click Guard on CLEAR GFX</strong> (hold <code>Shift</code> to bypass)
          </span>
        </label>
      </div>

      <ul className="po-hk-list">
        {HOTKEY_ROWS.map((row) => (
          <li key={row.keys}>
            <kbd>{row.keys}</kbd>
            <span>{row.desc}</span>
          </li>
        ))}
      </ul>
    </div>
  );
});

export default HotkeysPopover;
