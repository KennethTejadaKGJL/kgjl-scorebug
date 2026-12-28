export const hexToHsv = (hex) => {
  let r = 0;
  let g = 0;
  let b = 0;
  if (!hex || typeof hex !== 'string') return { h: 0, s: 0, v: 0 };
  const hx = hex.replace('#', '');
  if (hx.length === 3) {
    r = parseInt(hx[0] + hx[0], 16);
    g = parseInt(hx[1] + hx[1], 16);
    b = parseInt(hx[2] + hx[2], 16);
  } else if (hx.length === 6) {
    r = parseInt(hx.substring(0, 2), 16);
    g = parseInt(hx.substring(2, 4), 16);
    b = parseInt(hx.substring(4, 6), 16);
  }
  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return { h: 0, s: 0, v: 0 };
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  const v = max;
  const s = max === 0 ? 0 : d / max;
  let h = 0;
  if (max !== min) {
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: s * 100, v: v * 100 };
};

export const hsvToHex = (h, s, v) => {
  const hue = Number(h) || 0;
  const sat = (Number(s) || 0) / 100;
  const val = (Number(v) || 0) / 100;
  const f = (n) => {
    const k = (n + hue / 60) % 6;
    return val - val * sat * Math.max(Math.min(k, 4 - k, 1), 0);
  };
  const r = Math.round(f(5) * 255)
    .toString(16)
    .padStart(2, '0');
  const g = Math.round(f(3) * 255)
    .toString(16)
    .padStart(2, '0');
  const b = Math.round(f(1) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${r}${g}${b}`.toUpperCase();
};
