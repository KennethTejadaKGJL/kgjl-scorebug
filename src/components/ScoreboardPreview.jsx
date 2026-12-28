import React, { useLayoutEffect, useRef, useState } from 'react';
import { ScoreboardUI } from '../Overlay';

export default function ScoreboardPreview({ gameState, className = '' }) {
  const previewRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.5);

  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          // Cropped scorebug is exactly 682px wide on the 1920x1080 canvas
          setPreviewScale(entry.contentRect.width / 682);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={previewRef} className={`cp-preview-shell ${className}`.trim()}>
      <div className="cp-preview-stage" style={{ transform: `scale(${previewScale})` }}>
        <div className="cp-preview-canvas">
          <ScoreboardUI gameState={gameState} />
        </div>
      </div>
    </div>
  );
}
