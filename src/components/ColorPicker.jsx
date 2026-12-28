import React, { useState, useEffect, useRef } from 'react';
import { hexToHsv, hsvToHex } from '../utils/color';

function CustomColorPicker({ color, onChange, onClose }) {
  const [hsv, setHsv] = useState(() => hexToHsv(color));
  const [lastPropColor, setLastPropColor] = useState(color);
  const boxRef = useRef(null);
  const draggingRef = useRef(false);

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

  const updateHsv = (newH, newS, newV) => {
    setHsv({ h: newH, s: newS, v: newV });
    onChange(hsvToHex(newH, newS, newV));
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
  };

  const handleEyeDropper = async () => {
    if (!('EyeDropper' in window)) return;
    const eyeDropper = new window.EyeDropper();
    try {
      const result = await eyeDropper.open();
      const hex = result.sRGBHex.toUpperCase();
      setHsv(hexToHsv(hex));
      onChange(hex);
    } catch {
      // User cancelled eye dropper
    }
  };

  return (
    <div className="cp-custom-picker">
      <div className="cp-custom-picker-header">
        <span className="cp-custom-picker-title">Pick Color</span>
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

export default function ModernColorPicker({ label, color = '#000000', onChange, name }) {
  const [showPicker, setShowPicker] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!showPicker) return undefined;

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

  return (
    <div className="cp-color-group" ref={containerRef}>
      <button
        type="button"
        className="cp-color-swatch-wrapper"
        aria-expanded={showPicker}
        onClick={() => setShowPicker((prev) => !prev)}
      >
        <div className="cp-color-swatch" style={{ backgroundColor: color }}>
          <div className="cp-color-swatch-inner" />
        </div>
        <div className="cp-color-info">
          <span className="cp-color-label">{label}</span>
          <span className="cp-color-hex">{(color || '#000000').toUpperCase()}</span>
        </div>
      </button>
      {showPicker && (
        <div className="cp-picker-popover" onClick={(e) => e.stopPropagation()}>
          <CustomColorPicker
            color={color}
            onChange={(newColor) => {
              onChange({ target: { name, value: newColor } });
            }}
            onClose={() => setShowPicker(false)}
          />
        </div>
      )}
    </div>
  );
}
