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

const clampByte = (n) => Math.max(0, Math.min(255, Math.round(n)));

const rgbToHex = ([r, g, b]) =>
  `#${clampByte(r).toString(16).padStart(2, '0')}${clampByte(g).toString(16).padStart(2, '0')}${clampByte(b).toString(16).padStart(2, '0')}`;

const mixHex = (hexA, hexB, weightB = 0.5) => {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  if (!a || !b) return hexA || hexB || '#2e2f33';
  const t = Math.max(0, Math.min(1, weightB));
  return rgbToHex([
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]);
};

/**
 * Computes the dynamic team palette for the 3D extruded 3-point foam glove,
 * floating 3D "+3" sticker badges, and post-glove score accent flash.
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

  // Compute 3D foam slab shading (front face bevel + progressive Z-extrusion wall tones)
  const gloveLum = relativeLuminance(parseHexRgb(gloveFill));
  let gloveHighlight;
  let gloveShade;
  let gloveEdgeLight;
  let gloveEdgeMid;
  let gloveEdgeDark;
  let gloveRimHighlight;
  let gloveSheen;

  if (gloveLum >= 0.55) {
    // Light / white / cream foam glove: crisp cool-shaded extruded side walls
    gloveHighlight = mixHex(gloveFill, '#ffffff', 0.45);
    gloveShade = mixHex(gloveFill, '#94a3b8', 0.12);
    gloveEdgeLight = mixHex(gloveFill, '#64748b', 0.18);
    gloveEdgeMid = mixHex(gloveFill, '#475569', 0.32);
    gloveEdgeDark = mixHex(gloveFill, '#334155', 0.46);
    gloveRimHighlight = 'rgba(255, 255, 255, 0.8)';
    gloveSheen = 'rgba(255, 255, 255, 0.65)';
  } else if (gloveLum < 0.06) {
    // Ultra-dark / charcoal foam glove: lifted slate rim so 3D thickness stays readable
    gloveHighlight = mixHex(gloveFill, '#cbd5e1', 0.22);
    gloveShade = mixHex(gloveFill, '#020408', 0.45);
    gloveEdgeLight = mixHex(gloveFill, '#94a3b8', 0.28);
    gloveEdgeMid = mixHex(gloveFill, '#475569', 0.2);
    gloveEdgeDark = mixHex(gloveFill, '#020408', 0.6);
    gloveRimHighlight = 'rgba(255, 255, 255, 0.3)';
    gloveSheen = 'rgba(255, 255, 255, 0.34)';
  } else {
    // Rich team-colored foam glove: luminous top highlight & deeper shaded side walls
    gloveHighlight = mixHex(gloveFill, '#ffffff', 0.22);
    gloveShade = mixHex(gloveFill, '#04070f', 0.2);
    gloveEdgeLight = mixHex(gloveFill, '#050812', 0.28);
    gloveEdgeMid = mixHex(gloveFill, '#03060d', 0.46);
    gloveEdgeDark = mixHex(gloveFill, '#020409', 0.64);
    gloveRimHighlight = 'rgba(255, 255, 255, 0.38)';
    gloveSheen = 'rgba(255, 255, 255, 0.42)';
  }

  // 3D depth shading for the floating "+3" die-cut foam stickers
  const badgeOutlineLum = relativeLuminance(parseHexRgb(badgeOutline));
  const badgeEdgeLight =
    badgeOutlineLum >= 0.55
      ? mixHex(badgeOutline, '#475569', 0.26)
      : badgeOutlineLum < 0.06
        ? mixHex(badgeOutline, '#94a3b8', 0.26)
        : mixHex(badgeOutline, '#04070f', 0.3);
  const badgeEdgeDark =
    badgeOutlineLum >= 0.55
      ? mixHex(badgeOutline, '#1e293b', 0.52)
      : badgeOutlineLum < 0.06
        ? mixHex(badgeOutline, '#020408', 0.58)
        : mixHex(badgeOutline, '#020409', 0.6);
  const badgeFillHighlight = mixHex(badgeFill, '#ffffff', 0.18);
  const badgeFillShade = mixHex(badgeFill, '#04070f', 0.18);

  return {
    gloveFill,
    gloveStroke,
    badgeFill,
    badgeOutline,
    scoreFlashColor,
    gloveHighlight,
    gloveShade,
    gloveEdgeLight,
    gloveEdgeMid,
    gloveEdgeDark,
    gloveRimHighlight,
    gloveSheen,
    badgeEdgeLight,
    badgeEdgeDark,
    badgeFillHighlight,
    badgeFillShade,
  };
};

/**
 * Computes a seamless, high-contrast broadcast gradient palette for the
 * Center Bottom Ticker (and converging wing ticker bars) based on theme
 * ('away' | 'home' | 'neutral') and current team colors.
 */
export const getTickerThemePalette = (theme, leftTeam = {}, rightTeam = {}) => {
  if (theme !== 'away' && theme !== 'home') {
    return {
      edgeBg: '#1c212c',
      centerBg: '#323b4f',
      sweepColor: 'rgba(245, 206, 102, 0.42)',
      ambientSheen: 'rgba(255, 240, 196, 0.16)',
      textColor: '#f8fafc',
      mutedTextColor: 'rgba(241, 245, 249, 0.78)',
      badgeBg: '#f0cb69',
      badgeText: '#111622',
      accentEdge: 'rgba(240, 203, 105, 0.55)',
    };
  }

  const team = theme === 'home' ? rightTeam : leftTeam;
  const fallbackMain = theme === 'home' ? '#0a285b' : '#73110a';
  const fallbackSecondary = theme === 'home' ? '#e9e9e9' : '#ffecae';

  const rawMain = team?.colorMain || fallbackMain;
  const rawSecondary = team?.colorSecondary || fallbackSecondary;
  const mainLum = relativeLuminance(parseHexRgb(rawMain));
  const secLum = relativeLuminance(parseHexRgb(rawSecondary));

  // Prefer the richer, deeper team color for the broadcast ticker bar surface so
  // luminous sweeps pop crisply and timeouts/fouls remain razor-legible.
  const baseColor = mainLum >= 0.58 && secLum < 0.45 ? rawSecondary : rawMain;
  const accentColor = baseColor === rawMain ? rawSecondary : rawMain;

  const baseLum = relativeLuminance(parseHexRgb(baseColor));
  const isLightBase = baseLum >= 0.52;

  const edgeBg = isLightBase ? mixHex(baseColor, '#9ca3af', 0.18) : mixHex(baseColor, '#05070b', 0.34);
  const centerBg = isLightBase ? mixHex(baseColor, '#ffffff', 0.32) : mixHex(baseColor, '#ffffff', 0.16);
  const textColor = isLightBase ? '#0d121d' : '#f9fafb';
  const mutedTextColor = isLightBase ? 'rgba(13, 18, 29, 0.78)' : 'rgba(245, 247, 250, 0.8)';

  // High-contrast lead pill badge derived from team accent with automatic fallback
  let badgeBg = accentColor;
  if (contrastRatio(badgeBg, centerBg) < 2.2) {
    badgeBg = isLightBase ? '#111827' : '#f8fafc';
  }
  const badgeLum = relativeLuminance(parseHexRgb(badgeBg));
  const badgeText = badgeLum >= 0.44 ? '#0e1320' : '#ffffff';

  const accentRgb = parseHexRgb(badgeBg) || [255, 255, 255];
  const sweepColor = isLightBase
    ? `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.32)`
    : `rgba(${Math.min(255, accentRgb[0] + 55)}, ${Math.min(255, accentRgb[1] + 55)}, ${Math.min(255, accentRgb[2] + 55)}, 0.46)`;

  return {
    edgeBg,
    centerBg,
    sweepColor,
    ambientSheen: isLightBase ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.2)',
    textColor,
    mutedTextColor,
    badgeBg,
    badgeText,
    accentEdge: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.52)`,
  };
};

/**
 * Computes a high-contrast broadcast palette for a team row inside the
 * Side Slab metallic silver score plaque (`#e7ebf2` surface).
 * Picks the team's richest saturated brand color for both the emblem badge and
 * the giant score numerals, ensuring strong readability even when a team's
 * primary color is light (e.g., white/silver/yellow).
 */
export const getSideSlabTeamPalette = (team) => {
  const candidates = [
    team?.colorMain,
    team?.colorSecondary,
    team?.colorTertiary,
    team?.colorQuaternary,
  ].filter((c) => Boolean(parseHexRgb(c)));

  const rawMain = candidates[0] || '#1e293b';
  const rawSecondary = candidates[1] || '#ffffff';

  // Prefer the darker/stronger saturated brand color for the team badge background
  const mainLum = relativeLuminance(parseHexRgb(rawMain));
  const secLum = relativeLuminance(parseHexRgb(rawSecondary));
  let badgeBg = rawMain;
  let accent = rawSecondary;
  if (mainLum > 0.48 && secLum < mainLum - 0.12) {
    badgeBg = rawSecondary;
    accent = rawMain;
  }

  const badgeLum = relativeLuminance(parseHexRgb(badgeBg));
  const badgeBgEnd =
    badgeLum >= 0.45
      ? mixHex(badgeBg, '#0f172a', 0.18)
      : mixHex(badgeBg, '#02040a', 0.24);

  // Rotated vertical abbreviation ink inside the colored team badge
  let abbrInk = accent;
  if (contrastRatio(abbrInk, badgeBg) < 3.6) {
    abbrInk = badgeLum >= 0.42 ? '#0f172a' : '#ffffff';
  }

  // Giant score numeral ink against the brushed silver plaque (#e7ebf2)
  const silverSurface = '#e7ebf2';
  let scoreInk = badgeBg;
  if (contrastRatio(scoreInk, silverSurface) < 3.4) {
    const darkerAlt = candidates.find((c) => contrastRatio(c, silverSurface) >= 3.4);
    scoreInk = darkerAlt || mixHex(badgeBg, '#0b101d', 0.62);
  }

  return {
    badgeBg,
    badgeBgEnd,
    abbrInk,
    scoreInk,
  };
};



