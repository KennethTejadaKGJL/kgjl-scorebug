import React, { useEffect, useMemo, useRef, useState } from 'react';
import { PERIOD_FORMATS, SHOT_CLOCK_TENTHS_MODES } from '../constants/defaultState';
import { formatGameClock, parseTimeInput } from '../utils/clock';
import { UI_STYLES, UI_THEMES, useUiPreferences } from '../utils/uiPreferences';
import ModernColorPicker from './ColorPicker';
import ScoreboardPreview from './ScoreboardPreview';
import leftTeamLogoAsset from '../assets/left-team-logo.webp';
import rightTeamLogoAsset from '../assets/right-team-logo.webp';
import mainLogoAsset from '../assets/logo.webp';
import './SettingsModal.css';

const BASE_TABS = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'game', label: 'Game' },
  { id: 'timeouts', label: 'Timeouts' },
];

const CONTROLS_TAB = { id: 'controls', label: 'Controls' };

const SettingsModal = React.memo(function SettingsModal({
  open,
  onClose,
  gameState,
  onFieldChange,
  onPatch,
  onSwapTeams,
  showPreview = true,
  showOperatorControls,
  showColorOptions = false,
  onToggleColorOptions,
  unlockPeriodControls = false,
  onToggleUnlockPeriodControls,
  shortcutsEnabled = false,
  onToggleShortcutsEnabled,
  onShotClockTenthsModeChange,
  onLogoUpload,
  onLogoReset,
}) {
  const dialogRef = useRef(null);
  const tabRefs = useRef([]);
  const [activeTab, setActiveTab] = useState('appearance');
  const [previewReady, setPreviewReady] = useState(false);
  const { uiTheme, uiStyle, setUiTheme, setUiStyle } = useUiPreferences();

  const hasOperatorControls =
    showOperatorControls ??
    Boolean(onToggleUnlockPeriodControls || onToggleColorOptions || onToggleShortcutsEnabled);

  const tabs = useMemo(
    () => (hasOperatorControls ? [...BASE_TABS, CONTROLS_TAB] : BASE_TABS),
    [hasOperatorControls],
  );

  // Reset deferred preview flag during render when closing so the next open stays instant
  if (!open && previewReady) {
    setPreviewReady(false);
  }

  const effectiveTab = !hasOperatorControls && activeTab === 'controls' ? 'appearance' : activeTab;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  // Defer mounting the 4K-scaled ScoreboardPreview by 1 animation frame so the dialog paints immediately
  useEffect(() => {
    if (!open || !showPreview) return undefined;
    const rafId = window.requestAnimationFrame(() => {
      setPreviewReady(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [open, showPreview]);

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
      if (e.target instanceof Element && e.target.closest('[popover]')) {
        pressedOutside = false;
        return;
      }
      pressedOutside = isOutside(e);
    };
    const onPointerUp = (e) => {
      if (e.target instanceof Element && e.target.closest('[popover]')) {
        pressedOutside = false;
        return;
      }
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

  const handleTabKeyDown = (e, idx) => {
    let nextIdx = null;
    if (e.key === 'ArrowRight') nextIdx = (idx + 1) % tabs.length;
    else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + tabs.length) % tabs.length;
    else if (e.key === 'Home') nextIdx = 0;
    else if (e.key === 'End') nextIdx = tabs.length - 1;
    if (nextIdx === null) return;

    e.preventDefault();
    setActiveTab(tabs[nextIdx].id);
    tabRefs.current[nextIdx]?.focus();
  };

  const commitDefaultPeriodTime = (e) => {
    const parsed = parseTimeInput(e.target.value);
    if (parsed !== null && parsed > 0) {
      onPatch({ defaultPeriodTimeMs: parsed });
    } else {
      e.target.value = formatGameClock(gameState.defaultPeriodTimeMs || 600000);
    }
  };

  const updateSecondsField = (field, rawVal, minSec = 0) => {
    const parsed = parseFloat(rawVal);
    if (Number.isNaN(parsed)) return;
    const clamped = Math.max(minSec, parsed);
    onPatch({ [field]: Math.round(clamped * 1000) });
  };

  const updateIntField = (field, rawVal, min = 0, max = 99) => {
    const parsed = parseInt(rawVal, 10);
    if (Number.isNaN(parsed)) return;
    onPatch({ [field]: Math.max(min, Math.min(max, parsed)) });
  };

  const fullSec = Math.round((gameState.fullShotClockMs ?? 24000) / 1000);
  const shortSec = Math.round((gameState.shortShotClockMs ?? 14000) / 1000);

  return (
    <dialog
      ref={dialogRef}
      className="cp-modal-dialog cp-settings-dialog"
      closedby="any"
      aria-labelledby="settings-modal-title"
      onClose={handleClose}
    >
      {open && (
        <>
          <div className="cp-modal-header cp-modal-header-tabbed">
            <div className="cp-modal-header-row">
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

            <div className="cp-tabs" role="tablist" aria-label="Settings categories">
              {tabs.map((tab, idx) => (
                <button
                  key={tab.id}
                  id={`settings-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  tabIndex={effectiveTab === tab.id ? 0 : -1}
                  aria-selected={effectiveTab === tab.id}
                  className={`cp-tab-btn ${effectiveTab === tab.id ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="cp-modal-body">
            {/* Live Cropped Scorebug Preview (deferred 1 frame for instant zero-stall open) */}
            {showPreview && (
              <div className="cp-settings-preview-wrap">
                <div className="cp-card-label">Live Preview</div>
                {previewReady ? (
                  <ScoreboardPreview gameState={gameState} className="cp-preview-shell-modal" />
                ) : (
                  <div className="cp-settings-preview-placeholder" aria-hidden="true" />
                )}
              </div>
            )}

            {/* APPEARANCE TAB */}
            {effectiveTab === 'appearance' && (
              <div
                className="cp-setting-section"
                role="tabpanel"
                aria-labelledby="settings-tab-appearance"
              >
                <div className="cp-setting-section-title">Dashboard Theme &amp; Look</div>
                <div className="cp-settings-two-col cp-ui-pref-grid">
                  <div className="cp-setting-group">
                    <span className="cp-pref-label" id="ui-theme-label">Color Mode</span>
                    <div className="cp-segmented" role="group" aria-labelledby="ui-theme-label">
                      {UI_THEMES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`cp-seg-btn ${uiTheme === t.id ? 'is-active' : ''}`}
                          aria-pressed={uiTheme === t.id}
                          onClick={() => {
                            setUiTheme(t.id);
                            onPatch?.({ uiTheme: t.id });
                          }}
                        >
                          {t.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="cp-setting-group">
                    <span className="cp-pref-label" id="ui-style-label">Interface Style</span>
                    <div className="cp-segmented" role="group" aria-labelledby="ui-style-label">
                      {UI_STYLES.map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          className={`cp-seg-btn ${uiStyle === s.id ? 'is-active' : ''}`}
                          aria-pressed={uiStyle === s.id}
                          onClick={() => {
                            setUiStyle(s.id);
                            onPatch?.({ uiStyle: s.id });
                          }}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="cp-setting-section-title">Teams &amp; Identity</div>
            <div className="cp-settings-team-names">
              <div className="cp-setting-group">
                <label htmlFor="settingsAwayName">Away Name</label>
                <input
                  id="settingsAwayName"
                  type="text"
                  name="leftTeam.name"
                  value={gameState.leftTeam.name}
                  onChange={onFieldChange}
                  className="cp-input"
                  maxLength={10}
                />
              </div>
              <button
                type="button"
                className="cp-btn cp-btn-accent cp-settings-swap-btn"
                onClick={onSwapTeams}
                title="Swap Away and Home Teams"
              >
                ⇄ Swap
              </button>
              <div className="cp-setting-group">
                <label htmlFor="settingsHomeName">Home Name</label>
                <input
                  id="settingsHomeName"
                  type="text"
                  name="rightTeam.name"
                  value={gameState.rightTeam.name}
                  onChange={onFieldChange}
                  className="cp-input"
                  maxLength={10}
                />
              </div>
            </div>

            <div className="cp-settings-two-col">
              <div className="cp-setting-group">
                <label htmlFor="settingsAwayRecord">Away Record (W-L)</label>
                <input
                  id="settingsAwayRecord"
                  type="text"
                  name="leftTeam.record"
                  value={gameState.leftTeam.record ?? ''}
                  onChange={onFieldChange}
                  className="cp-input"
                  placeholder="e.g. 12-4"
                  maxLength={16}
                />
              </div>
              <div className="cp-setting-group">
                <label htmlFor="settingsHomeRecord">Home Record (W-L)</label>
                <input
                  id="settingsHomeRecord"
                  type="text"
                  name="rightTeam.record"
                  value={gameState.rightTeam.record ?? ''}
                  onChange={onFieldChange}
                  className="cp-input"
                  placeholder="e.g. 10-6"
                  maxLength={16}
                />
              </div>
            </div>

            <label className="cp-toggle-row" htmlFor="showTeamRecordsAppearanceToggle">
              <input
                type="checkbox"
                id="showTeamRecordsAppearanceToggle"
                checked={Boolean(gameState.showTeamRecords)}
                onChange={(e) => onPatch({ showTeamRecords: e.target.checked })}
              />
              <span>
                <strong>Show Team Records on Scorebug</strong>
                <small>Display Away &amp; Home season records below each team score</small>
              </span>
            </label>

            <div className="cp-settings-colors-grid">
              <div>
                <div className="cp-card-label">Away Colors</div>
                <div className="cp-colors-grid cp-colors-grid-compact">
                  <ModernColorPicker
                    label="Primary (Main)"
                    color={gameState.leftTeam.colorMain}
                    onChange={onFieldChange}
                    name="leftTeam.colorMain"
                  />
                  <ModernColorPicker
                    label="Secondary (BG)"
                    color={gameState.leftTeam.colorSecondary}
                    onChange={onFieldChange}
                    name="leftTeam.colorSecondary"
                  />
                  <ModernColorPicker
                    label="Tertiary (Logo BG)"
                    color={gameState.leftTeam.colorTertiary}
                    onChange={onFieldChange}
                    name="leftTeam.colorTertiary"
                  />
                  <ModernColorPicker
                    label="Quaternary (Score)"
                    color={gameState.leftTeam.colorQuaternary}
                    onChange={onFieldChange}
                    name="leftTeam.colorQuaternary"
                  />
                </div>
              </div>
              <div>
                <div className="cp-card-label">Home Colors</div>
                <div className="cp-colors-grid cp-colors-grid-compact">
                  <ModernColorPicker
                    label="Primary (Main)"
                    color={gameState.rightTeam.colorMain}
                    onChange={onFieldChange}
                    name="rightTeam.colorMain"
                  />
                  <ModernColorPicker
                    label="Secondary (BG)"
                    color={gameState.rightTeam.colorSecondary}
                    onChange={onFieldChange}
                    name="rightTeam.colorSecondary"
                  />
                  <ModernColorPicker
                    label="Tertiary (Logo BG)"
                    color={gameState.rightTeam.colorTertiary}
                    onChange={onFieldChange}
                    name="rightTeam.colorTertiary"
                  />
                  <ModernColorPicker
                    label="Quaternary (Score)"
                    color={gameState.rightTeam.colorQuaternary}
                    onChange={onFieldChange}
                    name="rightTeam.colorQuaternary"
                  />
                </div>
              </div>
            </div>

            <div className="cp-setting-section-title">Team &amp; Broadcast Logos</div>
            <div className="cp-settings-logos-grid">
              <div className="cp-setting-group">
                <div className="cp-setting-label-row">
                  <label htmlFor="awayLogoUpload">Away Logo</label>
                  {gameState.leftTeam.logo && (
                    <button
                      type="button"
                      className="cp-link-btn"
                      onClick={() => onLogoReset('leftTeam')}
                    >
                      Reset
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
                  <label htmlFor="homeLogoUpload">Home Logo</label>
                  {gameState.rightTeam.logo && (
                    <button
                      type="button"
                      className="cp-link-btn"
                      onClick={() => onLogoReset('rightTeam')}
                    >
                      Reset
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
                  <label htmlFor="mainLogoUpload">Center Logo</label>
                  {gameState.mainLogo && (
                    <button
                      type="button"
                      className="cp-link-btn"
                      onClick={() => onLogoReset('mainLogo')}
                    >
                      Reset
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

            <div className="cp-setting-section-title">TV Scoreboard Sponsors</div>
            <label className="cp-toggle-row" htmlFor="tvSponsorsToggle">
              <input
                type="checkbox"
                id="tvSponsorsToggle"
                checked={gameState.showTvSponsors !== false}
                onChange={(e) => onPatch({ showTvSponsors: e.target.checked })}
              />
              <span>
                <strong>Show Sponsor Boxes on TV Scoreboard</strong>
                <small>Toggle the left and right sponsor banners on /TVScoreboard</small>
              </span>
            </label>

            {gameState.showTvSponsors !== false && (
              <div className="cp-settings-two-col">
                <div className="cp-setting-group">
                  <label htmlFor="tvSponsorLeft">Left Sponsor Text</label>
                  <input
                    id="tvSponsorLeft"
                    type="text"
                    name="tvSponsorLeft"
                    value={gameState.tvSponsorLeft ?? ''}
                    onChange={onFieldChange}
                    className="cp-input"
                    placeholder="YOUR AD HERE"
                  />
                </div>
                <div className="cp-setting-group">
                  <label htmlFor="tvSponsorRight">Right Sponsor Text</label>
                  <input
                    id="tvSponsorRight"
                    type="text"
                    name="tvSponsorRight"
                    value={gameState.tvSponsorRight ?? ''}
                    onChange={onFieldChange}
                    className="cp-input"
                    placeholder="YOUR AD HERE"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* GAME TAB */}
        {effectiveTab === 'game' && (
          <div
            className="cp-setting-section"
            role="tabpanel"
            aria-labelledby="settings-tab-game"
          >
            <div className="cp-setting-section-title">Period &amp; Clock Rules</div>

            <div className="cp-settings-two-col">
              <div className="cp-setting-group">
                <label htmlFor="periodFormatSelect">Period Format</label>
                <select
                  id="periodFormatSelect"
                  name="periodFormat"
                  className="cp-input cp-select"
                  value={gameState.periodFormat || '4quarters'}
                  onChange={onFieldChange}
                >
                  {PERIOD_FORMATS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="cp-setting-group">
                <label htmlFor="defaultPeriodTimeInput">Default Period Time</label>
                <input
                  id="defaultPeriodTimeInput"
                  key={gameState.defaultPeriodTimeMs}
                  type="text"
                  className="cp-input"
                  defaultValue={formatGameClock(gameState.defaultPeriodTimeMs || 600000)}
                  placeholder="e.g. 10:00"
                  onBlur={commitDefaultPeriodTime}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      commitDefaultPeriodTime(e);
                      e.target.blur();
                    }
                  }}
                />
              </div>
            </div>

            <div className="cp-settings-three-col">
              <div className="cp-setting-group">
                <label htmlFor="fullShotClockInput">Full SC (s)</label>
                <input
                  id="fullShotClockInput"
                  type="number"
                  min="1"
                  max="60"
                  className="cp-input"
                  value={fullSec}
                  onChange={(e) => updateSecondsField('fullShotClockMs', e.target.value, 1)}
                />
              </div>

              <div className="cp-setting-group">
                <label htmlFor="shortShotClockInput">Short SC (s)</label>
                <input
                  id="shortShotClockInput"
                  type="number"
                  min="1"
                  max="60"
                  className="cp-input"
                  value={shortSec}
                  onChange={(e) => updateSecondsField('shortShotClockMs', e.target.value, 1)}
                />
              </div>

              <div className="cp-setting-group">
                <label htmlFor="bonusFoulThresholdInput">Bonus Fouls</label>
                <input
                  id="bonusFoulThresholdInput"
                  type="number"
                  min="1"
                  max="20"
                  className="cp-input"
                  value={gameState.bonusFoulThreshold ?? 4}
                  onChange={(e) => updateIntField('bonusFoulThreshold', e.target.value, 1, 20)}
                />
              </div>
            </div>

            <div className="cp-setting-section-title">Overlay Display</div>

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

            <label className="cp-toggle-row" htmlFor="showPossessionArrowsToggle">
              <input
                type="checkbox"
                id="showPossessionArrowsToggle"
                checked={gameState.showPossessionArrows !== false}
                onChange={(e) => onPatch({ showPossessionArrows: e.target.checked })}
              />
              <span>
                <strong>Show Possession Arrows on Overlay</strong>
                <small>Display animated left/right possession indicators next to team scores</small>
              </span>
            </label>

            <label className="cp-toggle-row" htmlFor="showTimeoutsAndFoulsToggle">
              <input
                type="checkbox"
                id="showTimeoutsAndFoulsToggle"
                checked={gameState.showTimeoutsAndFouls !== false}
                onChange={(e) => onPatch({ showTimeoutsAndFouls: e.target.checked })}
              />
              <span>
                <strong>Show Timeouts &amp; Fouls on Scorebug</strong>
                <small>
                  Uncheck to hide timeout bars and foul/bonus labels (also auto-hides when Center
                  Bottom Ticker is active)
                </small>
              </span>
            </label>

            <label className="cp-toggle-row" htmlFor="showTeamRecordsGameToggle">
              <input
                type="checkbox"
                id="showTeamRecordsGameToggle"
                checked={Boolean(gameState.showTeamRecords)}
                onChange={(e) => onPatch({ showTeamRecords: e.target.checked })}
              />
              <span>
                <strong>Show Team Records on Scorebug</strong>
                <small>Display Away &amp; Home season records (editable in Appearance tab)</small>
              </span>
            </label>
          </div>
        )}

        {/* TIMEOUTS TAB */}
        {effectiveTab === 'timeouts' && (
          <div
            className="cp-setting-section"
            role="tabpanel"
            aria-labelledby="settings-tab-timeouts"
          >
            <div className="cp-setting-section-title">Timeout Durations (Seconds)</div>

            <div className="cp-settings-three-col">
              <div className="cp-setting-group">
                <label htmlFor="teamTimeoutDurationInput">Team Timeout (s)</label>
                <input
                  id="teamTimeoutDurationInput"
                  type="number"
                  min="1"
                  max="1800"
                  className="cp-input"
                  value={Math.round((gameState.teamTimeoutDurationMs ?? 60000) / 1000)}
                  onChange={(e) => updateSecondsField('teamTimeoutDurationMs', e.target.value, 1)}
                />
              </div>

              <div className="cp-setting-group">
                <label htmlFor="officialTimeoutDurationInput">Official TO (s)</label>
                <input
                  id="officialTimeoutDurationInput"
                  type="number"
                  min="1"
                  max="1800"
                  className="cp-input"
                  value={Math.round((gameState.officialTimeoutDurationMs ?? 60000) / 1000)}
                  onChange={(e) =>
                    updateSecondsField('officialTimeoutDurationMs', e.target.value, 1)
                  }
                />
              </div>

              <div className="cp-setting-group">
                <label htmlFor="broadcastTimeoutDurationInput">Media TO (s)</label>
                <input
                  id="broadcastTimeoutDurationInput"
                  type="number"
                  min="1"
                  max="1800"
                  className="cp-input"
                  value={Math.round((gameState.broadcastTimeoutDurationMs ?? 60000) / 1000)}
                  onChange={(e) =>
                    updateSecondsField('broadcastTimeoutDurationMs', e.target.value, 1)
                  }
                />
              </div>
            </div>

            <div className="cp-setting-section-title">Timeout Allocations &amp; 2-Minute Rule</div>

            <div className="cp-settings-two-col">
              <div className="cp-setting-group">
                <label htmlFor="timeoutsFirstHalfInput">1st Half Count</label>
                <input
                  id="timeoutsFirstHalfInput"
                  type="number"
                  min="0"
                  max="9"
                  className="cp-input"
                  value={gameState.timeoutsFirstHalf ?? 2}
                  onChange={(e) => updateIntField('timeoutsFirstHalf', e.target.value, 0, 9)}
                />
              </div>

              <div className="cp-setting-group">
                <label htmlFor="timeoutsSecondHalfInput">2nd Half Count</label>
                <input
                  id="timeoutsSecondHalfInput"
                  type="number"
                  min="0"
                  max="9"
                  className="cp-input"
                  value={gameState.timeoutsSecondHalf ?? 3}
                  onChange={(e) => updateIntField('timeoutsSecondHalf', e.target.value, 0, 9)}
                />
              </div>

              <div className="cp-setting-group">
                <label htmlFor="timeoutsOTInput">Overtime Count</label>
                <input
                  id="timeoutsOTInput"
                  type="number"
                  min="0"
                  max="9"
                  className="cp-input"
                  value={gameState.timeoutsOT ?? 1}
                  onChange={(e) => updateIntField('timeoutsOT', e.target.value, 0, 9)}
                />
              </div>

              <div className="cp-setting-group">
                <label htmlFor="lastTwoMinCapInput">Last 2:00 Cap (0 = Off)</label>
                <input
                  id="lastTwoMinCapInput"
                  type="number"
                  min="0"
                  max="9"
                  className="cp-input"
                  value={gameState.lastTwoMinTimeoutCap ?? 2}
                  onChange={(e) => updateIntField('lastTwoMinTimeoutCap', e.target.value, 0, 9)}
                />
              </div>
            </div>
          </div>
        )}

        {/* CONTROLS TAB */}
        {hasOperatorControls && effectiveTab === 'controls' && (
          <div
            className="cp-setting-section"
            role="tabpanel"
            aria-labelledby="settings-tab-controls"
          >
            <div className="cp-setting-section-title">Operator Controls &amp; Safety</div>

            <label className="cp-toggle-row" htmlFor="unlockPeriodToggle">
              <input
                type="checkbox"
                id="unlockPeriodToggle"
                checked={unlockPeriodControls}
                onChange={onToggleUnlockPeriodControls}
              />
              <span>
                <strong>Unlock Period Controls</strong>
                <small>
                  Show manual period jump buttons (1st–4th, OT, Final) anytime and allow Undo Final
                </small>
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
                <strong>Show Inline Team Color Pickers</strong>
                <small>
                  Also display color pickers directly inside Away and Home team cards
                </small>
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
                  <code>Space</code> Start/Stop All · <code>G</code> Game Clock · <code>S</code>{' '}
                  Shot Clock · <code>R</code>/<code>4</code> Reset {fullSec} · <code>1</code> Reset{' '}
                  {shortSec} · <code>0</code>/<code>O</code> SC Off
                </small>
              </span>
            </label>
          </div>
        )}
      </div>
        </>
      )}
    </dialog>
  );
}, (prev, next) => !prev.open && !next.open);

export default SettingsModal;
