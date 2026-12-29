import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './Scoreboard.css';
import { formatGameClock, formatShotClock, getPeriodDisplayState } from './utils/clock';
import { useScorebugSync } from './hooks/useScorebugSync';
import leftTeamLogoAsset from './assets/left-team-logo.webp';
import rightTeamLogoAsset from './assets/right-team-logo.webp';

const getDigitOnlyPeriod = (periodStr) => {
  const match = String(periodStr || '').match(/\d+/);
  return match ? match[0] : String(periodStr || '').replace(/[^0-9]/g, '');
};

const areTvTeamsEqual = (a, b) =>
  a === b ||
  (Boolean(a && b) &&
    a.name === b.name &&
    a.score === b.score &&
    a.fouls === b.fouls &&
    a.timeouts === b.timeouts &&
    a.possession === b.possession &&
    a.colorMain === b.colorMain &&
    a.colorSecondary === b.colorSecondary &&
    a.logo === b.logo);

const hasTvScoreboardVisualChange = (prev, next) => {
  if (prev === next) return false;
  if (!prev || !next) return true;
  if (
    prev.period !== next.period ||
    prev.periodFormat !== next.periodFormat ||
    prev.isEndOfPeriod !== next.isEndOfPeriod ||
    prev.isFinal !== next.isFinal ||
    prev.showPossessionArrows !== next.showPossessionArrows ||
    prev.bonusFoulThreshold !== next.bonusFoulThreshold ||
    prev.showTvSponsors !== next.showTvSponsors ||
    prev.tvSponsorLeft !== next.tvSponsorLeft ||
    prev.tvSponsorRight !== next.tvSponsorRight ||
    (prev.gameTimeMs === 0) !== (next.gameTimeMs === 0) ||
    (prev.shotClockMs < 0) !== (next.shotClockMs < 0) ||
    !areTvTeamsEqual(prev.leftTeam, next.leftTeam) ||
    !areTvTeamsEqual(prev.rightTeam, next.rightTeam)
  ) {
    return true;
  }
  return (
    formatGameClock(prev.gameTimeMs) !== formatGameClock(next.gameTimeMs) ||
    formatShotClock(prev.shotClockMs, prev.shotClockTenthsMode) !==
      formatShotClock(next.shotClockMs, next.shotClockTenthsMode)
  );
};

export default function Scoreboard() {
  const { gameState } = useScorebugSync({
    role: 'TV Scoreboard',
    shouldCommitState: hasTvScoreboardVisualChange,
  });
  const viewportRef = useRef(null);
  const [scale, setScale] = useState(1);

  useEffect(() => {
    document.body.classList.add('scoreboard-mode');
    return () => {
      document.body.classList.remove('scoreboard-mode');
    };
  }, []);

  useLayoutEffect(() => {
    const el = viewportRef.current;
    if (!el) return undefined;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const next = Math.min(rect.width / 1920, rect.height / 1080);
        setScale((prev) => (Math.abs(prev - next) > 0.001 ? next : prev));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const { isOvertime, finalStr, shortEndOfPeriodStr, hidePeriod } = getPeriodDisplayState(gameState);
  const periodDigit = isOvertime
    ? gameState.period?.toUpperCase() || 'OT'
    : hidePeriod
      ? '—'
      : getDigitOnlyPeriod(gameState.period) || '1';

  const leftLogoSrc = gameState.leftTeam.logo || leftTeamLogoAsset;
  const rightLogoSrc = gameState.rightTeam.logo || rightTeamLogoAsset;

  const bonusThreshold = Math.max(1, gameState.bonusFoulThreshold ?? 4);
  const leftInBonus = (gameState.rightTeam.fouls ?? 0) >= bonusThreshold;
  const rightInBonus = (gameState.leftTeam.fouls ?? 0) >= bonusThreshold;

  const showSponsors = gameState.showTvSponsors !== false;
  const leftSponsor = (gameState.tvSponsorLeft ?? 'YOUR AD HERE').trim();
  const rightSponsor = (gameState.tvSponsorRight ?? 'YOUR AD HERE').trim();

  const isShotClockHidden =
    gameState.shotClockMs < 0 || gameState.isEndOfPeriod || gameState.isFinal;

  return (
    <div ref={viewportRef} className="scoreboard-viewport">
      <div className="sb-container" style={{ transform: `scale(${scale})` }}>
        {/* Header */}
        <div className="sb-header">
          {showSponsors && leftSponsor ? (
            <div className="sb-ad-box">{leftSponsor}</div>
          ) : (
            <div className="sb-ad-spacer" />
          )}

          <div className="sb-title">
            {gameState.gameTitle || gameState.banner || 'KGJL SCOREBUG TV'}
          </div>

          {showSponsors && rightSponsor ? (
            <div className="sb-ad-box">{rightSponsor}</div>
          ) : (
            <div className="sb-ad-spacer" />
          )}
        </div>

        {/* Main Section */}
        <div className="sb-main">
          {/* Left Team (Away) */}
          <div className="sb-team">
            <div className="sb-logo-container">
              <img src={leftLogoSrc} alt="Away Logo" className="sb-logo" />
            </div>
            <div className="sb-team-name">{gameState.leftTeam.name}</div>
            <div className="sb-score-row">
              <div className="sb-score">{gameState.leftTeam.score}</div>
              <div
                className={`sb-poss sb-poss-left ${gameState.leftTeam.possession ? 'active' : ''}`}
              >
                ◀
              </div>
            </div>
          </div>

          {/* Center Clocks */}
          <div className="sb-center">
            <div className="sb-game-clock">
              {gameState.isFinal ? (
                <div className="sb-status-clock">{finalStr}</div>
              ) : gameState.isEndOfPeriod ? (
                <div className="sb-status-clock">{shortEndOfPeriodStr}</div>
              ) : (
                formatGameClock(gameState.gameTimeMs)
              )}
            </div>

            <div className="sb-url">www.kgjldesign.com</div>

            <div className="sb-center-bottom">
              <div className="sb-clock-box">
                <div className="sb-label">SHOT</div>
                <div
                  className="sb-clock-val sb-red"
                  style={{ opacity: isShotClockHidden ? 0 : 1 }}
                >
                  {formatShotClock(gameState.shotClockMs, gameState.shotClockTenthsMode)}
                </div>
              </div>
              <div className="sb-clock-box">
                <div className="sb-label">PERIOD</div>
                <div className="sb-clock-val sb-green">{periodDigit}</div>
              </div>
            </div>
          </div>

          {/* Right Team (Home) */}
          <div className="sb-team">
            <div className="sb-logo-container">
              <img src={rightLogoSrc} alt="Home Logo" className="sb-logo" />
            </div>
            <div className="sb-team-name">{gameState.rightTeam.name}</div>
            <div className="sb-score-row sb-score-row-reverse">
              <div className="sb-score">{gameState.rightTeam.score}</div>
              <div
                className={`sb-poss sb-poss-right ${gameState.rightTeam.possession ? 'active' : ''}`}
              >
                ▶
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="sb-footer">
          <div className="sb-stats-group">
            <div className="sb-stat-box">
              <div className="sb-label">FOULS</div>
              <div className="sb-stat-val sb-green">{gameState.leftTeam.fouls ?? 0}</div>
              <div className={`sb-bonus-led ${leftInBonus ? 'active' : ''}`}>BONUS</div>
            </div>
            <div className="sb-stat-box">
              <div className="sb-label">T.O.L.</div>
              <div className="sb-stat-val sb-green">
                {Math.max(0, gameState.leftTeam.timeouts ?? 0)}
              </div>
            </div>
          </div>

          <div className="sb-footer-center" />

          <div className="sb-stats-group sb-stats-group-right">
            <div className="sb-stat-box">
              <div className="sb-label">T.O.L.</div>
              <div className="sb-stat-val sb-green">
                {Math.max(0, gameState.rightTeam.timeouts ?? 0)}
              </div>
            </div>
            <div className="sb-stat-box">
              <div className="sb-label">FOULS</div>
              <div className="sb-stat-val sb-green">{gameState.rightTeam.fouls ?? 0}</div>
              <div className={`sb-bonus-led ${rightInBonus ? 'active' : ''}`}>BONUS</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
