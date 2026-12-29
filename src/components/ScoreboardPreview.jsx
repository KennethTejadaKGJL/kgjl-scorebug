import React, { useLayoutEffect, useRef, useState } from 'react';
import { ScoreboardUI } from './ScoreboardUI';
import { areScoreboardDisplayEqual } from '../utils/displayCompare';

const arePreviewPropsEqual = (prev, next) =>
  prev.className === next.className && areScoreboardDisplayEqual(prev, next);

const ScoreboardPreview = React.memo(function ScoreboardPreview({ gameState, className = '' }) {
  const previewRef = useRef(null);
  const [previewScale, setPreviewScale] = useState(0.5);

  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          // Cropped scorebug is 1364px wide on the native 3840x2160 (4K) canvas
          const next = entry.contentRect.width / 1364;
          setPreviewScale((prev) => (Math.abs(prev - next) > 0.0005 ? next : prev));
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
}, arePreviewPropsEqual);

export default ScoreboardPreview;
