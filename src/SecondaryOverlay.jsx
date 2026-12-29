import React, { useLayoutEffect, useRef, useState } from 'react';
import { useScorebugSync } from './hooks/useScorebugSync';
import FibaCourtSvg from './components/FibaCourtSvg';
import leftTeamLogoAsset from './assets/left-team-logo.webp';
import rightTeamLogoAsset from './assets/right-team-logo.webp';
import mainLogoAsset from './assets/logo.webp';
import './SecondaryOverlay.css';

const CANVAS_WIDTH = 1920;
const CANVAS_HEIGHT = 1080;

const getInitialScale = () => {
  if (typeof window === 'undefined') return 1;
  const w = window.innerWidth || CANVAS_WIDTH;
  const h = window.innerHeight || CANVAS_HEIGHT;
  return Math.min(w / CANVAS_WIDTH, h / CANVAS_HEIGHT);
};

function parseLines(raw) {
  if (!raw || typeof raw !== 'string') return [];
  return raw
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

function LineupsGraphic({ gameState, title, payload }) {
  const awayLines = parseLines(payload?.awayLineup);
  const homeLines = parseLines(payload?.homeLineup);
  const awayLogo = gameState.leftTeam?.logo || leftTeamLogoAsset;
  const homeLogo = gameState.rightTeam?.logo || rightTeamLogoAsset;

  return (
    <div className="so-card so-card-wide">
      <header className="so-card-header">
        <img src={gameState.mainLogo || mainLogoAsset} alt="" className="so-brand-logo" />
        <div className="so-card-title">{title || 'STARTING LINEUPS'}</div>
        <div className="so-card-period">{gameState.period}</div>
      </header>
      <div className="so-lineups-grid">
        <div
          className="so-team-col"
          style={{ '--so-team-accent': gameState.leftTeam?.colorMain || '#73110a' }}
        >
          <div className="so-team-banner">
            <img src={awayLogo} alt="" className="so-team-logo" />
            <span>{gameState.leftTeam?.name || 'AWAY'}</span>
          </div>
          <ul className="so-player-list">
            {(awayLines.length > 0 ? awayLines : ['#1 PLAYER ONE', '#2 PLAYER TWO', '#3 PLAYER THREE', '#4 PLAYER FOUR', '#5 PLAYER FIVE']).map(
              (line, idx) => (
                <li key={idx} className="so-player-row">
                  {line}
                </li>
              )
            )}
          </ul>
        </div>
        <div
          className="so-team-col"
          style={{ '--so-team-accent': gameState.rightTeam?.colorMain || '#0a285b' }}
        >
          <div className="so-team-banner">
            <img src={homeLogo} alt="" className="so-team-logo" />
            <span>{gameState.rightTeam?.name || 'HOME'}</span>
          </div>
          <ul className="so-player-list">
            {(homeLines.length > 0 ? homeLines : ['#1 PLAYER ONE', '#2 PLAYER TWO', '#3 PLAYER THREE', '#4 PLAYER FOUR', '#5 PLAYER FIVE']).map(
              (line, idx) => (
                <li key={idx} className="so-player-row">
                  {line}
                </li>
              )
            )}
          </ul>
        </div>
      </div>
    </div>
  );
}

function TeamStatsGraphic({ gameState, title, payload }) {
  const rows = Array.isArray(payload?.rows) && payload.rows.length > 0
    ? payload.rows
    : [
        { label: 'SCORE', left: String(gameState.leftTeam?.score ?? 0), right: String(gameState.rightTeam?.score ?? 0) },
        { label: 'TEAM FOULS', left: String(gameState.leftTeam?.fouls ?? 0), right: String(gameState.rightTeam?.fouls ?? 0) },
        { label: 'TIMEOUTS LEFT', left: String(gameState.leftTeam?.timeouts ?? 0), right: String(gameState.rightTeam?.timeouts ?? 0) },
        { label: 'FG%', left: payload?.awayFg || '—', right: payload?.homeFg || '—' },
        { label: '3PT%', left: payload?.away3pt || '—', right: payload?.home3pt || '—' },
        { label: 'REBOUNDS', left: payload?.awayReb || '—', right: payload?.homeReb || '—' },
      ];

  return (
    <div className="so-card so-card-medium">
      <header className="so-card-header">
        <img src={gameState.mainLogo || mainLogoAsset} alt="" className="so-brand-logo" />
        <div className="so-card-title">{title || 'TEAM COMPARISON'}</div>
        <div className="so-card-period">{gameState.period}</div>
      </header>
      <div className="so-compare-teams">
        <div
          className="so-compare-pill"
          style={{ '--so-team-accent': gameState.leftTeam?.colorMain || '#73110a' }}
        >
          <img src={gameState.leftTeam?.logo || leftTeamLogoAsset} alt="" className="so-team-logo" />
          <span>{gameState.leftTeam?.name || 'AWAY'}</span>
        </div>
        <span className="so-vs">VS</span>
        <div
          className="so-compare-pill is-right"
          style={{ '--so-team-accent': gameState.rightTeam?.colorMain || '#0a285b' }}
        >
          <span>{gameState.rightTeam?.name || 'HOME'}</span>
          <img src={gameState.rightTeam?.logo || rightTeamLogoAsset} alt="" className="so-team-logo" />
        </div>
      </div>
      <div className="so-compare-rows">
        {rows.map((row, idx) => (
          <div key={idx} className="so-compare-row">
            <span className="so-compare-val">{row.left}</span>
            <span className="so-compare-label">{row.label}</span>
            <span className="so-compare-val">{row.right}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function ShotChartGraphic({ gameState, title, payload }) {
  const shots = Array.isArray(payload?.shots) ? payload.shots : [];
  const teamSide = payload?.team === 'right' ? 'right' : 'left';
  const team = teamSide === 'right' ? gameState.rightTeam : gameState.leftTeam;
  const made = shots.filter((s) => s.made).length;
  const pct = shots.length > 0 ? Math.round((made / shots.length) * 100) : 0;

  return (
    <div className="so-card so-card-medium">
      <header className="so-card-header">
        <img
          src={team?.logo || (teamSide === 'right' ? rightTeamLogoAsset : leftTeamLogoAsset)}
          alt=""
          className="so-brand-logo"
        />
        <div className="so-card-title">
          {title || `${team?.name || 'TEAM'} SHOT CHART`}
        </div>
        <div className="so-card-period">
          {shots.length > 0 ? `${made}/${shots.length} (${pct}%)` : 'FIBA COURT'}
        </div>
      </header>
      <div className="so-court-wrap">
        <FibaCourtSvg className="so-fiba-court">
          {shots.map((s, idx) => (
            <circle
              key={idx}
              cx={Number(s.x) || 50}
              cy={Number(s.y) || 50}
              r={s.made ? 2.1 : 1.9}
              fill={s.made ? '#22c55e' : 'none'}
              stroke={s.made ? '#ffffff' : '#ef4444'}
              strokeWidth={s.made ? 0.5 : 0.75}
            />
          ))}
        </FibaCourtSvg>
      </div>
      <div className="so-court-legend">
        <span><i className="so-dot is-made" /> Made</span>
        <span><i className="so-dot is-miss" /> Missed</span>
        {payload?.caption && <span className="so-court-caption">{payload.caption}</span>}
      </div>
    </div>
  );
}

function PlayerCardGraphic({ gameState, title, payload }) {
  const teamSide = payload?.team === 'right' ? 'right' : 'left';
  const team = teamSide === 'right' ? gameState.rightTeam : gameState.leftTeam;
  const teamLogo = team?.logo || (teamSide === 'right' ? rightTeamLogoAsset : leftTeamLogoAsset);

  return (
    <div
      className="so-card so-card-spotlight"
      style={{ '--so-team-accent': team?.colorMain || '#1d4ed8' }}
    >
      <div className="so-spotlight-accent" />
      <div className="so-spotlight-body">
        <div className="so-spotlight-top">
          <img src={teamLogo} alt="" className="so-spotlight-logo" />
          <div>
            <div className="so-spotlight-kicker">{title || 'PLAYER SPOTLIGHT'}</div>
            <div className="so-spotlight-name">
              {payload?.playerNumber ? `#${payload.playerNumber} ` : ''}
              {payload?.playerName || 'PLAYER NAME'}
            </div>
            {payload?.subtitle && <div className="so-spotlight-sub">{payload.subtitle}</div>}
          </div>
        </div>
        <div className="so-spotlight-stats">
          <div className="so-stat-box">
            <strong>{payload?.pts || '0'}</strong>
            <span>PTS</span>
          </div>
          <div className="so-stat-box">
            <strong>{payload?.reb || '0'}</strong>
            <span>REB</span>
          </div>
          <div className="so-stat-box">
            <strong>{payload?.ast || '0'}</strong>
            <span>AST</span>
          </div>
          <div className="so-stat-box">
            <strong>{payload?.fg || '—'}</strong>
            <span>FG</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export const SecondaryOverlayCanvas = React.memo(function SecondaryOverlayCanvas({
  gameState,
  slot = 'overlay2',
  scale = 1,
  forceVisible = false,
}) {
  const slotState = gameState.broadcastGraphics?.[slot] || {
    visible: false,
    template: slot === 'overlay3' ? 'shot_chart' : 'lineups',
    title: '',
    payload: {},
  };

  const renderTemplate = () => {
    switch (slotState.template) {
      case 'team_stats':
        return (
          <TeamStatsGraphic
            gameState={gameState}
            title={slotState.title}
            payload={slotState.payload}
          />
        );
      case 'shot_chart':
        return (
          <ShotChartGraphic
            gameState={gameState}
            title={slotState.title}
            payload={slotState.payload}
          />
        );
      case 'player_card':
        return (
          <PlayerCardGraphic
            gameState={gameState}
            title={slotState.title}
            payload={slotState.payload}
          />
        );
      case 'lineups':
      default:
        return (
          <LineupsGraphic
            gameState={gameState}
            title={slotState.title}
            payload={slotState.payload}
          />
        );
    }
  };

  const isShown = forceVisible || Boolean(slotState.visible);

  return (
    <div
      className="so-canvas"
      style={Math.abs(scale - 1) < 0.0005 ? undefined : { transform: `scale(${scale})` }}
    >
      <div className={`so-graphic-shell ${isShown ? 'is-visible' : ''}`} aria-hidden={!isShown}>
        {renderTemplate()}
      </div>
    </div>
  );
});

export default function SecondaryOverlay({ slot = 'overlay2' }) {
  const roleLabel = slot === 'overlay3' ? 'Overlay 3' : 'Overlay 2';
  const { gameState } = useScorebugSync({ role: roleLabel });
  const stageRef = useRef(null);
  const [scale, setScale] = useState(getInitialScale);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;
    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const next = Math.min(rect.width / CANVAS_WIDTH, rect.height / CANVAS_HEIGHT);
        setScale((prev) => (Math.abs(prev - next) > 0.0005 ? next : prev));
      }
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={stageRef} className="so-stage">
      <SecondaryOverlayCanvas gameState={gameState} slot={slot} scale={scale} />
    </div>
  );
}
