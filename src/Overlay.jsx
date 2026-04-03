import React, { useState, useEffect, useRef } from 'react';
import './Overlay.css';
import leftTeamLogoAsset from './assets/left-team-logo.png';
import rightTeamLogoAsset from './assets/right-team-logo.png';
import mainLogoAsset from './assets/logo.png';

function AnimatedScore({ score, className, color }) {
  const [displaying, setDisplaying] = useState(score);
  const [oldScore, setOldScore] = useState(null);
  const [animating, setAnimating] = useState(false);
  const [isDecreasing, setIsDecreasing] = useState(false);
  const timeoutRef = useRef(null);
  const prevScoreRef = useRef(score);

  useEffect(() => {
    if (score !== prevScoreRef.current) {
      const diff = Math.abs(score - prevScoreRef.current);

      // Skip animation on page load syncs or large manual adjustments
      if (diff > 3) {
        setDisplaying(score);
        prevScoreRef.current = score;
        return;
      }

      const isDown = score < prevScoreRef.current;
      setIsDecreasing(isDown);
      setOldScore(prevScoreRef.current);
      setAnimating(true);
      prevScoreRef.current = score;

      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      timeoutRef.current = setTimeout(() => {
        setDisplaying(score);
        setAnimating(false);
        setOldScore(null);
      }, 400);
    }
  }, [score]);

  const oldClass = isDecreasing ? "score-whole-old-down" : "score-whole-old-up";
  const newClass = isDecreasing ? "score-whole-new-down" : "score-whole-new-up";

  return (
    <div className={`score-whole-container ${className}`} style={{ color }}>
      {animating && oldScore !== null ? (
        <div className="score-animate-wrapper">
          <span className={oldClass} key="old">{oldScore}</span>
          <span className={newClass} key="new">{score}</span>
        </div>
      ) : (
        <span className="score-whole-idle">{displaying}</span>
      )}
    </div>
  );
}

function FittedTeamName({ name, className, color }) {
  const [styles, setStyles] = useState({});
  const measRef = useRef(null);

  useEffect(() => {
    // Create a hidden span with the same font to measure true width
    const span = document.createElement('span');
    span.style.cssText = `
      position: absolute; visibility: hidden; white-space: nowrap;
      font-family: 'Google Sans Flex Variable', system-ui, sans-serif;
      font-size: 70px; font-weight: 842; font-stretch: 100%;
    `;
    span.textContent = name;
    document.body.appendChild(span);

    const measured = span.offsetWidth;
    document.body.removeChild(span);

    const maxWidth = 120; // 152px container minus 40px padding
    let stretch = 20;
    if (measured > maxWidth) {
      stretch = Math.max(25, Math.round((maxWidth / measured) * 100));
    }

    let weight = 842;
    if (name.length > 4) {
      weight = Math.max(500, 842 - (name.length - 4) * 160);
    }

    setStyles({ fontStretch: `${stretch}%`, fontWeight: weight, color });
  }, [name, color]);

  return (
    <div className={className} style={styles}>
      {name}
    </div>
  );
}

export const formatGameClock = (ms) => {
  // Basketball convention: ceiling (2810ms → "2.9", not "2.8")
  const ceiledTenths = Math.ceil(ms / 100);
  if (ceiledTenths < 600) {
    // Under 1 minute: show SS.t
    return (ceiledTenths / 10).toFixed(1);
  }
  // 1 minute+: show M:SS
  const seconds = Math.ceil(ms / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const formatShotClock = (ms) => {
  const ceiledTenths = Math.ceil(ms / 100);
  if (ceiledTenths < 50) {
    // Under 5 seconds: show S.t
    return (ceiledTenths / 10).toFixed(1);
  }
  // 10+: show whole seconds
  const seconds = Math.ceil(ms / 1000);
  return seconds.toString();
};

function FormattedPeriod({ period }) {
  if (!period) return null;
  const str = String(period).toUpperCase();
  const match = str.match(/^(\d+)(ST|ND|RD|TH)$/);
  if (match) {
    return <>{match[1]}<sup style={{ fontSize: '0.6em', top: '-0.3em', position: 'relative' }}>{match[2]}</sup></>;
  }
  return <>{str}</>;
}

export function ScoreboardUI({ gameState }) {
  return (
    <div className="overlay-viewport">
      <div className="SKBLScoreBug">
        {/* Middle Elements (Z-Index: 40) */}
        <div className="group-middle" style={{ position: 'absolute', inset: 0, zIndex: 40 }}>
          <div className="middle-elements">
            <div className="main-box" />

            <img className="logo" alt="Logo" src={gameState.mainLogo || mainLogoAsset} />

            <div className="GAME-CLOCK">
              <div className="game-clock-text">{formatGameClock(gameState.gameTimeMs)}</div>
            </div>

            <div
              className="QUARTER-TEXT"
              style={{
                left: gameState.shotClockMs < 0 ? '126px' : '67px',
                transition: 'left 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            >
              <div className="quarter-text">
                <FormattedPeriod period={gameState.period} />
              </div>
            </div>

            <div
              className="SHOTCLOCK"
              style={{
                opacity: gameState.shotClockMs < 0 ? 0 : 1,
                pointerEvents: gameState.shotClockMs < 0 ? 'none' : 'auto',
                transition: 'opacity 0.4s cubic-bezier(0.4, 0, 0.2, 1)'
              }}
            >
              <div className="shot-clock-text">{formatShotClock(gameState.shotClockMs)}</div>
            </div>
          </div>
        </div>

        {/* Left Team Elements (Z-Index: 30) */}
        <div className="group-left" style={{ position: 'absolute', inset: 0, zIndex: 30 }}>
          <div className="left-box-main" style={{ backgroundColor: gameState.leftTeam.colorSecondary }} />
          <div className="left-box-sub" style={{ backgroundColor: gameState.leftTeam.colorMain }} />
          <div className="left-LG-slot" style={{ backgroundColor: gameState.leftTeam.colorTertiary }}>
            {gameState.leftTeam.logo ? (
              <img className="left-team-logo" src={gameState.leftTeam.logo} alt="Left Team Logo" />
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
            {gameState.rightTeam.logo ? (
              <img className="right-team-logo" src={gameState.rightTeam.logo} alt="Right Team Logo" />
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
  const defaultState = {
    leftTeam: { name: 'AWAY', score: 0, colorMain: '#73110a', colorSecondary: '#ffecae', colorTertiary: '#ffecae', colorQuaternary: '#efefef', logo: leftTeamLogoAsset },
    rightTeam: { name: 'HOME', score: 0, colorMain: '#e9e9e9', colorSecondary: '#0a285b', colorTertiary: '#0a285b', colorQuaternary: '#0a285b', logo: rightTeamLogoAsset },
    mainLogo: mainLogoAsset,
    clock: '10:00',
    period: '1ST',
    shotClock: '00',
    gameTitle: 'FINALS',
    banner: '2026 SKBL U21 GROUP STAGE',
    clockRunning: false,
    gameTimeMs: 10 * 60 * 1000,
    shotClockMs: 24000
  };

  const [gameState, setGameState] = useState(defaultState);


  useEffect(() => {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/sync`;

    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('Connected to sync server (Overlay)');
      ws.send(JSON.stringify({ type: 'REQUEST_STATE' }));
    };

    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'LOAD_STATE') {
          setGameState(prev => {
            const merged = { ...prev, ...data.state };
            if (data.state.leftTeam) merged.leftTeam = { ...prev.leftTeam, ...data.state.leftTeam };
            if (data.state.rightTeam) merged.rightTeam = { ...prev.rightTeam, ...data.state.rightTeam };
            return merged;
          });
        } else if (data.type === 'RESET_STATE') {
          setGameState(defaultState);
        } else if (!data.type) {
          // Partial state update (clock ticks, score changes, etc.)
          setGameState(prev => {
            const merged = { ...prev, ...data };
            if (data.leftTeam) merged.leftTeam = { ...prev.leftTeam, ...data.leftTeam };
            if (data.rightTeam) merged.rightTeam = { ...prev.rightTeam, ...data.rightTeam };
            return merged;
          });
        }
      } catch (e) {
        console.error('Failed to parse WS message', e);
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  return <ScoreboardUI gameState={gameState} />;
}
