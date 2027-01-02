import React, { useMemo, useState } from 'react';
import {
  OVERLAY_OUTPUT_SLOTS,
  STANDALONE_LT_FORMATS,
  getFormatMeta,
  getWingCueSummary,
} from '../../constants/lowerThirdFormats';
import { getOverlaySlotView } from '../../utils/displayCompare';
import { CUE_FOLDERS, CUE_TYPES, filterCues } from '../../utils/savedCues';

/**
 * Memoized Left Rundown Rail with 3 specialized broadcast views:
 *  - Live: Fast 1-click triggers (Scorebug O1-O3, Wings, Side Slab, Center Ticker, 6 L3 formats)
 *  - Playlist: Persistent Saved Cue Bank, Folders, Sequential UP NEXT ("▶ FIRE NEXT" / Alt+Space), & JSON Game Pack I/O
 *  - History: Recent 10 fired graphics with 1-click "↺ Recall Last"
 */
const RundownRail = React.memo(function RundownRail({
  width,
  gameState,
  activeTab,
  cueFormat,
  destDisplayName,
  timersRemaining,
  savedCues,
  upNextCueId,
  firedHistory,
  onSelectTab,
  onSelectStudioFormat,
  onToggleScorebugOnSlot,
  onToggleSideAir,
  onToggleBothWings,
  onLoadWingIntoStudio,
  onToggleSideSlabOnSlot,
  onPushCenterTicker,
  onTriggerTickerSweep,
  onTakeFormatToDestination,
  onHoldTimer,
  // Playlist actions
  onSaveCurrentToPlaylist,
  onFireSavedCue,
  onFireNextCue,
  onLoadSavedCue,
  onSetUpNextCue,
  onReorderSavedCue,
  onDuplicateSavedCue,
  onDeleteSavedCue,
  onExportGamePack,
  onImportGamePack,
  // History actions
  onRecallHistoryItem,
  onClearHistory,
}) {
  const [railMode, setRailMode] = useState('live'); // 'live' | 'playlist' | 'history'
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [folderFilter, setFolderFilter] = useState('All');
  const [packError, setPackError] = useState(null);

  const bg = gameState.broadcastGraphics || {};
  const mainView = getOverlaySlotView(bg, 'main');
  const ov2View = getOverlaySlotView(bg, 'overlay2');
  const ov3View = getOverlaySlotView(bg, 'overlay3');
  const scorebugVisible = mainView.scorebugVisible;
  const sideSlab = bg.sideSlab || {};
  const leftLt = bg.leftLowerThird || {};
  const rightLt = bg.rightLowerThird || {};
  const centerTicker = bg.centerTicker || {};
  const isCenterTickerLive = Boolean(centerTicker.active);
  const bothWingsOpen = Boolean(leftLt.visible && rightLt.visible);

  const isMainSideSlabLive = Boolean(mainView.sideSlabVisible);
  const isOv2SideSlabLive = Boolean(ov2View.sideSlabVisible);
  const isOv3SideSlabLive = Boolean(ov3View.sideSlabVisible);
  const isAnySideSlabLive = Boolean(isMainSideSlabLive || isOv2SideSlabLive || isOv3SideSlabLive);
  const isAnyScorebugVisible = Boolean(
    scorebugVisible || ov2View.scorebugVisible || ov3View.scorebugVisible,
  );
  const isMainStandaloneLive = Boolean(mainView.standaloneLowerThird?.visible);
  const isOv2StandaloneLive = Boolean(ov2View.standaloneLowerThird?.visible);
  const isOv3StandaloneLive = Boolean(ov3View.standaloneLowerThird?.visible);

  const awayName = gameState.leftTeam?.name || 'AWAY';
  const homeName = gameState.rightTeam?.name || 'HOME';

  const filteredCues = useMemo(
    () => filterCues(savedCues, { query: searchQuery, type: typeFilter, folder: folderFilter }),
    [savedCues, searchQuery, typeFilter, folderFilter],
  );

  const upNextCue = useMemo(() => {
    if (!savedCues || savedCues.length === 0) return null;
    return savedCues.find((c) => c.id === upNextCueId) || savedCues[0];
  }, [savedCues, upNextCueId]);

  const handlePackFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setPackError(null);
    try {
      const text = await file.text();
      onImportGamePack(text);
    } catch (err) {
      setPackError(err?.message || 'Invalid Game Pack JSON file.');
    }
  };

  return (
    <aside
      className="po-rundown"
      style={{ width: `${width}px` }}
      aria-label="Playout Cue Stack and Playlist"
    >
      {/* Rail Sub-Navigation */}
      <div className="po-rail-tabs" role="tablist" aria-label="Rundown rail views">
        <button
          type="button"
          role="tab"
          aria-selected={railMode === 'live'}
          className={`po-rail-tab ${railMode === 'live' ? 'is-active' : ''}`}
          onClick={() => setRailMode('live')}
        >
          Live
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={railMode === 'playlist'}
          className={`po-rail-tab ${railMode === 'playlist' ? 'is-active' : ''}`}
          onClick={() => setRailMode('playlist')}
        >
          Playlist{savedCues.length > 0 ? ` (${savedCues.length})` : ''}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={railMode === 'history'}
          className={`po-rail-tab ${railMode === 'history' ? 'is-active' : ''}`}
          onClick={() => setRailMode('history')}
        >
          History{firedHistory.length > 0 ? ` (${firedHistory.length})` : ''}
        </button>
      </div>

      {/* LIVE QUICK-FIRE CUE STACK */}
      {railMode === 'live' && (
        <div className="po-rail-scroll">
          <div className="po-rundown-group">
            <div className="po-group-label-row">
              <span className="po-group-label">SCOREBUG &amp; LIVE WINGS</span>
              <span className="po-group-hint">O1 · O2 · O3</span>
            </div>
            <div className={`po-cue-row ${isAnyScorebugVisible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => onSelectTab('routing')}
                title="Open Overlay Routing Matrix"
              >
                <span className="po-cue-name">Scorebug Outputs</span>
                <span className="po-cue-meta">
                  {[
                    scorebugVisible ? 'O1' : '',
                    ov2View.scorebugVisible ? 'O2' : '',
                    ov3View.scorebugVisible ? 'O3' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'All Outputs OFF'}
                </span>
              </button>
              <div className="po-dest-triggers">
                {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
                  const isOn = getOverlaySlotView(bg, slotMeta.id).scorebugVisible;
                  return (
                    <button
                      key={slotMeta.id}
                      type="button"
                      aria-pressed={isOn}
                      className={`po-dest-btn is-ov ${isOn ? 'is-out' : ''}`}
                      title={`Toggle Scorebug on ${slotMeta.route}`}
                      onClick={() => onToggleScorebugOnSlot(slotMeta.id)}
                    >
                      {slotMeta.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`po-cue-row ${leftLt.visible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => onLoadWingIntoStudio('left')}
                title="Load Away Wing into Studio PVW"
              >
                <span className="po-cue-name">Away Wing ({awayName})</span>
                <span className="po-cue-meta">{getWingCueSummary(leftLt)}</span>
              </button>
              <div className="po-dest-triggers">
                {timersRemaining?.leftLowerThird > 0 && (
                  <button
                    type="button"
                    className="po-countdown-btn"
                    onClick={() => onHoldTimer('leftLowerThird')}
                    title="Hold Away Wing (cancel auto-hide)"
                  >
                    {timersRemaining.leftLowerThird}s 📌
                  </button>
                )}
                <button
                  type="button"
                  className={`po-take-btn ${leftLt.visible ? 'is-out' : 'is-in'}`}
                  onClick={() => onToggleSideAir('leftLowerThird', leftLt)}
                >
                  {leftLt.visible ? 'OUT' : 'TAKE'}
                </button>
              </div>
            </div>

            <div className={`po-cue-row ${rightLt.visible ? 'is-live' : ''}`}>
              <button
                type="button"
                className="po-cue-info"
                onClick={() => onLoadWingIntoStudio('right')}
                title="Load Home Wing into Studio PVW"
              >
                <span className="po-cue-name">Home Wing ({homeName})</span>
                <span className="po-cue-meta">{getWingCueSummary(rightLt)}</span>
              </button>
              <div className="po-dest-triggers">
                {timersRemaining?.rightLowerThird > 0 && (
                  <button
                    type="button"
                    className="po-countdown-btn"
                    onClick={() => onHoldTimer('rightLowerThird')}
                    title="Hold Home Wing (cancel auto-hide)"
                  >
                    {timersRemaining.rightLowerThird}s 📌
                  </button>
                )}
                <button
                  type="button"
                  className={`po-take-btn ${rightLt.visible ? 'is-out' : 'is-in'}`}
                  onClick={() => onToggleSideAir('rightLowerThird', rightLt)}
                >
                  {rightLt.visible ? 'OUT' : 'TAKE'}
                </button>
              </div>
            </div>

            <button
              type="button"
              className="po-btn po-btn-sm po-btn-full"
              onClick={onToggleBothWings}
            >
              {bothWingsOpen ? '■ Slide Both Wings Out' : '⇄ Slide Both Wings In'}
            </button>
          </div>

          <div className="po-rundown-group">
            <div className="po-group-label-row">
              <span className="po-group-label">BROADCAST SIDE SLAB</span>
              <span className="po-group-hint">O1 · O2 · O3</span>
            </div>
            <div
              className={`po-cue-row ${isAnySideSlabLive ? 'is-live' : ''} ${activeTab === 'sideslab' ? 'is-selected' : ''}`}
            >
              <button
                type="button"
                className="po-cue-info"
                onClick={() => onSelectTab('sideslab')}
                title="Open Side Slab Studio & Title/PNG-SVG Editor"
              >
                <span className="po-cue-name">
                  {sideSlab.titleImage
                    ? 'Custom Title Artwork'
                    : `${sideSlab.titleLine1 || 'GAME NIGHT'} ${sideSlab.titleLine2 || ''}`.trim()}
                </span>
                <span className="po-cue-meta">
                  {[
                    isMainSideSlabLive ? 'O1' : '',
                    isOv2SideSlabLive ? 'O2' : '',
                    isOv3SideSlabLive ? 'O3' : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || `${(sideSlab.position || 'left').toUpperCase()} · Standby`}
                </span>
              </button>
              <div className="po-dest-triggers">
                {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
                  const isOn = getOverlaySlotView(bg, slotMeta.id).sideSlabVisible;
                  return (
                    <button
                      key={slotMeta.id}
                      type="button"
                      aria-pressed={isOn}
                      className={`po-dest-btn is-ov ${isOn ? 'is-out' : ''}`}
                      title={`Toggle Side Slab on ${slotMeta.route}`}
                      onClick={() => onToggleSideSlabOnSlot(slotMeta.id)}
                    >
                      {slotMeta.short}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="po-rundown-group">
            <div className="po-group-label">CENTER BOTTOM TICKER</div>
            <div
              className={`po-cue-row ${isCenterTickerLive ? 'is-live' : ''} ${activeTab === 'ticker' ? 'is-selected' : ''}`}
            >
              <button
                type="button"
                className="po-cue-info"
                onClick={() => onSelectTab('ticker')}
                title="Edit Center Bottom Ticker & Idle Banner"
              >
                <span className="po-cue-name">
                  {isCenterTickerLive
                    ? `${centerTicker.label ? `[${centerTicker.label}] ` : ''}${centerTicker.text || gameState.banner || 'LIVE TICKER'}`
                    : 'Stat Alert / Bottom Ticker'}
                </span>
                <span className="po-cue-meta">
                  {isCenterTickerLive
                    ? `ON AIR · ${(centerTicker.theme || 'away').toUpperCase()} · FULL WIDTH`
                    : `Banner: ${gameState.banner || '(empty)'}`}
                </span>
              </button>
              <div className="po-dest-triggers">
                {timersRemaining?.centerTicker > 0 && (
                  <button
                    type="button"
                    className="po-countdown-btn"
                    onClick={() => onHoldTimer('centerTicker')}
                    title="Hold Ticker (cancel auto-hide)"
                  >
                    {timersRemaining.centerTicker}s 📌
                  </button>
                )}
                {isCenterTickerLive && (
                  <button
                    type="button"
                    className="po-dest-btn is-sweep"
                    title="Trigger Gradient Sweep Now"
                    onClick={onTriggerTickerSweep}
                  >
                    ✦
                  </button>
                )}
                <button
                  type="button"
                  className={`po-take-btn ${isCenterTickerLive ? 'is-out' : 'is-in'}`}
                  onClick={() => onPushCenterTicker(!isCenterTickerLive)}
                >
                  {isCenterTickerLive ? 'OUT' : 'TAKE'}
                </button>
              </div>
            </div>
          </div>

          <div className="po-rundown-group">
            <div className="po-group-label-row">
              <span className="po-group-label">LOWER-THIRDS (6)</span>
              <span className="po-group-hint">L·R | O1·O2·O3</span>
            </div>
            {STANDALONE_LT_FORMATS.map((fmt) => {
              const isLiveLeft = Boolean(
                leftLt.visible && (leftLt.format || 'player_card') === fmt.id,
              );
              const isLiveRight = Boolean(
                rightLt.visible && (rightLt.format || 'player_card') === fmt.id,
              );
              const isLiveO1 = Boolean(
                isMainStandaloneLive && mainView.standaloneLowerThird?.format === fmt.id,
              );
              const isLiveO2 = Boolean(
                isOv2StandaloneLive && ov2View.standaloneLowerThird?.format === fmt.id,
              );
              const isLiveO3 = Boolean(
                isOv3StandaloneLive && ov3View.standaloneLowerThird?.format === fmt.id,
              );
              const isAnyLive = isLiveLeft || isLiveRight || isLiveO1 || isLiveO2 || isLiveO3;
              const isSelected = activeTab === 'studio' && cueFormat === fmt.id;

              const liveBadges = [
                isLiveLeft ? 'L' : '',
                isLiveRight ? 'R' : '',
                isLiveO1 ? 'O1' : '',
                isLiveO2 ? 'O2' : '',
                isLiveO3 ? 'O3' : '',
              ].filter(Boolean);

              return (
                <div
                  key={fmt.id}
                  className={`po-cue-row ${isAnyLive ? 'is-live' : ''} ${isSelected ? 'is-selected' : ''}`}
                >
                  <button
                    type="button"
                    className="po-cue-info"
                    onClick={() => onSelectStudioFormat(fmt.id)}
                  >
                    <span className="po-cue-name">{fmt.label}</span>
                    <span className="po-cue-meta">
                      {liveBadges.length > 0
                        ? `ON AIR · ${liveBadges.join(' + ')}`
                        : `Cue · ${destDisplayName}`}
                    </span>
                  </button>
                  <div className="po-dest-triggers">
                    <button
                      type="button"
                      className={`po-dest-btn ${isLiveLeft ? 'is-out' : ''}`}
                      title={
                        isLiveLeft
                          ? `Slide ${fmt.shortLabel} out of Away Wing`
                          : `Send ${fmt.shortLabel} to Away Wing`
                      }
                      onClick={() => onTakeFormatToDestination(fmt.id, 'left_wing')}
                    >
                      L
                    </button>
                    <button
                      type="button"
                      className={`po-dest-btn ${isLiveRight ? 'is-out' : ''}`}
                      title={
                        isLiveRight
                          ? `Slide ${fmt.shortLabel} out of Home Wing`
                          : `Send ${fmt.shortLabel} to Home Wing`
                      }
                      onClick={() => onTakeFormatToDestination(fmt.id, 'right_wing')}
                    >
                      R
                    </button>
                    <span className="po-dest-sep" aria-hidden="true" />
                    {OVERLAY_OUTPUT_SLOTS.map((slotMeta) => {
                      const isSlotLive =
                        slotMeta.id === 'main'
                          ? isLiveO1
                          : slotMeta.id === 'overlay2'
                            ? isLiveO2
                            : isLiveO3;
                      return (
                        <button
                          key={slotMeta.id}
                          type="button"
                          className={`po-dest-btn is-ov ${isSlotLive ? 'is-out' : ''}`}
                          title={
                            isSlotLive
                              ? `Take ${fmt.shortLabel} OFF ${slotMeta.route}`
                              : `Take ${fmt.shortLabel} to ${slotMeta.route}`
                          }
                          onClick={() => onTakeFormatToDestination(fmt.id, slotMeta.id)}
                        >
                          {slotMeta.short}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* PERSISTENT SAVED CUE BANK & SEQUENTIAL SHOW PLAYLIST */}
      {railMode === 'playlist' && (
        <div className="po-rail-scroll">
          {/* Sequential "UP NEXT" Hero Banner */}
          <div className="po-upnext-box">
            <div className="po-upnext-head">
              <span className="po-upnext-tag">UP NEXT</span>
              <span className="po-group-hint">Alt + Space</span>
            </div>
            <div className="po-upnext-name">
              {upNextCue ? upNextCue.name : 'No saved cues yet'}
            </div>
            <div className="po-upnext-actions">
              <button
                type="button"
                className="po-btn po-btn-sm po-btn-primary po-btn-full"
                disabled={!upNextCue}
                onClick={onFireNextCue}
              >
                ▶ FIRE NEXT
              </button>
              <button
                type="button"
                className="po-btn po-btn-sm"
                onClick={() => onSaveCurrentToPlaylist(folderFilter === 'All' ? 'Custom' : folderFilter)}
                title="Save the currently open Studio / Ticker / Side Slab cue into the Playlist"
              >
                ★ Save Current
              </button>
            </div>
          </div>

          {/* Search, Type & Folder Filters */}
          <div className="po-playlist-filters">
            <input
              type="search"
              className="po-input po-input-compact"
              placeholder="Search cues…"
              aria-label="Search saved cues"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            <div className="po-playlist-filter-row">
              <div className="mv-seg">
                {CUE_TYPES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={typeFilter === t.id}
                    className={typeFilter === t.id ? 'is-active' : ''}
                    onClick={() => setTypeFilter(t.id)}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <select
                className="po-input po-input-compact"
                aria-label="Filter by folder"
                value={folderFilter}
                onChange={(e) => setFolderFilter(e.target.value)}
              >
                <option value="All">All Folders</option>
                {CUE_FOLDERS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {packError && (
            <div className="po-slab-error" role="alert">
              {packError}
            </div>
          )}

          {/* Cue Cards */}
          <div className="po-playlist-list">
            {filteredCues.length === 0 ? (
              <p className="po-empty-hint">
                {savedCues.length === 0
                  ? 'Click "★ Save Current" (or Save Cue in Studio/Ticker/Slab) to build your pre-game rundown.'
                  : 'No saved cues match this filter.'}
              </p>
            ) : (
              filteredCues.map((cue, idx) => {
                const isUpNext = upNextCue?.id === cue.id;
                const badge =
                  cue.type === 'ticker'
                    ? 'TKR'
                    : cue.type === 'side_slab'
                      ? 'SLAB'
                      : getFormatMeta(cue.format).shortLabel;
                return (
                  <div
                    key={cue.id}
                    className={`po-saved-card ${isUpNext ? 'is-upnext' : ''}`}
                  >
                    <div className="po-saved-top">
                      <button
                        type="button"
                        className="po-cue-info"
                        onClick={() => {
                          onSetUpNextCue(cue.id);
                          onLoadSavedCue(cue);
                        }}
                        title="Click to load into PVW & queue as UP NEXT"
                      >
                        <span className="po-cue-name">
                          {isUpNext && <span className="po-next-dot">▶ </span>}
                          {cue.name}
                        </span>
                        <span className="po-cue-meta">
                          {cue.folder} · {badge}
                          {cue.type === 'lower_third' ? ` → ${cue.destination}` : ''}
                        </span>
                      </button>
                      <button
                        type="button"
                        className="po-take-btn is-in"
                        onClick={() => onFireSavedCue(cue)}
                        title="Fire cue live now"
                      >
                        ▶
                      </button>
                    </div>
                    <div className="po-saved-tools">
                      <button
                        type="button"
                        className="mv-mini-btn"
                        disabled={idx === 0}
                        onClick={() => onReorderSavedCue(cue.id, 'up')}
                        title="Move up"
                        aria-label="Move cue up"
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="mv-mini-btn"
                        disabled={idx === filteredCues.length - 1}
                        onClick={() => onReorderSavedCue(cue.id, 'down')}
                        title="Move down"
                        aria-label="Move cue down"
                      >
                        ↓
                      </button>
                      <button
                        type="button"
                        className="mv-mini-btn"
                        onClick={() => onLoadSavedCue(cue)}
                        title="Load into editor PVW"
                      >
                        ✎ PVW
                      </button>
                      <button
                        type="button"
                        className="mv-mini-btn"
                        onClick={() => onDuplicateSavedCue(cue.id)}
                        title="Duplicate cue"
                      >
                        ⧉
                      </button>
                      <button
                        type="button"
                        className="mv-mini-btn"
                        onClick={() => onDeleteSavedCue(cue.id)}
                        title="Delete cue"
                        aria-label={`Delete ${cue.name}`}
                      >
                        ✕
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Game Pack Export / Import Footer */}
          <div className="po-pack-io">
            <button
              type="button"
              className="po-btn po-btn-xs"
              onClick={onExportGamePack}
              title="Export Saved Cues, Slab Profiles & Quick Roster as a .json Game Pack"
            >
              ⬇ Export Pack
            </button>
            <label className="po-btn po-btn-xs po-slab-file-btn">
              <span>⬆ Import .json</span>
              <input type="file" accept=".json,application/json" onChange={handlePackFile} />
            </label>
          </div>
        </div>
      )}

      {/* RECENT FIRED HISTORY + RECALL LAST */}
      {railMode === 'history' && (
        <div className="po-rail-scroll">
          <div className="po-upnext-box">
            <div className="po-upnext-head">
              <span className="po-upnext-tag">RECENTLY FIRED</span>
              {firedHistory.length > 0 && (
                <button type="button" className="mv-mini-btn" onClick={onClearHistory}>
                  Clear
                </button>
              )}
            </div>
            <button
              type="button"
              className="po-btn po-btn-sm po-btn-primary po-btn-full"
              disabled={firedHistory.length === 0}
              onClick={() => firedHistory[0] && onRecallHistoryItem(firedHistory[0])}
            >
              ↺ Recall Last Graphic
            </button>
          </div>

          <div className="po-playlist-list">
            {firedHistory.length === 0 ? (
              <p className="po-empty-hint">
                Your last 10 fired Lower-Thirds, Wings, Tickers, and Side Slabs appear here for
                instant 1-click recall.
              </p>
            ) : (
              firedHistory.map((item) => (
                <div key={item.id} className="po-cue-row">
                  <div className="po-cue-info">
                    <span className="po-cue-name">{item.label}</span>
                    <span className="po-cue-meta">
                      {item.targetLabel} · {item.timeLabel}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="po-take-btn is-in"
                    onClick={() => onRecallHistoryItem(item)}
                    title="Put this graphic back on air"
                  >
                    ↺
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </aside>
  );
});

export default RundownRail;
