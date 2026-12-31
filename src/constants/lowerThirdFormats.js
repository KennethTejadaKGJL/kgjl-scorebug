export const STANDALONE_LT_FORMATS = [
  {
    id: 'player_card',
    label: 'Player Stat Card',
    shortLabel: 'Stat Card',
    description: 'Portrait cutout, Pos/#, 4 stats (highlighted PTS pill) & arrow ticker note',
  },
  {
    id: 'player_splits',
    label: 'Half / Quarter Splits',
    shortLabel: 'Splits',
    description: 'Top column tab, 2 comparison rows (1st/2nd Half) & optional sponsor box',
  },
  {
    id: 'player_note',
    label: 'Player Fact / Bio',
    shortLabel: 'Bio / Fact',
    description: 'Sleek compact strip with 2-line milestone note & highlighted callout',
  },
  {
    id: 'head_to_head',
    label: 'Head-to-Head Duel',
    shortLabel: 'Matchup',
    description: 'Dual-player side-by-side star matchup bar with VS center emblem',
  },
  {
    id: 'scoring_run',
    label: 'Scoring Run / Momentum',
    shortLabel: 'Scoring Run',
    description: 'Live run callout badge (e.g. 14-2 RUN) with shooting & hustle splits',
  },
  {
    id: 'coach_official',
    label: 'Coach / Headline ID',
    shortLabel: 'Headline ID',
    description: 'Broadcast ID for coaches, interviews, injury updates, or coming-up promos',
  },
];

export const STANDALONE_LT_THEMES = [
  { id: 'away', label: 'Away Team' },
  { id: 'home', label: 'Home Team' },
  { id: 'neutral', label: 'Neutral' },
];

export const STANDALONE_LT_POSITIONS = [
  { id: 'left', label: 'Left' },
  { id: 'center', label: 'Center' },
  { id: 'right', label: 'Right' },
];

export const OVERLAY_OUTPUT_SLOTS = [
  { id: 'main', short: 'O1', label: 'PGM 1', route: '/MainOverlay' },
  { id: 'overlay2', short: 'O2', label: 'PGM 2', route: '/Overlay2' },
  { id: 'overlay3', short: 'O3', label: 'PGM 3', route: '/Overlay3' },
];

export const LOWER_THIRD_DESTINATIONS = [
  { id: 'main', label: 'O1 · MainOverlay', shortLabel: 'O1', kind: 'standalone', slot: 'main' },
  { id: 'overlay2', label: 'O2 · Overlay 2', shortLabel: 'O2', kind: 'standalone', slot: 'overlay2' },
  { id: 'overlay3', label: 'O3 · Overlay 3', shortLabel: 'O3', kind: 'standalone', slot: 'overlay3' },
  { id: 'left_wing', label: 'Away Wing', shortLabel: 'L-Wing', kind: 'wing', side: 'left' },
  { id: 'right_wing', label: 'Home Wing', shortLabel: 'R-Wing', kind: 'wing', side: 'right' },
];

export const DEFAULT_PAYLOAD_BY_FORMAT = {
  player_card: {
    headerTag: 'TONIGHT',
    position: 'F',
    playerNumber: '7',
    firstName: 'JUAN',
    lastName: 'SANTOS',
    headshot: null,
    stats: [
      { label: 'PTS', value: '28' },
      { label: '3-PT FG', value: '4-6' },
      { label: 'REB', value: '9' },
      { label: 'AST', value: '6' },
    ],
    tickerNote: 'Has scored at least 20 pts in 6 consecutive games',
  },
  player_splits: {
    headerTag: 'TONIGHT',
    position: 'G',
    playerNumber: '11',
    firstName: 'MARCO',
    lastName: 'REYES',
    colHeaders: ['PTS', '3-PT FG', 'AST'],
    row1Label: '1ST HALF:',
    row1Values: ['6', '1-4', '2'],
    row2Label: '2ND HALF:',
    row2Values: ['22', '4-5', '7'],
    sponsorText: 'KGJL',
    tickerNote: '',
  },
  player_note: {
    headerTag: '',
    position: 'F',
    playerNumber: '7',
    firstName: 'JUAN',
    lastName: 'SANTOS',
    line1: '24.6 career PPG vs opponent',
    line2: '2nd most in League History,',
    line2Accent: '(All-Time Leader 28.4)',
    tickerNote: '',
  },
  head_to_head: {
    headerTag: 'STAR MATCHUP · TONIGHT',
    leftNumber: '7',
    leftName: 'JUAN SANTOS',
    leftPos: 'F',
    leftStats: [
      { label: 'PTS', value: '28' },
      { label: 'REB', value: '9' },
      { label: 'AST', value: '6' },
    ],
    rightNumber: '11',
    rightName: 'MARCO REYES',
    rightPos: 'G',
    rightStats: [
      { label: 'PTS', value: '25' },
      { label: 'REB', value: '4' },
      { label: 'AST', value: '7' },
    ],
    tickerNote: '',
  },
  scoring_run: {
    headerTag: 'SCORING RUN',
    spanTag: 'LAST 4:12',
    runScore: '14-2',
    runLabel: 'RUN',
    headline: 'EXPLOSIVE SURGE TO RECLAIM THE LEAD',
    splits: [
      { label: 'FG', value: '6-7' },
      { label: '3PT', value: '2-2' },
      { label: 'TO', value: '0' },
    ],
    tickerNote: '',
  },
  coach_official: {
    categoryTag: 'HEAD COACH',
    title: 'COACH CARLOS CRUZ',
    subtitle: 'HEAD COACH · 3RD SEASON',
    badgeValue: '18-4',
    badgeLabel: 'SEASON',
    tickerNote: '',
  },
};

export function getFormatMeta(format) {
  return STANDALONE_LT_FORMATS.find((f) => f.id === format) || STANDALONE_LT_FORMATS[0];
}

export function getFormatPayload(format, rawPayload) {
  const defaults = DEFAULT_PAYLOAD_BY_FORMAT[format] || DEFAULT_PAYLOAD_BY_FORMAT.player_card;
  const saved = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
  return { ...defaults, ...saved };
}

function splitFullName(fullName = '') {
  const clean = String(fullName || '').trim();
  if (!clean) return { firstName: '', lastName: '' };
  const parts = clean.split(/\s+/);
  if (parts.length === 1) return { firstName: '', lastName: parts[0] };
  return { firstName: parts[0], lastName: parts.slice(1).join(' ') };
}

/**
 * Extracts a normalized format payload from a wing lower-third state
 * (backward-compatible with legacy player_card wing fields when payload is empty).
 */
export function extractWingFormatPayload(wingState) {
  const format = wingState?.format || 'player_card';
  const rawPayload =
    wingState?.payload && typeof wingState.payload === 'object' ? wingState.payload : {};

  if (format !== 'player_card') {
    const merged = getFormatPayload(format, rawPayload);
    if (merged.tickerNote === '' && wingState?.tickerNote) {
      merged.tickerNote = wingState.tickerNote;
    }
    return merged;
  }

  // Backward-compatible merge for player_card wing (prefers explicit top-level or payload fields)
  const hasPayloadKeys = Object.keys(rawPayload).length > 0;
  const nameFromTop = splitFullName(wingState?.playerName || '');
  const defaults = DEFAULT_PAYLOAD_BY_FORMAT.player_card;

  const firstName =
    rawPayload.firstName !== undefined
      ? rawPayload.firstName
      : wingState?.playerName
        ? nameFromTop.firstName
        : '';
  const lastName =
    rawPayload.lastName !== undefined
      ? rawPayload.lastName
      : wingState?.playerName
        ? nameFromTop.lastName
        : '';

  return {
    ...defaults,
    ...(hasPayloadKeys ? rawPayload : {}),
    headerTag:
      wingState?.headerTag !== undefined
        ? wingState.headerTag
        : rawPayload.headerTag ?? defaults.headerTag,
    position:
      wingState?.position !== undefined
        ? wingState.position
        : rawPayload.position ?? defaults.position,
    playerNumber:
      wingState?.playerNumber !== undefined
        ? wingState.playerNumber
        : rawPayload.playerNumber ?? defaults.playerNumber,
    firstName,
    lastName,
    playerName:
      (wingState?.playerName || '').trim() ||
      [firstName, lastName].filter(Boolean).join(' ').trim(),
    headshot:
      wingState?.headshot !== undefined
        ? wingState.headshot
        : rawPayload.headshot ?? null,
    stats:
      Array.isArray(wingState?.stats) && wingState.stats.length > 0
        ? wingState.stats.slice(0, 4)
        : Array.isArray(rawPayload.stats) && rawPayload.stats.length > 0
          ? rawPayload.stats.slice(0, 4)
          : defaults.stats,
    tickerNote:
      wingState?.tickerNote !== undefined
        ? wingState.tickerNote
        : rawPayload.tickerNote ?? '',
  };
}

/**
 * Builds a complete server patch object for leftLowerThird / rightLowerThird
 * from any of the 6 lower-third formats + payload, keeping legacy player_card
 * fields synchronized for backward compatibility.
 */
export function buildWingPatchFromFormat(format, rawPayload, extra = {}) {
  const safeFormat = DEFAULT_PAYLOAD_BY_FORMAT[format] ? format : 'player_card';
  const payload = getFormatPayload(safeFormat, rawPayload);
  const tickerNote = String(payload.tickerNote ?? '');

  const patch = {
    format: safeFormat,
    payload,
    tickerNote,
    ...extra,
  };

  if (safeFormat === 'player_card') {
    const fullName =
      String(payload.playerName || '').trim() ||
      [payload.firstName, payload.lastName].filter(Boolean).join(' ').trim();
    patch.position = String(payload.position ?? '');
    patch.playerNumber = String(payload.playerNumber ?? '');
    patch.playerName = fullName;
    patch.headerTag = String(payload.headerTag ?? 'TONIGHT');
    patch.headshot = payload.headshot ?? null;
    patch.stats = Array.isArray(payload.stats)
      ? payload.stats.slice(0, 4).map((s) => ({
          label: String(s?.label ?? ''),
          value: String(s?.value ?? ''),
        }))
      : DEFAULT_PAYLOAD_BY_FORMAT.player_card.stats;
  } else if (safeFormat === 'player_splits') {
    patch.headerTag = String(payload.headerTag ?? 'TONIGHT');
  } else if (safeFormat === 'player_note') {
    patch.headerTag = String(payload.headerTag ?? '');
  } else if (safeFormat === 'head_to_head') {
    patch.headerTag = String(payload.headerTag ?? 'STAR MATCHUP · TONIGHT');
  } else if (safeFormat === 'scoring_run') {
    patch.headerTag = String(payload.headerTag ?? 'SCORING RUN');
  } else if (safeFormat === 'coach_official') {
    patch.headerTag = String(payload.categoryTag ?? 'HEAD COACH');
  }

  return patch;
}

/**
 * Produces a concise human-readable cue summary for rundown rows and monitor footers.
 */
export function getWingCueSummary(wingState) {
  const format = wingState?.format || 'player_card';
  const meta = getFormatMeta(format);
  const p = extractWingFormatPayload(wingState);

  if (format === 'player_card') {
    const name = p.playerName || [p.firstName, p.lastName].filter(Boolean).join(' ').trim();
    return name ? `${meta.shortLabel} · ${name}` : meta.label;
  }
  if (format === 'player_splits' || format === 'player_note') {
    const name = [p.firstName, p.lastName].filter(Boolean).join(' ').trim();
    return name ? `${meta.shortLabel} · ${name}` : meta.label;
  }
  if (format === 'head_to_head') {
    const l = (p.leftName || '').trim().split(/\s+/).pop() || 'AWAY';
    const r = (p.rightName || '').trim().split(/\s+/).pop() || 'HOME';
    return `${meta.shortLabel} · ${l} vs ${r}`;
  }
  if (format === 'scoring_run') {
    return `${meta.shortLabel} · ${p.runScore || '12-0'} ${p.runLabel || 'RUN'}`.trim();
  }
  if (format === 'coach_official') {
    return p.title ? `${meta.shortLabel} · ${p.title}` : meta.label;
  }
  return meta.label;
}

/**
 * Resolves the rising top header tab metadata for an integrated scorebug wing.
 */
export function getWingHeaderMeta(wingState, team) {
  const format = wingState?.format || 'player_card';
  const p = extractWingFormatPayload(wingState);

  switch (format) {
    case 'player_splits':
      return {
        format,
        showTab: true,
        wideTab: true,
        variant: 'splits',
        leftText: p.headerTag || 'TONIGHT',
        rightText: '',
      };
    case 'player_note': {
      const tag = (p.headerTag || '').trim();
      return {
        format,
        showTab: Boolean(tag),
        wideTab: false,
        variant: 'compact',
        leftText: tag,
        rightText: '',
      };
    }
    case 'head_to_head':
      return {
        format,
        showTab: true,
        wideTab: true,
        variant: 'centered',
        leftText: p.headerTag || 'STAR MATCHUP · TONIGHT',
        rightText: '',
      };
    case 'scoring_run':
      return {
        format,
        showTab: true,
        wideTab: true,
        variant: 'compact',
        leftText: p.headerTag || 'SCORING RUN',
        rightText: p.spanTag || '',
      };
    case 'coach_official':
      return {
        format,
        showTab: true,
        wideTab: true,
        variant: 'compact',
        leftText: p.categoryTag || 'HEAD COACH',
        rightText: (team?.name || '').trim(),
      };
    case 'player_card':
    default:
      return {
        format: 'player_card',
        showTab: true,
        wideTab: false,
        variant: 'player_card',
        leftText: p.playerName || [p.firstName, p.lastName].filter(Boolean).join(' ').trim(),
        rightText: p.headerTag || 'TONIGHT',
      };
  }
}
