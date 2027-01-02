import React, { useState, useEffect, useRef, useId, useCallback } from 'react';
import { hexToHsv, hsvToHex } from '../utils/color';
import './ColorPicker.css';

const COLOR_PATCH_THROTTLE_MS = 40;
const SUPPORTS_POPOVER =
  typeof HTMLElement !== 'undefined' && Object.hasOwn(HTMLElement.prototype, 'popover');

function CustomColorPicker({ label, color, onChange, onClose }) {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [lastPropColor, setLastPropColor] = useState(color);
  const boxRef = useRef(null);
  const draggingRef = useRef(false);
  const onChangeRef = useRef(onChange);
  const throttleTimerRef = useRef(null);
  const pendingHexRef = useRef(null);
  const lastEmitAtRef = useRef(0);

  useEffect(() => {
    onChangeRef.current = onChange;
  }, [onChange]);

  const flushPendingColor = () => {
    if (throttleTimerRef.current) {
      clearTimeout(throttleTimerRef.current);
      throttleTimerRef.current = null;
    }
    if (pendingHexRef.current !== null) {
      const hex = pendingHexRef.current;
      pendingHexRef.current = null;
      lastEmitAtRef.current = performance.now();
      onChangeRef.current(hex);
    }
  };

  useEffect(() => {
    return () => {
      if (throttleTimerRef.current) {
        clearTimeout(throttleTimerRef.current);
        throttleTimerRef.current = null;
      }
      if (pendingHexRef.current !== null) {
        const hex = pendingHexRef.current;
        pendingHexRef.current = null;
        onChangeRef.current(hex);
      }
    };
  }, []);

  if (color !== lastPropColor) {
    setLastPropColor(color);
    const nextHsv = hexToHsv(color);
    if (
      Math.abs(nextHsv.h - hsv.h) > 2 ||
      Math.abs(nextHsv.s - hsv.s) > 2 ||
      Math.abs(nextHsv.v - hsv.v) > 2
    ) {
      setHsv(nextHsv);
    }
  }

  const emitColorThrottled = (hex) => {
    const now = performance.now();
    const elapsed = now - lastEmitAtRef.current;
    if (elapsed >= COLOR_PATCH_THROTTLE_MS) {
      if (throttleTimerRef.current) {
        clearTimeout(throttleTimerRef.current);
        throttleTimerRef.current = null;
      }
      pendingHexRef.current = null;
      lastEmitAtRef.current = now;
      onChangeRef.current(hex);
    } else {
      pendingHexRef.current = hex;
      if (!throttleTimerRef.current) {
        throttleTimerRef.current = setTimeout(() => {
          throttleTimerRef.current = null;
          if (pendingHexRef.current !== null) {
            const nextHex = pendingHexRef.current;
            pendingHexRef.current = null;
            lastEmitAtRef.current = performance.now();
            onChangeRef.current(nextHex);
          }
        }, COLOR_PATCH_THROTTLE_MS - elapsed);
      }
    }
  };

  const updateHsv = (newH, newS, newV) => {
    setHsv({ h: newH, s: newS, v: newV });
    emitColorThrottled(hsvToHex(newH, newS, newV));
  };

  const applyPointerPosition = (e) => {
    const el = boxRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const y = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
    updateHsv(hsv.h, x * 100, (1 - y) * 100);
  };

  const handlePointerDown = (e) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    applyPointerPosition(e);
  };

  const handlePointerMove = (e) => {
    if (!draggingRef.current) return;
    applyPointerPosition(e);
  };

  const handlePointerUp = (e) => {
    draggingRef.current = false;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    flushPendingColor();
  };

  const handleEyeDropper = async () => {
    if (!('EyeDropper' in window)) return;
    const eyeDropper = new window.EyeDropper();
    try {
      const result = await eyeDropper.open();
      const hex = result.sRGBHex.toUpperCase();
      setHsv(hexToHsv(hex));
      pendingHexRef.current = null;
      if (throttleTimerRef.current) {
        clearTimeout(throttleTimerRef.current);
        throttleTimerRef.current = null;
      }
      lastEmitAtRef.current = performance.now();
      onChangeRef.current(hex);
    } catch {
      // User cancelled eye dropper
    }
  };

  return (
    <div className="cp-custom-picker">
      <div className="cp-custom-picker-header">
        <span className="cp-custom-picker-title">{label || 'Pick Color'}</span>
        <button
          type="button"
          className="cp-custom-picker-close"
          aria-label="Close color picker"
          onClick={(e) => {
            e.stopPropagation();
            onClose();
          }}
        >
          ×
        </button>
      </div>
      <div
        className="cp-sl-map"
        ref={boxRef}
        style={{ backgroundColor: `hsl(${hsv.h}, 100%, 50%)` }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
      >
        <div className="cp-sl-white" />
        <div className="cp-sl-black" />
        <div
          className="cp-sl-cursor"
          style={{
            left: `${hsv.s}%`,
            bottom: `${hsv.v}%`,
            borderColor: hsv.v > 60 && hsv.s < 40 ? '#000' : '#fff',
          }}
        />
      </div>
      <div className="cp-hue-slider-wrapper">
        <input
          type="range"
          className="cp-hue-slider"
          aria-label="Hue"
          min="0"
          max="360"
          value={hsv.h}
          onChange={(e) => {
            const newH = Number(e.target.value);
            updateHsv(newH, hsv.s, hsv.v);
          }}
        />
      </div>
      <div className="cp-custom-picker-footer">
        <div className="cp-current-color" style={{ backgroundColor: color }} />
        {'EyeDropper' in window && (
          <button
            type="button"
            className="cp-eye-dropper-btn"
            onClick={handleEyeDropper}
            title="Eye Dropper"
            aria-label="Pick color from screen"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m14 2 2 2" />
              <path d="m20 8 2 2" />
              <path d="m16.4 4.6-9.2 9.2a2.1 2.1 0 0 0-.6 1.5l.4 3.7 3.7.4c.5 0 1-.2 1.5-.6l9.2-9.2" />
              <path d="m19 5 2 2" />
            </svg>
          </button>
        )}
        <input
          className="cp-hex-input"
          aria-label="Hex color value"
          value={color}
          onChange={(e) => {
            const val = e.target.value;
            onChange(val);
            if (/^#[0-9A-F]{6}$/i.test(val) || /^#[0-9A-F]{3}$/i.test(val)) {
              setHsv(hexToHsv(val));
            }
          }}
        />
      </div>
    </div>
  );
}

const ModernColorPicker = React.memo(function ModernColorPicker({
  label,
  color = '#000000',
  onChange,
  name,
}) {
  const popoverId = useId();
  const [showPicker, setShowPicker] = useState(false);
  const containerRef = useRef(null);
  const popoverRef = useRef(null);

  // Legacy light-dismiss fallback only when native Popover API is unavailable
  useEffect(() => {
    if (SUPPORTS_POPOVER || !showPicker) return undefined;

    const handlePointerDownOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setShowPicker(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        setShowPicker(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDownOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDownOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showPicker]);

  const handleClose = useCallback(() => {
    if (SUPPORTS_POPOVER && popoverRef.current?.matches(':popover-open')) {
      popoverRef.current.hidePopover();
    } else {
      setShowPicker(false);
    }
  }, []);

  const handleColorChange = useCallback(
    (newColor) => {
      onChange({ target: { name, value: newColor } });
    },
    [name, onChange],
  );

  return (
    <div className="cp-color-group" ref={containerRef}>
      <button
        type="button"
        className="cp-color-swatch-wrapper"
        aria-expanded={showPicker}
        popoverTarget={SUPPORTS_POPOVER ? popoverId : undefined}
        onClick={SUPPORTS_POPOVER ? undefined : () => setShowPicker((prev) => !prev)}
      >
        <div className="cp-color-swatch" style={{ backgroundColor: color }}>
          <div className="cp-color-swatch-inner" />
        </div>
        <div className="cp-color-info">
          <span className="cp-color-label">{label}</span>
          <span className="cp-color-hex">{(color || '#000000').toUpperCase()}</span>
        </div>
      </button>

      {SUPPORTS_POPOVER ? (
        <div
          ref={popoverRef}
          id={popoverId}
          popover="auto"
          className="cp-picker-popover"
          onToggle={(e) => setShowPicker(e.newState === 'open')}
          onClick={(e) => e.stopPropagation()}
        >
          {showPicker && (
            <CustomColorPicker
              label={label}
              color={color}
              onChange={handleColorChange}
              onClose={handleClose}
            />
          )}
        </div>
      ) : (
        showPicker && (
          <div
            className="cp-picker-popover is-legacy-fallback"
            onClick={(e) => e.stopPropagation()}
          >
            <CustomColorPicker
              label={label}
              color={color}
              onChange={handleColorChange}
              onClose={handleClose}
            />
          </div>
        )
      )}
    </div>
  );
});

export default ModernColorPicker;
