import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScoreboardUI } from './ScoreboardUI';
import { StandaloneLowerThirdCard } from './StandaloneLowerThird';
import { SecondaryOverlayCanvas } from '../SecondaryOverlay';
import { TvScoreboardCanvas } from '../Scoreboard';
import { markHydrationSnapshot } from '../constants/defaultState';

function useBoxScale(ref, naturalWidth, naturalHeight) {
  const [scale, setScale] = useState(0.18);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const next = Math.min(rect.width / naturalWidth, rect.height / naturalHeight);
        setScale((prev) => (Math.abs(prev - next) > 0.0005 ? next : prev));
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, naturalWidth, naturalHeight]);

  return scale;
}

/**
 * Live 4K /MainOverlay monitor supporting both Full 16:9 view and Lower-Thirds Crop view.
 */
export const MainOverlayMonitor = React.memo(function MainOverlayMonitor({
  gameState,
  cropMode = 'crop',
}) {
  const boxRef = useRef(null);
  // Crop view frames the lower 620px of the 3840x2160 canvas (y=1540..2160) so wings,
  // 3PT gloves, and standalone lower-thirds stay razor-readable in the multi-viewer.
  const isCrop = cropMode === 'crop';
  const natW = isCrop ? 3660 : 3840;
  const natH = isCrop ? 620 : 2160;
  const scale = useBoxScale(boxRef, natW, natH);

  return (
    <div ref={boxRef} className={`mv-viewport ${isCrop ? 'is-crop' : 'is-full169'}`}>
      <div
        className="mv-stage"
        style={{
          width: `${natW}px`,
          height: `${natH}px`,
          transform: `scale(${scale})`,
        }}
      >
        <div
          className="mv-main-offset"
          style={
            isCrop
              ? { top: '-1540px', left: '-90px', width: '3840px', height: '2160px' }
              : { top: '0px', left: '0px', width: '3840px', height: '2160px' }
          }
        >
          <ScoreboardUI gameState={gameState} />
        </div>
      </div>
    </div>
  );
});

/**
 * Live 1920x1080 /Overlay2 or /Overlay3 monitor (supports PGM live air vs PVW peek).
 */
export const SecondaryOutputMonitor = React.memo(function SecondaryOutputMonitor({
  gameState,
  slot,
  showPvw = false,
}) {
  const boxRef = useRef(null);
  const scale = useBoxScale(boxRef, 1920, 1080);
  const isLive = Boolean(gameState.broadcastGraphics?.[slot]?.visible);

  return (
    <div ref={boxRef} className="mv-viewport mv-checker">
      <div className={`mv-sec-wrap ${!isLive && showPvw ? 'is-pvw-ghost' : ''}`}>
        <SecondaryOverlayCanvas
          gameState={gameState}
          slot={slot}
          scale={scale}
          forceVisible={showPvw}
        />
      </div>
      {!isLive && !showPvw && (
        <div className="mv-standby-badge">
          <span>STANDBY · OFF AIR</span>
        </div>
      )}
    </div>
  );
});

/**
 * Live 1920x1080 /TVScoreboard AUX monitor.
 */
export const TvOutputMonitor = React.memo(function TvOutputMonitor({ gameState }) {
  const boxRef = useRef(null);
  const scale = useBoxScale(boxRef, 1920, 1080);

  return (
    <div ref={boxRef} className="mv-viewport mv-tv-bg">
      <div className="mv-tv-center">
        <TvScoreboardCanvas gameState={gameState} scale={scale} />
      </div>
    </div>
  );
});

/**
 * Scaled live PVW (Preview) stage for Standalone Lower-Thirds.
 */
export const StandaloneLowerThirdPreview = React.memo(function StandaloneLowerThirdPreview({
  gameState,
  config,
}) {
  const boxRef = useRef(null);
  const scale = useBoxScale(boxRef, 2240, 390);

  return (
    <div ref={boxRef} className="pvw-l3-viewport">
      <div
        className="pvw-l3-stage"
        style={{
          width: '2240px',
          height: '390px',
          transform: `scale(${scale})`,
        }}
      >
        <StandaloneLowerThirdCard gameState={gameState} config={config} />
      </div>
    </div>
  );
});

/**
 * Scaled live PVW (Preview) stage showing any of the 6 lower-third formats
 * integrated directly onto the Away (left) or Home (right) scorebug wing.
 */
export const WingLowerThirdPreview = React.memo(function WingLowerThirdPreview({
  gameState,
  side = 'left',
  wingConfig,
}) {
  const boxRef = useRef(null);
  const isRight = side === 'right';
  const natW = 2560;
  const natH = 406;
  const scale = useBoxScale(boxRef, natW, natH);

  const pvwState = useMemo(() => {
    const bg = gameState.broadcastGraphics || {};
    const draftWing = {
      ...(isRight ? bg.rightLowerThird : bg.leftLowerThird),
      ...wingConfig,
      visible: true,
    };
    const closedOther = {
      ...(isRight ? bg.leftLowerThird : bg.rightLowerThird),
      visible: false,
    };

    return markHydrationSnapshot({
      ...gameState,
      broadcastGraphics: {
        ...bg,
        scorebugVisible: true,
        leftLowerThird: isRight ? closedOther : draftWing,
        rightLowerThird: isRight ? draftWing : closedOther,
        standaloneLowerThird: {
          ...(bg.standaloneLowerThird || {}),
          visible: false,
        },
      },
    });
  }, [gameState, isRight, wingConfig]);

  return (
    <div ref={boxRef} className="pvw-l3-viewport pvw-wing-static">
      <div
        className="mv-stage"
        style={{
          width: `${natW}px`,
          height: `${natH}px`,
          transform: `scale(${scale})`,
        }}
      >
        <div
          className="mv-main-offset"
          style={{
            top: '-1724px',
            left: isRight ? '-1190px' : '-90px',
            width: '3840px',
            height: '2160px',
          }}
        >
          <ScoreboardUI gameState={pvwState} />
        </div>
      </div>
    </div>
  );
});
