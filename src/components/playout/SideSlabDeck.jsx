import React, { useState } from 'react';
import { OVERLAY_OUTPUT_SLOTS } from '../../constants/lowerThirdFormats';
import { getOverlaySlotView } from '../../utils/displayCompare';
import { SideSlabPreview } from '../OutputMonitors';
import AssetDropzone from './AssetDropzone';

/**
 * Memoized Broadcast Side Slab Studio Deck.
 * Supports Saved Break Profiles, ↻ Replay In animation trigger,
 * drag-and-drop PNG/SVG artwork dropzones, and Save to Playlist.
 */
const SideSlabDeck = React.memo(function SideSlabDeck({
  gameState,
  sideSlab,
  slabProfiles,
  slabUploadError,
  safeGuides = false,
  replayKey = 0,
  onPatchSideSlab,
  onToggleSideSlabOnSlot,
  onReplaySideSlab,
  onUploadSideSlabAsset,
  onApplyProfile,
  onSaveProfile,
  onDeleteProfile,
  onSaveToPlaylist,
}) {
  const [profileName, setProfileName] = useState('');
  const bg = gameState.broadcastGraphics || {};

  const handleSaveProfileClick = () => {
    const clean =
      profileName.trim() ||
      `${sideSlab.titleLine1 || 'GAME NIGHT'} ${sideSlab.titleLine2 || ''}`.trim();
    if (!clean) return;
    onSaveProfile(clean);
    setProfileName('');
  };

  return (
    <div className="po-slab-studio">
      {/* Left Column: Live Frosted-Glass WYSIWYG Preview + O1-O3 Output Triggers + Replay In */}
      <div className="po-slab-pvw-col">
        <div className="po-pvw-head">
          <span className="po-pvw-tag is-pvw">LIVE SLAB PVW · 4K</span>
          <span className="po-pvw-sub">
            {(sideSlab.position || 'left').toUpperCase()} ·{' '}
            {Math.round((sideSlab.glassOpacity ?? 0.78) * 100)}% GLASS
          </span>
        </div>
        <SideSlabPreview
          gameState={gameState}
          slabConfig={sideSlab}
          replayKey={replayKey}
          safeGuides={safeGuides}
        />
        <div className="po-slab-slot-grid">
          {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
            const isLive = getOverlaySlotView(bg, slotMeta.id).sideSlabVisible;
            return (
              <button
                key={slotMeta.id}
                type="button"
                aria-pressed={isLive}
                className={`po-btn po-btn-sm ${isLive ? 'po-btn-danger' : 'po-btn-primary'}`}
                onClick={() => onToggleSideSlabOnSlot(slotMeta.id)}
                title={`Toggle Side Slab on ${slotMeta.route}`}
              >
                {isLive ? `■ ${slotMeta.short} OUT` : `▶ ${slotMeta.short} IN`}
              </button>
            );
          })}
        </div>
        <div className="po-slab-action-row">
          <button
            type="button"
            className="po-btn po-btn-xs"
            onClick={onReplaySideSlab}
            title="Replay the multi-stage Side Slab entrance animation in PVW & on active air outputs"
          >
            ↻ Replay In
          </button>
          <button
            type="button"
            className="po-btn po-btn-xs po-btn-primary"
            onClick={onSaveToPlaylist}
            title="Save this Side Slab configuration as a reusable Playlist cue"
          >
            ★ Save to Playlist
          </button>
        </div>
      </div>

      {/* Right Column: Break Profiles, Title/PNG-SVG Dropzone, Sponsor & Placement */}
      <div className="po-slab-controls-col">
        {slabUploadError && (
          <div className="po-slab-error" role="alert">
            {slabUploadError}
          </div>
        )}

        {/* Saved Break Profiles */}
        <div className="po-slab-card">
          <div className="po-slab-card-head">
            <span className="po-group-label">SAVED BREAK PROFILES</span>
            <div className="po-inline-save">
              <input
                className="po-input po-input-compact"
                maxLength={32}
                placeholder="Profile name…"
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveProfileClick();
                }}
              />
              <button
                type="button"
                className="po-btn po-btn-xs po-btn-primary"
                onClick={handleSaveProfileClick}
              >
                + Save
              </button>
            </div>
          </div>

          <div className="po-preset-list">
            {(slabProfiles || []).map((prof) => (
              <div key={prof.id} className="po-profile-pill">
                <button
                  type="button"
                  className="po-preset-chip"
                  onClick={() => onApplyProfile(prof)}
                  title={`Load "${prof.name}" break profile`}
                >
                  <span className="po-preset-tag">
                    {(prof.sideSlab?.position || 'left').toUpperCase()}
                  </span>
                  <span>{prof.name}</span>
                </button>
                {!prof.id.startsWith('slab-') && (
                  <button
                    type="button"
                    className="po-profile-del"
                    onClick={() => onDeleteProfile(prof.id)}
                    aria-label={`Delete ${prof.name} profile`}
                    title="Delete custom profile"
                  >
                    ×
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="po-slab-card">
          <div className="po-slab-card-head">
            <span className="po-group-label">EVENT TITLE / CUSTOM GRAPHIC</span>
            <label className="po-checkbox-inline">
              <input
                type="checkbox"
                checked={sideSlab.showLeagueLogo !== false}
                onChange={(e) => onPatchSideSlab({ showLeagueLogo: e.target.checked })}
              />
              <span>Show League Logo</span>
            </label>
          </div>

          <div className="po-grid-2">
            <label className="po-field">
              <span>Title Line 1</span>
              <input
                className="po-input"
                maxLength={36}
                placeholder="GAME NIGHT"
                value={sideSlab.titleLine1 ?? 'GAME NIGHT'}
                onChange={(e) => onPatchSideSlab({ titleLine1: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>Title Line 2</span>
              <input
                className="po-input"
                maxLength={36}
                placeholder="LIVE"
                value={sideSlab.titleLine2 ?? 'LIVE'}
                onChange={(e) => onPatchSideSlab({ titleLine2: e.target.value })}
              />
            </label>
          </div>

          <AssetDropzone
            label="Drop Title PNG / SVG or click"
            previewSrc={sideSlab.titleImage}
            previewAlt="Uploaded title artwork"
            clearLabel="✕ Use Text Title"
            onFile={(file) => onUploadSideSlabAsset('titleImage', file)}
            onClear={() => onPatchSideSlab({ titleImage: null })}
          />
        </div>

        <div className="po-slab-card">
          <span className="po-group-label">PRESENTER / SPONSOR (OPTIONAL)</span>
          <div className="po-grid-2">
            <label className="po-field">
              <span>Presenter Label</span>
              <input
                className="po-input"
                maxLength={28}
                placeholder="presented by"
                value={sideSlab.presenterLabel ?? 'presented by'}
                onChange={(e) => onPatchSideSlab({ presenterLabel: e.target.value })}
              />
            </label>
            <label className="po-field">
              <span>Sponsor Text</span>
              <input
                className="po-input"
                maxLength={36}
                placeholder="Leave blank to hide"
                value={sideSlab.sponsorText || ''}
                onChange={(e) => onPatchSideSlab({ sponsorText: e.target.value })}
              />
            </label>
          </div>
          <AssetDropzone
            label="Drop Sponsor PNG / SVG or click"
            previewSrc={sideSlab.sponsorImage}
            previewAlt="Uploaded sponsor logo"
            clearLabel="✕ Remove Logo"
            onFile={(file) => onUploadSideSlabAsset('sponsorImage', file)}
            onClear={() => onPatchSideSlab({ sponsorImage: null })}
          />
        </div>

        <div className="po-slab-card">
          <span className="po-group-label">PLACEMENT, GLASS &amp; BEHAVIOR</span>
          <div className="po-grid-2">
            <div className="po-field">
              <span>Screen Corner</span>
              <div className="po-pill-group">
                <button
                  type="button"
                  aria-pressed={(sideSlab.position || 'left') === 'left'}
                  className={`po-pill-btn ${(sideSlab.position || 'left') === 'left' ? 'is-active' : ''}`}
                  onClick={() => onPatchSideSlab({ position: 'left' })}
                >
                  Bottom Left
                </button>
                <button
                  type="button"
                  aria-pressed={sideSlab.position === 'right'}
                  className={`po-pill-btn ${sideSlab.position === 'right' ? 'is-active' : ''}`}
                  onClick={() => onPatchSideSlab({ position: 'right' })}
                >
                  Bottom Right
                </button>
              </div>
            </div>

            <label className="po-field">
              <span>Glass Opacity</span>
              <div className="po-slab-range-row">
                <input
                  type="range"
                  min={45}
                  max={95}
                  step={1}
                  value={Math.round((sideSlab.glassOpacity ?? 0.78) * 100)}
                  onChange={(e) =>
                    onPatchSideSlab({ glassOpacity: Number(e.target.value) / 100 })
                  }
                />
                <span className="po-slab-range-val">
                  {Math.round((sideSlab.glassOpacity ?? 0.78) * 100)}%
                </span>
              </div>
            </label>
          </div>

          <label className="po-checkbox-inline">
            <input
              type="checkbox"
              checked={sideSlab.replaceScorebug !== false}
              onChange={(e) => onPatchSideSlab({ replaceScorebug: e.target.checked })}
            />
            <span>Auto-hide Main Scorebug while Side Slab is on air on the same output</span>
          </label>
        </div>
      </div>
    </div>
  );
});

export default SideSlabDeck;
