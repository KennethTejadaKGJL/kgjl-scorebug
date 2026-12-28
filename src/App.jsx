import React, { useState, useEffect } from 'react';
import Overlay from './Overlay';
import ControlPanel from './ControlPanel';
import Launcher from './Launcher';

function App() {
  const [mode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('overlay') === 'true') return 'overlay';
    if (params.get('launcher') === 'true' || '__TAURI_INTERNALS__' in window) {
      return 'launcher';
    }
    return 'control-panel';
  });

  const isOverlay = mode === 'overlay';
  const isLauncher = mode === 'launcher';

  const [localIp, setLocalIp] = useState(window.location.hostname);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isLauncher) return;
    document.title = isOverlay ? 'KGJL Scorebug — Overlay' : 'KGJL Scorebug — Control Panel';
  }, [isOverlay, isLauncher]);

  useEffect(() => {
    if (isOverlay || isLauncher) return undefined;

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
  }, [isOverlay, isLauncher]);

  if (isOverlay) {
    return <Overlay />;
  }

  if (isLauncher) {
    return <Launcher />;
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
    <div>
      <div className="cp-topbar">
        <a href="?overlay=true" target="_blank" rel="noopener noreferrer" className="cp-topbar-link">
          ↗ OPEN OBS OVERLAY (LOCALHOST)
        </a>
        <a href={networkOverlayUrl} target="_blank" rel="noopener noreferrer" className="cp-topbar-link">
          ↗ OPEN FOR LOCAL NETWORK (IP: {localIp})
        </a>
        <button type="button" className="cp-topbar-copy" onClick={handleCopyObsUrl}>
          {copied ? '✓ COPIED OBS URL' : '⎘ COPY OBS URL'}
        </button>
        <span className="cp-topbar-hint">— Capture as 1920×1080 Browser Source in OBS</span>
      </div>
      <ControlPanel localIp={localIp} />
    </div>
  );
}

export default App;
