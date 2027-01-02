import React, { useLayoutEffect, useRef, useState } from 'react';
import { ScoreboardUI } from './ScoreboardUI';
import { areScoreboardDisplayEqual } from '../utils/displayCompare';
import './ScoreboardPreview.css';

const arePreviewPropsEqual = (prev, next) =>
  prev.className === next.className &&
  prev.wide === next.wide &&
  (prev.scorebugOnly !== false) === (next.scorebugOnly !== false) &&
  areScoreboardDisplayEqual(
    { ...prev, scorebugOnly: prev.scorebugOnly !== false },
    { ...next, scorebugOnly: next.scorebugOnly !== false },
  );

const ScoreboardPreview = React.memo(function ScoreboardPreview({
  gameState,
  className = '',
  wide = false,
  scorebugOnly = true,
}) {
  const previewRef = useRef(null);
  const cropWidth = wide ? 3660 : 1364;
  const [previewScale, setPreviewScale] = useState(wide ? 0.25 : 0.5);

  useLayoutEffect(() => {
    const el = previewRef.current;
    if (!el) return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          const next = entry.contentRect.width / cropWidth;
          setPreviewScale((prev) => (Math.abs(prev - next) > 0.0005 ? next : prev));
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [cropWidth]);

  return (
    <div
      ref={previewRef}
      className={`cp-preview-shell ${wide ? 'is-wide' : ''} ${className}`.trim()}
    >
      <div className="cp-preview-stage" style={{ transform: `scale(${previewScale})` }}>
        <div className="cp-preview-canvas">
          <ScoreboardUI gameState={gameState} scorebugOnly={scorebugOnly} />
        </div>
      </div>
    </div>
  );
}, arePreviewPropsEqual);

export default ScoreboardPreview;
