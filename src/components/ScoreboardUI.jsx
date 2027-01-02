import React, { useState, useEffect, useMemo } from 'react';
import '../Overlay.css';
import { formatGameClock, formatShotClock, getPeriodDisplayState } from '../utils/clock';
import { areScoreboardDisplayEqual, getOverlaySlotView } from '../utils/displayCompare';
import { isHydrationSnapshot } from '../constants/defaultState';
import { getThreePointPalette, getTickerThemePalette } from '../utils/color';
import { getWingHeaderMeta } from '../constants/lowerThirdFormats';
import { ThreePointGloveBurst } from './ThreePointGlove';
import { StandaloneLowerThirdLayer } from './StandaloneLowerThird';
import { SideSlabLayer } from './SideSlab';
import { WingHeaderTab, WingLowerThirdContent } from './WingLowerThird';
import leftTeamLogoAsset from '../assets/left-team-logo.webp';
import rightTeamLogoAsset from '../assets/right-team-logo.webp';
import mainLogoAsset from '../assets/logo.webp';

const THREE_POINT_DURATION_MS = 1260;

function useThreePointEffect(score, isHydration) {
  const [effect, setEffect] = useState({
    prevScore: score,
    oldScore: null,
    active: false,
    animKey: 0,
  });

  if (score !== effect.prevScore) {
    const delta = score - effect.prevScore;
    if (!isHydration && delta === 3) {
      setEffect({
        prevScore: score,
        oldScore: effect.prevScore,
        active: true,
        animKey: effect.animKey + 1,
      });
    } else {
      setEffect({
        prevScore: score,
        oldScore: null,
        active: false,
        animKey: effect.animKey,
      });
    }
  }

  useEffect(() => {
    if (!effect.active) return undefined;
    const timer = setTimeout(() => {
      setEffect((prev) => (prev.active ? { ...prev, active: false, oldScore: null } : prev));
    }, THREE_POINT_DURATION_MS);
    return () => clearTimeout(timer);
  }, [effect.active, effect.animKey]);

  return effect;
}

const AnimatedScore = React.memo(function AnimatedScore({
  score,
  className,
  color,
  isHydration = false,
  threePt = null,
  threePtFlashColor = '#c9a24b',
}) {
  const [animState, setAnimState] = useState({
    prevScore: score,
    oldScore: null,
    isDecreasing: false,
    animKey: 0,
  });

  if (score !== animState.prevScore) {
    const diff = Math.abs(score - animState.prevScore);
    if (isHydration || threePt?.active || diff > 3) {
      setAnimState({
        prevScore: score,
        oldScore: null,
        isDecreasing: false,
        animKey: animState.animKey,
      });
    } else {
      setAnimState({
        prevScore: score,
        oldScore: animState.prevScore,
        isDecreasing: score < animState.prevScore,
        animKey: animState.animKey + 1,
      });
    }
  }

  useEffect(() => {
    if (animState.oldScore === null) return undefined;
    const timer = setTimeout(() => {
      setAnimState((prev) => (prev.oldScore !== null ? { ...prev, oldScore: null } : prev));
    }, 400);
    return () => clearTimeout(timer);
  }, [animState.animKey, animState.oldScore]);

  const oldClass = animState.isDecreasing ? 'score-whole-old-down' : 'score-whole-old-up';
  const newClass = animState.isDecreasing ? 'score-whole-new-down' : 'score-whole-new-up';
  const isThreePt = Boolean(threePt?.active && threePt.oldScore !== null);

  return (
    <div
      className={`score-whole-container ${className} ${isThreePt ? 'is-three-pt' : ''}`}
      style={{ color }}
    >
      {isThreePt ? (
        <div
          className="score-3pt-wrapper"
          key={`3pt-${threePt.animKey}`}
          style={{
            '--three-pt-flash': threePtFlashColor,
            '--three-pt-rest': color,
          }}
        >
          <span className="score-3pt-old">{threePt.oldScore}</span>
          <span className="score-3pt-new">{score}</span>
        </div>
      ) : animState.oldScore !== null ? (
        <div className="score-animate-wrapper" key={animState.animKey}>
          <span className={oldClass}>{animState.oldScore}</span>
          <span className={newClass}>{score}</span>
        </div>
      ) : (
        <span className="score-whole-idle">{score}</span>
      )}
    </div>
  );
});

let _measureCtx = null;
let _fontsLoaded = false;
const _stretchCache = new Map();

function measureTeamNameStretch(name) {
  if (!name) return 100;
  if (_fontsLoaded && _stretchCache.has(name)) {
    return _stretchCache.get(name);
  }
  if (typeof document === 'undefined') return 100;

  if (!_measureCtx) {
    const canvas = document.createElement('canvas');
    _measureCtx = canvas.getContext('2d');
  }

  let measured = 0;
  if (_measureCtx) {
    _measureCtx.font = "842 70px 'Google Sans Flex Variable', system-ui, sans-serif";
    measured = _measureCtx.measureText(name).width;
  }

  const maxWidth = 120; // 152px container minus padding
  const nextStretch =
    measured > maxWidth ? Math.max(25, Math.round((maxWidth / measured) * 100)) : 100;

  if (_fontsLoaded) {
    if (_stretchCache.size > 200) _stretchCache.clear();
    _stretchCache.set(name, nextStretch);
  }
  return nextStretch;
}

const FittedTeamName = React.memo(function FittedTeamName({ name = '', className, color }) {
  const [stretch, setStretch] = useState(() => measureTeamNameStretch(name));

  useEffect(() => {
    let cancelled = false;

    const update = () => {
      if (cancelled) return;
      const next = measureTeamNameStretch(name);
      setStretch((prev) => (prev === next ? prev : next));
    };

    update();

    if (!_fontsLoaded && document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        _fontsLoaded = true;
        _stretchCache.clear();
        update();
      });
    }

    return () => {
      cancelled = true;
    };
  }, [name]);

  const weight = name.length > 4 ? Math.max(500, 842 - (name.length - 4) * 160) : 842;

  return (
    <div className={className} style={{ fontStretch: `${stretch}%`, fontWeight: weight, color }}>
      {name}
    </div>
  );
});

const FormattedPeriod = React.memo(function FormattedPeriod({ period }) {
  if (!period) return null;
  const str = String(period).toUpperCase();
  const match = str.match(/^(\d+)(ST|ND|RD|TH)$/);
  if (match) {
    return (
      <>
        {match[1]}
        <sup style={{ fontSize: '0.6em', top: '-0.3em', position: 'relative' }}>{match[2]}</sup>
      </>
    );
  }
  return <>{str}</>;
});

const TimeoutsIndicator = React.memo(function TimeoutsIndicator({
  timeouts,
  maxTimeouts = 3,
  className,
  color,
}) {
  const current = Math.max(0, timeouts ?? 0);
  const slotCount = Math.max(3, maxTimeouts || 3, current);
  const [blinkState, setBlinkState] = useState({
    prevCount: current,
    blinkingSlots: [],
    blinkKey: 0,
  });

  if (current !== blinkState.prevCount) {
    if (current < blinkState.prevCount) {
      const nextBlinking = [];
      for (let i = current + 1; i <= blinkState.prevCount; i++) {
        nextBlinking.push(i);
      }
      setBlinkState({
        prevCount: current,
        blinkingSlots: nextBlinking,
        blinkKey: blinkState.blinkKey + 1,
      });
    } else {
      setBlinkState({
        prevCount: current,
        blinkingSlots: [],
        blinkKey: blinkState.blinkKey,
      });
    }
  }

  useEffect(() => {
    if (blinkState.blinkingSlots.length === 0) return undefined;
    const timer = setTimeout(() => {
      setBlinkState((prev) =>
        prev.blinkingSlots.length > 0 ? { ...prev, blinkingSlots: [] } : prev,
      );
    }, 4000);
    return () => clearTimeout(timer);
  }, [blinkState.blinkKey, blinkState.blinkingSlots.length]);

  const slots = [];
  for (let i = 1; i <= slotCount; i++) {
    slots.push(i);
  }

  return (
    <div className={className}>
      {slots.map((i) => {
        const isActive = i <= current;
        const isBlinking = blinkState.blinkingSlots.includes(i);
        return (
          <div
            key={isBlinking ? `${i}-blink-${blinkState.blinkKey}` : `${i}`}
            className={`timeout-slot ${isBlinking ? 'timeout-slot-blink' : ''}`}
            style={{
              backgroundColor: color,
              opacity: isBlinking ? undefined : isActive ? 1 : 0.2,
              transition: isBlinking ? 'none' : 'opacity 0.3s ease',
            }}
          />
        );
      })}
    </div>
  );
});

const FadingLabel = React.memo(function FadingLabel({ label, className }) {
  const [fadeState, setFadeState] = useState({
    targetLabel: label,
    displayLabel: label,
    nextLabel: null,
    status: 'idle', // 'idle' | 'fading-out' | 'fading-in'
  });

  if (label !== fadeState.targetLabel) {
    if (!fadeState.displayLabel) {
      setFadeState({
        targetLabel: label,
        displayLabel: label,
        nextLabel: null,
        status: label ? 'fading-in' : 'idle',
      });
    } else {
      setFadeState({
        targetLabel: label,
        displayLabel: fadeState.displayLabel,
        nextLabel: label,
        status: 'fading-out',
      });
    }
  }

  const handleAnimationEnd = (e) => {
    if (e.animationName === 'foulFadeOut') {
      setFadeState((prev) => ({
        ...prev,
        displayLabel: prev.nextLabel,
        nextLabel: null,
        status: prev.nextLabel ? 'fading-in' : 'idle',
      }));
    } else if (e.animationName === 'foulFadeIn') {
      setFadeState((prev) => ({ ...prev, status: 'idle' }));
    }
  };

  if (!fadeState.displayLabel && fadeState.status === 'idle') return null;

  const animationClass =
    fadeState.status === 'fading-out'
      ? 'foul-fade-out'
      : fadeState.status === 'fading-in'
        ? 'foul-fade-in'
        : '';

  return (
    <span className={`${className} ${animationClass}`} onAnimationEnd={handleAnimationEnd}>
      {fadeState.displayLabel}
    </span>
  );
});

const FoulIndicator = React.memo(function FoulIndicator({
  ownFouls,
  opponentFouls,
  bonusThreshold = 4,
  className,
}) {
  const fouls = ownFouls ?? 0;
  const oppFouls = opponentFouls ?? 0;
  const threshold = Math.max(1, bonusThreshold ?? 4);
  const inBonus = oppFouls >= threshold;
  const ownAtThreshold = fouls >= threshold;

  let label = null;
  // Show if either team has fouls or is in bonus, but hide if this team reached
  // the bonus threshold and is NOT in bonus (opponent displays the BONUS state).
  const shouldShow = (fouls > 0 || oppFouls > 0 || inBonus) && !(ownAtThreshold && !inBonus);

  if (shouldShow) {
    if (ownAtThreshold && inBonus) {
      label = 'BONUS';
    } else if (inBonus) {
      label = `FOULS  ${fouls}   |   BONUS`;
    } else {
      label = `FOULS  ${fouls}`;
    }
  }

  return (
    <div className={className}>
      <FadingLabel label={label} className="foul-indicator-text" />
    </div>
  );
});

const PossessionArrow = React.memo(function PossessionArrow({ direction, color }) {
  return (
    <svg
      width="22"
      height="26"
      viewBox="0 0 22 26"
      fill="none"
      aria-hidden="true"
      style={{ display: 'block' }}
    >
      {direction === 'left' ? (
        <polygon points="20,2 2,13 20,24" fill={color} />
      ) : (
        <polygon points="2,2 20,13 2,24" fill={color} />
      )}
    </svg>
  );
});

const TickerArrowSvg = React.memo(function TickerArrowSvg({ color }) {
  return (
    <svg
      className="lt-ticker-arrow"
      viewBox="0 0 44 26"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 13H38M38 13L27 3M38 13L27 23"
        stroke={color}
        strokeWidth="4.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
});

function parseHexRgb(hex) {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (clean.length === 6) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

function getRelativeLuminance(rgb) {
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function getContrastRatioRgb(rgbA, rgbB) {
  if (!rgbA || !rgbB) return 1;
  const l1 = getRelativeLuminance(rgbA);
  const l2 = getRelativeLuminance(rgbB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

function pickTickerArrowColor(team, surfaceBg = '#2e2f33', fallbackAccent = null) {
  const surfaceRgb = parseHexRgb(surfaceBg) || [46, 47, 51];
  const candidates = [team?.colorMain, team?.colorSecondary, team?.colorQuaternary, fallbackAccent];
  for (const hex of candidates) {
    const rgb = parseHexRgb(hex);
    if (!rgb) continue;
    const contrast = getContrastRatioRgb(rgb, surfaceRgb);
    const sat = Math.max(...rgb) - Math.min(...rgb);
    if (contrast >= 3.2 && sat >= 36) return hex;
  }
  for (const hex of [fallbackAccent, team?.colorSecondary, team?.colorQuaternary]) {
    const rgb = parseHexRgb(hex);
    if (rgb && getContrastRatioRgb(rgb, surfaceRgb) >= 3.2) return hex;
  }
  const mainRgb = parseHexRgb(team?.colorMain);
  if (mainRgb) {
    const lifted = mainRgb.map((c) => Math.min(255, Math.round(c + (255 - c) * 0.52)));
    if (getContrastRatioRgb(lifted, surfaceRgb) >= 3.0) {
      return `rgb(${lifted[0]}, ${lifted[1]}, ${lifted[2]})`;
    }
  }
  return getRelativeLuminance(surfaceRgb) >= 0.45 ? '#111827' : '#f8fafc';
}

export const ScoreboardUI = React.memo(function ScoreboardUI({
  gameState,
  outputSlot = 'main',
  scorebugOnly = false,
}) {
  const leftLogoSrc = gameState.leftTeam.logo || leftTeamLogoAsset;
  const rightLogoSrc = gameState.rightTeam.logo || rightTeamLogoAsset;
  const mainLogoSrc = gameState.mainLogo || mainLogoAsset;

  const { hidePeriod, finalStr, endOfPeriodStr } = getPeriodDisplayState(gameState);

  const isShotClockOff = gameState.shotClockMs < 0;
  const isShotClockExpired = gameState.shotClockMs === 0;
  const isShotClockWarning = gameState.shotClockMs > 0 && gameState.shotClockMs <= 5000;
  const shotClockClass = [
    'shot-clock-text',
    isShotClockExpired ? 'is-expired' : '',
    isShotClockWarning ? 'is-warning' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const maxTimeouts = Math.max(
    3,
    gameState.timeoutsFirstHalf ?? 2,
    gameState.timeoutsSecondHalf ?? 3,
    gameState.timeoutsOT ?? 1,
  );
  const bonusThreshold = gameState.bonusFoulThreshold ?? 4;
  const showPossession = gameState.showPossessionArrows !== false;
  const showTimeoutsAndFouls = gameState.showTimeoutsAndFouls !== false;
  const showTeamRecords = Boolean(gameState.showTeamRecords);
  const leftRecord = (gameState.leftTeam.record || '').trim();
  const rightRecord = (gameState.rightTeam.record || '').trim();
  const showLeftRecord = showTeamRecords && leftRecord.length > 0;
  const showRightRecord = showTeamRecords && rightRecord.length > 0;

  const leftLt = scorebugOnly ? null : gameState.broadcastGraphics?.leftLowerThird;
  const rightLt = scorebugOnly ? null : gameState.broadcastGraphics?.rightLowerThird;
  const isLeftOpen = !scorebugOnly && Boolean(leftLt?.visible);
  const isRightOpen = !scorebugOnly && Boolean(rightLt?.visible);

  const isHydration = isHydrationSnapshot(gameState);
  const leftThreePt = useThreePointEffect(gameState.leftTeam.score, isHydration);
  const rightThreePt = useThreePointEffect(gameState.rightTeam.score, isHydration);

  const {
    name: leftName,
    logo: leftLogo,
    colorMain: leftMain,
    colorSecondary: leftSecondary,
    colorTertiary: leftTertiary,
    colorQuaternary: leftQuaternary,
  } = gameState.leftTeam;
  const {
    name: rightName,
    logo: rightLogo,
    colorMain: rightMain,
    colorSecondary: rightSecondary,
    colorTertiary: rightTertiary,
    colorQuaternary: rightQuaternary,
  } = gameState.rightTeam;

  // Narrow identity/theme objects decoupled from clocks, scores, fouls, and timeouts
  // so lower-thirds and wings never re-render during live clock ticks or score updates.
  const leftTeamTheme = useMemo(
    () => ({
      name: leftName,
      logo: leftLogo,
      colorMain: leftMain,
      colorSecondary: leftSecondary,
      colorTertiary: leftTertiary,
      colorQuaternary: leftQuaternary,
    }),
    [leftName, leftLogo, leftMain, leftSecondary, leftTertiary, leftQuaternary],
  );
  const rightTeamTheme = useMemo(
    () => ({
      name: rightName,
      logo: rightLogo,
      colorMain: rightMain,
      colorSecondary: rightSecondary,
      colorTertiary: rightTertiary,
      colorQuaternary: rightQuaternary,
    }),
    [rightName, rightLogo, rightMain, rightSecondary, rightTertiary, rightQuaternary],
  );
  const standaloneThemeState = useMemo(
    () => ({
      mainLogo: gameState.mainLogo,
      leftTeam: leftTeamTheme,
      rightTeam: rightTeamTheme,
    }),
    [gameState.mainLogo, leftTeamTheme, rightTeamTheme],
  );

  const leftThreePtPalette = useMemo(
    () =>
      getThreePointPalette({
        colorMain: leftMain,
        colorSecondary: leftSecondary,
        colorTertiary: leftTertiary,
        colorQuaternary: leftQuaternary,
      }),
    [leftMain, leftSecondary, leftTertiary, leftQuaternary],
  );
  const rightThreePtPalette = useMemo(
    () =>
      getThreePointPalette({
        colorMain: rightMain,
        colorSecondary: rightSecondary,
        colorTertiary: rightTertiary,
        colorQuaternary: rightQuaternary,
      }),
    [rightMain, rightSecondary, rightTertiary, rightQuaternary],
  );

  const slotView = scorebugOnly
    ? { scorebugVisible: true, sideSlabVisible: false, standaloneLowerThird: null }
    : getOverlaySlotView(gameState.broadcastGraphics, outputSlot);
  const standaloneLt = slotView.standaloneLowerThird;
  const sideSlab = scorebugOnly ? null : gameState.broadcastGraphics?.sideSlab;
  const isSideSlabVisible = !scorebugOnly && Boolean(slotView.sideSlabVisible);
  const isSupersededBySideSlab =
    !scorebugOnly && isSideSlabVisible && sideSlab?.replaceScorebug !== false;
  const isScorebugToggledOn = scorebugOnly ? true : slotView.scorebugVisible;
  const isStandaloneVisible = !scorebugOnly && Boolean(standaloneLt?.visible);
  const isSupersededByStandalone =
    !scorebugOnly &&
    ((isStandaloneVisible && standaloneLt?.replaceScorebug !== false) || isSupersededBySideSlab);
  const isScorebugEffectivelyVisible =
    scorebugOnly || (isScorebugToggledOn && !isSupersededByStandalone);

  const centerTicker = scorebugOnly ? null : gameState.broadcastGraphics?.centerTicker;
  const isCenterTickerActive = !scorebugOnly && Boolean(centerTicker?.active);
  const isCenterTickerSweep = !scorebugOnly && centerTicker?.gradientSweep !== false;
  const centerTickerTheme = centerTicker?.theme || 'away';
  const centerTickerLabel = (centerTicker?.label || '').trim();
  const centerTickerText = (centerTicker?.text || '').trim() || gameState.banner || '';
  const centerTickerPulseKey = centerTicker?.pulseKey ?? 0;
  const isBottomTelemetryHidden = isCenterTickerActive || !showTimeoutsAndFouls;

  const tickerPalette = useMemo(
    () =>
      isCenterTickerActive
        ? getTickerThemePalette(
            centerTickerTheme,
            { colorMain: leftMain, colorSecondary: leftSecondary },
            { colorMain: rightMain, colorSecondary: rightSecondary },
          )
        : null,
    [isCenterTickerActive, centerTickerTheme, leftMain, leftSecondary, rightMain, rightSecondary],
  );

  const tickerSurfaceBg = isCenterTickerActive && tickerPalette ? tickerPalette.edgeBg : '#2e2f33';
  const tickerArrowFallback = isCenterTickerActive && tickerPalette ? tickerPalette.badgeBg : null;
  const leftArrowColor = pickTickerArrowColor(
    gameState.leftTeam,
    tickerSurfaceBg,
    tickerArrowFallback,
  );
  const rightArrowColor = pickTickerArrowColor(
    gameState.rightTeam,
    tickerSurfaceBg,
    tickerArrowFallback,
  );

  const tickerStyle = useMemo(() => {
    if (!isCenterTickerActive || !tickerPalette) return undefined;
    return {
      '--ticker-edge': tickerPalette.edgeBg,
      '--ticker-center': tickerPalette.centerBg,
      '--ticker-sweep': tickerPalette.sweepColor,
      '--ticker-ambient': tickerPalette.ambientSheen,
      '--ticker-ink': tickerPalette.textColor,
      '--ticker-muted-ink': tickerPalette.mutedTextColor,
      '--ticker-badge-bg': tickerPalette.badgeBg,
      '--ticker-badge-ink': tickerPalette.badgeText,
      '--ticker-accent-edge': tickerPalette.accentEdge,
    };
  }, [isCenterTickerActive, tickerPalette]);

  const tickerSlotColor =
    isCenterTickerActive && tickerPalette ? tickerPalette.mutedTextColor : '#efefefb6';

  // Track false -> true visibility transitions so pre-armed open wings wait for the
  // compact scorebug build-up during Scorebug IN, while live wing toggles stay 0ms instant.
  const [rigEntry, setRigEntry] = useState({
    prevVisible: isScorebugEffectivelyVisible,
    entering: false,
    entryKey: 0,
  });

  if (isScorebugEffectivelyVisible !== rigEntry.prevVisible) {
    if (isScorebugEffectivelyVisible && !isHydration) {
      setRigEntry({
        prevVisible: true,
        entering: true,
        entryKey: rigEntry.entryKey + 1,
      });
    } else {
      setRigEntry({
        prevVisible: isScorebugEffectivelyVisible,
        entering: false,
        entryKey: rigEntry.entryKey,
      });
    }
  }

  useEffect(() => {
    if (!rigEntry.entering) return undefined;
    const durationMs = isLeftOpen || isRightOpen ? 1240 : 920;
    const timer = setTimeout(() => {
      setRigEntry((prev) => (prev.entering ? { ...prev, entering: false } : prev));
    }, durationMs);
    return () => clearTimeout(timer);
  }, [rigEntry.entering, rigEntry.entryKey, isLeftOpen, isRightOpen]);

  const leftWingMeta = getWingHeaderMeta(leftLt, gameState.leftTeam);
  const rightWingMeta = getWingHeaderMeta(rightLt, gameState.rightTeam);
  const leftTickerNote = (leftLt?.tickerNote || leftLt?.payload?.tickerNote || '').trim();
  const rightTickerNote = (rightLt?.tickerNote || rightLt?.payload?.tickerNote || '').trim();

  const bugClass = [
    'KGJLScoreBug',
    isLeftOpen ? 'is-left-lt-open' : '',
    isRightOpen ? 'is-right-lt-open' : '',
    !leftWingMeta.showTab ? 'is-left-lt-notab' : '',
    !rightWingMeta.showTab ? 'is-right-lt-notab' : '',
  ]
    .filter(Boolean)
    .join(' ');

  const masterRigClass = [
    'scorebug-master-rig',
    !isScorebugToggledOn
      ? 'is-scorebug-off'
      : isSupersededByStandalone
        ? 'is-scorebug-superseded'
        : 'is-scorebug-on',
    rigEntry.entering ? 'is-scorebug-entering' : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="overlay-viewport">
      <div className={bugClass}>
        <div className={masterRigClass} aria-hidden={!isScorebugEffectivelyVisible}>
          {/* Middle Elements (Z-Index: 40 — Front Anchor Crest & Clock Box) */}
          <div className="group-middle">
            <div className="middle-elements">
              <div className="main-box" />

              <img className="logo" alt="League Logo" src={mainLogoSrc} />

              <div
                className="GAME-CLOCK"
                style={{
                  transform:
                    gameState.isEndOfPeriod || gameState.isFinal
                      ? 'rotate(90deg) translateX(10px)'
                      : 'rotate(90deg)',
                  transition: 'transform 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              >
                {gameState.isFinal ? (
                  <div
                    className="game-clock-text"
                    style={{ fontSize: '46px', fontStretch: '80%', letterSpacing: '0px' }}
                  >
                    {finalStr}
                  </div>
                ) : gameState.isEndOfPeriod ? (
                  <div
                    className="game-clock-text"
                    style={{ fontSize: '46px', fontStretch: '80%', letterSpacing: '0px' }}
                  >
                    {endOfPeriodStr}
                  </div>
                ) : (
                  <div className="game-clock-text">{formatGameClock(gameState.gameTimeMs)}</div>
                )}
              </div>

              <div
                className="QUARTER-TEXT"
                style={{
                  opacity: gameState.isEndOfPeriod || gameState.isFinal || hidePeriod ? 0 : 1,
                  left: isShotClockOff ? '126px' : '67px',
                  transition: 'left 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.4s ease',
                }}
              >
                <div className="quarter-text">
                  <FormattedPeriod period={gameState.period} />
                </div>
              </div>

              <div
                className="SHOTCLOCK"
                style={{
                  opacity: isShotClockOff || gameState.isEndOfPeriod || gameState.isFinal ? 0 : 1,
                  pointerEvents:
                    isShotClockOff || gameState.isEndOfPeriod || gameState.isFinal ? 'none' : 'auto',
                  left: hidePeriod ? '126px' : '185px',
                  transition: 'left 0.4s cubic-bezier(0.4, 0, 0.2, 1), opacity 0.4s ease',
                }}
              >
                <div className={shotClockClass}>
                  {formatShotClock(gameState.shotClockMs, gameState.shotClockTenthsMode)}
                </div>
              </div>
            </div>
          </div>

          {/* Left Team Elements (Z-Index: 30 — Clipped at Center Axis x=1920px behind Center Box) */}
          <div className="bug-clip-left">
            <div className="group-left">
              {/* Clipped Left Extension Mask (0..1920px) for GPU-composited slide-out */}
              <div className="left-wing-mask">
                {/* Top Header Tab rising seamlessly from left-box-main (all 6 formats) */}
                {!scorebugOnly && (
                  <WingHeaderTab side="left" lt={leftLt} team={leftTeamTheme} />
                )}

                <div
                  className="left-box-main"
                  style={{ backgroundColor: gameState.leftTeam.colorSecondary }}
                />
                <div
                  className="left-box-sub"
                  style={{ backgroundColor: gameState.leftTeam.colorMain }}
                />
                <div className="TEAM-LEFT">
                  <FittedTeamName
                    name={gameState.leftTeam.name}
                    className="team-name-left"
                    color={gameState.leftTeam.colorMain}
                  />
                </div>
              </div>

              {/* Left Integrated Wing Content (clipped cleanly behind left-LG-slot) */}
              {!scorebugOnly && (
                <div className="lt-stats-mask lt-stats-mask-left" aria-hidden={!isLeftOpen}>
                  <div className="lt-stats-slider lt-stats-slider-left">
                    <WingLowerThirdContent
                      side="left"
                      lt={leftLt}
                      team={leftTeamTheme}
                      leftTeam={leftTeamTheme}
                      rightTeam={rightTeamTheme}
                    />
                  </div>
                </div>
              )}

              {/* Fixed Left Core (Logo, Possession Arrow, Divider, Score, Optional Record) */}
              <div
                className="left-LG-slot"
                style={{ backgroundColor: gameState.leftTeam.colorTertiary }}
              >
                {leftLogoSrc ? (
                  <img className="left-team-logo" src={leftLogoSrc} alt="Away Team Logo" />
                ) : (
                  <div className="left-team-logo placeholder" />
                )}
              </div>
              <div
                className="left-line"
                style={{ backgroundColor: gameState.leftTeam.colorQuaternary }}
              />

              <div
                className="possession-arrow-left"
                style={{ opacity: gameState.leftTeam.possession && showPossession ? 1 : 0 }}
              >
                <PossessionArrow
                  direction="left"
                  color={gameState.leftTeam.colorQuaternary || '#efefef'}
                />
              </div>

              <div className={`SCORE-LEFT ${showLeftRecord ? 'has-team-record' : ''}`}>
                <AnimatedScore
                  score={gameState.leftTeam.score}
                  className="score-left"
                  color={gameState.leftTeam.colorQuaternary}
                  isHydration={isHydration}
                  threePt={leftThreePt}
                  threePtFlashColor={leftThreePtPalette.scoreFlashColor}
                />
              </div>
              {showLeftRecord && (
                <div
                  className="TEAM-RECORD-LEFT"
                  style={{ color: gameState.leftTeam.colorQuaternary || '#efefef' }}
                >
                  {leftRecord}
                </div>
              )}
            </div>
          </div>

          {/* Right Team Elements (Z-Index: 20 — Clipped at Center Axis x=1920px behind Center Box) */}
          <div className="bug-clip-right">
            <div className="group-right">
              {/* Clipped Right Extension Mask (1920..3840px) for GPU-composited slide-out */}
              <div className="right-wing-mask">
                {/* Top Header Tab rising seamlessly from right-box-main (all 6 formats) */}
                {!scorebugOnly && (
                  <WingHeaderTab side="right" lt={rightLt} team={rightTeamTheme} />
                )}

                <div
                  className="right-box-main"
                  style={{ backgroundColor: gameState.rightTeam.colorSecondary }}
                />
                <div
                  className="right-box-sub"
                  style={{ backgroundColor: gameState.rightTeam.colorMain }}
                />
                <div className="TEAM-RIGHT">
                  <FittedTeamName
                    name={gameState.rightTeam.name}
                    className="team-name-right"
                    color={gameState.rightTeam.colorMain}
                  />
                </div>
              </div>

              {/* Right Integrated Wing Content (clipped cleanly behind right-LG-slot) */}
              {!scorebugOnly && (
                <div className="lt-stats-mask lt-stats-mask-right" aria-hidden={!isRightOpen}>
                  <div className="lt-stats-slider lt-stats-slider-right">
                    <WingLowerThirdContent
                      side="right"
                      lt={rightLt}
                      team={rightTeamTheme}
                      leftTeam={leftTeamTheme}
                      rightTeam={rightTeamTheme}
                    />
                  </div>
                </div>
              )}

              {/* Fixed Right Core (Score, Divider, Possession Arrow, Logo, Optional Record) */}
              <div
                className="right-LG-slot"
                style={{ backgroundColor: gameState.rightTeam.colorTertiary }}
              >
                {rightLogoSrc ? (
                  <img className="right-team-logo" src={rightLogoSrc} alt="Home Team Logo" />
                ) : (
                  <div className="right-team-logo placeholder" />
                )}
              </div>
              <div
                className="right-line"
                style={{ backgroundColor: gameState.rightTeam.colorQuaternary }}
              />

              <div
                className="possession-arrow-right"
                style={{ opacity: gameState.rightTeam.possession && showPossession ? 1 : 0 }}
              >
                <PossessionArrow
                  direction="right"
                  color={gameState.rightTeam.colorQuaternary || '#0a285b'}
                />
              </div>

              <div className={`SCORE-RIGHT ${showRightRecord ? 'has-team-record' : ''}`}>
                <AnimatedScore
                  score={gameState.rightTeam.score}
                  className="score-right"
                  color={gameState.rightTeam.colorQuaternary}
                  isHydration={isHydration}
                  threePt={rightThreePt}
                  threePtFlashColor={rightThreePtPalette.scoreFlashColor}
                />
              </div>
              {showRightRecord && (
                <div
                  className="TEAM-RECORD-RIGHT"
                  style={{ color: gameState.rightTeam.colorQuaternary || '#0a285b' }}
                >
                  {rightRecord}
                </div>
              )}
            </div>
          </div>

          {/* Bottom Ticker Elements (Z-Index: 10 — Clipped at y=2011px behind Scorebug Bottom Edge) */}
          <div className="bug-clip-ticker">
            <div
              className={[
                'group-ticker',
                isCenterTickerActive ? 'is-center-ticker-active' : '',
                isCenterTickerActive && isCenterTickerSweep ? 'is-center-ticker-sweep' : '',
                isBottomTelemetryHidden ? 'is-telemetry-hidden' : '',
              ]
                .filter(Boolean)
                .join(' ')}
              style={tickerStyle}
            >
              {/* Extending Left & Right Ticker Wings */}
              {!scorebugOnly && (
                <>
                  <div className="lt-ticker-mask lt-ticker-mask-left" aria-hidden={!isLeftOpen}>
                    <div className="lt-ticker-wing lt-ticker-wing-left">
                      {leftTickerNote && (
                        <div className="lt-ticker-note">
                          <TickerArrowSvg color={leftArrowColor} />
                          <span className="lt-ticker-note-text">{leftTickerNote}</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="lt-ticker-mask lt-ticker-mask-right" aria-hidden={!isRightOpen}>
                    <div className="lt-ticker-wing lt-ticker-wing-right">
                      {rightTickerNote && (
                        <div className="lt-ticker-note">
                          <TickerArrowSvg color={rightArrowColor} />
                          <span className="lt-ticker-note-text">{rightTickerNote}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}

              <div className="ticker-box">
                <div className="ticker-active-fill" />
                {isCenterTickerActive && isCenterTickerSweep && (
                  <>
                    <div
                      key={`sweep-${centerTickerPulseKey}-${centerTickerTheme}`}
                      className="ticker-sweep-flash"
                    />
                    <div className="ticker-ambient-sheen" />
                  </>
                )}
                <div className="ticker-accent-hairline" />
              </div>

              <TimeoutsIndicator
                timeouts={gameState.leftTeam.timeouts}
                maxTimeouts={maxTimeouts}
                className="TIMEOUTS-LEFT"
                color={tickerSlotColor}
              />
              <TimeoutsIndicator
                timeouts={gameState.rightTeam.timeouts}
                maxTimeouts={maxTimeouts}
                className="TIMEOUTS-RIGHT"
                color={tickerSlotColor}
              />

              <FoulIndicator
                ownFouls={gameState.leftTeam.fouls}
                opponentFouls={gameState.rightTeam.fouls}
                bonusThreshold={bonusThreshold}
                className="FOULS-LEFT"
              />
              <FoulIndicator
                ownFouls={gameState.rightTeam.fouls}
                opponentFouls={gameState.leftTeam.fouls}
                bonusThreshold={bonusThreshold}
                className="FOULS-RIGHT"
              />

              <div className="TICKER-TEXT" aria-hidden={isCenterTickerActive}>
                <p className="banner-text">{gameState.banner}</p>
              </div>

              <div className="ticker-stat-stage" aria-hidden={!isCenterTickerActive}>
                {isCenterTickerActive && (
                  <div
                    key={`stat-${centerTickerPulseKey}-${centerTickerTheme}-${centerTickerLabel}-${centerTickerText}`}
                    className="ticker-stat-track"
                  >
                    {centerTickerLabel ? (
                      <span className="ticker-stat-badge">{centerTickerLabel}</span>
                    ) : null}
                    <span className="ticker-stat-text">{centerTickerText}</span>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* 3-Point Foam Glove Celebration Layers (Z-Index: 55, bottom-clipped at pill edge) */}
          {leftThreePt.active && (
            <ThreePointGloveBurst
              side="left"
              animKey={leftThreePt.animKey}
              palette={leftThreePtPalette}
            />
          )}
          {rightThreePt.active && (
            <ThreePointGloveBurst
              side="right"
              animKey={rightThreePt.animKey}
              palette={rightThreePtPalette}
            />
          )}
        </div>

        {/* Standalone Broadcast Lower-Thirds (All 6 Formats · Away / Home / Neutral) */}
        {!scorebugOnly && (
          <StandaloneLowerThirdLayer
            gameState={standaloneThemeState}
            config={standaloneLt}
            scorebugShownUnderneath={isScorebugEffectivelyVisible}
          />
        )}

        {/* Broadcast Side Slab (Bottom-Left / Bottom-Right Translucent Vertical Slab) */}
        {!scorebugOnly && (
          <SideSlabLayer
            gameState={gameState}
            config={sideSlab}
            visible={isSideSlabVisible}
          />
        )}
      </div>
    </div>
  );
}, areScoreboardDisplayEqual);

export default ScoreboardUI;
