import React, { useState, useEffect, useRef, useLayoutEffect, useMemo, useCallback } from 'react';
import QRCode from 'qrcode';
import { invoke } from '@tauri-apps/api/core';
import { listen } from '@tauri-apps/api/event';
import { ScoreboardUI } from './components/ScoreboardUI';
import SettingsModal from './components/SettingsModal';
import { areScoreboardDisplayEqual } from './utils/displayCompare';
import { formatShotClock } from './utils/clock';
import { compressLogoFile } from './utils/image';
import { createDefaultGameState, mergeGameState } from './constants/defaultState';
import { syncUiPreferencesFromServer, useOperatorSurface } from './utils/uiPreferences';
import mainLogoAsset from './assets/logo.webp';
import './ControlPanel.css';
import './Launcher.css';

const isTauriRuntime = () => typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;

const hasLauncherPreviewChange = (prev, next) =>
  prev.isGameActive !== next.isGameActive ||
  prev.clock !== next.clock ||
  prev.uiTheme !== next.uiTheme ||
  prev.uiStyle !== next.uiStyle ||
  !areScoreboardDisplayEqual(
    { gameState: prev, scorebugOnly: true },
    { gameState: next, scorebugOnly: true },
  );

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
    version: '0.6.0',
  });
  const [portInput, setPortInput] = useState(String(Number(window.location.port) || 5173));
  const [busyAction, setBusyAction] = useState(null);
  const [gameState, setGameState] = useState(createDefaultGameState);
  const gameStateRef = useRef(gameState);
  const committedGameStateRef = useRef(gameState);
  const wsRef = useRef(null);
  const [logs, setLogs] = useState([]);
  const [logFilter, setLogFilter] = useState('all');
  const [logSearch, setLogSearch] = useState('');
  const [autoScroll, setAutoScroll] = useState(true);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [copiedTarget, setCopiedTarget] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [activePage, setActivePage] = useState('overview');
  const [clients, setClients] = useState([]);
  const [blockedIps, setBlockedIps] = useState([]);
  const [clientActionError, setClientActionError] = useState(null);
  const [monitors, setMonitors] = useState([]);
  const [selectedMonitor, setSelectedMonitor] = useState(0);
  const [projector, setProjector] = useState({ open: false, monitorIndex: null, monitorName: null });
  const [projectorError, setProjectorError] = useState(null);

  useEffect(() => {
    syncUiPreferencesFromServer(gameState.uiTheme, gameState.uiStyle);
  }, [gameState.uiTheme, gameState.uiStyle]);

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
  }, [activePage]);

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
          const [
            initialStatus,
            initialState,
            initialLogs,
            initialMonitors,
            initialProjector,
            initialClients,
            initialBlocked,
          ] = await Promise.all([
            invoke('get_server_status'),
            invoke('get_game_state'),
            invoke('get_logs'),
            invoke('list_monitors').catch(() => []),
            invoke('get_projector_status').catch(() => ({
              open: false,
              monitorIndex: null,
              monitorName: null,
            })),
            invoke('get_clients').catch(() => []),
            invoke('get_blocked_ips').catch(() => []),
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
          if (Array.isArray(initialMonitors) && initialMonitors.length > 0) {
            setMonitors(initialMonitors);
            const external = initialMonitors.find((m) => !m.isPrimary);
            setSelectedMonitor(external ? external.index : initialMonitors[0].index);
          }
          if (initialProjector) {
            setProjector(initialProjector);
          }
          if (Array.isArray(initialClients)) {
            setClients(initialClients);
          }
          if (Array.isArray(initialBlocked)) {
            setBlockedIps(initialBlocked);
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
          const u6 = await listen('projector-status', (e) => {
            if (e.payload) {
              setProjector(e.payload);
            }
          });
          const u7 = await listen('clients-updated', (e) => {
            if (Array.isArray(e.payload)) {
              setClients(e.payload);
            }
          });

          if (cancelled) {
            u1();
            u2();
            u2Sync();
            u3();
            u4();
            u5();
            u6();
            u7();
          } else {
            unlisteners.push(u1, u2, u2Sync, u3, u4, u5, u6, u7);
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
    wsRef.current = ws;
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
      wsRef.current = null;
      ws.close();
    };
  }, [isTauri]);

  const localUrl = `http://localhost:${status.port}/`;
  const overlayUrl = `http://localhost:${status.port}/MainOverlay`;
  const overlay2Url = `http://localhost:${status.port}/Overlay2`;
  const overlay3Url = `http://localhost:${status.port}/Overlay3`;
  const broadcastUrl = `http://localhost:${status.port}/BroadcastPanel`;
  const scoreboardUrl = `http://localhost:${status.port}/TVScoreboard`;
  const statsUrl = `http://localhost:${status.port}/StatsPanel`;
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

  const handleRefreshMonitors = async () => {
    if (!isTauri) return;
    setProjectorError(null);
    try {
      const list = await invoke('list_monitors');
      if (Array.isArray(list)) {
        setMonitors(list);
        if (!list.some((m) => m.index === selectedMonitor) && list.length > 0) {
          const external = list.find((m) => !m.isPrimary);
          setSelectedMonitor(external ? external.index : list[0].index);
        }
      }
    } catch (err) {
      setProjectorError(String(err));
    }
  };

  const handleOpenProjector = async () => {
    if (!isTauri || !status.running) return;
    setProjectorError(null);
    setBusyAction('projector');
    try {
      const next = await invoke('open_tv_projector', { monitorIndex: selectedMonitor });
      setProjector(next);
    } catch (err) {
      setProjectorError(String(err));
    } finally {
      setBusyAction(null);
    }
  };

  const handleCloseProjector = async () => {
    if (!isTauri) return;
    setProjectorError(null);
    setBusyAction('projector');
    try {
      const next = await invoke('close_tv_projector');
      setProjector(next);
    } catch (err) {
      setProjectorError(String(err));
    } finally {
      setBusyAction(null);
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

  const sendPatch = useCallback(
    (patch) => {
      if (!patch || typeof patch !== 'object') return;
      const next = mergeGameState(gameStateRef.current, patch);
      gameStateRef.current = next;
      committedGameStateRef.current = next;
      setGameState(next);
      if (isTauri) {
        invoke('patch_game_state', { patch }).catch(() => {});
      } else if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        wsRef.current.send(JSON.stringify(patch));
      }
    },
    [isTauri]
  );

  const handleFieldChange = useCallback(
    (e) => {
      const { name, value } = e.target;
      if (name.includes('.')) {
        const [team, field] = name.split('.');
        sendPatch({ [team]: { [field]: value } });
      } else {
        sendPatch({ [name]: value });
      }
    },
    [sendPatch]
  );

  const handleSwapTeams = useCallback(() => {
    const cur = gameStateRef.current;
    sendPatch({
      leftTeam: { ...cur.rightTeam },
      rightTeam: { ...cur.leftTeam },
    });
  }, [sendPatch]);

  const handleShotClockTenthsModeChange = useCallback(
    (mode) => {
      const cur = gameStateRef.current;
      sendPatch({
        shotClockTenthsMode: mode,
        shotClock: formatShotClock(cur.shotClockMs, mode),
      });
    },
    [sendPatch]
  );

  const handleLogoUpload = useCallback(
    (target, file) => {
      if (!file) return;
      compressLogoFile(file, 512)
        .then((dataUrl) => {
          if (target === 'mainLogo') sendPatch({ mainLogo: dataUrl });
          else sendPatch({ [target]: { logo: dataUrl } });
        })
        .catch(() => {});
    },
    [sendPatch]
  );

  const handleLogoReset = useCallback(
    (target) => {
      if (target === 'mainLogo') sendPatch({ mainLogo: null });
      else sendPatch({ [target]: { logo: null } });
    },
    [sendPatch]
  );

  const handleRefreshClients = async () => {
    if (!isTauri) return;
    setClientActionError(null);
    try {
      const [nextClients, nextBlocked] = await Promise.all([
        invoke('get_clients'),
        invoke('get_blocked_ips'),
      ]);
      if (Array.isArray(nextClients)) setClients(nextClients);
      if (Array.isArray(nextBlocked)) setBlockedIps(nextBlocked);
    } catch (err) {
      setClientActionError(String(err));
    }
  };

  const handleKickClient = async (clientId) => {
    if (!isTauri) return;
    setClientActionError(null);
    try {
      await invoke('kick_client', { clientId });
    } catch (err) {
      setClientActionError(String(err));
    }
  };

  const handleBlockIp = async (ip) => {
    if (!isTauri) return;
    setClientActionError(null);
    try {
      const nextBlocked = await invoke('block_client_ip', { ip });
      if (Array.isArray(nextBlocked)) setBlockedIps(nextBlocked);
    } catch (err) {
      setClientActionError(String(err));
    }
  };

  const handleUnblockIp = async (ip) => {
    if (!isTauri) return;
    setClientActionError(null);
    try {
      const nextBlocked = await invoke('unblock_client_ip', { ip });
      if (Array.isArray(nextBlocked)) setBlockedIps(nextBlocked);
    } catch (err) {
      setClientActionError(String(err));
    }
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
            title="Open Broadcast & Appearance Settings"
            onClick={() => setSettingsOpen(true)}
            disabled={!status.running}
          >
            ⚙ Settings
          </button>
          <span className={`ln-pill ${statusBadgeClass}`}>
            <span className="ln-dot" aria-hidden="true" />
            {statusBadgeLabel}
          </span>
          <button
            type="button"
            className="ln-pill ln-pill-muted ln-pill-btn"
            onClick={() => setActivePage('clients')}
            title="Manage Connected Clients"
          >
            {status.clientCount} {status.clientCount === 1 ? 'client' : 'clients'}
          </button>
        </div>
      </header>

      {/* Page Navigation */}
      <nav className="ln-nav-bar" aria-label="Launcher Pages">
        <button
          type="button"
          className={`ln-nav-tab ${activePage === 'overview' ? 'is-active' : ''}`}
          aria-current={activePage === 'overview' ? 'page' : undefined}
          onClick={() => setActivePage('overview')}
        >
          Overview
        </button>
        <button
          type="button"
          className={`ln-nav-tab ${activePage === 'clients' ? 'is-active' : ''}`}
          aria-current={activePage === 'clients' ? 'page' : undefined}
          onClick={() => {
            setActivePage('clients');
            handleRefreshClients();
          }}
        >
          Clients
          <span className="ln-nav-count">{clients.length || status.clientCount}</span>
        </button>
      </nav>

      <main className="ln-body">
        {/* Startup / Port Error Alert */}
        {status.error && (
          <div className="ln-alert" role="alert">
            <strong>Server Error:</strong> {status.error}
          </div>
        )}

        {activePage === 'clients' ? (
          <>
            <section className="ln-card">
              <div className="ln-card-header">
                <div className="ln-card-title-group">
                  <span className="ln-section-label">Connected Clients</span>
                  <span className={`ln-game-badge ${clients.length > 0 ? 'is-active' : ''}`}>
                    {clients.length} Active
                  </span>
                </div>
                <button
                  type="button"
                  className="ln-btn ln-btn-sm"
                  onClick={handleRefreshClients}
                  disabled={!isTauri}
                >
                  ↻ Refresh
                </button>
              </div>

              {clientActionError && (
                <div className="ln-projector-error" role="alert" style={{ marginBottom: 10 }}>
                  {clientActionError}
                </div>
              )}

              {!isTauri ? (
                <div className="ln-clients-empty">
                  Client management is only available in the host Desktop Launcher app.
                </div>
              ) : clients.length === 0 ? (
                <div className="ln-clients-empty">
                  No clients currently connected. Open the Control Panel, OBS Overlay, TV Scoreboard, or scan the QR code from a phone/tablet to see them here.
                </div>
              ) : (
                <div className="ln-clients-list">
                  {clients.map((client) => (
                    <div key={client.id} className="ln-client-row">
                      <div className="ln-client-main">
                        <div className="ln-client-top">
                          <span className="ln-client-role">{client.role}</span>
                          <code className="ln-client-page">{client.page}</code>
                          {client.isLocal && (
                            <span className="ln-game-badge">Host PC</span>
                          )}
                        </div>
                        <div className="ln-client-meta">
                          <span>🖥 {client.device}</span>
                          <span>🌐 {client.ip}</span>
                          <span>⏱ Since {client.connectedAt}</span>
                        </div>
                      </div>
                      <div className="ln-client-actions">
                        <button
                          type="button"
                          className="ln-btn ln-btn-sm ln-btn-sub"
                          onClick={() => handleKickClient(client.id)}
                          title="Disconnect this client session"
                        >
                          Disconnect
                        </button>
                        {!client.isLocal && (
                          <button
                            type="button"
                            className="ln-btn ln-btn-sm ln-btn-stop"
                            onClick={() => handleBlockIp(client.ip)}
                            title={`Block ${client.ip} from connecting`}
                          >
                            Block IP
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {blockedIps.length > 0 && (
              <section className="ln-card">
                <div className="ln-card-header">
                  <div className="ln-card-title-group">
                    <span className="ln-section-label">Blocked IP Addresses</span>
                    <span className="ln-game-badge">{blockedIps.length} Blocked</span>
                  </div>
                </div>
                <div className="ln-clients-list">
                  {blockedIps.map((ip) => (
                    <div key={ip} className="ln-blocked-row">
                      <code>{ip}</code>
                      <button
                        type="button"
                        className="ln-btn ln-btn-sm"
                        onClick={() => handleUnblockIp(ip)}
                      >
                        Unblock
                      </button>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          <>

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
                <ScoreboardUI gameState={gameState} scorebugOnly />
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
                className="ln-btn ln-btn-accent"
                onClick={() => openUrl(broadcastUrl)}
                disabled={!status.running}
              >
                🎬 Broadcast Panel
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => copyText('obs', overlayUrl)}
              >
                {copiedTarget === 'obs' ? '✓ Copied /MainOverlay' : '⎘ Copy /MainOverlay'}
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => copyText('ov2', overlay2Url)}
              >
                {copiedTarget === 'ov2' ? '✓ Copied /Overlay2' : '⎘ Copy /Overlay2'}
              </button>
              <button
                type="button"
                className="ln-btn"
                onClick={() => copyText('ov3', overlay3Url)}
              >
                {copiedTarget === 'ov3' ? '✓ Copied /Overlay3' : '⎘ Copy /Overlay3'}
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

            <div className="ln-divider" />

            <div className="ln-projector-header">
              <span className="ln-section-label ln-no-margin">HDMI TV / LED Wall Projector</span>
              <span className={`ln-game-badge ${projector.open ? 'is-active' : ''}`}>
                {projector.open
                  ? `Live · ${projector.monitorName || 'Display'}`
                  : isTauri
                    ? 'Ready'
                    : 'Desktop App Only'}
              </span>
            </div>
            <div className="ln-projector-row">
              <select
                aria-label="Target HDMI display"
                className="ln-projector-select"
                value={selectedMonitor}
                onChange={(e) => setSelectedMonitor(Number(e.target.value))}
                disabled={!isTauri || monitors.length === 0}
              >
                {monitors.length === 0 ? (
                  <option value={0}>
                    {isTauri ? 'No displays detected' : 'Available in Desktop App'}
                  </option>
                ) : (
                  monitors.map((m) => (
                    <option key={m.index} value={m.index}>
                      {m.name} · {m.width}×{m.height}
                      {m.isPrimary ? ' (Primary)' : ''}
                    </option>
                  ))
                )}
              </select>
              <button
                type="button"
                className="ln-btn ln-btn-sm"
                title="Refresh connected displays"
                onClick={handleRefreshMonitors}
                disabled={!isTauri}
              >
                ↻
              </button>
              {projector.open && projector.monitorIndex === selectedMonitor ? (
                <button
                  type="button"
                  className="ln-btn ln-btn-sm ln-btn-stop"
                  onClick={handleCloseProjector}
                  disabled={!isTauri || busyAction !== null}
                >
                  ■ Close Projector
                </button>
              ) : (
                <button
                  type="button"
                  className="ln-btn ln-btn-sm ln-btn-primary"
                  onClick={handleOpenProjector}
                  disabled={!isTauri || !status.running || monitors.length === 0 || busyAction !== null}
                >
                  {projector.open ? '↗ Move Projector' : '🖥 Project Fullscreen'}
                </button>
              )}
              {projector.open && projector.monitorIndex !== selectedMonitor && (
                <button
                  type="button"
                  className="ln-btn ln-btn-sm ln-btn-stop"
                  onClick={handleCloseProjector}
                  disabled={!isTauri || busyAction !== null}
                >
                  ■ Close
                </button>
              )}
            </div>
            {projectorError && (
              <div className="ln-projector-error" role="alert">
                {projectorError}
              </div>
            )}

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
          </>
        )}
      </main>

      <SettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        gameState={gameState}
        onFieldChange={handleFieldChange}
        onPatch={sendPatch}
        onSwapTeams={handleSwapTeams}
        showColorOptions={false}
        onToggleColorOptions={() => {}}
        unlockPeriodControls={false}
        onToggleUnlockPeriodControls={() => {}}
        shortcutsEnabled={false}
        onToggleShortcutsEnabled={() => {}}
        onShotClockTenthsModeChange={handleShotClockTenthsModeChange}
        onLogoUpload={handleLogoUpload}
        onLogoReset={handleLogoReset}
      />
    </div>
  );
}
