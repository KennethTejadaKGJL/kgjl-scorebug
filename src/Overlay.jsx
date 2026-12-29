import React, { useLayoutEffect, useRef, useState } from 'react';
import { useScorebugSync } from './hooks/useScorebugSync';
import { ScoreboardUI } from './components/ScoreboardUI';
import { areScoreboardDisplayEqual } from './utils/displayCompare';

const OVERLAY_WIDTH = 3840;
const OVERLAY_HEIGHT = 2160;

const hasOverlayVisualChange = (prev, next) =>
  !areScoreboardDisplayEqual({ gameState: prev }, { gameState: next });

const getInitialScale = () => {
  if (typeof window === 'undefined') return 1;
  const w = window.innerWidth || OVERLAY_WIDTH;
  const h = window.innerHeight || OVERLAY_HEIGHT;
  return Math.min(w / OVERLAY_WIDTH, h / OVERLAY_HEIGHT);
};

export default function Overlay() {
  const { gameState } = useScorebugSync({
    role: 'Overlay',
    shouldCommitState: hasOverlayVisualChange,
  });
  const stageRef = useRef(null);
  const [scale, setScale] = useState(getInitialScale);

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return undefined;

    const updateScale = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const next = Math.min(rect.width / OVERLAY_WIDTH, rect.height / OVERLAY_HEIGHT);
        setScale((prev) => (Math.abs(prev - next) > 0.0005 ? next : prev));
      }
    };

    updateScale();
    const observer = new ResizeObserver(updateScale);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const isNative4K = Math.abs(scale - 1) < 0.0005;

  return (
    <div ref={stageRef} className="overlay-stage">
      <div
        className="overlay-scale-wrap"
        style={isNative4K ? undefined : { transform: `scale(${scale})` }}
      >
        <ScoreboardUI gameState={gameState} />
      </div>
    </div>
  );
}
