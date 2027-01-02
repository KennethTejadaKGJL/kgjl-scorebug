import React, { useEffect, useMemo, useState } from 'react';
import { formatGameClock, getPeriodDisplayState } from '../utils/clock';
import { getSideSlabTeamPalette } from '../utils/color';
import leftTeamLogoAsset from '../assets/left-team-logo.webp';
import rightTeamLogoAsset from '../assets/right-team-logo.webp';
import mainLogoAsset from '../assets/logo.webp';
import './SideSlab.css';

const SLAB_EXIT_MS = 520;

function formatOrdinalParts(label) {
  const upper = String(label || '').trim().toUpperCase();
  const match = upper.match(/^(\d+)(ST|ND|RD|TH)$/);
  if (!match) return { main: upper, sup: '' };
  return { main: match[1], sup: match[2] };
}

function getTitleFontSize(text, baseSize) {
  const len = String(text || '').trim().length;
  if (len <= 10) return baseSize;
  if (len <= 14) return Math.round(baseSize * 0.84);
  if (len <= 18) return Math.round(baseSize * 0.72);
  return Math.round(baseSize * 0.6);
}

function formatVerticalCode(name) {
  const clean = String(name || '')
    .trim()
    .toUpperCase();
  if (!clean) return 'TM';
  if (clean.length <= 4) return clean;
  // Build compact broadcast abbreviation from initials or leading 3-4 letters
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    const initials = words.map((w) => w[0]).join('').slice(0, 4);
    if (initials.length >= 2) return initials;
  }
  return clean.slice(0, 4);
}

const SideSlabTeamRow = React.memo(function SideSlabTeamRow({
  team,
  fallbackLogo,
  rowClass,
}) {
  const palette = useMemo(() => getSideSlabTeamPalette(team), [team]);
  const code = formatVerticalCode(team?.name);
  const logoSrc = team?.logo || fallbackLogo;
  const scoreVal = team?.score ?? 0;
  const scoreDigits = String(scoreVal).length;

  return (
    <div className={`ss-team-row ${rowClass}`}>
      <div
        className="ss-team-badge"
        style={{
          '--ss-badge-bg': palette.badgeBg,
          '--ss-badge-bg-end': palette.badgeBgEnd,
          '--ss-abbr-ink': palette.abbrInk,
        }}
      >
        <div className="ss-team-abbr-col">
          <span
            className={`ss-team-abbr ${code.length >= 4 ? 'is-compact' : ''}`}
          >
            {code}
          </span>
        </div>
        <div className="ss-team-logo-col">
          <div className="ss-team-logo-plate">
            <img src={logoSrc} alt="" className="ss-team-logo" />
          </div>
        </div>
      </div>

      <div
        className={`ss-team-score ${scoreDigits >= 3 ? 'is-triple' : ''}`}
        style={{ color: palette.scoreInk }}
      >
        {scoreVal}
      </div>
    </div>
  );
});

/**
 * Pure visual Broadcast Side Slab card (632px wide glass slab + protruding brushed-silver
 * score plaque) shared by the 4K Overlay layer and the Broadcast Panel WYSIWYG preview.
 */
export const SideSlabCard = React.memo(function SideSlabCard({
  gameState,
  config,
  phase = 'in',
  isRight = false,
}) {
  const titleLine1 = config?.titleLine1 ?? 'GAME NIGHT';
  const titleLine2 = config?.titleLine2 ?? 'LIVE';
  const titleImage = config?.titleImage || null;
  const showLeagueLogo = config?.showLeagueLogo !== false;
  const presenterLabel = config?.presenterLabel ?? 'presented by';
  const sponsorText = (config?.sponsorText || '').trim();
  const sponsorImage = config?.sponsorImage || null;
  const glassOpacity = Math.max(0.45, Math.min(0.95, Number(config?.glassOpacity ?? 0.78)));

  const hasSponsor = Boolean(sponsorImage || sponsorText);
  const leagueLogoSrc = gameState?.mainLogo || mainLogoAsset;
  const periodInfo = getPeriodDisplayState(gameState || {});
  const isFinal = Boolean(gameState?.isFinal);
  const isEndOfPeriod = Boolean(gameState?.isEndOfPeriod);
  const showLiveClock = !isFinal && !isEndOfPeriod;
  const periodLabel = isFinal
    ? periodInfo.finalStr
    : isEndOfPeriod
      ? periodInfo.endOfPeriodStr
      : periodInfo.hidePeriod
        ? ''
        : periodInfo.currentPeriodStr;
  const clockText = formatGameClock(gameState?.gameTimeMs ?? 600000);
  const periodParts = formatOrdinalParts(periodLabel);

  const line1Size = getTitleFontSize(titleLine1, 98);
  const line2Size = getTitleFontSize(titleLine2, 98);

  return (
    <div
      className={`ss-slab ${phase === 'in' ? 'is-in' : 'is-out'} ${isRight ? 'is-right' : 'is-left'}`}
      style={{ '--ss-glass-alpha': glassOpacity }}
    >
      {/* Semi-transparent frosted glass container clipped independently so score plaque overhangs */}
      <div className="ss-glass-bg" aria-hidden="true">
        <div className="ss-glass-sheen" />
        <div className="ss-glass-sweep" />
      </div>

      {/* Upper Event / Title / Sponsor Header */}
      <div className="ss-header">
        {showLeagueLogo && (
          <div className="ss-league-wrap">
            <img src={leagueLogoSrc} alt="" className="ss-league-logo" />
          </div>
        )}

        {titleImage ? (
          <div className="ss-title-art-wrap">
            <img src={titleImage} alt="Broadcast event title" className="ss-title-art" />
          </div>
        ) : (
          <div className="ss-title-stack">
            {titleLine1.trim() && (
              <div className="ss-title-line-clip">
                <div className="ss-title-line ss-title-line-1" style={{ fontSize: `${line1Size}px` }}>
                  {titleLine1}
                </div>
              </div>
            )}
            {titleLine2.trim() && (
              <div className="ss-title-line-clip">
                <div className="ss-title-line ss-title-line-2" style={{ fontSize: `${line2Size}px` }}>
                  {titleLine2}
                </div>
              </div>
            )}
          </div>
        )}

        {hasSponsor && (
          <div className="ss-presenter">
            {presenterLabel.trim() && (
              <span className="ss-presenter-label">{presenterLabel}</span>
            )}
            {sponsorImage ? (
              <img src={sponsorImage} alt="Sponsor" className="ss-sponsor-img" />
            ) : (
              <span className="ss-sponsor-text">{sponsorText}</span>
            )}
          </div>
        )}
      </div>

      {/* Protruding Brushed-Silver Metallic Score Plaque */}
      <div className="ss-score-plaque">
        <SideSlabTeamRow
          team={gameState?.leftTeam}
          fallbackLogo={leftTeamLogoAsset}
          rowClass="is-away"
        />
        <SideSlabTeamRow
          team={gameState?.rightTeam}
          fallbackLogo={rightTeamLogoAsset}
          rowClass="is-home"
        />
      </div>

      {/* Bottom Period & Live Clock Footer */}
      <div className="ss-footer">
        <div className="ss-footer-track">
          {periodParts.main && (
            <span className="ss-footer-period">
              {periodParts.main}
              {periodParts.sup && <sup className="ss-footer-ord">{periodParts.sup}</sup>}
            </span>
          )}
          {showLiveClock && <span className="ss-footer-clock">{clockText}</span>}
        </div>
      </div>
    </div>
  );
});

/**
 * 4K Overlay Layer with full multi-stage IN / OUT lifecycle management.
 * Keeps the graphic mounted during its exit animation so it slides cleanly off-frame.
 */
export const SideSlabLayer = React.memo(function SideSlabLayer({
  gameState,
  config,
  visible = false,
}) {
  const [renderState, setRenderState] = useState({
    mounted: Boolean(visible),
    phase: visible ? 'in' : 'out',
    lastVisible: Boolean(visible),
  });

  if (Boolean(visible) !== renderState.lastVisible) {
    if (visible) {
      setRenderState({
        mounted: true,
        phase: 'entering',
        lastVisible: true,
      });
    } else {
      setRenderState((prev) => ({
        mounted: prev.mounted,
        phase: 'out',
        lastVisible: false,
      }));
    }
  }

  useEffect(() => {
    if (renderState.phase === 'entering') {
      const raf1 = window.requestAnimationFrame(() => {
        setRenderState((prev) =>
          prev.phase === 'entering' ? { ...prev, phase: 'in' } : prev,
        );
      });
      return () => window.cancelAnimationFrame(raf1);
    }

    if (renderState.phase === 'out' && renderState.mounted) {
      const timer = window.setTimeout(() => {
        setRenderState((prev) =>
          prev.phase === 'out' ? { ...prev, mounted: false } : prev,
        );
      }, SLAB_EXIT_MS);
      return () => window.clearTimeout(timer);
    }

    return undefined;
  }, [renderState.phase, renderState.mounted]);

  if (!renderState.mounted) return null;

  const isRight = config?.position === 'right';
  const effectivePhase = renderState.phase === 'in' ? 'in' : 'out';

  return (
    <div className="ss-layer" aria-hidden={effectivePhase !== 'in'}>
      <div className={`ss-anchor ${isRight ? 'is-right' : 'is-left'}`}>
        <SideSlabCard
          gameState={gameState}
          config={config}
          phase={effectivePhase}
          isRight={isRight}
        />
      </div>
    </div>
  );
});

export default SideSlabLayer;
