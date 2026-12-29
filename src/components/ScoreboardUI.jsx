import React, { useState, useEffect } from 'react';
import '../Overlay.css';
import { formatGameClock, formatShotClock, getPeriodDisplayState } from '../utils/clock';
import { areScoreboardDisplayEqual } from '../utils/displayCompare';
import leftTeamLogoAsset from '../assets/left-team-logo.webp';
import rightTeamLogoAsset from '../assets/right-team-logo.webp';
import mainLogoAsset from '../assets/logo.webp';

const AnimatedScore = React.memo(function AnimatedScore({ score, className, color }) {
  const [animState, setAnimState] = useState({
    prevScore: score,
    oldScore: null,
    isDecreasing: false,
    animKey: 0,
  });

  if (score !== animState.prevScore) {
    const diff = Math.abs(score - animState.prevScore);
    if (diff > 3) {
      setAnimState({
        prevScore: score,
        oldScore: null,
        isDecreasing: false,
        animKey: animState.animKey,
      });
    } else {
      setAnimState({
        prevScore: score,
        oldScore: animState.prevScore,
        isDecreasing: score < animState.prevScore,
        animKey: animState.animKey + 1,
      });
    }
  }

  useEffect(() => {
    if (animState.oldScore === null) return undefined;
    const timer = setTimeout(() => {
      setAnimState((prev) => (prev.oldScore !== null ? { ...prev, oldScore: null } : prev));
    }, 400);
    return () => clearTimeout(timer);
  }, [animState.animKey, animState.oldScore]);

  const oldClass = animState.isDecreasing ? 'score-whole-old-down' : 'score-whole-old-up';
  const newClass = animState.isDecreasing ? 'score-whole-new-down' : 'score-whole-new-up';

  return (
    <div className={`score-whole-container ${className}`} style={{ color }}>
      {animState.oldScore !== null ? (
        <div className="score-animate-wrapper" key={animState.animKey}>
          <span className={oldClass}>{animState.oldScore}</span>
          <span className={newClass}>{score}</span>
        </div>
      ) : (
        <span className="score-whole-idle">{score}</span>
      )}
    </div>
  );
});

let _measureCtx = null;
let _fontsLoaded = false;
const _stretchCache = new Map();

function measureTeamNameStretch(name) {
  if (!name) return 100;
  if (_fontsLoaded && _stretchCache.has(name)) {
    return _stretchCache.get(name);
  }
  if (typeof document === 'undefined') return 100;

  if (!_measureCtx) {
    const canvas = document.createElement('canvas');
    _measureCtx = canvas.getContext('2d');
  }

  let measured = 0;
  if (_measureCtx) {
    _measureCtx.font = "842 70px 'Google Sans Flex Variable', system-ui, sans-serif";
    measured = _measureCtx.measureText(name).width;
  }

  const maxWidth = 120; // 152px container minus padding
  const nextStretch =
    measured > maxWidth ? Math.max(25, Math.round((maxWidth / measured) * 100)) : 100;

  if (_fontsLoaded) {
    if (_stretchCache.size > 200) _stretchCache.clear();
    _stretchCache.set(name, nextStretch);
  }
  return nextStretch;
}

const FittedTeamName = React.memo(function FittedTeamName({ name = '', className, color }) {
  const [stretch, setStretch] = useState(() => measureTeamNameStretch(name));

  useEffect(() => {
    let cancelled = false;

    const update = () => {
      if (cancelled) return;
      const next = measureTeamNameStretch(name);
      setStretch((prev) => (prev === next ? prev : next));
    };

    update();

    if (!_fontsLoaded && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        _fontsLoaded = true;
        _stretchCache.clear();
        update();
      });
    }

    return () => {
      cancelled = true;
    };
  }, [name]);

  const weight = name.length > 4 ? Math.max(500, 842 - (name.length - 4) * 160) : 842;

  return (
    <div className={className} style={{ fontStretch: `${stretch}%`, fontWeight: weight, color }}>
      {name}
    </div>
  );
});

const FormattedPeriod = React.memo(function FormattedPeriod({ period }) {
  if (!period) return null;
  const str = String(period).toUpperCase();
  const match = str.match(/^(\d+)(ST|ND|RD|TH)$/);
  if (match) {
    return (
      <>
        {match[1]}
        <sup style={{ fontSize: '0.6em', top: '-0.3em', position: 'relative' }}>{match[2]}</sup>
      </>
    );
  }
  return <>{str}</>;
});

const TimeoutsIndicator = React.memo(function TimeoutsIndicator({
  timeouts,
  maxTimeouts = 3,
  className,
  color,
}) {
  const current = Math.max(0, timeouts ?? 0);
  const slotCount = Math.max(3, maxTimeouts || 3, current);
  const [blinkState, setBlinkState] = useState({
    prevCount: current,
    blinkingSlots: [],
    blinkKey: 0,
  });

  if (current !== blinkState.prevCount) {
    if (current < blinkState.prevCount) {
      const nextBlinking = [];
      for (let i = current + 1; i <= blinkState.prevCount; i++) {
        nextBlinking.push(i);
      }
      setBlinkState({
        prevCount: current,
        blinkingSlots: nextBlinking,
        blinkKey: blinkState.blinkKey + 1,
      });
    } else {
      setBlinkState({
        prevCount: current,
        blinkingSlots: [],
        blinkKey: blinkState.blinkKey,
      });
    }
  }

  useEffect(() => {
    if (blinkState.blinkingSlots.length === 0) return undefined;
    const timer = setTimeout(() => {
      setBlinkState((prev) =>
        prev.blinkingSlots.length > 0 ? { ...prev, blinkingSlots: [] } : prev,
      );
    }, 4000);
    return () => clearTimeout(timer);
  }, [blinkState.blinkKey, blinkState.blinkingSlots.length]);

  const slots = [];
  for (let i = 1; i <= slotCount; i++) {
    slots.push(i);
  }

  return (
    <div className={className}>
      {slots.map((i) => {
        const isActive = i <= current;
        const isBlinking = blinkState.blinkingSlots.includes(i);
        return (
          <div
            key={isBlinking ? `${i}-blink-${blinkState.blinkKey}` : `${i}`}
            className={`timeout-slot ${isBlinking ? 'timeout-slot-blink' : ''}`}
            style={{
              backgroundColor: color,
              opacity: isBlinking ? undefined : isActive ? 1 : 0.2,
              transition: isBlinking ? 'none' : 'opacity 0.3s ease',
            }}
          />
        );
      })}
    </div>
  );
});

const FadingLabel = React.memo(function FadingLabel({ label, className }) {
  const [fadeState, setFadeState] = useState({
    targetLabel: label,
    displayLabel: label,
    nextLabel: null,
    status: 'idle', // 'idle' | 'fading-out' | 'fading-in'
  });

  if (label !== fadeState.targetLabel) {
    if (!fadeState.displayLabel) {
      setFadeState({
        targetLabel: label,
        displayLabel: label,
        nextLabel: null,
        status: label ? 'fading-in' : 'idle',
      });
    } else {
      setFadeState({
        targetLabel: label,
        displayLabel: fadeState.displayLabel,
        nextLabel: label,
        status: 'fading-out',
      });
    }
  }

  const handleAnimationEnd = (e) => {
    if (e.animationName === 'foulFadeOut') {
      setFadeState((prev) => ({
        ...prev,
        displayLabel: prev.nextLabel,
        nextLabel: null,
        status: prev.nextLabel ? 'fading-in' : 'idle',
      }));
    } else if (e.animationName === 'foulFadeIn') {
      setFadeState((prev) => ({ ...prev, status: 'idle' }));
    }
  };

  if (!fadeState.displayLabel && fadeState.status === 'idle') return null;

  const animationClass =
    fadeState.status === 'fading-out'
      ? 'foul-fade-out'
      : fadeState.status === 'fading-in'
        ? 'foul-fade-in'
        : '';

  return (
    <span className={`${className} ${animationClass}`} onAnimationEnd={handleAnimationEnd}>
      {fadeState.displayLabel}
    </span>
  );
});

const FoulIndicator = React.memo(function FoulIndicator({
  ownFouls,
  opponentFouls,
  bonusThreshold = 4,
  className,
}) {
  const fouls = ownFouls ?? 0;
  const oppFouls = opponentFouls ?? 0;
  const threshold = Math.max(1, bonusThreshold ?? 4);
  const inBonus = oppFouls >= threshold;
  const ownAtThreshold = fouls >= threshold;

  let label = null;
  // Show if either team has fouls or is in bonus, but hide if this team reached
  // the bonus threshold and is NOT in bonus (opponent displays the BONUS state).
  const shouldShow = (fouls > 0 || oppFouls > 0 || inBonus) && !(ownAtThreshold && !inBonus);

  if (shouldShow) {
    if (ownAtThreshold && inBonus) {
      label = 'BONUS';
    } else if (inBonus) {
      label = `FOULS  ${fouls}   |   BONUS`;
    } else {
      label = `FOULS  ${fouls}`;
    }
  }

  return (
    <div className={className}>
      <FadingLabel label={label} className="foul-indicator-text" />
    </div>
  );
});

const PossessionArrow = React.memo(function PossessionArrow({ direction, color }) {
  return (
    <svg
      width="22"
      height="26"
      viewBox="0 0 22 26"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      {direction === 'left' ? (
        <polygon points="20,2 2,13 20,24" fill={color} />
      ) : (
        <polygon points="2,2 20,13 2,24" fill={color} />
      )}
    </svg>
  );
});

export const ScoreboardUI = React.memo(function ScoreboardUI({ gameState }) {
  const leftLogoSrc = gameState.leftTeam.logo || leftTeamLogoAsset;
  const rightLogoSrc = gameState.rightTeam.logo || rightTeamLogoAsset;
  const mainLogoSrc = gameState.mainLogo || mainLogoAsset;

  const { hidePeriod, finalStr, endOfPeriodStr } = getPeriodDisplayState(gameState);

  const isShotClockOff = gameState.shotClockMs < 0;
  const isShotClockExpired = gameState.shotClockMs === 0;
  const isShotClockWarning = gameState.shotClockMs > 0 && gameState.shotClockMs <= 5000;
  const shotClockClass = [
    'shot-clock-text',
    isShotClockExpired ? 'is-expired' : '',
    isShotClockWarning ? 'is-warning' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const maxTimeouts = Math.max(
    3,
    gameState.timeoutsFirstHalf ?? 2,
    gameState.timeoutsSecondHalf ?? 3,
    gameState.timeoutsOT ?? 1,
  );
  const bonusThreshold = gameState.bonusFoulThreshold ?? 4;
  const showPossession = gameState.showPossessionArrows !== false;

  return (
    <div className="overlay-viewport">
      <div className="KGJLScoreBug">
        {/* Middle Elements (Z-Index: 40) */}
        <div className="group-middle" style={{ position: 'absolute', inset: 0, zIndex: 40 }}>
          <div className="middle-elements">
            <div className="main-box" />

            <img className="logo" alt="League Logo" src={mainLogoSrc} />

            <div
              className="GAME-CLOCK"
              style={{
                transform:
                  gameState.isEndOfPeriod || gameState.isFinal
                    ? 'rotate(90deg) translateX(10px)'
                    : 'rotate(90deg)',
                transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              {gameState.isFinal ? (
                <div
                  className="game-clock-text"
                  style={{ fontSize: '46px', fontStretch: '80%', letterSpacing: '0px' }}
                >
                  {finalStr}
                </div>
              ) : gameState.isEndOfPeriod ? (
                <div
                  className="game-clock-text"
                  style={{ fontSize: '46px', fontStretch: '80%', letterSpacing: '0px' }}
                >
                  {endOfPeriodStr}
                </div>
              ) : (
                <div className="game-clock-text">{formatGameClock(gameState.gameTimeMs)}</div>
              )}
            </div>

            <div
              className="QUARTER-TEXT"
              style={{
                opacity: gameState.isEndOfPeriod || gameState.isFinal || hidePeriod ? 0 : 1,
                left: isShotClockOff ? '126px' : '67px',
                transition: 'left 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.4s ease',
              }}
            >
              <div className="quarter-text">
                <FormattedPeriod period={gameState.period} />
              </div>
            </div>

            <div
              className="SHOTCLOCK"
              style={{
                opacity: isShotClockOff || gameState.isEndOfPeriod || gameState.isFinal ? 0 : 1,
                pointerEvents:
                  isShotClockOff || gameState.isEndOfPeriod || gameState.isFinal ? 'none' : 'auto',
                left: hidePeriod ? '126px' : '185px',
                transition: 'left 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.4s ease',
              }}
            >
              <div className={shotClockClass}>
                {formatShotClock(gameState.shotClockMs, gameState.shotClockTenthsMode)}
              </div>
            </div>
          </div>
        </div>

        {/* Left Team Elements (Z-Index: 30) */}
        <div className="group-left" style={{ position: 'absolute', inset: 0, zIndex: 30 }}>
          <div className="left-box-main" style={{ backgroundColor: gameState.leftTeam.colorSecondary }} />
          <div className="left-box-sub" style={{ backgroundColor: gameState.leftTeam.colorMain }} />
          <div className="left-LG-slot" style={{ backgroundColor: gameState.leftTeam.colorTertiary }}>
            {leftLogoSrc ? (
              <img className="left-team-logo" src={leftLogoSrc} alt="Away Team Logo" />
            ) : (
              <div className="left-team-logo placeholder" />
            )}
          </div>
          <div className="left-line" style={{ backgroundColor: gameState.leftTeam.colorQuaternary }} />

          {/* Possession Arrow */}
          <div
            className="possession-arrow-left"
            style={{ opacity: gameState.leftTeam.possession && showPossession ? 1 : 0 }}
          >
            <PossessionArrow
              direction="left"
              color={gameState.leftTeam.colorQuaternary || '#efefef'}
            />
          </div>

          <div className="TEAM-LEFT">
            <FittedTeamName
              name={gameState.leftTeam.name}
              className="team-name-left"
              color={gameState.leftTeam.colorMain}
            />
          </div>

          <div className="SCORE-LEFT">
            <AnimatedScore
              score={gameState.leftTeam.score}
              className="score-left"
              color={gameState.leftTeam.colorQuaternary}
            />
          </div>
        </div>

        {/* Right Team Elements (Z-Index: 20) */}
        <div className="group-right" style={{ position: 'absolute', inset: 0, zIndex: 20 }}>
          <div className="right-box-main" style={{ backgroundColor: gameState.rightTeam.colorSecondary }} />
          <div className="right-box-sub" style={{ backgroundColor: gameState.rightTeam.colorMain }} />
          <div className="right-LG-slot" style={{ backgroundColor: gameState.rightTeam.colorTertiary }}>
            {rightLogoSrc ? (
              <img className="right-team-logo" src={rightLogoSrc} alt="Home Team Logo" />
            ) : (
              <div className="right-team-logo placeholder" />
            )}
          </div>
          <div className="right-line" style={{ backgroundColor: gameState.rightTeam.colorQuaternary }} />

          {/* Possession Arrow */}
          <div
            className="possession-arrow-right"
            style={{ opacity: gameState.rightTeam.possession && showPossession ? 1 : 0 }}
          >
            <PossessionArrow
              direction="right"
              color={gameState.rightTeam.colorQuaternary || '#0a285b'}
            />
          </div>

          <div className="SCORE-RIGHT">
            <AnimatedScore
              score={gameState.rightTeam.score}
              className="score-right"
              color={gameState.rightTeam.colorQuaternary}
            />
          </div>

          <div className="TEAM-RIGHT">
            <FittedTeamName
              name={gameState.rightTeam.name}
              className="team-name-right"
              color={gameState.rightTeam.colorMain}
            />
          </div>
        </div>

        {/* Bottom Ticker Elements (Z-Index: 10) */}
        <div className="group-ticker" style={{ position: 'absolute', inset: 0, zIndex: 10 }}>
          <div className="ticker-box" />

          <TimeoutsIndicator
            timeouts={gameState.leftTeam.timeouts}
            maxTimeouts={maxTimeouts}
            className="TIMEOUTS-LEFT"
            color="#efefefb6"
          />
          <TimeoutsIndicator
            timeouts={gameState.rightTeam.timeouts}
            maxTimeouts={maxTimeouts}
            className="TIMEOUTS-RIGHT"
            color="#efefefb6"
          />

          <FoulIndicator
            ownFouls={gameState.leftTeam.fouls}
            opponentFouls={gameState.rightTeam.fouls}
            bonusThreshold={bonusThreshold}
            className="FOULS-LEFT"
          />
          <FoulIndicator
            ownFouls={gameState.rightTeam.fouls}
            opponentFouls={gameState.leftTeam.fouls}
            bonusThreshold={bonusThreshold}
            className="FOULS-RIGHT"
          />

          <div className="TICKER-TEXT">
            <p className="banner-text">{gameState.banner}</p>
          </div>
        </div>
      </div>
    </div>
  );
}, areScoreboardDisplayEqual);

export default ScoreboardUI;
