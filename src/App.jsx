import React, { useState, useEffect } from 'react';
import Overlay from './Overlay';
import ControlPanel from './ControlPanel';

function App() {
  const [isOverlay, setIsOverlay] = useState(false);
  const [localIp, setLocalIp] = useState(window.location.hostname);

  useEffect(() => {
    // Check URL search params
    const params = new URLSearchParams(window.location.search);
    if (params.get('overlay') === 'true') {
      setIsOverlay(true);
    }
    
    // Fetch local network IP from standalone API
    fetch('/api/ip')
      .then(res => res.json())
      .then(data => {
        if (data && data.ip) {
          setLocalIp(data.ip);
        }
      })
      .catch(console.error);
  }, []);

  if (isOverlay) {
    return <Overlay />;
  }

  return (
    <div>
      <div style={{backgroundColor: '#1a1d2e', color: '#8ba3ff', padding: '10px 16px', textAlign: 'center', fontFamily: 'var(--font-sports)', fontSize: '13px', fontWeight: 600, fontStretch: '75%', letterSpacing: '1px', borderBottom: '1px solid rgba(99,130,255,0.15)', display: 'flex', justifyContent: 'center', gap: '20px'}}>
        <a href="?overlay=true" target="_blank" style={{color: '#8ba3ff', textDecoration: 'none'}}>
          ↗ OPEN OBS OVERLAY (LOCALHOST)
        </a>
        <a href={`http://${localIp}:${window.location.port}/?overlay=true`} target="_blank" style={{color: '#8ba3ff', textDecoration: 'none'}}>
          ↗ OPEN FOR LOCAL NETWORK (IP: {localIp})
        </a>
        <span style={{color: '#3b3f4f'}}>— Capture that tab in OBS</span>
      </div>
      <ControlPanel localIp={localIp} />
    </div>
  );
}

export default App;
