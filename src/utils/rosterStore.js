export const ROSTER_STORAGE_KEY = 'kgjl.teamRoster.v1';

export const DEFAULT_ROSTER = Object.freeze({
  away: Object.freeze([]),
  home: Object.freeze([]),
});

function uid() {
  return `pl-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function clampStr(val, max = 32) {
  return String(val ?? '').trim().slice(0, max);
}

function splitFullName(fullName) {
  const parts = String(fullName || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return { firstName: '', lastName: '' };
  if (parts.length === 1) return { firstName: '', lastName: parts[0] };
  return {
    firstName: parts.slice(0, -1).join(' '),
    lastName: parts[parts.length - 1],
  };
}

export function sanitizePlayer(raw) {
  if (!raw || typeof raw !== 'object') return null;
  let firstName = clampStr(raw.firstName, 28);
  let lastName = clampStr(raw.lastName, 28);
  if (!firstName && !lastName && raw.name) {
    const split = splitFullName(raw.name);
    firstName = clampStr(split.firstName, 28);
    lastName = clampStr(split.lastName, 28);
  }
  const number = clampStr(raw.number ?? raw.playerNumber ?? '', 6);
  const position = clampStr(raw.position ?? raw.pos ?? '', 6).toUpperCase();
  if (!firstName && !lastName && !number) return null;

  const headshot =
    typeof raw.headshot === 'string' &&
    raw.headshot.startsWith('data:image/') &&
    raw.headshot.length <= 600_000
      ? raw.headshot
      : null;

  return {
    id: typeof raw.id === 'string' && raw.id.trim() ? raw.id.trim().slice(0, 64) : uid(),
    number,
    position,
    firstName,
    lastName,
    headshot,
  };
}

export function sanitizeRoster(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const cleanSide = (arr) => {
    if (!Array.isArray(arr)) return [];
    const seen = new Set();
    const list = [];
    for (const item of arr) {
      const p = sanitizePlayer(item);
      if (!p || seen.has(p.id)) continue;
      seen.add(p.id);
      list.push(p);
      if (list.length >= 60) break;
    }
    return list;
  };
  return {
    away: cleanSide(src.away),
    home: cleanSide(src.home),
  };
}

export function formatPlayerDisplayName(player) {
  if (!player) return '';
  const full = `${player.firstName || ''} ${player.lastName || ''}`.trim();
  const num = player.number ? `#${player.number}` : '';
  const pos = player.position ? ` · ${player.position}` : '';
  return [num, full].filter(Boolean).join(' ') + pos;
}

export function upsertRosterPlayer(roster, side, playerInput) {
  const key = side === 'home' ? 'home' : 'away';
  const clean = sanitizePlayer(playerInput);
  if (!clean) return roster;
  const list = [...(roster[key] || [])];
  const idx = list.findIndex((p) => p.id === clean.id);
  if (idx >= 0) {
    list[idx] = clean;
  } else {
    list.push(clean);
  }
  return { ...roster, [key]: list };
}

export function removeRosterPlayer(roster, side, playerId) {
  const key = side === 'home' ? 'home' : 'away';
  return {
    ...roster,
    [key]: (roster[key] || []).filter((p) => p.id !== playerId),
  };
}

/**
 * Parses CSV or JSON roster imports.
 * Supported CSV formats (optional header row):
 *   - side, number, pos, firstName, lastName  (5 cols)
 *   - number, pos, firstName, lastName        (4 cols -> defaultSide)
 *   - number, pos, fullName                   (3 cols -> defaultSide)
 *   - number, fullName                        (2 cols -> defaultSide)
 */
export function parseRosterImport(text, defaultSide = 'away') {
  const trimmed = String(text || '').trim();
  if (!trimmed) return { away: [], home: [] };

  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed);
    if (Array.isArray(parsed)) {
      const away = [];
      const home = [];
      for (const item of parsed) {
        const side =
          String(item?.side || item?.team || defaultSide).toLowerCase() === 'home'
            ? 'home'
            : 'away';
        const p = sanitizePlayer(item);
        if (p) (side === 'home' ? home : away).push(p);
      }
      return { away, home };
    }
    return sanitizeRoster(parsed);
  }

  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const away = [];
  const home = [];

  for (let i = 0; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    if (i === 0 && /^(side|team|#|no|num|number|pos|first|name)$/i.test(cols[0])) {
      continue;
    }
    let side = defaultSide === 'home' ? 'home' : 'away';
    let number = '';
    let position = '';
    let firstName = '';
    let lastName = '';

    if (cols.length >= 5 && /^(away|home|left|right)$/i.test(cols[0])) {
      side = /^(home|right)$/i.test(cols[0]) ? 'home' : 'away';
      number = cols[1];
      position = cols[2];
      firstName = cols[3];
      lastName = cols[4];
    } else if (cols.length >= 4) {
      number = cols[0];
      position = cols[1];
      firstName = cols[2];
      lastName = cols[3];
    } else if (cols.length === 3) {
      number = cols[0];
      position = cols[1];
      const sp = splitFullName(cols[2]);
      firstName = sp.firstName;
      lastName = sp.lastName;
    } else if (cols.length === 2) {
      number = cols[0];
      const sp = splitFullName(cols[1]);
      firstName = sp.firstName;
      lastName = sp.lastName;
    } else {
      const sp = splitFullName(cols[0]);
      firstName = sp.firstName;
      lastName = sp.lastName;
    }

    const clean = sanitizePlayer({ number, position, firstName, lastName });
    if (clean) (side === 'home' ? home : away).push(clean);
  }

  return { away, home };
}

export function mergeRosters(base, incoming) {
  const cleanBase = sanitizeRoster(base);
  const cleanIn = sanitizeRoster(incoming);
  const mergeSide = (prevList, nextList) => {
    const out = [...prevList];
    for (const p of nextList) {
      const matchIdx = out.findIndex(
        (existing) =>
          existing.number &&
          p.number &&
          existing.number === p.number &&
          existing.lastName.toLowerCase() === p.lastName.toLowerCase(),
      );
      if (matchIdx >= 0) {
        out[matchIdx] = { ...out[matchIdx], ...p, id: out[matchIdx].id };
      } else {
        out.push(p);
      }
    }
    return out.slice(0, 60);
  };
  return {
    away: mergeSide(cleanBase.away, cleanIn.away),
    home: mergeSide(cleanBase.home, cleanIn.home),
  };
}

/**
 * Produces a partial payload patch applying a roster player into any player-aware
 * lower-third format (`player_card`, `player_splits`, `player_note`, `head_to_head`).
 */
export function buildPlayerAutofillPatch(format, player, h2hSide = 'left') {
  if (!player) return {};
  const fullName = `${player.firstName || ''} ${player.lastName || ''}`.trim();

  if (format === 'head_to_head') {
    if (h2hSide === 'right') {
      return {
        rightPos: player.position || '',
        rightNumber: player.number || '',
        rightName: fullName.toUpperCase(),
      };
    }
    return {
      leftPos: player.position || '',
      leftNumber: player.number || '',
      leftName: fullName.toUpperCase(),
    };
  }

  if (format === 'player_card') {
    return {
      position: player.position || '',
      playerNumber: player.number || '',
      firstName: player.firstName || '',
      lastName: player.lastName || '',
      playerName: '',
      ...(player.headshot ? { headshot: player.headshot } : {}),
    };
  }

  // player_splits & player_note
  return {
    position: player.position || '',
    playerNumber: player.number || '',
    firstName: player.firstName || '',
    lastName: player.lastName || '',
  };
}

export function loadRoster() {
  try {
    const raw = window.localStorage.getItem(ROSTER_STORAGE_KEY);
    if (!raw) return { away: [], home: [] };
    return sanitizeRoster(JSON.parse(raw));
  } catch {
    return { away: [], home: [] };
  }
}

export function saveRoster(roster) {
  try {
    window.localStorage.setItem(ROSTER_STORAGE_KEY, JSON.stringify(sanitizeRoster(roster)));
  } catch {
    // Ignore storage quota or private mode
  }
}
