import React from 'react';
import { parseHexRgb, relativeLuminance } from '../utils/color';
import { getFormatPayload } from '../constants/lowerThirdFormats';
import leftTeamLogoAsset from '../assets/left-team-logo.webp';
import rightTeamLogoAsset from '../assets/right-team-logo.webp';
import mainLogoAsset from '../assets/logo.webp';
import './StandaloneLowerThird.css';

function isLightHex(hex) {
  const rgb = parseHexRgb(hex);
  if (!rgb) return false;
  return relativeLuminance(rgb) >= 0.45;
}

function resolveThemeColors(theme, gameState) {
  if (theme === 'neutral') {
    return {
      isNeutral: true,
      abbr: 'LIVE',
      logo: gameState?.mainLogo || mainLogoAsset,
      frameBg: 'linear-gradient(180deg, #3c424f 0%, #1d2129 100%)',
      frameSolid: '#252a34',
      frameText: '#f2f5fa',
      pillBg: 'linear-gradient(180deg, #1b2029 0%, #101319 100%)',
      pillSolid: '#151922',
      pillText: '#f4f6fa',
      primaryBoxBg: '#f4f6fa',
      primaryBoxText: '#151922',
      logoBg: '#1c212b',
      dividerColor: '#e5be59',
      tabBg: '#2b313e',
      tabText: '#f2f5fa',
      tickerBg: '#252a34',
      tickerText: '#f0f3f8',
      tickerArrow: '#e5be59',
      noteAccent: '#f0cb69',
    };
  }

  const isRight = theme === 'home';
  const team = isRight ? gameState?.rightTeam : gameState?.leftTeam;
  const fallbackLogo = isRight ? rightTeamLogoAsset : leftTeamLogoAsset;

  const main = team?.colorMain || (isRight ? '#e9e9e9' : '#73110a');
  const secondary = team?.colorSecondary || (isRight ? '#0a285b' : '#ffecae');
  const tertiary = team?.colorTertiary || secondary;
  const quaternary = team?.colorQuaternary || (isRight ? '#0a285b' : '#efefef');

  const mainIsLight = isLightHex(main);
  const secondaryIsLight = isLightHex(secondary);

  // Frame text sits on colorSecondary: use colorMain if high contrast, else crisp dark/light
  const frameText =
    secondaryIsLight !== mainIsLight
      ? main
      : secondaryIsLight
        ? '#141820'
        : '#f4f6fa';

  // Ticker bar sits in colorSecondary with contrast-matched text and arrow
  const tickerText = secondaryIsLight ? main : '#f4f6fa';
  const tickerArrow = secondaryIsLight
    ? main
    : isLightHex(quaternary)
      ? '#f0cb69'
      : quaternary === secondary
        ? '#f0cb69'
        : quaternary;

  // Editorial callout accent inside player_note (gold on dark pills, secondary accent on light pills)
  const noteAccent = mainIsLight ? secondary : '#e8c45e';

  return {
    isNeutral: false,
    abbr: (team?.name || (isRight ? 'HOME' : 'AWAY')).slice(0, 6),
    logo: team?.logo || fallbackLogo,
    frameBg: secondary,
    frameSolid: secondary,
    frameText,
    pillBg: main,
    pillSolid: main,
    pillText: quaternary,
    primaryBoxBg: quaternary,
    primaryBoxText: main,
    logoBg: tertiary,
    dividerColor: quaternary,
    tabBg: secondary,
    tabText: frameText,
    tickerBg: secondary,
    tickerText,
    tickerArrow,
    noteAccent,
  };
}

const BracketDividerSvg = React.memo(function BracketDividerSvg({ color }) {
  return (
    <svg className="slt-bracket-divider" viewBox="0 0 18 112" fill="none" aria-hidden="true">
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

const SilhouetteSvg = React.memo(function SilhouetteSvg({ color = '#f4f6fa' }) {
  return (
    <svg className="slt-silhouette-svg" viewBox="0 0 180 210" fill="none" aria-hidden="true">
      <path
        d="M90 16C71 16 58 30 58 53C58 60 59 66 61 72C57 74 56 81 59 88C61 92 64 94 66 94C70 105 75 113 77 119C77 126 73 131 64 135C42 144 22 156 15 180L9 210H171L165 180C158 156 138 144 116 135C107 131 103 126 103 119C105 113 110 105 114 94C116 94 119 92 121 88C124 81 123 74 119 72C121 66 122 60 122 53C122 30 109 16 90 16Z"
        fill={color}
      />
    </svg>
  );
});

const NoteArrowSvg = React.memo(function NoteArrowSvg({ color }) {
  return (
    <svg className="slt-note-arrow" viewBox="0 0 42 24" fill="none" aria-hidden="true">
      <path
        d="M2 12H36M36 12L25 3M36 12L25 21"
        stroke={color}
        strokeWidth="4.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
});

function LeftStripAndLogo({ palette }) {
  return (
    <>
      <div className="slt-team-strip" style={{ color: palette.frameText }}>
        <span className="slt-team-abbr">{palette.abbr}</span>
      </div>
      <div
        className="slt-logo-ring"
        style={{
          backgroundColor: palette.logoBg,
          borderColor: palette.pillSolid,
        }}
      >
        <img src={palette.logo} alt="" className="slt-logo-img" />
      </div>
    </>
  );
}

function PosNumIdentity({ pos, num, firstName, lastName, textColor }) {
  return (
    <div className="slt-identity" style={{ color: textColor }}>
      <div className="slt-pos-num">
        <span className="slt-pos">{pos || '—'}</span>
        <span className="slt-pos-bar" style={{ backgroundColor: textColor }} />
        <span className="slt-num">{num || '0'}</span>
      </div>
      <div className="slt-name-stack">
        <span className="slt-first-name">{firstName || ''}</span>
        <span className="slt-last-name">{lastName || 'PLAYER NAME'}</span>
      </div>
    </div>
  );
}

/* Format 1 (Photo Top Row): Player Stat Card with Portrait + 4 Stats + Arrow Ticker Note */
function PlayerCardFormat({ payload, palette }) {
  const stats = Array.isArray(payload.stats) && payload.stats.length > 0 ? payload.stats.slice(0, 4) : [];
  const hasTicker = Boolean((payload.tickerNote || '').trim());

  return (
    <div className="slt-unit slt-fmt-player-card">
      <div className="slt-bar-shell" style={{ background: palette.frameBg }}>
        <LeftStripAndLogo palette={palette} />

        {/* Portrait rising cleanly above the top edge */}
        <div className="slt-portrait-pop">
          {payload.headshot ? (
            <img src={payload.headshot} alt="" className="slt-headshot-img" />
          ) : (
            <SilhouetteSvg color="#f3f5f8" />
          )}
        </div>

        <div className="slt-pill slt-pill-card" style={{ background: palette.pillBg }}>
          <div className="slt-portrait-spacer" />
          <PosNumIdentity
            pos={payload.position}
            num={payload.playerNumber}
            firstName={payload.firstName}
            lastName={payload.lastName}
            textColor={palette.pillText}
          />
          <BracketDividerSvg color={palette.dividerColor} />
          <div className="slt-card-stats">
            {stats.map((st, idx) => (
              <div
                key={idx}
                className={`slt-stat-col ${idx === 0 ? 'is-primary' : ''}`}
                style={
                  idx === 0
                    ? { backgroundColor: palette.primaryBoxBg, color: palette.primaryBoxText }
                    : { color: palette.pillText }
                }
              >
                <span className="slt-stat-label">{st?.label || ''}</span>
                <span className="slt-stat-val">{st?.value || ''}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {hasTicker && (
        <div
          className="slt-card-ticker"
          style={{ background: palette.tickerBg, color: palette.tickerText }}
        >
          <NoteArrowSvg color={palette.tickerArrow} />
          <span className="slt-card-ticker-text">{payload.tickerNote}</span>
        </div>
      )}
    </div>
  );
}

/* Format 2 (Photo Middle Row): 2-Row Half/Quarter Splits + Seamless Top Header Tab + Sponsor Box */
function PlayerSplitsFormat({ payload, palette }) {
  const colHeaders = Array.isArray(payload.colHeaders) ? payload.colHeaders.slice(0, 3) : ['PTS', '3-PT FG', 'AST'];
  const row1Vals = Array.isArray(payload.row1Values) ? payload.row1Values.slice(0, 3) : ['0', '0-0', '0'];
  const row2Vals = Array.isArray(payload.row2Values) ? payload.row2Values.slice(0, 3) : ['0', '0-0', '0'];
  const sponsorText = (payload.sponsorText || '').trim();

  return (
    <div className="slt-unit slt-fmt-splits">
      {/* Seamless Top Header Tab aligned with the 3 stat columns */}
      <div
        className="slt-splits-tab"
        style={{ background: palette.tabBg, color: palette.tabText }}
      >
        <span className="slt-splits-tag">{payload.headerTag || 'TONIGHT'}</span>
        <div className={`slt-splits-col-heads ${sponsorText ? 'has-sponsor' : ''}`}>
          {colHeaders.map((h, i) => (
            <span key={i} className="slt-splits-col-head">
              {h}
            </span>
          ))}
        </div>
      </div>

      <div className="slt-bar-shell slt-bar-compact" style={{ background: palette.frameBg }}>
        <LeftStripAndLogo palette={palette} />
        <div className="slt-pill slt-pill-splits" style={{ background: palette.pillBg }}>
          <PosNumIdentity
            pos={payload.position}
            num={payload.playerNumber}
            firstName={payload.firstName}
            lastName={payload.lastName}
            textColor={palette.pillText}
          />
          <BracketDividerSvg color={palette.dividerColor} />
          <div className="slt-splits-table" style={{ color: palette.pillText }}>
            <div className="slt-splits-row">
              <span className="slt-splits-row-label">{payload.row1Label || '1ST HALF:'}</span>
              {row1Vals.map((v, i) => (
                <span key={i} className="slt-splits-row-val">
                  {v}
                </span>
              ))}
            </div>
            <div className="slt-splits-row">
              <span className="slt-splits-row-label">{payload.row2Label || '2ND HALF:'}</span>
              {row2Vals.map((v, i) => (
                <span key={i} className="slt-splits-row-val">
                  {v}
                </span>
              ))}
            </div>
          </div>
          {sponsorText && (
            <div className="slt-sponsor-box">
              <span>{sponsorText}</span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* Format 3 (Photo Bottom Row): Sleek Compact Bio / Milestone / Fact Strip */
function PlayerNoteFormat({ payload, palette }) {
  return (
    <div className="slt-unit slt-fmt-note">
      <div className="slt-bar-shell slt-bar-compact" style={{ background: palette.frameBg }}>
        <LeftStripAndLogo palette={palette} />
        <div className="slt-pill slt-pill-note" style={{ background: palette.pillBg }}>
          <PosNumIdentity
            pos={payload.position}
            num={payload.playerNumber}
            firstName={payload.firstName}
            lastName={payload.lastName}
            textColor={palette.pillText}
          />
          <BracketDividerSvg color={palette.dividerColor} />
          <div className="slt-note-copy" style={{ color: palette.pillText }}>
            <div className="slt-note-line1">{payload.line1 || ''}</div>
            <div className="slt-note-line2">
              <span>{payload.line2 || ''}</span>
              {payload.line2Accent && (
                <span className="slt-note-accent" style={{ color: palette.noteAccent }}>
                  {' '}
                  {payload.line2Accent}
                </span>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Format 4 (Basketball Expansion): Head-to-Head Player Duel */
function HeadToHeadFormat({ payload, palette, gameState, theme }) {
  const leftPalette = theme === 'neutral' ? palette : resolveThemeColors('away', gameState);
  const rightPalette = theme === 'neutral' ? palette : resolveThemeColors('home', gameState);
  const leftStats = Array.isArray(payload.leftStats) ? payload.leftStats.slice(0, 3) : [];
  const rightStats = Array.isArray(payload.rightStats) ? payload.rightStats.slice(0, 3) : [];

  return (
    <div className="slt-unit slt-fmt-h2h">
      <div className="slt-h2h-tab">
        <span>{payload.headerTag || 'STAR MATCHUP · TONIGHT'}</span>
      </div>
      <div className="slt-h2h-bar">
        {/* Left Player Side */}
        <div className="slt-h2h-side slt-h2h-left" style={{ background: leftPalette.frameBg }}>
          <div className="slt-h2h-pill" style={{ background: leftPalette.pillBg, color: leftPalette.pillText }}>
            <div className="slt-h2h-logo-wrap" style={{ backgroundColor: leftPalette.logoBg }}>
              <img src={leftPalette.logo} alt="" className="slt-h2h-logo" />
            </div>
            <div className="slt-h2h-player">
              <div className="slt-h2h-meta">
                {payload.leftPos || 'F'} #{payload.leftNumber || '0'}
              </div>
              <div className="slt-h2h-name">{payload.leftName || 'AWAY PLAYER'}</div>
            </div>
            <div className="slt-h2h-stats">
              {leftStats.map((st, idx) => (
                <div key={idx} className="slt-h2h-stat">
                  <strong>{st?.value || '0'}</strong>
                  <span>{st?.label || ''}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="slt-h2h-vs">VS</div>

        {/* Right Player Side */}
        <div className="slt-h2h-side slt-h2h-right" style={{ background: rightPalette.frameBg }}>
          <div className="slt-h2h-pill is-right" style={{ background: rightPalette.pillBg, color: rightPalette.pillText }}>
            <div className="slt-h2h-stats">
              {rightStats.map((st, idx) => (
                <div key={idx} className="slt-h2h-stat">
                  <strong>{st?.value || '0'}</strong>
                  <span>{st?.label || ''}</span>
                </div>
              ))}
            </div>
            <div className="slt-h2h-player is-right">
              <div className="slt-h2h-meta">
                {payload.rightPos || 'G'} #{payload.rightNumber || '0'}
              </div>
              <div className="slt-h2h-name">{payload.rightName || 'HOME PLAYER'}</div>
            </div>
            <div className="slt-h2h-logo-wrap" style={{ backgroundColor: rightPalette.logoBg }}>
              <img src={rightPalette.logo} alt="" className="slt-h2h-logo" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Format 5 (Basketball Expansion): Live Scoring Run / Momentum Bar */
function ScoringRunFormat({ payload, palette }) {
  const splits = Array.isArray(payload.splits) ? payload.splits.slice(0, 3) : [];

  return (
    <div className="slt-unit slt-fmt-run">
      <div className="slt-top-pill-tab" style={{ background: palette.tabBg, color: palette.tabText }}>
        <span>{payload.headerTag || 'SCORING RUN'}</span>
        {payload.spanTag && <span className="slt-top-pill-sub">{payload.spanTag}</span>}
      </div>
      <div className="slt-bar-shell slt-bar-compact" style={{ background: palette.frameBg }}>
        <LeftStripAndLogo palette={palette} />
        <div className="slt-pill slt-pill-run" style={{ background: palette.pillBg }}>
          <div
            className="slt-run-hero"
            style={{ backgroundColor: palette.primaryBoxBg, color: palette.primaryBoxText }}
          >
            <span className="slt-run-score">{payload.runScore || '12-0'}</span>
            <span className="slt-run-tag">{payload.runLabel || 'RUN'}</span>
          </div>
          <BracketDividerSvg color={palette.dividerColor} />
          <div className="slt-run-detail" style={{ color: palette.pillText }}>
            <div className="slt-run-headline">{payload.headline || 'MOMENTUM SWING'}</div>
            <div className="slt-run-splits">
              {splits.map((sp, i) => (
                <span key={i} className="slt-run-chip">
                  <strong>{sp?.value || '—'}</strong> {sp?.label || ''}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* Format 6 (Basketball Expansion): Coach / Sideline Interview / Injury / Promo ID */
function CoachOfficialFormat({ payload, palette }) {
  const hasBadge = Boolean((payload.badgeValue || '').trim() || (payload.badgeLabel || '').trim());

  return (
    <div className="slt-unit slt-fmt-coach">
      <div className="slt-top-pill-tab" style={{ background: palette.tabBg, color: palette.tabText }}>
        <span>{payload.categoryTag || 'HEAD COACH'}</span>
      </div>
      <div className="slt-bar-shell slt-bar-compact" style={{ background: palette.frameBg }}>
        <LeftStripAndLogo palette={palette} />
        <div className="slt-pill slt-pill-coach" style={{ background: palette.pillBg, color: palette.pillText }}>
          <div className="slt-coach-copy">
            <div className="slt-coach-title">{payload.title || 'COACH NAME'}</div>
            <div className="slt-coach-sub">{payload.subtitle || ''}</div>
          </div>
          {hasBadge && (
            <>
              <BracketDividerSvg color={palette.dividerColor} />
              <div
                className="slt-coach-badge"
                style={{ backgroundColor: palette.primaryBoxBg, color: palette.primaryBoxText }}
              >
                <span className="slt-coach-badge-val">{payload.badgeValue || ''}</span>
                <span className="slt-coach-badge-lbl">{payload.badgeLabel || ''}</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * Pure presentational card renderer (used both on /MainOverlay 4K canvas
 * and inside the Broadcast Playout Desk PVW preview strip).
 */
export const StandaloneLowerThirdCard = React.memo(function StandaloneLowerThirdCard({
  gameState,
  config,
}) {
  const format = config?.format || 'player_card';
  const theme = config?.theme || 'away';
  const payload = getFormatPayload(format, config?.payload);
  const palette = resolveThemeColors(theme, gameState);

  switch (format) {
    case 'player_splits':
      return <PlayerSplitsFormat payload={payload} palette={palette} />;
    case 'player_note':
      return <PlayerNoteFormat payload={payload} palette={palette} />;
    case 'head_to_head':
      return (
        <HeadToHeadFormat
          payload={payload}
          palette={palette}
          gameState={gameState}
          theme={theme}
        />
      );
    case 'scoring_run':
      return <ScoringRunFormat payload={payload} palette={palette} />;
    case 'coach_official':
      return <CoachOfficialFormat payload={payload} palette={palette} />;
    case 'player_card':
    default:
      return <PlayerCardFormat payload={payload} palette={palette} />;
  }
});

/**
 * Animated 4K overlay positioning layer mounted inside KGJLScoreBug.
 */
export const StandaloneLowerThirdLayer = React.memo(function StandaloneLowerThirdLayer({
  gameState,
  config,
  scorebugShownUnderneath = false,
}) {
  const visible = Boolean(config?.visible);
  const position = config?.position || 'center';
  const isStackedAboveBug = Boolean(scorebugShownUnderneath);

  const stageClass = [
    'slt-overlay-stage',
    `is-pos-${position}`,
    visible ? 'is-visible' : '',
    isStackedAboveBug ? 'is-stacked-above' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={stageClass} aria-hidden={!visible}>
      <div className="slt-overlay-motion">
        <StandaloneLowerThirdCard gameState={gameState} config={config} />
      </div>
    </div>
  );
});

export default StandaloneLowerThirdLayer;
