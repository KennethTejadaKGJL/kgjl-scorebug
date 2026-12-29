import React, { useState, useEffect, useRef, useLayoutEffect, useMemo } from 'react';
import QRCode from 'qrcode';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ScoreboardUI } from './components/ScoreboardUI';
import { areScoreboardDisplayEqual } from './utils/displayCompare';
import { createDefaultGameState, mergeGameState } from './constants/defaultState';
import { UI_STYLES, UI_THEMES, useOperatorSurface, useUiPreferences } from './utils/uiPreferences';
import mainLogoAsset from './assets/logo.webp';
import './Launcher.css';

const isTauriRuntime = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const hasLauncherPreviewChange = (prev, next) =>
  prev.isGameActive !== next.isGameActive ||
  prev.clock !== next.clock ||
  !areScoreboardDisplayEqual({ gameState: prev }, { gameState: next });

const LOG_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'server', label: 'Server' },
  { id: 'game', label: 'Game' },
  { id: 'errors', label: 'Errors' },
];

const LogStream = React.memo(function LogStream({ filteredLogs, logEndRef }) {
  return (
    <div className="ln-log-stream" role="log" aria-live="polite">
      {filteredLogs.length === 0 ? (
        <div className="ln-log-empty">No log entries matching the current filter.</div>
      ) : (
        filteredLogs.map((entry) => (
          <div key={entry.id} className={`ln-log-line is-${entry.level.toLowerCase()}`}>
            <span className="ln-log-time">{entry.timestamp}</span>
            <span className={`ln-log-level is-${entry.level.toLowerCase()}`}>
              {entry.level}
            </span>
            <span className="ln-log-msg">{entry.message}</span>
          </div>
        ))
      )}
      <div ref={logEndRef} />
    </div>
  );
});

export default function Launcher() {
  useOperatorSurface();
  const { uiTheme, uiStyle, setUiTheme, setUiStyle } = useUiPreferences();
  const isTauri = isTauriRuntime();

  const [status, setStatus] = useState({
    running: !isTauri,
    port: Number(window.location.port) || 5173,
    localIp: window.location.hostname || 'localhost',
    clientCount: 0,
    error: null,
    dataDir: '',
    logsDir: '',
    minimizeToTray: true,
    version: '0.4.1',
  });
  const [portInput, setPortInput] = useState(String(Number(window.location.port) || 5173));
  const [busyAction, setBusyAction] = useState(null);
  const [gameState, setGameState] = useState(createDefaultGameState);
  const gameStateRef = useRef(gameState);
  const committedGameStateRef = useRef(gameState);
  const [logs, setLogs] = useState([]);
  const [logFilter, setLogFilter] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedTarget, setCopiedTarget] = useState(null);

  const previewRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.5);
  const logEndRef = useRef(null);

  useEffect(() => {
    document.body.classList.add('launcher-mode');
    document.title = 'KGJL Scorebug — Server Launcher';
    return () => {
      document.body.classList.remove('launcher-mode');
    };
  }, []);

  // Scale cropped scorebug preview (1364px wide on native 4K canvas)
  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          const next = entry.contentRect.width / 1364;
          setPreviewScale((prev) => (Math.abs(prev - next) > 0.0005 ? next : prev));
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Connect to Tauri backend events & commands (or browser preview fallback when ?launcher=true)
  useEffect(() => {
    let cancelled = false;
    const unlisteners = [];

    const applyFullState = (raw) => {
      const next = mergeGameState(createDefaultGameState(), raw);
      gameStateRef.current = next;
      committedGameStateRef.current = next;
      setGameState(next);
    };

    const applyPatchState = (patch) => {
      const next = mergeGameState(gameStateRef.current, patch);
      gameStateRef.current = next;
      if (hasLauncherPreviewChange(committedGameStateRef.current, next)) {
        committedGameStateRef.current = next;
        setGameState(next);
      }
    };

    if (isTauri) {
      const bootstrap = async () => {
        try {
          const [initialStatus, initialState, initialLogs] = await Promise.all([
            invoke('get_server_status'),
            invoke('get_game_state'),
            invoke('get_logs'),
          ]);
          if (cancelled) return;
          setStatus(initialStatus);
          setPortInput(String(initialStatus.port));
          if (initialState) {
            applyFullState(initialState);
          }
          if (Array.isArray(initialLogs)) {
            setLogs(initialLogs);
          }

          const u1 = await listen('server-status', (e) => {
            if (e.payload) {
              setStatus(e.payload);
              setPortInput(String(e.payload.port));
            }
          });
          const u2 = await listen('server-log', (e) => {
            if (e.payload) {
              setLogs((prev) => [...prev.slice(-499), e.payload]);
            }
          });
          const u2Sync = await listen('server-logs-sync', (e) => {
            if (Array.isArray(e.payload)) {
              setLogs(e.payload);
            }
          });
          const u3 = await listen('game-state', (e) => {
            if (e.payload) {
              applyFullState(e.payload);
            }
          });
          const u4 = await listen('game-patch', (e) => {
            if (e.payload && typeof e.payload === 'object') {
              applyPatchState(e.payload);
            }
          });
          const u5 = await listen('client-count', (e) => {
            if (typeof e.payload === 'number') {
              setStatus((prev) => ({ ...prev, clientCount: e.payload }));
            }
          });

          if (cancelled) {
            u1();
            u2();
            u2Sync();
            u3();
            u4();
            u5();
          } else {
            unlisteners.push(u1, u2, u2Sync, u3, u4, u5);
          }
        } catch (err) {
          console.error('Launcher bootstrap failed:', err);
        }
      };

      bootstrap();

      return () => {
        cancelled = true;
        unlisteners.forEach((fn) => fn());
      };
    }

    // Browser preview fallback (?launcher=true)
    fetch('/api/ip')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data?.ip) {
          setStatus((prev) => ({ ...prev, localIp: data.ip }));
        }
      })
      .catch(() => {});

    fetch('/api/health')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setStatus((prev) => ({ ...prev, running: true, clientCount: data.clients ?? 0 }));
        }
      })
      .catch(() => {});

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${protocol}//${window.location.host}/sync`);
    ws.onopen = () => {
      ws.send(JSON.stringify({ type: 'REQUEST_STATE' }));
      setLogs((prev) => [
        ...prev,
        {
          id: Date.now(),
          timestamp: new Date().toLocaleTimeString([], { hour12: false }),
          level: 'INFO',
          message: `Connected to preview server at ${window.location.origin}/`,
        },
      ]);
    };
    ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        if (data.type === 'LOAD_STATE' && data.state) {
          applyFullState(data.state);
        } else if (data.type === 'RESET_STATE') {
          applyFullState(data.state || {});
        } else if (!data.type) {
          applyPatchState(data);
        }
      } catch {
        // Ignore malformed message
      }
    };

    return () => {
      cancelled = true;
      ws.close();
    };
  }, [isTauri]);

  const localUrl = `http://localhost:${status.port}/`;
  const overlayUrl = `http://localhost:${status.port}/?overlay=true`;
  const scoreboardUrl = `http://localhost:${status.port}/?scoreboard=true`;
  const statsUrl = `http://localhost:${status.port}/?stats=true`;
  const lanUrl = `http://${status.localIp}:${status.port}/`;

  // Generate offline scannable QR code for phone/tablet LAN control
  useEffect(() => {
    let active = true;
    QRCode.toDataURL(lanUrl, {
      width: 180,
      margin: 1,
      color: {
        dark: '#0f1117',
        light: '#ffffff',
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [lanUrl]);

  // Auto-scroll live logs
  useEffect(() => {
    if (autoScroll && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll]);

  const parsedPort = Number(portInput);
  const isPortValid = Number.isInteger(parsedPort) && parsedPort >= 1024 && parsedPort <= 65535;
  const portChanged = isPortValid && parsedPort !== status.port;

  const handleStart = async () => {
    if (!isTauri || !isPortValid) return;
    setBusyAction('start');
    try {
      const next = await invoke('start_server', { port: parsedPort });
      setStatus(next);
    } catch {
      // Error already emitted to status & logs
    } finally {
      setBusyAction(null);
    }
  };

  const handleStop = async () => {
    if (!isTauri) return;
    setBusyAction('stop');
    try {
      const next = await invoke('stop_server');
      setStatus(next);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRestart = async () => {
    if (!isTauri || !isPortValid) return;
    setBusyAction('restart');
    try {
      const next = await invoke('restart_server', { port: parsedPort });
      setStatus(next);
    } catch {
      // Error already emitted to status & logs
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleMinimizeToTray = async (e) => {
    const enabled = e.target.checked;
    setStatus((prev) => ({ ...prev, minimizeToTray: enabled }));
    if (isTauri) {
      await invoke('set_minimize_to_tray', { enabled });
    }
  };

  const openUrl = async (url) => {
    if (isTauri) {
      await invoke('open_external_url', { url });
    } else {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const copyText = async (key, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(key);
      setTimeout(() => setCopiedTarget((cur) => (cur === key ? null : cur)), 2000);
    } catch {
      window.prompt('Copy to clipboard:', text);
    }
  };

  const handleClearLogs = async () => {
    setLogs([]);
    if (isTauri) {
      await invoke('clear_logs');
    }
  };

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      if (logFilter === 'server' && entry.level === 'GAME') return false;
      if (logFilter === 'game' && entry.level !== 'GAME') return false;
      if (logFilter === 'errors' && entry.level !== 'ERROR' && entry.level !== 'WARN') return false;
      if (q && !entry.message.toLowerCase().includes(q) && !entry.level.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [logs, logFilter, logSearch]);

  const handleCopyLogs = () => {
    const text = filteredLogs
      .map((l) => `[${l.timestamp}] [${l.level}] ${l.message}`)
      .join('\n');
    copyText('logs', text || '(No logs)');
  };

  const statusBadgeClass = status.error
    ? 'is-error'
    : status.running
      ? 'is-running'
      : 'is-stopped';
  const statusBadgeLabel = status.error
    ? 'Port Error'
    : status.running
      ? 'Running'
      : 'Stopped';

  return (
    <div className="ln">
      {/* Header */}
      <header className="ln-header">
        <div className="ln-brand">
          <img src={mainLogoAsset} alt="KGJL Logo" className="ln-logo" />
          <div>
            <div className="ln-title-row">
              <h1 className="ln-title">KGJL Scorebug</h1>
              <span className="ln-version">v{status.version}</span>
            </div>
            <p className="ln-subtitle">Desktop Broadcast Server &amp; Live Monitor · by Kenneth Tejada</p>
          </div>
        </div>

        <div className="ln-header-badges">
          <button
            type="button"
            className="ln-pref-btn"
            title="Cycle Color Mode (Dark / Light / AMOLED)"
            onClick={() => {
              const idx = UI_THEMES.findIndex((t) => t.id === uiTheme);
              setUiTheme(UI_THEMES[(idx + 1) % UI_THEMES.length].id);
            }}
          >
            ◐ {UI_THEMES.find((t) => t.id === uiTheme)?.label || 'Dark'}
          </button>
          <button
            type="button"
            className="ln-pref-btn"
            title="Toggle Interface Style (Studio Obsidian / Hardware Console)"
            onClick={() => {
              const idx = UI_STYLES.findIndex((s) => s.id === uiStyle);
              setUiStyle(UI_STYLES[(idx + 1) % UI_STYLES.length].id);
            }}
          >
            ⊞ {uiStyle === 'console' ? 'Console' : 'Obsidian'}
          </button>
          <span className={`ln-pill ${statusBadgeClass}`}>
            <span className="ln-dot" aria-hidden="true" />
            {statusBadgeLabel}
          </span>
          <span className="ln-pill ln-pill-muted">
            {status.clientCount} {status.clientCount === 1 ? 'client' : 'clients'}
          </span>
        </div>
      </header>

      <main className="ln-body">
        {/* Startup / Port Error Alert */}
        {status.error && (
          <div className="ln-alert" role="alert">
            <strong>Server Error:</strong> {status.error}
          </div>
        )}

        {/* Live Cropped Scorebug Preview */}
        <section className="ln-card ln-preview-card">
          <div className="ln-card-header">
            <div className="ln-card-title-group">
              <span className="ln-section-label">Live Scorebug Preview</span>
              <span className={`ln-game-badge ${gameState.isGameActive ? 'is-active' : ''}`}>
                {gameState.isGameActive
                  ? `Active · ${gameState.period} · ${gameState.clock}`
                  : 'Standby'}
              </span>
            </div>
            <button
              type="button"
              className="ln-text-btn"
              onClick={() => openUrl(overlayUrl)}
              disabled={!status.running}
            >
              ↗ Open 4K Overlay (3840×2160)
            </button>
          </div>
          <div ref={previewRef} className="ln-preview-shell">
            <div
              className="ln-preview-stage"
              style={{ transform: `scale(${previewScale})` }}
            >
              <div className="ln-preview-canvas">
                <ScoreboardUI gameState={gameState} />
              </div>
            </div>
          </div>
        </section>

        {/* Controls + Mobile LAN QR Grid */}
        <div className="ln-grid">
          {/* Server Controls & Quick Actions */}
          <section className="ln-card ln-controls-card">
            <div className="ln-section-label">Server Controls</div>

            <div className="ln-btn-row">
              <button
                type="button"
                className="ln-btn ln-btn-start"
                onClick={handleStart}
                disabled={!isTauri || status.running || busyAction !== null || !isPortValid}
              >
                {busyAction === 'start' ? 'Starting…' : '▶ Start'}
              </button>
              <button
                type="button"
                className="ln-btn ln-btn-stop"
                onClick={handleStop}
                disabled={!isTauri || !status.running || busyAction !== null}
              >
                {busyAction === 'stop' ? 'Stopping…' : '■ Stop'}
              </button>
              <button
                type="button"
                className="ln-btn ln-btn-accent"
                onClick={handleRestart}
                disabled={!isTauri || busyAction !== null || !isPortValid}
              >
                {busyAction === 'restart' ? 'Restarting…' : '↻ Restart'}
              </button>
            </div>

            <div className="ln-port-row">
              <label htmlFor="launcher-port" className="ln-port-label">
                Port
              </label>
              <input
                id="launcher-port"
                type="number"
                min="1024"
                max="65535"
                className={`ln-input ln-port-input ${!isPortValid ? 'is-invalid' : ''}`}
                value={portInput}
                onChange={(e) => setPortInput(e.target.value)}
              />
              {portChanged && status.running && (
                <button
                  type="button"
                  className="ln-btn ln-btn-sm ln-btn-accent"
                  onClick={handleRestart}
                  disabled={!isTauri || busyAction !== null}
                >
                  Apply &amp; Restart
                </button>
              )}
              <span className="ln-port-url">
                {status.running ? localUrl : 'Server stopped'}
              </span>
            </div>

            <div className="ln-divider" />

            <div className="ln-section-label">Quick Actions</div>
            <div className="ln-actions-grid">
              <button
                type="button"
                className="ln-btn ln-btn-primary"
                onClick={() => openUrl(localUrl)}
                disabled={!status.running}
              >
                ↗ Open Control Panel
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => copyText('obs', overlayUrl)}
              >
                {copiedTarget === 'obs' ? '✓ Copied OBS URL' : '⎘ Copy OBS URL'}
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => openUrl(scoreboardUrl)}
                disabled={!status.running}
              >
                📺 Open TV Scoreboard
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => openUrl(statsUrl)}
                disabled={!status.running}
              >
                📊 Open Stats Panel (Beta)
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => isTauri && invoke('open_logs_dir')}
                disabled={!isTauri}
              >
                📂 Open Logs Folder
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => isTauri && invoke('open_data_dir')}
                disabled={!isTauri}
              >
                🗂 Open Data Folder
              </button>
            </div>

            <label className="ln-tray-toggle" htmlFor="tray-toggle">
              <input
                id="tray-toggle"
                type="checkbox"
                checked={status.minimizeToTray}
                onChange={handleToggleMinimizeToTray}
              />
              <span>Minimize to system tray when closing window while server is running</span>
            </label>
          </section>

          {/* Mobile / Tablet LAN QR Card */}
          <section className="ln-card ln-qr-card">
            <div className="ln-section-label">Mobile &amp; Tablet Control</div>
            <div className="ln-qr-box">
              {qrDataUrl ? (
                <img src={qrDataUrl} alt={`QR code for ${lanUrl}`} className="ln-qr-img" />
              ) : (
                <div className="ln-qr-placeholder">Generating QR…</div>
              )}
            </div>
            <div className="ln-qr-url-row">
              <code className="ln-qr-url">{lanUrl}</code>
              <button
                type="button"
                className="ln-btn ln-btn-sm"
                onClick={() => copyText('lan', lanUrl)}
              >
                {copiedTarget === 'lan' ? '✓' : 'Copy'}
              </button>
            </div>
            <p className="ln-qr-hint">
              Scan with any phone or tablet on the same Wi-Fi network to control scores &amp; clocks.
            </p>
          </section>
        </div>

        {/* Live Logs Viewer */}
        <section className="ln-card ln-logs-card">
          <div className="ln-logs-toolbar">
            <div className="ln-logs-left">
              <span className="ln-section-label ln-no-margin">Live Logs</span>
              <div className="ln-filter-pills">
                {LOG_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    className={`ln-filter-pill ${logFilter === f.id ? 'is-active' : ''}`}
                    onClick={() => setLogFilter(f.id)}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="ln-logs-right">
              <input
                type="search"
                aria-label="Search logs"
                className="ln-input ln-log-search"
                placeholder="Search logs…"
                value={logSearch}
                onChange={(e) => setLogSearch(e.target.value)}
              />
              <label className="ln-autoscroll">
                <input
                  type="checkbox"
                  checked={autoScroll}
                  onChange={(e) => setAutoScroll(e.target.checked)}
                />
                Auto
              </label>
              <button type="button" className="ln-btn ln-btn-sm" onClick={handleCopyLogs}>
                {copiedTarget === 'logs' ? '✓ Copied' : 'Copy'}
              </button>
              <button type="button" className="ln-btn ln-btn-sm ln-btn-sub" onClick={handleClearLogs}>
                Clear
              </button>
            </div>
          </div>

          <LogStream filteredLogs={filteredLogs} logEndRef={logEndRef} />
        </section>
      </main>
    </div>
  );
}
