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

export const parseHexRgb = (hex) => {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : [r, g, b];
  }
  if (clean.length === 6) {
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b) ? null : [r, g, b];
  }
  return null;
};

export const relativeLuminance = (rgb) => {
  if (!rgb) return 0;
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrastRatio = (hexA, hexB) => {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 1;
  const l1 = relativeLuminance(rgbA);
  const l2 = relativeLuminance(rgbB);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
};

const colorDistance = (hexA, hexB) => {
  const rgbA = parseHexRgb(hexA);
  const rgbB = parseHexRgb(hexB);
  if (!rgbA || !rgbB) return 255;
  const dr = rgbA[0] - rgbB[0];
  const dg = rgbA[1] - rgbB[1];
  const db = rgbA[2] - rgbB[2];
  return Math.sqrt(dr * dr + dg * dg + db * db);
};

/**
 * Computes the dynamic team palette for the 3-point foam glove,
 * floating "+3" sticker badges, and post-glove score accent flash.
 */
export const getThreePointPalette = ({
  colorMain,
  colorSecondary,
  colorTertiary,
  colorQuaternary,
} = {}) => {
  const main = colorMain || '#73110a';
  const secondary = colorSecondary || '#efefef';
  const tertiary = colorTertiary || secondary;
  const quaternary = colorQuaternary || '#efefef';

  const isMainLight = relativeLuminance(parseHexRgb(main)) >= 0.45;

  let gloveFill = secondary;
  const gloveStroke = main;

  if (contrastRatio(gloveFill, gloveStroke) < 2.6) {
    if (contrastRatio(quaternary, gloveStroke) >= 2.6) {
      gloveFill = quaternary;
    } else {
      gloveFill = isMainLight ? '#111827' : '#ffffff';
    }
  }

  const badgeFill = gloveStroke;
  const badgeOutline = gloveFill;

  let scoreFlashColor = null;
  for (const candidate of [secondary, tertiary]) {
    if (
      candidate &&
      contrastRatio(candidate, main) >= 2.8 &&
      colorDistance(candidate, quaternary) >= 95
    ) {
      scoreFlashColor = candidate;
      break;
    }
  }
  if (!scoreFlashColor) {
    scoreFlashColor = isMainLight ? '#b47d14' : '#c9a24b';
  }

  return {
    gloveFill,
    gloveStroke,
    badgeFill,
    badgeOutline,
    scoreFlashColor,
  };
};

