import React, { Suspense, lazy, useState, useEffect } from 'react';

const Overlay = lazy(() => import('./Overlay'));
const ControlPanel = lazy(() => import('./ControlPanel'));
const Launcher = lazy(() => import('./Launcher'));
const Scoreboard = lazy(() => import('./Scoreboard'));
const StatsPanel = lazy(() => import('./StatsPanel'));

const PAGE_TITLES = {
  overlay: 'KGJL Scorebug — Overlay',
  scoreboard: 'KGJL Scorebug — TV Scoreboard',
  stats: 'KGJL Scorebug — Stats Panel (Beta)',
  'control-panel': 'KGJL Scorebug — Control Panel',
};

function App() {
  const [mode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('overlay') === 'true') return 'overlay';
    if (params.get('scoreboard') === 'true') return 'scoreboard';
    if (params.get('stats') === 'true') return 'stats';
    if (params.get('launcher') === 'true' || '__TAURI_INTERNALS__' in window) {
      return 'launcher';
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
  const localOverlayUrl = `${window.location.origin}/?overlay=true`;
  const networkOverlayUrl = `http://${localIp}${portSuffix}/?overlay=true`;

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
