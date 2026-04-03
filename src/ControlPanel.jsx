import React, { useState, useEffect, useRef, useLayoutEffect } from 'react';
import './ControlPanel.css';
import { ScoreboardUI, formatGameClock, formatShotClock } from './Overlay';
import leftTeamLogoAsset from './assets/left-team-logo.png';
import rightTeamLogoAsset from './assets/right-team-logo.png';
import mainLogoAsset from './assets/logo.png';

const hexToHsv = (hex) => {
  let r = 0, g = 0, b = 0;
  if (!hex || typeof hex !== 'string') return { h: 0, s: 0, v: 0 };
  const hx = hex.replace('#', '');
  if (hx.length === 3) {
    r = parseInt(hx[0] + hx[0], 16);
    g = parseInt(hx[1] + hx[1], 16);
    b = parseInt(hx[2] + hx[2], 16);
  } else if (hx.length === 6) {
    r = parseInt(hx.substring(0, 2), 16);
    g = parseInt(hx.substring(2, 4), 16);
    b = parseInt(hx.substring(4, 6), 16);
  }
  if (isNaN(r) || isNaN(g) || isNaN(b)) return { h: 0, s: 0, v: 0 };
  r /= 255; g /= 255; b /= 255;
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (max !== min) {
    switch (max) {
      case r: h = (g - b) / d + (g < b ? 6 : 0); break;
      case g: h = (b - r) / d + 2; break;
      case b: h = (r - g) / d + 4; break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: s * 100, v: v * 100 };
};

const hsvToHex = (h, s, v) => {
  s /= 100;
  v /= 100;
  const f = (n) => {
    const k = (n + h / 60) % 6;
    return v - v * s * Math.max(Math.min(k, 4 - k, 1), 0);
  };
  const r = Math.round(f(5) * 255).toString(16).padStart(2, '0');
  const g = Math.round(f(3) * 255).toString(16).padStart(2, '0');
  const b = Math.round(f(1) * 255).toString(16).padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
};

const CustomColorPicker = ({ color, onChange, onClose }) => {
  const { h: initialH, s: initialS, v: initialV } = hexToHsv(color);
  const [h, setH] = useState(initialH);
  const [s, setS] = useState(initialS);
  const [v, setV] = useState(initialV);

  useEffect(() => {
    // Sync external color changes
    const newHsv = hexToHsv(color);
    // Only update if fundamentally different (using a tolerance) to prevent dragging jitters
    if (Math.abs(newHsv.h - h) > 2 || Math.abs(newHsv.s - s) > 2 || Math.abs(newHsv.v - v) > 2) {
      setH(newHsv.h); setS(newHsv.s); setV(newHsv.v);
    }
  }, [color]);

  const updateColor = (newH, newS, newV) => {
    const hex = hsvToHex(newH, newS, newV);
    onChange(hex);
  };

  const handleHSBChange = (e, boxRef) => {
    const rect = boxRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    const newS = x * 100;
    const newV = (1 - y) * 100;
    setS(newS);
    setV(newV);
    updateColor(h, newS, newV);
  };

  const handleEyeDropper = async () => {
    if (!('EyeDropper' in window)) return;
    const eyeDropper = new window.EyeDropper();
    try {
      const result = await eyeDropper.open();
      const hex = result.sRGBHex.toUpperCase();
      onChange(hex);
      const { h: newH, s: newS, v: newV } = hexToHsv(hex);
      setH(newH); setS(newS); setV(newV);
    } catch (e) {
      console.log('EyeDropper failed', e);
    }
  };

  const boxRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const handleMove = (e) => dragging && handleHSBChange(e, boxRef);
    const handleUp = () => setDragging(false);
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => {
      window.removeEventListener('mousemove', handleMove);
      window.removeEventListener('mouseup', handleUp);
    };
  }, [dragging, h]);

  return (
    <div className="cp-custom-picker">
      <div className="cp-custom-picker-header">
        <span className="cp-custom-picker-title">Pick Color</span>
        <button className="cp-custom-picker-close" onClick={(e) => { e.stopPropagation(); onClose(); }}>×</button>
      </div>
      <div
        className="cp-sl-map"
        ref={boxRef}
        style={{ backgroundColor: `hsl(${h}, 100%, 50%)` }}
        onMouseDown={(e) => { setDragging(true); handleHSBChange(e, boxRef); }}
      >
        <div className="cp-sl-white" />
        <div className="cp-sl-black" />
        <div className="cp-sl-cursor" style={{ left: `${s}%`, bottom: `${v}%`, borderColor: v > 60 && s < 40 ? '#000' : '#fff' }} />
      </div>
      <div className="cp-hue-slider-wrapper">
        <input
          type="range"
          className="cp-hue-slider"
          min="0" max="360" value={h}
          onChange={(e) => { const newH = e.target.value; setH(newH); updateColor(newH, s, v); }}
        />
      </div>
      <div className="cp-custom-picker-footer">
        <div className="cp-current-color" style={{ backgroundColor: color }} />
        {'EyeDropper' in window && (
          <button className="cp-eye-dropper-btn" onClick={handleEyeDropper} title="Eye Dropper">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m14 2 2 2" /><path d="m20 8 2 2" /><path d="m16.4 4.6-9.2 9.2a2.1 2.1 0 0 0-.6 1.5l.4 3.7 3.7.4c.5 0 1-.2 1.5-.6l9.2-9.2" /><path d="m19 5 2 2" /></svg>
          </button>
        )}
        <input className="cp-hex-input" value={color} onChange={(e) => {
          const val = e.target.value;
          onChange(val);
          if (/^#[0-9A-F]{6}$/i.test(val) || /^#[0-9A-F]{3}$/i.test(val)) {
            const { h: nh, s: ns, v: nv } = hexToHsv(val);
            setH(nh); setS(ns); setV(nv);
          }
        }} />
      </div>
    </div>
  );
};

const ModernColorPicker = ({ label, color = '#000000', onChange, name }) => {
  const [showPicker, setShowPicker] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowPicker(false);
      }
    };
    if (showPicker) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showPicker]);

  return (
    <div className="cp-color-group" ref={containerRef}>
      <div className="cp-color-swatch-wrapper" onClick={() => setShowPicker(!showPicker)}>
        <div className="cp-color-swatch" style={{ backgroundColor: color }}>
          <div className="cp-color-swatch-inner" />
        </div>
        <div className="cp-color-info">
          <span className="cp-color-label">{label}</span>
          <span className="cp-color-hex">{(color || '#000000').toUpperCase()}</span>
        </div>
      </div>
      {showPicker && (
        <div className="cp-picker-popover" onClick={(e) => e.stopPropagation()}>
          <CustomColorPicker
            color={color}
            onChange={(newColor) => {
              const e = { target: { name, value: newColor } };
              onChange(e);
            }}
            onClose={() => setShowPicker(false)}
          />
        </div>
      )}
    </div>
  );
};

export default function ControlPanel({ localIp = window.location.hostname }) {
  const defaultState = {
    leftTeam: { name: 'AWAY', score: 0, colorMain: '#73110a', colorSecondary: '#ffecae', colorTertiary: '#ffecae', colorQuaternary: '#efefef', logo: leftTeamLogoAsset },
    rightTeam: { name: 'HOME', score: 0, colorMain: '#e9e9e9', colorSecondary: '#0a285b', colorTertiary: '#0a285b', colorQuaternary: '#0a285b', logo: rightTeamLogoAsset },
    mainLogo: mainLogoAsset,
    clock: '10:00',
    period: '1ST',
    shotClock: '24',
    gameTitle: '',
    banner: 'SKBL SCOREBUG BY KGJL',
    clockRunning: false,
    shotClockRunning: false,
    gameTimeMs: 10 * 60 * 1000,
    shotClockMs: 24000,
    lastTick: null
  };

  const [gameState, setGameState] = useState(defaultState);
  const [isGameActive, setIsGameActive] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showColorOptions, setShowColorOptions] = useState(() => {
    return localStorage.getItem('showColorOptions') !== 'false';
  });

  const toggleColorOptions = (e) => {
    const val = e.target.checked;
    setShowColorOptions(val);
    localStorage.setItem('showColorOptions', val);
  };

  const wsRef = useRef(null);
  const gameStateRef = useRef(gameState);

  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);

  useEffect(() => {
    document.body.classList.add('control-panel-mode');

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/sync`;

    wsRef.current = new WebSocket(wsUrl);

    wsRef.current.onopen = () => {
      console.log('Connected to sync server (Control Panel)');
      wsRef.current.send(JSON.stringify({ type: 'REQUEST_STATE' }));
    };

    wsRef.current.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'LOAD_STATE') {
          setGameState(prev => {
            const merged = { ...prev, ...data.state };
            if (data.state.leftTeam) merged.leftTeam = { ...prev.leftTeam, ...data.state.leftTeam };
            if (data.state.rightTeam) merged.rightTeam = { ...prev.rightTeam, ...data.state.rightTeam };
            return merged;
          });
          setIsGameActive(true);
        } else if (data.type === 'NO_STATE') {
          setIsGameActive(false);
          broadcastState(gameStateRef.current);
        } else if (data.type === 'RESET_STATE') {
          setGameState(defaultState);
          setIsGameActive(false);
        } else if (data.type === 'LOG') {
          alert(data.message);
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
      document.body.classList.remove('control-panel-mode');
      if (wsRef.current) wsRef.current.close();
    };
  }, []);

  const formatGameClock = (ms) => {
    if (ms < 60000) {
      return (ms / 1000).toFixed(1);
    }
    const seconds = Math.ceil(ms / 1000);
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  const formatShotClock = (ms) => {
    if (ms < 10000) {
      return (ms / 1000).toFixed(1);
    }
    const seconds = Math.ceil(ms / 1000);
    return seconds.toString();
  };



  const startGame = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'SAVE_STATE', state: gameStateRef.current }));
    }
  };

  const resetGame = () => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ type: 'RESET_STATE' }));
    }
  };

  const broadcastState = (stateToBroadcast) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        leftTeam: stateToBroadcast.leftTeam,
        rightTeam: stateToBroadcast.rightTeam,
        mainLogo: stateToBroadcast.mainLogo,
        clock: stateToBroadcast.clock,
        period: stateToBroadcast.period,
        shotClock: stateToBroadcast.shotClock,
        gameTitle: stateToBroadcast.gameTitle,
        banner: stateToBroadcast.banner,
        gameTimeMs: stateToBroadcast.gameTimeMs,
        shotClockMs: stateToBroadcast.shotClockMs,
        clockRunning: stateToBroadcast.clockRunning,
        shotClockRunning: stateToBroadcast.shotClockRunning,
        lastTick: stateToBroadcast.lastTick
      }));
    }
  };

  const updateScore = (team, delta) => {
    setGameState(prev => {
      const newState = {
        ...prev,
        [team]: {
          ...prev[team],
          score: Math.max(0, prev[team].score + delta)
        }
      };
      broadcastState(newState);
      return newState;
    });
  };


  const updateScoreDirectly = (team, val) => {
    const score = val === '' ? 0 : parseInt(val, 10);
    setGameState(prev => {
      const newState = {
        ...prev,
        [team]: {
          ...prev[team],
          score: isNaN(score) ? prev[team].score : Math.max(0, score)
        }
      };
      broadcastState(newState);
      return newState;
    });
  };

  const handleNextPeriod = () => {
    if (gameState.gameTimeMs > 0) return;

    let next = '1ST';
    const current = (gameState?.period?.toString() || '').toUpperCase();

    if (current === '1ST') next = '2ND';
    else if (current === '2ND') next = '3RD';
    else if (current === '3RD') next = '4TH';
    else if (current === '4TH') next = 'OT';
    else if (current === 'OT') next = '2OT';
    else if (current.includes('OT')) {
      const match = current.match(/^(\d+)OT$/);
      if (match) {
        const num = parseInt(match[1], 10);
        next = `${num + 1}OT`;
      } else {
        next = 'OT'; // Fallback
      }
    } else {
      next = current; // Don't change if FINAL or unknown format
    }

    setGameState(prev => {
      const newState = { ...prev, period: next };
      broadcastState(newState);
      return newState;
    });
  };

  const handleSetPeriod = (newPeriod) => {
    if (gameState.gameTimeMs > 0) return;

    if (newPeriod === 'FINAL') {
      const current = (gameState?.period?.toString() || '').toUpperCase();
      if (!current.includes('4TH') && !current.includes('OT')) return;

      setGameState(prev => {
        const newState = { ...prev, period: newPeriod, clockRunning: false, shotClockRunning: false };
        broadcastState(newState);
        return newState;
      });
      return;
    }

    setGameState(prev => {
      const newState = { ...prev, period: newPeriod };
      broadcastState(newState);
      return newState;
    });
  };

  const toggleGameClock = () => {
    if (gameState.gameTimeMs <= 0 && !gameState.clockRunning) return;
    setGameState(prev => {
      const newRunning = !prev.clockRunning;
      const newShotClockRunning = (newRunning === false) ? false : prev.shotClockRunning;
      const anyRunning = newRunning || newShotClockRunning;
      const wasAnyRunning = prev.clockRunning || prev.shotClockRunning;

      const newState = {
        ...prev,
        clockRunning: newRunning,
        shotClockRunning: newShotClockRunning,
        lastTick: (anyRunning && !wasAnyRunning) ? Date.now() : (anyRunning ? prev.lastTick : null)
      };
      broadcastState(newState);
      return newState;
    });
  };

  const toggleShotClock = () => {
    if (gameState.shotClockMs <= 0 && !gameState.shotClockRunning) return;
    setGameState(prev => {
      const newRunning = !prev.shotClockRunning;
      const anyRunning = prev.clockRunning || newRunning;
      const wasAnyRunning = prev.clockRunning || prev.shotClockRunning;

      const newState = {
        ...prev,
        shotClockRunning: newRunning,
        lastTick: (anyRunning && !wasAnyRunning) ? Date.now() : (anyRunning ? prev.lastTick : null)
      };
      broadcastState(newState);
      return newState;
    });
  };

  const toggleAllClocks = () => {
    if (gameState.gameTimeMs <= 0) return;
    setGameState(prev => {
      const bothRunning = prev.clockRunning && prev.shotClockRunning;
      const targetState = !bothRunning;

      const anyRunning = targetState;
      const wasAnyRunning = prev.clockRunning || prev.shotClockRunning;

      const newState = {
        ...prev,
        clockRunning: targetState,
        shotClockRunning: (targetState && prev.shotClockMs > 0) ? targetState : false,
        lastTick: (anyRunning && !wasAnyRunning) ? Date.now() : (anyRunning ? prev.lastTick : null)
      };
      if (!targetState) newState.shotClockRunning = false;

      broadcastState(newState);
      return newState;
    });
  };

  const resetShotClock = (amount) => {
    setGameState(prev => {
      let ms = amount < 0 ? -1 : amount * 1000;

      // Auto-turn off shot clock if game clock <= 24s and shot clock is being set to 0?
      // Or if it's being set to 24s?
      // Applying as literally as possibly: if game clock <= 24 and shot clock is set to 0.
      if (ms === 0 && prev.gameTimeMs <= 24000) {
        ms = -1;
      }

      const newState = {
        ...prev,
        shotClockMs: ms,
        shotClock: ms < 0 ? '' : formatShotClockCP(ms),
        shotClockRunning: false
      };
      broadcastState(newState);
      return newState;
    });
  };

  const parseTimeInput = (val) => {
    if (!val) return null;
    const parts = val.split(':');
    if (parts.length === 2) {
      const m = parseInt(parts[0], 10) || 0;
      const s = parseFloat(parts[1]) || 0;
      return (m * 60 + s) * 1000;
    }
    const s = parseFloat(val);
    if (!isNaN(s)) return s * 1000;
    return null;
  };

  const setGameClockManual = (e) => {
    const val = e.target.value;
    const ms = parseTimeInput(val);
    if (ms !== null && ms >= 0) {
      setGameState(prev => {
        const newState = { ...prev, gameTimeMs: ms, clock: formatGameClock(ms) };
        broadcastState(newState);
        return newState;
      });
      e.target.value = ''; // Clear input on success
    }
  };

  const setShotClockManual = (e) => {
    const val = e.target.value;
    const ms = parseTimeInput(val);
    if (ms !== null && ms >= 0) {
      setGameState(prev => {
        const newState = { ...prev, shotClockMs: ms, shotClock: formatShotClock(ms) };
        broadcastState(newState);
        return newState;
      });
      e.target.value = ''; // Clear input on success
    }
  };

  const handleLogoUpload = (target, e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const base64 = event.target.result;
        setGameState(prev => {
          let newState;
          if (target === 'leftTeam' || target === 'rightTeam') {
            newState = { ...prev, [target]: { ...prev[target], logo: base64 } };
          } else if (target === 'mainLogo') {
            newState = { ...prev, mainLogo: base64 };
          }
          broadcastState(newState);
          return newState;
        });
      };
      reader.readAsDataURL(file);
    }
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setGameState(prev => {
      let newState;
      if (name.includes('.')) {
        const [team, field] = name.split('.');
        newState = {
          ...prev,
          [team]: {
            ...prev[team],
            [field]: value
          }
        };
      } else {
        newState = { ...prev, [name]: value };
      }
      broadcastState(newState);
      return newState;
    });
  };
  const previewRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.5);

  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return;
    const observer = new ResizeObserver(entries => {
      for (let entry of entries) {
        // The cropped scoreboard is exactly 682px wide on the 1080p canvas
        setPreviewScale(entry.contentRect.width / 682);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const formatGameClockCP = (ms) => {
    // Ceiling to tenths, matching overlay convention
    const totalTenths = Math.ceil(ms / 100);
    const m = Math.floor(totalTenths / 600);
    const s = Math.floor((totalTenths % 600) / 10);
    const t = totalTenths % 10;
    return `${m}:${s.toString().padStart(2, '0')}.${t}`;
  };

  const formatShotClockCP = (ms) => {
    const tenths = Math.ceil(ms / 100) / 10;
    return tenths.toFixed(1);
  };

  return (
    <div className="cp">
      {/* Header */}
      <header className="cp-header">
        <div className="cp-header-inner" style={{ justifyContent: 'space-between', alignItems: 'center', width: '100%', maxWidth: '820px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '16px' }}>
            <h1 className="cp-title">SKBL Scorebug Control by kgjl</h1>
            <span className="cp-subtitle">Changes sync live to overlay</span>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <a
              href={`http://${localIp}:${window.location.port}/`}
              target="_blank"
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#8ba3ff',
                textDecoration: 'none',
                padding: '6px 12px',
                background: 'rgba(99, 130, 255, 0.1)',
                borderRadius: '6px',
                fontStretch: '75%',
                letterSpacing: '0.5px',
                textTransform: 'uppercase'
              }}
            >
              ↗ Network CP
            </a>
            <button className="cp-settings-btn" onClick={() => setShowSettings(true)}>
              ⚙ Settings
            </button>
          </div>
        </div>
      </header>

      <div className="cp-body">
        {/* Game Settings */}
        <div className="cp-card cp-game-settings-card" style={{ display: 'flex', gap: '16px', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: '20px' }}>
          <div style={{ flex: 1 }}>
            <div className="cp-card-label">Game Title</div>
            <input
              type="text"
              name="gameTitle"
              value={gameState.gameTitle || ''}
              onChange={handleChange}
              className="cp-input"
              placeholder="e.g. SEMIFINALS"
            />
          </div>
          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              className={isGameActive ? "cp-btn" : "cp-btn cp-btn-accent"}
              onClick={startGame}
              style={isGameActive ? { backgroundColor: 'rgba(76, 175, 80, 0.15)', color: '#4CAF50', border: '1px solid #4CAF50', cursor: 'default' } : {}}
            >
              {isGameActive ? '✓ Game Active' : 'Start Game'}
            </button>
            <button
              className="cp-btn cp-btn-sub"
              onClick={resetGame}
              disabled={!isGameActive}
              style={{ opacity: isGameActive ? 1 : 0.4, transition: 'opacity 0.2s', cursor: isGameActive ? 'pointer' : 'not-allowed' }}
            >
              End Game
            </button>
          </div>
        </div>

        {/* Scoreboard Preview (Cropped) */}
        <div ref={previewRef} style={{ width: '100%', maxWidth: '800px', margin: '0 auto 30px auto', position: 'relative', overflow: 'hidden', aspectRatio: '682 / 182' }}>
          <div style={{
            width: '682px', height: '182px',
            position: 'absolute', top: 0, left: 0,
            transform: `scale(${previewScale})`,
            transformOrigin: 'top left'
          }}>
            <div style={{
              position: 'absolute',
              top: '-874px', left: '-619px',
              width: '1920px', height: '1080px'
            }}>
              <ScoreboardUI gameState={gameState} />
            </div>
          </div>
        </div>

        {/* Teams Row */}
        <div className="cp-teams">
          {/* Left Team */}
          <div className="cp-card cp-team-card">
            <div className="cp-card-label">Away</div>
            <input
              type="text"
              name="leftTeam.name"
              value={gameState.leftTeam.name}
              onChange={handleChange}
              className="cp-input cp-team-input"
              maxLength={10}
            />
            <input
              type="number"
              className="cp-score-input"
              value={gameState.leftTeam.score}
              onChange={(e) => updateScoreDirectly('leftTeam', e.target.value)}
            />
            <div className="cp-score-btns">
              <button className="cp-btn cp-btn-sub" onClick={() => updateScore('leftTeam', -1)}>−1</button>
              <button className="cp-btn" onClick={() => updateScore('leftTeam', 1)}>+1</button>
              <button className="cp-btn" onClick={() => updateScore('leftTeam', 2)}>+2</button>
              <button className="cp-btn cp-btn-accent" onClick={() => updateScore('leftTeam', 3)}>+3</button>
            </div>
            {showColorOptions && (
              <div className="cp-colors-grid">
                <ModernColorPicker label="Primary (Main Color)" color={gameState.leftTeam.colorMain} onChange={handleChange} name="leftTeam.colorMain" />
                <ModernColorPicker label="Secondary (BG Color)" color={gameState.leftTeam.colorSecondary} onChange={handleChange} name="leftTeam.colorSecondary" />
                <ModernColorPicker label="Tertiary (Logo BG)" color={gameState.leftTeam.colorTertiary} onChange={handleChange} name="leftTeam.colorTertiary" />
                <ModernColorPicker label="Quaternary (Score Color)" color={gameState.leftTeam.colorQuaternary} onChange={handleChange} name="leftTeam.colorQuaternary" />
              </div>
            )}
          </div>

          {/* Center Divider */}
          <div className="cp-vs">VS</div>

          {/* Right Team */}
          <div className="cp-card cp-team-card">
            <div className="cp-card-label">Home</div>
            <input
              type="text"
              name="rightTeam.name"
              value={gameState.rightTeam.name}
              onChange={handleChange}
              className="cp-input cp-team-input"
              maxLength={10}
            />
            <input
              type="number"
              className="cp-score-input"
              value={gameState.rightTeam.score}
              onChange={(e) => updateScoreDirectly('rightTeam', e.target.value)}
            />
            <div className="cp-score-btns">
              <button className="cp-btn cp-btn-sub" onClick={() => updateScore('rightTeam', -1)}>−1</button>
              <button className="cp-btn" onClick={() => updateScore('rightTeam', 1)}>+1</button>
              <button className="cp-btn" onClick={() => updateScore('rightTeam', 2)}>+2</button>
              <button className="cp-btn cp-btn-accent" onClick={() => updateScore('rightTeam', 3)}>+3</button>
            </div>
            {showColorOptions && (
              <div className="cp-colors-grid">
                <ModernColorPicker label="Primary (Main Color)" color={gameState.rightTeam.colorMain} onChange={handleChange} name="rightTeam.colorMain" />
                <ModernColorPicker label="Secondary (BG Color)" color={gameState.rightTeam.colorSecondary} onChange={handleChange} name="rightTeam.colorSecondary" />
                <ModernColorPicker label="Tertiary (Logo BG)" color={gameState.rightTeam.colorTertiary} onChange={handleChange} name="rightTeam.colorTertiary" />
                <ModernColorPicker label="Quaternary (Score Color)" color={gameState.rightTeam.colorQuaternary} onChange={handleChange} name="rightTeam.colorQuaternary" />
              </div>
            )}
          </div>
        </div>

        {/* Clock Section */}
        <div className="cp-card cp-clock-card">
          <div className="cp-clock-top">
            <div className="cp-clock-left">
              <div className="cp-card-label">Game Clock</div>
              <div className={`cp-clock-time ${gameState.gameTimeMs <= 0 ? 'is-zero' : ''}`}>{formatGameClockCP(gameState.gameTimeMs)}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <button
                className={`cp-btn cp-btn-clock ${gameState.clockRunning ? 'cp-btn-stop' : 'cp-btn-start'}`}
                onClick={toggleGameClock}
              >
                {gameState.clockRunning ? '⏸ STOP GC' : '▶ START GC'}
              </button>
              <button
                className={`cp-btn cp-btn-clock ${(gameState.clockRunning && gameState.shotClockRunning) ? 'cp-btn-stop' : 'cp-btn-start'}`}
                onClick={toggleAllClocks}
                style={{ background: (gameState.clockRunning && gameState.shotClockRunning) ? '' : 'rgba(99, 130, 255, 0.15)', borderColor: (gameState.clockRunning && gameState.shotClockRunning) ? '' : 'rgba(99, 130, 255, 0.25)', color: (gameState.clockRunning && gameState.shotClockRunning) ? '' : '#8ba3ff' }}
              >
                {(gameState.clockRunning && gameState.shotClockRunning) ? '⏸ STOP ALL' : '▶ START ALL'}
              </button>
            </div>
          </div>

          <div className="cp-clock-controls">
            <div className="cp-control-group" style={{ flex: 1.5 }}>
              <div className="cp-card-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                Period
                {gameState.gameTimeMs > 0 && <span style={{ fontSize: '9px', color: '#f87171', textTransform: 'none', marginLeft: '8px' }}>(Clock must be 0:00 to change)</span>}
              </div>
              <div style={{ display: 'flex', gap: '6px', alignItems: 'center' }}>
                <input
                  type="text"
                  name="period"
                  value={gameState.period}
                  onChange={handleChange}
                  className="cp-input cp-period-input"
                  style={{ width: '60px', padding: '10px 4px' }}
                />
                <button className="cp-btn cp-btn-sm" onClick={handleNextPeriod} disabled={gameState.gameTimeMs > 0} style={{ padding: '8px 10px', minWidth: 'auto', fontWeight: 800, opacity: gameState.gameTimeMs > 0 ? 0.5 : 1 }}>+</button>
                <div style={{ width: '1px', height: '20px', background: 'rgba(255,255,255,0.06)', margin: '0 2px' }} />
                <button className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('1ST')} disabled={gameState.gameTimeMs > 0} style={{ opacity: gameState.gameTimeMs > 0 ? 0.5 : 1 }}>1st</button>
                <button className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('2ND')} disabled={gameState.gameTimeMs > 0} style={{ opacity: gameState.gameTimeMs > 0 ? 0.5 : 1 }}>2nd</button>
                <button className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('3RD')} disabled={gameState.gameTimeMs > 0} style={{ opacity: gameState.gameTimeMs > 0 ? 0.5 : 1 }}>3rd</button>
                <button className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('4TH')} disabled={gameState.gameTimeMs > 0} style={{ opacity: gameState.gameTimeMs > 0 ? 0.5 : 1 }}>4th</button>
                <button className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('OT')} disabled={gameState.gameTimeMs > 0} style={{ opacity: gameState.gameTimeMs > 0 ? 0.5 : 1 }}>OT</button>
                <button className="cp-btn cp-btn-sm" onClick={() => handleSetPeriod('FINAL')} disabled={gameState.gameTimeMs > 0 || (!(gameState?.period?.toString() || '').toUpperCase().includes('4TH') && !(gameState?.period?.toString() || '').toUpperCase().includes('OT'))} style={{ background: 'rgba(239, 68, 68, 0.15)', color: '#f87171', opacity: (gameState.gameTimeMs > 0 || (!(gameState?.period?.toString() || '').toUpperCase().includes('4TH') && !(gameState?.period?.toString() || '').toUpperCase().includes('OT'))) ? 0.5 : 1 }}>Final</button>
              </div>
            </div>
            <div className="cp-control-group" style={{ flex: '0 0 140px' }}>
              <div className="cp-card-label">Set Game Clock</div>
              <div className="cp-time-btns">
                <input
                  type="text"
                  className="cp-input cp-time-input"
                  placeholder="e.g. 11:58 or 9.9"
                  onBlur={setGameClockManual}
                  onKeyDown={(e) => e.key === 'Enter' && setGameClockManual(e)}
                />
              </div>
            </div>
          </div>

          <div className="cp-divider" />

          <div className="cp-shot-clock">
            <div className="cp-shot-left">
              <div className="cp-card-label">Shot Clock</div>
              <div className={`cp-shot-time ${gameState.shotClockMs === 0 ? 'is-zero' : ''}`}>{formatShotClockCP(gameState.shotClockMs)}</div>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', alignItems: 'flex-end' }}>
              <button
                className={`cp-btn cp-btn-clock ${gameState.shotClockRunning ? 'cp-btn-stop' : 'cp-btn-orange'}`}
                onClick={toggleShotClock}
              >
                {gameState.shotClockRunning ? '⏸ STOP SC' : '▶ START SC'}
              </button>
              <div className="cp-shot-btns">
                <input
                  type="text"
                  className="cp-input"
                  placeholder="Set..."
                  style={{ width: '64px', textAlign: 'center', padding: '10px 4px' }}
                  onBlur={setShotClockManual}
                  onKeyDown={(e) => e.key === 'Enter' && setShotClockManual(e)}
                />
                <button className="cp-btn" onClick={() => resetShotClock(24)}>24</button>
                <button className="cp-btn" onClick={() => resetShotClock(14)}>14</button>
                <button className="cp-btn cp-btn-sub" onClick={() => resetShotClock(-1)}>OFF</button>
              </div>
            </div>
          </div>
        </div>

        {/* Settings Modal */}
        {showSettings && (
          <div className="cp-modal-overlay" onClick={() => setShowSettings(false)}>
            <div className="cp-modal" onClick={e => e.stopPropagation()}>
              <div className="cp-modal-header">
                <h2>Settings</h2>
                <button className="cp-modal-close" onClick={() => setShowSettings(false)}>×</button>
              </div>
              <div className="cp-modal-body">
                <div className="cp-setting-group" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '16px' }}>
                  <input type="checkbox" id="colorToggle" checked={showColorOptions} onChange={toggleColorOptions} style={{ width: 'auto' }} />
                  <label htmlFor="colorToggle" style={{ margin: 0 }}>Show Color Options</label>
                </div>
                <div className="cp-setting-group">
                  <label>Away Team Logo (Left)</label>
                  <input type="file" accept="image/*" onChange={(e) => handleLogoUpload('leftTeam', e)} className="cp-file-input" />
                  {gameState.leftTeam.logo && (
                    <div className="cp-logo-preview">
                      <img src={gameState.leftTeam.logo} alt="Away Logo Preview" />
                    </div>
                  )}
                </div>
                <div className="cp-setting-group">
                  <label>Home Team Logo (Right)</label>
                  <input type="file" accept="image/*" onChange={(e) => handleLogoUpload('rightTeam', e)} className="cp-file-input" />
                  {gameState.rightTeam.logo && (
                    <div className="cp-logo-preview">
                      <img src={gameState.rightTeam.logo} alt="Home Logo Preview" />
                    </div>
                  )}
                </div>
                <div className="cp-setting-group">
                  <label>Main Center Logo</label>
                  <input type="file" accept="image/*" onChange={(e) => handleLogoUpload('mainLogo', e)} className="cp-file-input" />
                  {gameState.mainLogo && (
                    <div className="cp-logo-preview">
                      <img src={gameState.mainLogo} alt="Main Logo Preview" />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Banner Section */}
        <div className="cp-card cp-banner-card">
          <div className="cp-card-label">Bottom Banner Text</div>
          <input
            type="text"
            name="banner"
            value={gameState.banner}
            onChange={handleChange}
            className="cp-input"
            placeholder="Enter Banner Text"
          />
        </div>
      </div>
    </div>
  );
}
