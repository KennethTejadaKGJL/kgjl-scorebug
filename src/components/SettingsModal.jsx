import React, { useEffect, useRef } from 'react';
import { SHOT_CLOCK_TENTHS_MODES } from '../constants/defaultState';
import leftTeamLogoAsset from '../assets/left-team-logo.png';
import rightTeamLogoAsset from '../assets/right-team-logo.png';
import mainLogoAsset from '../assets/logo.png';

export default function SettingsModal({
  open,
  onClose,
  gameState,
  showColorOptions,
  onToggleColorOptions,
  unlockPeriodControls,
  onToggleUnlockPeriodControls,
  shortcutsEnabled,
  onToggleShortcutsEnabled,
  onShotClockTenthsModeChange,
  onLogoUpload,
  onLogoReset,
}) {
  const dialogRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Light-dismiss fallback for browsers without native <dialog closedby="any"> support (e.g. Safari)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return undefined;

    const isOutside = (e) => {
      const r = dialog.getBoundingClientRect();
      return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
    };

    let pressedOutside = false;
    const onPointerDown = (e) => {
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (pressedOutside && isOutside(e)) {
        dialog.close();
      }
      pressedOutside = false;
    };

    dialog.addEventListener('pointerdown', onPointerDown);
    dialog.addEventListener('pointerup', onPointerUp);
    return () => {
      dialog.removeEventListener('pointerdown', onPointerDown);
      dialog.removeEventListener('pointerup', onPointerUp);
    };
  }, []);

  const handleClose = () => {
    if (dialogRef.current) {
      dialogRef.current.returnValue = '';
    }
    onClose();
  };

  return (
    <dialog
      ref={dialogRef}
      className="cp-modal-dialog"
      closedby="any"
      aria-labelledby="settings-modal-title"
      onClose={handleClose}
    >
      <div className="cp-modal-header">
        <h1 id="settings-modal-title">Settings</h1>
        <button
          type="button"
          className="cp-modal-close"
          aria-label="Close settings"
          onClick={() => dialogRef.current?.close()}
        >
          ×
        </button>
      </div>

      <div className="cp-modal-body">
        {/* Display & Behavior Toggles */}
        <div className="cp-setting-section">
          <div className="cp-setting-section-title">Clock &amp; Controls</div>

          <div className="cp-setting-group">
            <label htmlFor="shotClockTenthsSelect">Overlay Shot Clock Tenths</label>
            <select
              id="shotClockTenthsSelect"
              className="cp-input cp-select"
              value={gameState.shotClockTenthsMode || 'under10'}
              onChange={(e) => onShotClockTenthsModeChange(e.target.value)}
            >
              {SHOT_CLOCK_TENTHS_MODES.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <label className="cp-toggle-row" htmlFor="unlockPeriodToggle">
            <input
              type="checkbox"
              id="unlockPeriodToggle"
              checked={unlockPeriodControls}
              onChange={onToggleUnlockPeriodControls}
            />
            <span>
              <strong>Unlock Period Controls</strong>
              <small>Allow changing period even when game clock is above 0:00</small>
            </span>
          </label>

          <label className="cp-toggle-row" htmlFor="colorToggle">
            <input
              type="checkbox"
              id="colorToggle"
              checked={showColorOptions}
              onChange={onToggleColorOptions}
            />
            <span>
              <strong>Show Team Color Pickers</strong>
              <small>Display color customization cards under each team</small>
            </span>
          </label>

          <label className="cp-toggle-row" htmlFor="shortcutsToggle">
            <input
              type="checkbox"
              id="shortcutsToggle"
              checked={shortcutsEnabled}
              onChange={onToggleShortcutsEnabled}
            />
            <span>
              <strong>Enable Keyboard Shortcuts</strong>
              <small>
                <code>Space</code> Start/Stop All · <code>G</code> Game Clock · <code>S</code> Shot Clock ·{' '}
                <code>R</code>/<code>4</code> Reset 24 · <code>1</code> Reset 14
              </small>
            </span>
          </label>
        </div>

        {/* Team & League Logos */}
        <div className="cp-setting-section">
          <div className="cp-setting-section-title">Team &amp; Broadcast Logos</div>

          <div className="cp-setting-group">
            <div className="cp-setting-label-row">
              <label htmlFor="awayLogoUpload">Away Team Logo (Left)</label>
              {gameState.leftTeam.logo && (
                <button
                  type="button"
                  className="cp-link-btn"
                  onClick={() => onLogoReset('leftTeam')}
                >
                  Reset Default
                </button>
              )}
            </div>
            <input
              id="awayLogoUpload"
              type="file"
              accept="image/*"
              onChange={(e) => onLogoUpload('leftTeam', e)}
              className="cp-file-input"
            />
            <div className="cp-logo-preview">
              <img src={gameState.leftTeam.logo || leftTeamLogoAsset} alt="Away Logo Preview" />
            </div>
          </div>

          <div className="cp-setting-group">
            <div className="cp-setting-label-row">
              <label htmlFor="homeLogoUpload">Home Team Logo (Right)</label>
              {gameState.rightTeam.logo && (
                <button
                  type="button"
                  className="cp-link-btn"
                  onClick={() => onLogoReset('rightTeam')}
                >
                  Reset Default
                </button>
              )}
            </div>
            <input
              id="homeLogoUpload"
              type="file"
              accept="image/*"
              onChange={(e) => onLogoUpload('rightTeam', e)}
              className="cp-file-input"
            />
            <div className="cp-logo-preview">
              <img src={gameState.rightTeam.logo || rightTeamLogoAsset} alt="Home Logo Preview" />
            </div>
          </div>

          <div className="cp-setting-group">
            <div className="cp-setting-label-row">
              <label htmlFor="mainLogoUpload">Main Center Logo</label>
              {gameState.mainLogo && (
                <button
                  type="button"
                  className="cp-link-btn"
                  onClick={() => onLogoReset('mainLogo')}
                >
                  Reset Default
                </button>
              )}
            </div>
            <input
              id="mainLogoUpload"
              type="file"
              accept="image/*"
              onChange={(e) => onLogoUpload('mainLogo', e)}
              className="cp-file-input"
            />
            <div className="cp-logo-preview">
              <img src={gameState.mainLogo || mainLogoAsset} alt="Main Logo Preview" />
            </div>
          </div>
        </div>
      </div>
    </dialog>
  );
}
