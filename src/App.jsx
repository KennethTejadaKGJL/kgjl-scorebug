import React, { Suspense, lazy, useState, useEffect } from 'react';

const Overlay = lazy(() => import('./Overlay'));
const ControlPanel = lazy(() => import('./ControlPanel'));
const Launcher = lazy(() => import('./Launcher'));
const Scoreboard = lazy(() => import('./Scoreboard'));
const StatsPanel = lazy(() => import('./StatsPanel'));
const BroadcastPanel = lazy(() => import('./BroadcastPanel'));
const SecondaryOverlay = lazy(() => import('./SecondaryOverlay'));

const PAGE_TITLES = {
  overlay: 'KGJL Scorebug — Overlay',
  overlay2: 'KGJL Scorebug — Overlay 2',
  overlay3: 'KGJL Scorebug — Overlay 3',
  scoreboard: 'KGJL Scorebug — TV Scoreboard',
  stats: 'KGJL Scorebug — Stats Panel (Beta)',
  broadcast: 'KGJL Scorebug — Broadcast Graphics Panel',
  'control-panel': 'KGJL Scorebug — Control Panel',
};

function App() {
  const [mode] = useState(() => {
    const pathname = window.location.pathname.replace(/\/+$/, '').toLowerCase();
    const params = new URLSearchParams(window.location.search);
    if (pathname === '/mainoverlay' || params.get('overlay') === 'true') return 'overlay';
    if (pathname === '/overlay2') return 'overlay2';
    if (pathname === '/overlay3') return 'overlay3';
    if (pathname === '/broadcastpanel') return 'broadcast';
    if (pathname === '/tvscoreboard' || params.get('scoreboard') === 'true') return 'scoreboard';
    if (pathname === '/statspanel' || params.get('stats') === 'true') return 'stats';
    if (pathname === '/controlpanel') return 'control-panel';
    const isTauriAppOrigin =
      '__TAURI_INTERNALS__' in window &&
      (window.location.protocol === 'tauri:' ||
        window.location.hostname === 'tauri.localhost' ||
        window.location.port === '5173');
    if (
      pathname === '/launcher' ||
      params.get('launcher') === 'true' ||
      isTauriAppOrigin
    ) {
      const host = window.location.hostname;
      const isLocal =
        '__TAURI_INTERNALS__' in window ||
        host === 'localhost' ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host === '[::1]';
      if (isLocal) {
        return 'launcher';
      }
    }
    return 'control-panel';
  });

  const [localIp, setLocalIp] = useState(window.location.hostname);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (mode === 'launcher') return;
    document.title = PAGE_TITLES[mode] || 'KGJL Scorebug';
  }, [mode]);

  useEffect(() => {
    if (mode !== 'control-panel') return undefined;

    let cancelled = false;
    fetch('/api/ip')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.ip) {
          setLocalIp(data.ip);
        }
      })
      .catch(() => {
        // Fallback silently to window.location.hostname if /api/ip is unreachable
      });

    return () => {
      cancelled = true;
    };
  }, [mode]);

  if (mode === 'overlay') {
    return (
      <Suspense fallback={null}>
        <Overlay />
      </Suspense>
    );
  }

  if (mode === 'overlay2') {
    return (
      <Suspense fallback={null}>
        <SecondaryOverlay slot="overlay2" />
      </Suspense>
    );
  }

  if (mode === 'overlay3') {
    return (
      <Suspense fallback={null}>
        <SecondaryOverlay slot="overlay3" />
      </Suspense>
    );
  }

  if (mode === 'broadcast') {
    return (
      <Suspense fallback={null}>
        <BroadcastPanel />
      </Suspense>
    );
  }

  if (mode === 'scoreboard') {
    return (
      <Suspense fallback={null}>
        <Scoreboard />
      </Suspense>
    );
  }

  if (mode === 'stats') {
    return (
      <Suspense fallback={null}>
        <StatsPanel />
      </Suspense>
    );
  }

  if (mode === 'launcher') {
    return (
      <Suspense fallback={null}>
        <Launcher />
      </Suspense>
    );
  }

  const portSuffix = window.location.port ? `:${window.location.port}` : '';
  const localOverlayUrl = `${window.location.origin}/MainOverlay`;
  const networkOverlayUrl = `http://${localIp}${portSuffix}/MainOverlay`;

  const handleCopyObsUrl = async () => {
    try {
      await navigator.clipboard.writeText(localOverlayUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable (e.g. non-secure LAN HTTP origin)
      window.prompt('Copy OBS Overlay URL:', localOverlayUrl);
    }
  };

  return (
    <Suspense fallback={null}>
      <ControlPanel
        localIp={localIp}
        networkOverlayUrl={networkOverlayUrl}
        copiedObsUrl={copied}
        onCopyObsUrl={handleCopyObsUrl}
      />
    </Suspense>
  );
}

export default App;
