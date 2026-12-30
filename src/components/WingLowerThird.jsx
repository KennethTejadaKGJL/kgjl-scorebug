import React from 'react';
import { parseHexRgb, relativeLuminance } from '../utils/color';
import { extractWingFormatPayload, getWingHeaderMeta } from '../constants/lowerThirdFormats';

function isLightHex(hex) {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  return relativeLuminance(rgb) >= 0.45;
}

function resolveWingPalette(team, isRight = false) {
  const main = team?.colorMain || (isRight ? '#e9e9e9' : '#73110a');
  const secondary = team?.colorSecondary || (isRight ? '#0a285b' : '#ffecae');
  const quaternary = team?.colorQuaternary || (isRight ? '#0a285b' : '#efefef');

  const mainIsLight = isLightHex(main);
  const secondaryIsLight = isLightHex(secondary);

  const frameText =
    secondaryIsLight !== mainIsLight
      ? main
      : secondaryIsLight
        ? '#141820'
        : '#f4f6fa';

  const noteAccent = mainIsLight
    ? secondary.toLowerCase() === quaternary.toLowerCase()
      ? '#1d4ed8'
      : secondary
    : '#e8c45e';

  return {
    main,
    secondary,
    quaternary,
    mainIsLight,
    frameText,
    pillText: quaternary,
    primaryBoxBg: quaternary,
    primaryBoxText: main,
    noteAccent,
    surfaceTint: mainIsLight ? 'rgba(10, 18, 36, 0.08)' : 'rgba(0, 0, 0, 0.24)',
    surfaceBorder: mainIsLight ? 'rgba(10, 18, 36, 0.16)' : 'rgba(255, 255, 255, 0.18)',
  };
}

const WingSilhouetteSvg = React.memo(function WingSilhouetteSvg() {
  return (
    <svg
      className="lt-silhouette-svg"
      viewBox="0 0 180 220"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M90 22C71 22 58 36 58 59C58 66 59 72 61 78C57 80 56 87 59 94C61 98 64 100 66 100C70 111 75 119 77 125C77 132 73 137 64 141C42 150 22 162 15 186L9 220H171L165 186C158 162 138 150 116 141C107 137 103 132 103 125C105 119 110 111 114 100C116 100 119 98 121 94C124 87 123 80 119 78C121 72 122 66 122 59C122 36 109 22 90 22Z"
        fill="#484b4f"
      />
    </svg>
  );
});

const WingBracketDivider = React.memo(function WingBracketDivider({ color }) {
  return (
    <svg className="lt-wing-bracket" viewBox="0 0 18 112" fill="none" aria-hidden="true">
      <path
        d="M5 4V46L13 56L5 66V108"
        stroke={color}
        strokeWidth="4.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
});

function WingPosNameIdentity({ pos, num, firstName, lastName }) {
  return (
    <div className="lt-wing-identity">
      <div className="lt-pos-num lt-pos-num-compact">
        <span className="lt-pos">{pos || '—'}</span>
        <span className="lt-pos-divider" />
        <span className="lt-num">{num || '0'}</span>
      </div>
      <div className="lt-wing-name-stack">
        {firstName ? <span className="lt-wing-first">{firstName}</span> : null}
        <span className="lt-wing-last">{lastName || 'PLAYER'}</span>
      </div>
    </div>
  );
}

/**
 * Rising top header tab for both Away and Home integrated wings across all 6 formats.
 */
export const WingHeaderTab = React.memo(function WingHeaderTab({ side, lt, team }) {
  const isRight = side === 'right';
  const palette = resolveWingPalette(team, isRight);
  const meta = getWingHeaderMeta(lt, team);

  const maskClass = [
    'lt-tab-mask',
    isRight ? 'lt-tab-mask-right' : 'lt-tab-mask-left',
    meta.wideTab ? 'is-wide-tab' : '',
    !meta.showTab ? 'is-tab-hidden' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const tabClass = [
    'lt-header-tab',
    isRight ? 'lt-header-tab-right' : 'lt-header-tab-left',
    `is-variant-${meta.variant}`,
  ].join(' ');

  return (
    <div className={maskClass}>
      <div
        className={tabClass}
        style={{
          backgroundColor: palette.secondary,
          color: palette.frameText,
        }}
      >
        <span className="lt-player-name">{meta.leftText}</span>
        {meta.rightText ? <span className="lt-header-tag">{meta.rightText}</span> : null}
      </div>
    </div>
  );
});

/**
 * Integrated 1138x261 wing body renderer supporting all 6 broadcast lower-third formats
 * seamlessly inside the live scorebug wing pill.
 */
export const WingLowerThirdContent = React.memo(function WingLowerThirdContent({
  side,
  lt,
  team,
  leftTeam,
  rightTeam,
}) {
  const isRight = side === 'right';
  const format = lt?.format || 'player_card';
  const p = extractWingFormatPayload(lt);
  const palette = resolveWingPalette(team, isRight);

  const cssVars = {
    '--lt-text': palette.pillText,
    '--lt-pill-bg': palette.main,
    '--lt-tab-text': palette.frameText,
    '--lt-note-accent': palette.noteAccent,
    '--lt-surface-tint': palette.surfaceTint,
    '--lt-surface-border': palette.surfaceBorder,
  };

  /* FORMAT 1: Classic Integrated Player Stat Card (with rising portrait cutout) */
  if (format === 'player_card') {
    const stats = Array.isArray(p.stats) && p.stats.length > 0 ? p.stats.slice(0, 4) : [];
    const pos = (p.position || '').trim();
    const num = (p.playerNumber || '').trim();

    return (
      <div className="lt-inner-content" style={cssVars}>
        <div className="lt-pos-num">
          <span className="lt-pos">{pos || '—'}</span>
          <span className="lt-pos-divider" />
          <span className="lt-num">{num || '0'}</span>
        </div>

        <div className="lt-portrait-slot">
          {p.headshot ? (
            <img src={p.headshot} alt="" className="lt-headshot-img" />
          ) : (
            <WingSilhouetteSvg />
          )}
        </div>

        <div className="lt-stats-row">
          {stats.map((item, idx) => (
            <div key={idx} className={`lt-stat-col ${idx === 0 ? 'is-primary' : ''}`}>
              <span className="lt-stat-label">{item?.label || ''}</span>
              <span className="lt-stat-val">{item?.value || ''}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  /* FORMAT 2: Half / Quarter Splits (with sub-pixel aligned column headers in top tab band) */
  if (format === 'player_splits') {
    const colHeaders = Array.isArray(p.colHeaders)
      ? p.colHeaders.slice(0, 3)
      : ['PTS', '3-PT FG', 'AST'];
    const row1Vals = Array.isArray(p.row1Values) ? p.row1Values.slice(0, 3) : ['0', '0-0', '0'];
    const row2Vals = Array.isArray(p.row2Values) ? p.row2Values.slice(0, 3) : ['0', '0-0', '0'];
    const sponsorText = (p.sponsorText || '').trim();

    return (
      <div
        className={`lt-inner-content lt-wing-fmt-splits ${sponsorText ? 'has-sponsor' : ''}`}
        style={cssVars}
      >
        {/* Top Tab Column Headers rising in lock-step with lt-header-tab */}
        <div className="lt-splits-col-mask">
          <div className="lt-splits-col-bar" style={{ color: palette.frameText }}>
            <div className="lt-splits-col-heads">
              {colHeaders.map((hdr, idx) => (
                <span key={idx} className="lt-splits-col-head">
                  {hdr}
                </span>
              ))}
            </div>
            {sponsorText ? <div className="lt-splits-sponsor-spacer" /> : null}
          </div>
        </div>

        <div className="lt-wing-pill-body">
          <WingPosNameIdentity
            pos={p.position}
            num={p.playerNumber}
            firstName={p.firstName}
            lastName={p.lastName}
          />
          <WingBracketDivider color={palette.pillText} />
          <div className="lt-splits-table">
            <div className="lt-splits-row">
              <span className="lt-splits-row-label">{p.row1Label || '1ST HALF:'}</span>
              {row1Vals.map((v, idx) => (
                <span key={idx} className="lt-splits-row-val">
                  {v}
                </span>
              ))}
            </div>
            <div className="lt-splits-row">
              <span className="lt-splits-row-label">{p.row2Label || '2ND HALF:'}</span>
              {row2Vals.map((v, idx) => (
                <span key={idx} className="lt-splits-row-val">
                  {v}
                </span>
              ))}
            </div>
          </div>
          {sponsorText ? (
            <div className="lt-wing-sponsor-box">
              <span>{sponsorText}</span>
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  /* FORMAT 3: Player Fact / Bio Strip */
  if (format === 'player_note') {
    return (
      <div className="lt-inner-content lt-wing-fmt-note" style={cssVars}>
        <div className="lt-wing-pill-body">
          <WingPosNameIdentity
            pos={p.position}
            num={p.playerNumber}
            firstName={p.firstName}
            lastName={p.lastName}
          />
          <WingBracketDivider color={palette.pillText} />
          <div className="lt-wing-note-copy">
            <div className="lt-wing-note-line1">{p.line1 || ''}</div>
            <div className="lt-wing-note-line2">
              <span>{p.line2 || ''}</span>
              {p.line2Accent ? (
                <span className="lt-wing-note-accent"> {p.line2Accent}</span>
              ) : null}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* FORMAT 4: Compact Head-to-Head Star Matchup Duel */
  if (format === 'head_to_head') {
    const leftStats = Array.isArray(p.leftStats) ? p.leftStats.slice(0, 3) : [];
    const rightStats = Array.isArray(p.rightStats) ? p.rightStats.slice(0, 3) : [];
    const awayAccent = leftTeam?.colorMain || '#73110a';
    const homeAccent = rightTeam?.colorSecondary || rightTeam?.colorMain || '#0a285b';

    return (
      <div className="lt-inner-content lt-wing-fmt-h2h" style={cssVars}>
        <div className="lt-wing-pill-body lt-wing-h2h-body">
          <div className="lt-wing-h2h-side" style={{ '--h2h-accent': awayAccent }}>
            <div className="lt-wing-h2h-ident">
              <span className="lt-wing-h2h-meta">
                {p.leftPos || 'F'} #{p.leftNumber || '0'}
              </span>
              <span className="lt-wing-h2h-name">{p.leftName || 'AWAY PLAYER'}</span>
            </div>
            <div className="lt-wing-h2h-stats">
              {leftStats.map((st, idx) => (
                <div key={idx} className="lt-wing-h2h-stat">
                  <strong>{st?.value || '0'}</strong>
                  <span>{st?.label || ''}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="lt-wing-h2h-vs">VS</div>

          <div className="lt-wing-h2h-side is-right" style={{ '--h2h-accent': homeAccent }}>
            <div className="lt-wing-h2h-stats">
              {rightStats.map((st, idx) => (
                <div key={idx} className="lt-wing-h2h-stat">
                  <strong>{st?.value || '0'}</strong>
                  <span>{st?.label || ''}</span>
                </div>
              ))}
            </div>
            <div className="lt-wing-h2h-ident is-right">
              <span className="lt-wing-h2h-meta">
                {p.rightPos || 'G'} #{p.rightNumber || '0'}
              </span>
              <span className="lt-wing-h2h-name">{p.rightName || 'HOME PLAYER'}</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* FORMAT 5: Scoring Run / Momentum */
  if (format === 'scoring_run') {
    const splits = Array.isArray(p.splits) ? p.splits.slice(0, 3) : [];

    return (
      <div className="lt-inner-content lt-wing-fmt-run" style={cssVars}>
        <div className="lt-wing-pill-body">
          <div
            className="lt-wing-run-hero"
            style={{
              backgroundColor: palette.primaryBoxBg,
              color: palette.primaryBoxText,
            }}
          >
            <span className="lt-wing-run-score">{p.runScore || '12-0'}</span>
            <span className="lt-wing-run-tag">{p.runLabel || 'RUN'}</span>
          </div>
          <WingBracketDivider color={palette.pillText} />
          <div className="lt-wing-run-detail">
            <div className="lt-wing-run-headline">{p.headline || 'MOMENTUM SWING'}</div>
            <div className="lt-wing-run-splits">
              {splits.map((sp, idx) => (
                <span key={idx} className="lt-wing-run-chip">
                  <strong>{sp?.value || '—'}</strong> {sp?.label || ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  /* FORMAT 6: Coach / Sideline / Headline ID */
  const hasBadge = Boolean((p.badgeValue || '').trim() || (p.badgeLabel || '').trim());
  return (
    <div className="lt-inner-content lt-wing-fmt-coach" style={cssVars}>
      <div className="lt-wing-pill-body">
        <div className="lt-wing-coach-copy">
          <div className="lt-wing-coach-title">{p.title || 'HEADLINE'}</div>
          {p.subtitle ? <div className="lt-wing-coach-sub">{p.subtitle}</div> : null}
        </div>
        {hasBadge ? (
          <>
            <WingBracketDivider color={palette.pillText} />
            <div
              className="lt-wing-coach-badge"
              style={{
                backgroundColor: palette.primaryBoxBg,
                color: palette.primaryBoxText,
              }}
            >
              <span className="lt-wing-coach-badge-val">{p.badgeValue || ''}</span>
              <span className="lt-wing-coach-badge-lbl">{p.badgeLabel || ''}</span>
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
});

export default WingLowerThirdContent;
