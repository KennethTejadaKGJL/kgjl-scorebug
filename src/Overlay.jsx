import React, { useState, useEffect } from 'react';
import './Overlay.css';
import { formatGameClock, formatShotClock } from './utils/clock';
import { useScorebugSync } from './hooks/useScorebugSync';
import leftTeamLogoAsset from './assets/left-team-logo.png';
import rightTeamLogoAsset from './assets/right-team-logo.png';
import mainLogoAsset from './assets/logo.png';

function AnimatedScore({ score, className, color }) {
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
}

function FittedTeamName({ name = '', className, color }) {
  const [stretch, setStretch] = useState(100);

  useEffect(() => {
    let cancelled = false;

    const measure = () => {
      if (cancelled) return;
      const span = document.createElement('span');
      span.style.cssText = `
        position: absolute; visibility: hidden; white-space: nowrap; pointer-events: none;
        font-family: 'Google Sans Flex Variable', system-ui, sans-serif;
        font-size: 70px; font-weight: 842; font-stretch: 100%;
      `;
      span.textContent = name;
      document.body.appendChild(span);
      const measured = span.offsetWidth;
      document.body.removeChild(span);

      const maxWidth = 120; // 152px container minus padding
      const nextStretch =
        measured > maxWidth ? Math.max(25, Math.round((maxWidth / measured) * 100)) : 100;
      setStretch(nextStretch);
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(measure);
      return () => {
        cancelled = true;
      };
    }

    const raf = requestAnimationFrame(measure);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [name]);

  const weight = name.length > 4 ? Math.max(500, 842 - (name.length - 4) * 160) : 842;

  return (
    <div className={className} style={{ fontStretch: `${stretch}%`, fontWeight: weight, color }}>
      {name}
    </div>
  );
}

function FormattedPeriod({ period }) {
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
}

export function ScoreboardUI({ gameState }) {
  const leftLogoSrc = gameState.leftTeam.logo || leftTeamLogoAsset;
  const rightLogoSrc = gameState.rightTeam.logo || rightTeamLogoAsset;
  const mainLogoSrc = gameState.mainLogo || mainLogoAsset;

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

  return (
    <div className="overlay-viewport">
      <div className="SKBLScoreBug">
        {/* Middle Elements (Z-Index: 40) */}
        <div className="group-middle" style={{ position: 'absolute', inset: 0, zIndex: 40 }}>
          <div className="middle-elements">
            <div className="main-box" />

            <img className="logo" alt="League Logo" src={mainLogoSrc} />

            <div className="GAME-CLOCK">
              <div className="game-clock-text">{formatGameClock(gameState.gameTimeMs)}</div>
            </div>

            <div
              className="QUARTER-TEXT"
              style={{
                left: isShotClockOff ? '126px' : '67px',
                transition: 'left 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
              }}
            >
              <div className="quarter-text">
                <FormattedPeriod period={gameState.period} />
              </div>
            </div>

            <div
              className="SHOTCLOCK"
              style={{
                opacity: isShotClockOff ? 0 : 1,
                pointerEvents: isShotClockOff ? 'none' : 'auto',
                transition: 'opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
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

          <div className="TEAM-LEFT">
            <FittedTeamName name={gameState.leftTeam.name} className="team-name-left" color={gameState.leftTeam.colorMain} />
          </div>

          <div className="SCORE-LEFT">
            <AnimatedScore score={gameState.leftTeam.score} className="score-left" color={gameState.leftTeam.colorQuaternary} />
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

          <div className="SCORE-RIGHT">
            <AnimatedScore score={gameState.rightTeam.score} className="score-right" color={gameState.rightTeam.colorQuaternary} />
          </div>

          <div className="TEAM-RIGHT">
            <FittedTeamName name={gameState.rightTeam.name} className="team-name-right" color={gameState.rightTeam.colorMain} />
          </div>
        </div>

        {/* Bottom Ticker Elements (Z-Index: 10) */}
        <div className="group-ticker" style={{ position: 'absolute', inset: 0, zIndex: 10 }}>
          <div className="ticker-box" />
          <div className="TICKER-TEXT">
            <p className="banner-text">{gameState.banner}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Overlay() {
  const { gameState } = useScorebugSync({ role: 'Overlay' });
  return <ScoreboardUI gameState={gameState} />;
}
