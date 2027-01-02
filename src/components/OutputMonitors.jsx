import React, { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ScoreboardUI } from './ScoreboardUI';
import { StandaloneLowerThirdCard } from './StandaloneLowerThird';
import { SideSlabCard } from './SideSlab';
import { TvScoreboardCanvas } from '../Scoreboard';
import { markHydrationSnapshot } from '../constants/defaultState';
import { getOverlaySlotView } from '../utils/displayCompare';

/**
 * Computes an exact integer-pixel fitted frame (width × height) preserving the
 * natural broadcast aspect ratio (e.g. 16:9 or Lower-Third crop) inside a fluid
 * monitor container. Snapping the frame to integer CSS pixels and anchoring the
 * scaled stage at `transform-origin: 0 0` prevents half-pixel bilinear blur on
 * small preview monitors.
 */
function useFittedStage(ref, naturalWidth, naturalHeight) {
  const [fit, setFit] = useState(() => ({
    width: Math.max(1, Math.round(naturalWidth * 0.1)),
    height: Math.max(1, Math.round(naturalHeight * 0.1)),
    scale: 0.1,
  }));

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      const availW = Math.floor(rect.width);
      const availH = Math.floor(rect.height);
      if (availW <= 0 || availH <= 0) return;

      const aspect = naturalWidth / naturalHeight;
      let frameW = availW;
      let frameH = Math.floor(frameW / aspect);
      if (frameH > availH) {
        frameH = availH;
        frameW = Math.floor(frameH * aspect);
      }
      frameW = Math.max(1, frameW);
      frameH = Math.max(1, frameH);
      const scale = frameW / naturalWidth;

      setFit((prev) =>
        prev.width === frameW && prev.height === frameH
          ? prev
          : { width: frameW, height: frameH, scale },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, naturalWidth, naturalHeight]);

  return fit;
}

function SafeGuidesOverlay({ compact = false }) {
  return (
    <div className={`mv-safe-guides ${compact ? 'is-compact' : ''}`} aria-hidden="true">
      <div className="mv-safe-action">
        {!compact && <span>93% ACTION</span>}
      </div>
      <div className="mv-safe-title">
        {!compact && <span>90% TITLE</span>}
      </div>
    </div>
  );
}

/**
 * Unified Live 4K Broadcast Output Monitor for /MainOverlay ('main'),
 * /Overlay2 ('overlay2'), and /Overlay3 ('overlay3').
 * Renders inside an exact integer-pixel 16:9 (or L3 crop) frame so previews
 * stay crisp and sharp at both Hero Program and miniature side-monitor sizes.
 */
export const OverlayOutputMonitor = React.memo(function OverlayOutputMonitor({
  gameState,
  outputSlot = 'main',
  cropMode = 'full',
  showStandby = false,
  safeGuides = false,
  paused = false,
  compact = false,
}) {
  const boxRef = useRef(null);
  const isCrop = cropMode === 'crop';
  const natW = isCrop ? 3660 : 3840;
  const natH = isCrop ? 620 : 2160;
  const fit = useFittedStage(boxRef, natW, natH);

  const slotView = getOverlaySlotView(gameState.broadcastGraphics, outputSlot);
  const hasAnyGraphicOnAir =
    Boolean(slotView.scorebugVisible) ||
    Boolean(slotView.standaloneLowerThird?.visible) ||
    Boolean(slotView.sideSlabVisible);

  if (paused && !hasAnyGraphicOnAir) {
    return (
      <div
        ref={boxRef}
        className={`mv-viewport is-paused ${isCrop ? 'is-crop' : 'is-full169'} ${compact ? 'is-compact' : ''}`}
      >
        <div className="mv-standby-badge">
          <span>{compact ? '⚡ PAUSED' : '⚡ LOW-CPU · STANDBY PAUSED'}</span>
        </div>
      </div>
    );
  }

  return (
    <div
      ref={boxRef}
      className={`mv-viewport ${isCrop ? 'is-crop' : 'is-full169'} ${compact ? 'is-compact' : ''}`}
    >
      <div
        className="mv-frame"
        style={{ width: `${fit.width}px`, height: `${fit.height}px` }}
      >
        <div
          className="mv-stage"
          style={{
            width: `${natW}px`,
            height: `${natH}px`,
            transform: `scale(${fit.scale})`,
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
            <ScoreboardUI gameState={gameState} outputSlot={outputSlot} />
          </div>
        </div>
        {safeGuides && <SafeGuidesOverlay compact={compact} />}
        {showStandby && !hasAnyGraphicOnAir && (
          <div className="mv-standby-badge">
            <span>{compact ? 'STANDBY' : 'STANDBY · TRANSPARENT'}</span>
          </div>
        )}
      </div>
    </div>
  );
});

/**
 * Convenience wrapper for the primary /MainOverlay monitor.
 */
export const MainOverlayMonitor = React.memo(function MainOverlayMonitor({
  gameState,
  cropMode = 'full',
  safeGuides = false,
}) {
  return (
    <OverlayOutputMonitor
      gameState={gameState}
      outputSlot="main"
      cropMode={cropMode}
      safeGuides={safeGuides}
    />
  );
});

/**
 * Live 1920x1080 /TVScoreboard AUX monitor inside an exact integer-pixel 16:9 frame.
 */
export const TvOutputMonitor = React.memo(function TvOutputMonitor({
  gameState,
  safeGuides = false,
  paused = false,
  compact = false,
}) {
  const boxRef = useRef(null);
  const fit = useFittedStage(boxRef, 1920, 1080);

  if (paused) {
    return (
      <div ref={boxRef} className={`mv-viewport mv-tv-bg is-paused ${compact ? 'is-compact' : ''}`}>
        <div className="mv-standby-badge">
          <span>{compact ? '⚡ PAUSED' : '⚡ LOW-CPU · AUX PAUSED'}</span>
        </div>
      </div>
    );
  }

  return (
    <div ref={boxRef} className={`mv-viewport mv-tv-bg ${compact ? 'is-compact' : ''}`}>
      <div
        className="mv-frame mv-frame-tv"
        style={{ width: `${fit.width}px`, height: `${fit.height}px` }}
      >
        <div className="mv-tv-center">
          <TvScoreboardCanvas gameState={gameState} scale={fit.scale} />
        </div>
        {safeGuides && <SafeGuidesOverlay compact={compact} />}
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
  safeGuides = false,
}) {
  const boxRef = useRef(null);
  const fit = useFittedStage(boxRef, 2240, 390);

  return (
    <div ref={boxRef} className="pvw-l3-viewport">
      <div
        className="pvw-l3-frame"
        style={{ width: `${fit.width}px`, height: `${fit.height}px` }}
      >
        <div
          className="pvw-l3-stage"
          style={{
            width: '2240px',
            height: '390px',
            transform: `scale(${fit.scale})`,
          }}
        >
          <StandaloneLowerThirdCard gameState={gameState} config={config} />
        </div>
      </div>
      {safeGuides && <SafeGuidesOverlay />}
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
  safeGuides = false,
}) {
  const boxRef = useRef(null);
  const isRight = side === 'right';
  const natW = 2560;
  const natH = 406;
  const fit = useFittedStage(boxRef, natW, natH);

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
        className="pvw-l3-frame"
        style={{ width: `${fit.width}px`, height: `${fit.height}px` }}
      >
        <div
          className="mv-stage"
          style={{
            width: `${natW}px`,
            height: `${natH}px`,
            transform: `scale(${fit.scale})`,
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
            <ScoreboardUI gameState={pvwState} outputSlot="main" />
          </div>
        </div>
      </div>
      {safeGuides && <SafeGuidesOverlay />}
    </div>
  );
});

/**
 * Scaled live PVW (Preview) stage for the Center Bottom Ticker (1324x82).
 */
export const CenterTickerPreview = React.memo(function CenterTickerPreview({
  gameState,
  tickerConfig,
  bannerText,
}) {
  const boxRef = useRef(null);
  const natW = 1324;
  const natH = 82;
  const fit = useFittedStage(boxRef, natW, natH);

  const pvwState = useMemo(() => {
    const bg = gameState.broadcastGraphics || {};
    return markHydrationSnapshot({
      ...gameState,
      banner: bannerText !== undefined ? bannerText : gameState.banner,
      broadcastGraphics: {
        ...bg,
        scorebugVisible: true,
        centerTicker: {
          ...(bg.centerTicker || {}),
          ...tickerConfig,
        },
      },
    });
  }, [gameState, tickerConfig, bannerText]);

  return (
    <div ref={boxRef} className="pvw-ticker-viewport">
      <div
        className="pvw-l3-frame"
        style={{ width: `${fit.width}px`, height: `${fit.height}px` }}
      >
        <div
          className="mv-stage"
          style={{
            width: `${natW}px`,
            height: `${natH}px`,
            transform: `scale(${fit.scale})`,
          }}
        >
          <div
            className="mv-main-offset"
            style={{
              top: '-2012px',
              left: '-1258px',
              width: '3840px',
              height: '2160px',
            }}
          >
            <ScoreboardUI gameState={pvwState} outputSlot="main" />
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * Scaled live PVW (Preview) stage for the Broadcast Side Slab (720x1040).
 */
export const SideSlabPreview = React.memo(function SideSlabPreview({
  gameState,
  sideSlabConfig,
  safeGuides = false,
  replayKey = 0,
}) {
  const boxRef = useRef(null);
  const natW = 720;
  const natH = 1040;
  const fit = useFittedStage(boxRef, natW, natH);

  return (
    <div ref={boxRef} className="pvw-slab-viewport">
      <div
        className="pvw-l3-frame"
        style={{ width: `${fit.width}px`, height: `${fit.height}px` }}
      >
        <div
          className="mv-stage pvw-slab-stage"
          style={{
            width: `${natW}px`,
            height: `${natH}px`,
            transform: `scale(${fit.scale})`,
          }}
        >
          <SideSlabCard
            key={replayKey}
            gameState={gameState}
            config={sideSlabConfig}
            previewMode
          />
        </div>
      </div>
      {safeGuides && <SafeGuidesOverlay />}
    </div>
  );
});
