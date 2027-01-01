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
    minimizeToTray: false,
    version: '0.6.1',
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
  const [activePage, setActivePage] = useState('dashboard');
  const [clients, setClients] = useState([]);
  const [blockedIps, setBlockedIps] = useState([]);
  const [clientActionError, setClientActionError] = useState(null);
  const [monitors, setMonitors] = useState([]);
  const [selectedMonitor, setSelectedMonitor] = useState(0);
  const [projector, setProjector] = useState({ open: false, monitorIndex: null, monitorName: null });
  const [projectorError, setProjectorError] = useState(null);
  const [windowError, setWindowError] = useState(null);

  useEffect(() => {
    syncUiPreferencesFromServer(gameState.uiTheme, gameState.uiStyle);
  }, [gameState.uiTheme, gameState.uiStyle]);

  const previewRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.42);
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

  // Connect to Tauri backend events & commands (or browser preview fallback when /Launcher)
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

    // Browser preview fallback (/Launcher)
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

  // Auto-scroll live logs when viewing the Logs page
  useEffect(() => {
    if (activePage === 'logs' && autoScroll && logEndRef.current) {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [logs, autoScroll, activePage]);

  const parsedPort = Number(portInput);
  const isPortValid = Number.isInteger(parsedPort) && parsedPort >= 1024 && parsedPort <= 65535;
  const portChanged = isPortValid && parsedPort !== status.port;

  const handleStart = async () => {
    if (!isTauri || !isPortValid) return;
    setWindowError(null);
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
    setWindowError(null);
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
    setWindowError(null);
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

  const openAppWindow = useCallback(
    async (view, fallbackUrl) => {
      setWindowError(null);
      if (isTauri) {
        try {
          await invoke('open_app_window', { view });
        } catch (err) {
          setWindowError(String(err));
        }
      } else {
        window.open(fallbackUrl, '_blank', 'noopener,noreferrer');
      }
    },
    [isTauri],
  );

  const openExternalUrl = useCallback(
    async (url) => {
      setWindowError(null);
      if (isTauri) {
        try {
          await invoke('open_external_url', { url });
        } catch (err) {
          setWindowError(String(err));
        }
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    },
    [isTauri],
  );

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

  const errorLogCount = useMemo(
    () => logs.filter((entry) => entry.level === 'ERROR' || entry.level === 'WARN').length,
    [logs],
  );

  const latestLog = logs.length > 0 ? logs[logs.length - 1] : null;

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
    [isTauri],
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
    [sendPatch],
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
    [sendPatch],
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
    [sendPatch],
  );

  const handleLogoReset = useCallback(
    (target) => {
      if (target === 'mainLogo') sendPatch({ mainLogo: null });
      else sendPatch({ [target]: { logo: null } });
    },
    [sendPatch],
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
      ? `Running :${status.port}`
      : 'Stopped';

  const workspaceItems = [
    {
      id: 'control',
      title: 'Control Panel',
      route: '/',
      hint: 'Scores, clocks, timeouts & fouls',
      url: localUrl,
      copyKey: 'control',
      windowVariant: 'ln-btn-primary',
      badge: 'Core',
    },
    {
      id: 'broadcast',
      title: 'Broadcast Panel',
      route: '/BroadcastPanel',
      hint: 'Lower-thirds, graphics & multi-overlay playout',
      url: broadcastUrl,
      copyKey: 'broadcast',
      windowVariant: 'ln-btn-accent',
      badge: 'Playout',
    },
    {
      id: 'stats',
      title: 'Stats Panel',
      route: '/StatsPanel',
      hint: 'FIBA shot chart & player tracking',
      url: statsUrl,
      copyKey: 'stats',
      windowVariant: '',
      badge: 'Beta',
    },
  ];

  const outputItems = [
    {
      id: 'main-overlay',
      title: 'Main Overlay',
      route: '/MainOverlay',
      spec: '4K OBS',
      url: overlayUrl,
      copyKey: 'obs',
      primaryCopy: true,
    },
    {
      id: 'overlay2',
      title: 'Overlay 2',
      route: '/Overlay2',
      spec: '4K OBS',
      url: overlay2Url,
      copyKey: 'ov2',
      primaryCopy: false,
    },
    {
      id: 'overlay3',
      title: 'Overlay 3',
      route: '/Overlay3',
      spec: '4K OBS',
      url: overlay3Url,
      copyKey: 'ov3',
      primaryCopy: false,
    },
    {
      id: 'scoreboard',
      title: 'TV Scoreboard',
      route: '/TVScoreboard',
      spec: '1080p',
      url: scoreboardUrl,
      copyKey: 'tv',
      primaryCopy: false,
    },
  ];

  return (
    <div className="ln">
      {/* Unified Studio Command Topbar */}
      <header className="ln-topbar">
        <div className="ln-brand">
          <img src={mainLogoAsset} alt="KGJL Logo" className="ln-logo" />
          <div className="ln-brand-text">
            <div className="ln-title-row">
              <h1 className="ln-title">KGJL Scorebug</h1>
              <span className="ln-version">v{status.version}</span>
            </div>
            <p className="ln-subtitle">Broadcast Server · by Kenneth Tejada</p>
          </div>
        </div>

        <nav className="ln-nav" aria-label="Launcher Pages">
          <button
            type="button"
            className={`ln-nav-tab ${activePage === 'dashboard' ? 'is-active' : ''}`}
            aria-current={activePage === 'dashboard' ? 'page' : undefined}
            onClick={() => setActivePage('dashboard')}
          >
            Dashboard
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
          <button
            type="button"
            className={`ln-nav-tab ${activePage === 'logs' ? 'is-active' : ''}`}
            aria-current={activePage === 'logs' ? 'page' : undefined}
            onClick={() => setActivePage('logs')}
          >
            Logs
            <span className={`ln-nav-count ${errorLogCount > 0 ? 'is-warn' : ''}`}>
              {logs.length}
            </span>
          </button>
        </nav>

        <div className="ln-topbar-right">
          <span className={`ln-pill ${statusBadgeClass}`} title={status.running ? localUrl : 'Server stopped'}>
            <span className="ln-dot" aria-hidden="true" />
            {statusBadgeLabel}
          </span>
          <button
            type="button"
            className="ln-btn ln-btn-sm"
            title="Open Broadcast & Appearance Settings"
            onClick={() => setSettingsOpen(true)}
            disabled={!status.running}
          >
            ⚙ Settings
          </button>
        </div>
      </header>

      <main className="ln-body">
        {status.error && (
          <div className="ln-alert" role="alert">
            <strong>Server Error:</strong> {status.error}
          </div>
        )}
        {windowError && (
          <div className="ln-alert" role="alert">
            <strong>Window Error:</strong> {windowError}
          </div>
        )}

        {activePage === 'clients' ? (
          <div className="ln-page-stack">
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
                <div className="ln-inline-error" role="alert">
                  {clientActionError}
                </div>
              )}

              {!isTauri ? (
                <div className="ln-clients-empty">
                  Client management is only available in the host Desktop Launcher app.
                </div>
              ) : clients.length === 0 ? (
                <div className="ln-clients-empty">
                  No clients currently connected. Open a workspace window, OBS Overlay, TV Scoreboard, or scan the QR code from a phone/tablet to see them here.
                </div>
              ) : (
                <div className="ln-clients-list">
                  {clients.map((client) => (
                    <div key={client.id} className="ln-client-row">
                      <div className="ln-client-main">
                        <div className="ln-client-top">
                          <span className="ln-client-role">{client.role}</span>
                          <code className="ln-client-page">{client.page}</code>
                          {client.isLocal && <span className="ln-game-badge">Host PC</span>}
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
          </div>
        ) : activePage === 'logs' ? (
          <section className="ln-card ln-logs-page-card">
            <div className="ln-logs-toolbar">
              <div className="ln-logs-left">
                <span className="ln-section-label ln-no-margin">Live Server &amp; Game Logs</span>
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
                <button
                  type="button"
                  className="ln-btn ln-btn-sm"
                  onClick={() => isTauri && invoke('open_logs_dir')}
                  disabled={!isTauri}
                  title="Open Logs folder in file explorer"
                >
                  📂 Logs
                </button>
                <button
                  type="button"
                  className="ln-btn ln-btn-sm"
                  onClick={() => isTauri && invoke('open_data_dir')}
                  disabled={!isTauri}
                  title="Open Data folder in file explorer"
                >
                  🗂 Data
                </button>
              </div>
            </div>

            <LogStream filteredLogs={filteredLogs} logEndRef={logEndRef} />
          </section>
        ) : (
          <div className="ln-dashboard">
            {/* Row 1: Live Scorebug Monitor + Server Engine */}
            <div className="ln-row-grid">
              <section className="ln-card ln-monitor-card">
                <div className="ln-card-header">
                  <div className="ln-card-title-group">
                    <span className="ln-section-label">Live Monitor</span>
                    <span className={`ln-game-badge ${gameState.isGameActive ? 'is-active' : ''}`}>
                      {gameState.isGameActive
                        ? `Active · ${gameState.period} · ${gameState.clock}`
                        : 'Standby'}
                    </span>
                  </div>
                  <div className="ln-btn-group">
                    <button
                      type="button"
                      className="ln-btn ln-btn-xs ln-btn-accent"
                      onClick={() => openAppWindow('main-overlay', overlayUrl)}
                      disabled={!status.running}
                      title="Preview 4K Main Overlay in a native app window"
                    >
                      ▣ Window
                    </button>
                    <button
                      type="button"
                      className="ln-btn ln-btn-xs"
                      onClick={() => openExternalUrl(overlayUrl)}
                      disabled={!status.running}
                      title="Open 4K Main Overlay in your default external browser"
                    >
                      ↗ Browser
                    </button>
                  </div>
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

              <section className="ln-card ln-engine-card">
                <div className="ln-card-header">
                  <div className="ln-card-title-group">
                    <span className="ln-section-label">Server Engine</span>
                  </div>
                  <div className="ln-btn-group">
                    <button
                      type="button"
                      className="ln-btn ln-btn-xs"
                      onClick={() => isTauri && invoke('open_logs_dir')}
                      disabled={!isTauri}
                      title="Open Logs folder"
                    >
                      📂 Logs
                    </button>
                    <button
                      type="button"
                      className="ln-btn ln-btn-xs"
                      onClick={() => isTauri && invoke('open_data_dir')}
                      disabled={!isTauri}
                      title="Open Data folder"
                    >
                      🗂 Data
                    </button>
                  </div>
                </div>

                <div className="ln-engine-controls">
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
                      className="ln-btn ln-btn-xs ln-btn-accent"
                      onClick={handleRestart}
                      disabled={!isTauri || busyAction !== null}
                    >
                      Apply
                    </button>
                  )}
                  <code className="ln-port-url" title={status.running ? localUrl : 'Server stopped'}>
                    {status.running ? `localhost:${status.port}` : 'Server stopped'}
                  </code>
                </div>

                <label className="ln-tray-toggle" htmlFor="tray-toggle">
                  <input
                    id="tray-toggle"
                    type="checkbox"
                    checked={status.minimizeToTray}
                    onChange={handleToggleMinimizeToTray}
                  />
                  <span className="ln-tray-copy">
                    <span>Minimize to system tray on close</span>
                    <span className="ln-tray-hint">
                      Keep OFF so KGJL Scorebug stays visible in Task Manager Apps.
                    </span>
                  </span>
                </label>
              </section>
            </div>

            {/* Row 2: Workspaces + Broadcast Outputs (left) | HDMI Projector + Mobile LAN (right) */}
            <div className="ln-row-grid ln-row-main">
              <div className="ln-col-stack">
                {/* Operator Workspaces */}
                <section className="ln-card">
                  <div className="ln-card-header">
                    <div className="ln-card-title-group">
                      <span className="ln-section-label">Operator Workspaces</span>
                      <span className="ln-game-badge">App Window · Browser</span>
                    </div>
                  </div>
                  <div className="ln-route-list">
                    {workspaceItems.map((item) => (
                      <div key={item.id} className="ln-route-row">
                        <div className="ln-route-info">
                          <div className="ln-route-title-row">
                            <span className="ln-route-title">{item.title}</span>
                            <code className="ln-route-path">{item.route}</code>
                          </div>
                          <span className="ln-route-hint">{item.hint}</span>
                        </div>
                        <div className="ln-route-actions">
                          <button
                            type="button"
                            className={`ln-btn ln-btn-sm ${item.windowVariant}`}
                            onClick={() => openAppWindow(item.id, item.url)}
                            disabled={!status.running}
                            title={`Open ${item.title} in a native KGJL Scorebug window`}
                          >
                            ▣ Window
                          </button>
                          <button
                            type="button"
                            className="ln-btn ln-btn-sm"
                            onClick={() => openExternalUrl(item.url)}
                            disabled={!status.running}
                            title={`Open ${item.title} in external browser`}
                            aria-label={`Open ${item.title} in external browser`}
                          >
                            ↗ Browser
                          </button>
                          <button
                            type="button"
                            className="ln-btn ln-btn-sm ln-btn-icon"
                            onClick={() => copyText(item.copyKey, item.url)}
                            title={`Copy ${item.url}`}
                            aria-label={`Copy ${item.title} URL`}
                          >
                            {copiedTarget === item.copyKey ? '✓' : '⎘'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* Broadcast Outputs & OBS Sources */}
                <section className="ln-card">
                  <div className="ln-card-header">
                    <div className="ln-card-title-group">
                      <span className="ln-section-label">Broadcast Outputs &amp; OBS Sources</span>
                      <span className="ln-game-badge">4K / 1080p</span>
                    </div>
                  </div>
                  <div className="ln-route-list">
                    {outputItems.map((item) => (
                      <div key={item.id} className="ln-route-row ln-route-row-compact">
                        <div className="ln-route-info">
                          <div className="ln-route-title-row">
                            <span className="ln-route-title">{item.title}</span>
                            <code className="ln-route-path">{item.route}</code>
                            <span className="ln-spec-tag">{item.spec}</span>
                          </div>
                        </div>
                        <div className="ln-route-actions">
                          <button
                            type="button"
                            className={`ln-btn ln-btn-xs ${item.primaryCopy ? 'ln-btn-accent' : ''}`}
                            onClick={() => copyText(item.copyKey, item.url)}
                            title={`Copy ${item.url} for OBS Browser Source`}
                          >
                            {copiedTarget === item.copyKey ? '✓ Copied' : '⎘ Copy URL'}
                          </button>
                          <button
                            type="button"
                            className="ln-btn ln-btn-xs"
                            onClick={() => openAppWindow(item.id, item.url)}
                            disabled={!status.running}
                            title={`Preview ${item.title} in a native KGJL Scorebug window`}
                          >
                            ▣ Window
                          </button>
                          <button
                            type="button"
                            className="ln-btn ln-btn-xs ln-btn-icon"
                            onClick={() => openExternalUrl(item.url)}
                            disabled={!status.running}
                            title={`Open ${item.title} in external browser`}
                            aria-label={`Open ${item.title} in external browser`}
                          >
                            ↗
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="ln-col-stack">
                {/* HDMI TV / LED Wall Fullscreen Projector */}
                <section className="ln-card">
                  <div className="ln-card-header">
                    <div className="ln-card-title-group">
                      <span className="ln-section-label">HDMI TV / LED Wall</span>
                    </div>
                    <span className={`ln-game-badge ${projector.open ? 'is-active' : ''}`}>
                      {projector.open
                        ? `Live · ${projector.monitorName || 'Display'}`
                        : isTauri
                          ? 'Ready'
                          : 'Desktop App'}
                    </span>
                  </div>
                  <div className="ln-projector-stack">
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
                        className="ln-btn ln-btn-sm ln-btn-icon"
                        title="Refresh connected displays"
                        aria-label="Refresh connected displays"
                        onClick={handleRefreshMonitors}
                        disabled={!isTauri}
                      >
                        ↻
                      </button>
                    </div>
                    <div className="ln-projector-actions">
                      {projector.open && projector.monitorIndex === selectedMonitor ? (
                        <button
                          type="button"
                          className="ln-btn ln-btn-sm ln-btn-stop ln-flex-1"
                          onClick={handleCloseProjector}
                          disabled={!isTauri || busyAction !== null}
                        >
                          ■ Close Projector
                        </button>
                      ) : (
                        <button
                          type="button"
                          className="ln-btn ln-btn-sm ln-btn-primary ln-flex-1"
                          onClick={handleOpenProjector}
                          disabled={
                            !isTauri ||
                            !status.running ||
                            monitors.length === 0 ||
                            busyAction !== null
                          }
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
                    <span className="ln-subtle-hint">
                      Direct fullscreen TV Scoreboard output · Press Esc on projector to close.
                    </span>
                    {projectorError && (
                      <div className="ln-inline-error" role="alert">
                        {projectorError}
                      </div>
                    )}
                  </div>
                </section>

                {/* Mobile & Tablet LAN Control */}
                <section className="ln-card ln-lan-card">
                  <div className="ln-card-header">
                    <div className="ln-card-title-group">
                      <span className="ln-section-label">Mobile &amp; Tablet LAN</span>
                    </div>
                    <span className="ln-game-badge">Same Wi-Fi</span>
                  </div>
                  <div className="ln-lan-body">
                    <div className="ln-qr-box">
                      {qrDataUrl ? (
                        <img src={qrDataUrl} alt={`QR code for ${lanUrl}`} className="ln-qr-img" />
                      ) : (
                        <div className="ln-qr-placeholder">QR…</div>
                      )}
                    </div>
                    <div className="ln-lan-details">
                      <p className="ln-qr-hint">
                        Scan on any phone or tablet on the same network to control scores &amp; clocks remotely.
                      </p>
                      <code className="ln-qr-url" title={lanUrl}>
                        {lanUrl}
                      </code>
                      <div className="ln-btn-group">
                        <button
                          type="button"
                          className="ln-btn ln-btn-xs ln-flex-1"
                          onClick={() => copyText('lan', lanUrl)}
                        >
                          {copiedTarget === 'lan' ? '✓ Copied' : '⎘ Copy LAN'}
                        </button>
                        <button
                          type="button"
                          className="ln-btn ln-btn-xs"
                          onClick={() => openExternalUrl(lanUrl)}
                          disabled={!status.running}
                          title="Open LAN Control Panel URL in external browser"
                        >
                          ↗ Browser
                        </button>
                      </div>
                    </div>
                  </div>
                </section>
              </div>
            </div>

            {/* Bottom Compact Activity Strip */}
            <section className="ln-activity-strip" aria-label="Latest server activity">
              <div className="ln-activity-main">
                <span className="ln-section-label ln-no-margin">Activity</span>
                {latestLog ? (
                  <>
                    <span className="ln-log-time">{latestLog.timestamp}</span>
                    <span className={`ln-log-level is-${latestLog.level.toLowerCase()}`}>
                      {latestLog.level}
                    </span>
                    <span className="ln-activity-msg">{latestLog.message}</span>
                  </>
                ) : (
                  <span className="ln-activity-msg is-empty">Waiting for server events…</span>
                )}
              </div>
              <button
                type="button"
                className="ln-btn ln-btn-xs"
                onClick={() => setActivePage('logs')}
              >
                Open Logs ({logs.length}) →
              </button>
            </section>
          </div>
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
