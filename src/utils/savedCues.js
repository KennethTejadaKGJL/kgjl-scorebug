import {
  DEFAULT_PAYLOAD_BY_FORMAT,
  getFormatPayload,
} from '../constants/lowerThirdFormats.js';

export const SAVED_CUES_STORAGE_KEY = 'kgjl.savedCues.v1';
export const SLAB_PROFILES_STORAGE_KEY = 'kgjl.slabProfiles.v1';

export const CUE_FOLDERS = Object.freeze([
  'Pregame',
  'Away',
  'Home',
  'Halftime',
  'Sponsors',
  'Custom',
]);

export const CUE_TYPES = Object.freeze([
  { id: 'all', label: 'All' },
  { id: 'lower_third', label: 'L3' },
  { id: 'ticker', label: 'Ticker' },
  { id: 'side_slab', label: 'Slab' },
]);

export const DEFAULT_SLAB_PROFILES = Object.freeze([
  Object.freeze({
    id: 'slab-opening-tip',
    name: 'Opening Tip',
    sideSlab: Object.freeze({
      titleLine1: 'GAME NIGHT',
      titleLine2: 'LIVE',
      titleImage: null,
      showLeagueLogo: true,
      presenterLabel: 'presented by',
      sponsorText: '',
      sponsorImage: null,
      position: 'left',
      replaceScorebug: true,
      glassOpacity: 0.78,
    }),
  }),
  Object.freeze({
    id: 'slab-timeout',
    name: 'Timeout Break',
    sideSlab: Object.freeze({
      titleLine1: 'TIMEOUT',
      titleLine2: 'ON THE FLOOR',
      titleImage: null,
      showLeagueLogo: true,
      presenterLabel: 'presented by',
      sponsorText: '',
      sponsorImage: null,
      position: 'left',
      replaceScorebug: true,
      glassOpacity: 0.76,
    }),
  }),
  Object.freeze({
    id: 'slab-halftime',
    name: 'Halftime Report',
    sideSlab: Object.freeze({
      titleLine1: 'HALFTIME',
      titleLine2: 'REPORT',
      titleImage: null,
      showLeagueLogo: true,
      presenterLabel: 'presented by',
      sponsorText: '',
      sponsorImage: null,
      position: 'left',
      replaceScorebug: true,
      glassOpacity: 0.8,
    }),
  }),
  Object.freeze({
    id: 'slab-sponsor',
    name: 'Sponsor Feature',
    sideSlab: Object.freeze({
      titleLine1: 'CHAMPIONSHIP',
      titleLine2: 'SERIES',
      titleImage: null,
      showLeagueLogo: true,
      presenterLabel: 'brought to you by',
      sponsorText: 'OFFICIAL PARTNER',
      sponsorImage: null,
      position: 'right',
      replaceScorebug: true,
      glassOpacity: 0.78,
    }),
  }),
]);

const VALID_DESTS = new Set(['main', 'overlay2', 'overlay3', 'left_wing', 'right_wing']);
const VALID_SLOTS = new Set(['main', 'overlay2', 'overlay3']);
const VALID_THEMES = new Set(['away', 'home', 'neutral']);
const VALID_POSITIONS = new Set(['left', 'center', 'right']);
const VALID_FORMATS = new Set(Object.keys(DEFAULT_PAYLOAD_BY_FORMAT));

function uid(prefix = 'cue') {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function clampStr(val, max = 140) {
  return String(val ?? '').slice(0, max);
}

function sanitizeImageDataUrl(val) {
  if (typeof val !== 'string' || !val.startsWith('data:image/') || val.length > 600_000) {
    return null;
  }
  return val;
}

export function sanitizeSideSlabConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const opacityRaw = Number(src.glassOpacity);
  const glassOpacity = Number.isFinite(opacityRaw)
    ? Math.round(Math.min(0.95, Math.max(0.45, opacityRaw)) * 100) / 100
    : 0.78;
  return {
    titleLine1: clampStr(src.titleLine1 ?? 'GAME NIGHT', 36),
    titleLine2: clampStr(src.titleLine2 ?? 'LIVE', 36),
    titleImage: sanitizeImageDataUrl(src.titleImage),
    showLeagueLogo: src.showLeagueLogo !== false,
    presenterLabel: clampStr(src.presenterLabel ?? 'presented by', 28),
    sponsorText: clampStr(src.sponsorText ?? '', 36),
    sponsorImage: sanitizeImageDataUrl(src.sponsorImage),
    position: src.position === 'right' ? 'right' : 'left',
    replaceScorebug: src.replaceScorebug !== false,
    glassOpacity,
  };
}

export function sanitizeSavedCue(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const type = raw.type === 'ticker' || raw.type === 'side_slab' ? raw.type : 'lower_third';
  const folder = CUE_FOLDERS.includes(raw.folder) ? raw.folder : 'Custom';
  const id = typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : uid('cue');
  const createdAt = Number.isFinite(Number(raw.createdAt)) ? Number(raw.createdAt) : Date.now();

  if (type === 'ticker') {
    const theme = VALID_THEMES.has(raw.theme) ? raw.theme : 'away';
    const label = clampStr(raw.label ?? 'STAT ALERT', 24);
    const text = clampStr(raw.text ?? '', 140);
    const name = clampStr(raw.name || text || label || 'Saved Ticker', 60);
    return {
      id,
      name,
      folder,
      type: 'ticker',
      theme,
      label,
      text,
      gradientSweep: raw.gradientSweep !== false,
      autoHideSec: Math.min(60, Math.max(0, Math.round(Number(raw.autoHideSec) || 0))),
      createdAt,
    };
  }

  if (type === 'side_slab') {
    const sideSlab = sanitizeSideSlabConfig(raw.sideSlab || raw);
    const slot = VALID_SLOTS.has(raw.slot) ? raw.slot : 'main';
    const fallbackName = `${sideSlab.titleLine1} ${sideSlab.titleLine2}`.trim() || 'Side Slab';
    return {
      id,
      name: clampStr(raw.name || fallbackName, 60),
      folder,
      type: 'side_slab',
      slot,
      sideSlab,
      createdAt,
    };
  }

  const format = VALID_FORMATS.has(raw.format) ? raw.format : 'player_card';
  const destination = VALID_DESTS.has(raw.destination) ? raw.destination : 'main';
  const theme = VALID_THEMES.has(raw.theme) ? raw.theme : 'away';
  const position = VALID_POSITIONS.has(raw.position) ? raw.position : 'center';
  const payload = getFormatPayload(format, raw.payload);
  const name = clampStr(raw.name || `${format} cue`, 60);

  return {
    id,
    name,
    folder,
    type: 'lower_third',
    format,
    destination,
    theme,
    position,
    replaceScorebug: raw.replaceScorebug !== false,
    autoHideSec: Math.min(60, Math.max(0, Math.round(Number(raw.autoHideSec) || 0))),
    payload,
    createdAt,
  };
}

export function createSavedCue(input) {
  return sanitizeSavedCue({
    ...input,
    id: input?.id || uid('cue'),
    createdAt: Date.now(),
  });
}

export function sanitizeCueBank(raw) {
  if (!Array.isArray(raw)) return [];
  const seen = new Set();
  const list = [];
  for (const item of raw) {
    const clean = sanitizeSavedCue(item);
    if (!clean || seen.has(clean.id)) continue;
    seen.add(clean.id);
    list.push(clean);
    if (list.length >= 250) break;
  }
  return list;
}

export function reorderCue(cues, id, direction) {
  const list = Array.isArray(cues) ? [...cues] : [];
  const idx = list.findIndex((c) => c.id === id);
  if (idx < 0) return list;
  const target = direction === 'up' ? idx - 1 : idx + 1;
  if (target < 0 || target >= list.length) return list;
  const [item] = list.splice(idx, 1);
  list.splice(target, 0, item);
  return list;
}

export function duplicateCue(cues, id) {
  const list = Array.isArray(cues) ? [...cues] : [];
  const idx = list.findIndex((c) => c.id === id);
  if (idx < 0) return list;
  const src = list[idx];
  const copy = sanitizeSavedCue({
    ...src,
    id: uid('cue'),
    name: clampStr(`${src.name} (Copy)`, 60),
    createdAt: Date.now(),
  });
  if (copy) {
    list.splice(idx + 1, 0, copy);
  }
  return list;
}

export function filterCues(cues, { query = '', type = 'all', folder = 'All' } = {}) {
  const q = String(query || '').trim().toLowerCase();
  return (Array.isArray(cues) ? cues : []).filter((cue) => {
    if (type && type !== 'all' && cue.type !== type) return false;
    if (folder && folder !== 'All' && cue.folder !== folder) return false;
    if (!q) return true;
    const hay = [
      cue.name,
      cue.folder,
      cue.type,
      cue.format,
      cue.label,
      cue.text,
      cue.sideSlab?.titleLine1,
      cue.sideSlab?.titleLine2,
      cue.payload?.firstName,
      cue.payload?.lastName,
      cue.payload?.playerName,
      cue.payload?.title,
      cue.payload?.headline,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    return hay.includes(q);
  });
}

/**
 * Advances the sequential playlist cursor ("UP NEXT") to the cue right after
 * `firedId` (wrapping to index 0 when reaching the end of the playlist).
 */
export function getNextCueId(cues, firedId) {
  if (!Array.isArray(cues) || cues.length === 0) return null;
  if (!firedId) return cues[0].id;
  const idx = cues.findIndex((c) => c.id === firedId);
  if (idx < 0) return cues[0].id;
  return cues[(idx + 1) % cues.length].id;
}

export function sanitizeSlabProfiles(raw) {
  if (!Array.isArray(raw) || raw.length === 0) {
    return DEFAULT_SLAB_PROFILES.map((p) => ({
      id: p.id,
      name: p.name,
      sideSlab: { ...p.sideSlab },
    }));
  }
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const id =
      typeof item.id === 'string' && item.id.trim()
        ? item.id.trim().slice(0, 64)
        : uid('slab');
    if (seen.has(id)) continue;
    seen.add(id);
    const sideSlab = sanitizeSideSlabConfig(item.sideSlab || item);
    const name = clampStr(
      item.name || `${sideSlab.titleLine1} ${sideSlab.titleLine2}`.trim() || 'Slab Profile',
      42,
    );
    out.push({ id, name, sideSlab });
    if (out.length >= 40) break;
  }
  return out.length > 0 ? out : sanitizeSlabProfiles(null);
}

export function exportGamePack({ cues = [], roster = null, slabProfiles = [], meta = {} }) {
  return JSON.stringify(
    {
      schema: 'kgjl-game-pack',
      version: 1,
      exportedAt: new Date().toISOString(),
      meta: {
        awayName: clampStr(meta.awayName || '', 20),
        homeName: clampStr(meta.homeName || '', 20),
        gameTitle: clampStr(meta.gameTitle || '', 100),
      },
      cues: sanitizeCueBank(cues),
      slabProfiles: sanitizeSlabProfiles(slabProfiles),
      roster: roster && typeof roster === 'object' ? roster : undefined,
    },
    null,
    2,
  );
}

export function parseGamePack(rawInput) {
  const parsed = typeof rawInput === 'string' ? JSON.parse(rawInput) : rawInput;
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid game pack JSON.');
  }
  if (Array.isArray(parsed)) {
    return { cues: sanitizeCueBank(parsed), slabProfiles: null, roster: null };
  }
  const cues = Array.isArray(parsed.cues) ? sanitizeCueBank(parsed.cues) : [];
  const slabProfiles = Array.isArray(parsed.slabProfiles)
    ? sanitizeSlabProfiles(parsed.slabProfiles)
    : null;
  const roster =
    parsed.roster && typeof parsed.roster === 'object' ? parsed.roster : null;
  return { cues, slabProfiles, roster };
}

export function loadCueBank() {
  try {
    const raw = window.localStorage.getItem(SAVED_CUES_STORAGE_KEY);
    if (!raw) return [];
    return sanitizeCueBank(JSON.parse(raw));
  } catch {
    return [];
  }
}

export function saveCueBank(cues) {
  try {
    window.localStorage.setItem(SAVED_CUES_STORAGE_KEY, JSON.stringify(sanitizeCueBank(cues)));
  } catch {
    // Ignore storage quota or private mode
  }
}

export function loadSlabProfiles() {
  try {
    const raw = window.localStorage.getItem(SLAB_PROFILES_STORAGE_KEY);
    if (!raw) return sanitizeSlabProfiles(null);
    return sanitizeSlabProfiles(JSON.parse(raw));
  } catch {
    return sanitizeSlabProfiles(null);
  }
}

export function saveSlabProfiles(profiles) {
  try {
    window.localStorage.setItem(
      SLAB_PROFILES_STORAGE_KEY,
      JSON.stringify(sanitizeSlabProfiles(profiles)),
    );
  } catch {
    // Ignore storage quota or private mode
  }
}
