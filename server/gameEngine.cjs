const VALID_TENTHS_MODES = new Set(['under10', 'under5', 'always']);

const DEFAULT_STATE = Object.freeze({
  leftTeam: Object.freeze({
    name: 'AWAY',
    score: 0,
    colorMain: '#73110a',
    colorSecondary: '#ffecae',
    colorTertiary: '#ffecae',
    colorQuaternary: '#efefef',
    logo: null,
  }),
  rightTeam: Object.freeze({
    name: 'HOME',
    score: 0,
    colorMain: '#e9e9e9',
    colorSecondary: '#0a285b',
    colorTertiary: '#0a285b',
    colorQuaternary: '#0a285b',
    logo: null,
  }),
  mainLogo: null,
  clock: '10:00',
  period: '1ST',
  shotClock: '24',
  shotClockTenthsMode: 'under10',
  gameTitle: '',
  banner: 'SKBL SCOREBUG BY KGJL',
  gameTimeMs: 10 * 60 * 1000,
  shotClockMs: 24000,
  clockRunning: false,
  shotClockRunning: false,
  isGameActive: false,
  logEntries: [],
});

const createDefaultState = () => ({
  ...DEFAULT_STATE,
  leftTeam: { ...DEFAULT_STATE.leftTeam },
  rightTeam: { ...DEFAULT_STATE.rightTeam },
  logEntries: [],
});

const formatGameClock = (ms) => {
  const safeMs = Math.max(0, Number.isFinite(ms) ? ms : 0);
  const ceiledTenths = Math.ceil(safeMs / 100);
  if (ceiledTenths < 600) {
    return (ceiledTenths / 10).toFixed(1);
  }
  const seconds = Math.ceil(safeMs / 1000);
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
};

const formatShotClock = (ms, tenthsMode = 'under10') => {
  if (!Number.isFinite(ms) || ms < 0) return '';
  const ceiledTenths = Math.ceil(ms / 100);
  if (tenthsMode === 'always') {
    return (ceiledTenths / 10).toFixed(1);
  }
  const thresholdTenths = tenthsMode === 'under5' ? 50 : 100;
  if (ceiledTenths < thresholdTenths) {
    return (ceiledTenths / 10).toFixed(1);
  }
  const seconds = Math.ceil(ms / 1000);
  return seconds.toString();
};

const normalizeLogoValue = (logo) => {
  if (logo === null || logo === '') return null;
  if (typeof logo !== 'string') return undefined;
  // Clear stale Vite-hashed asset paths from older gameState.json saves
  if (/^\/assets\/.+-[A-Za-z0-9_-]+\.[a-z0-9]+$/i.test(logo)) {
    return null;
  }
  return logo;
};

const sanitizeTeamPatch = (teamPatch) => {
  if (!teamPatch || typeof teamPatch !== 'object' || Array.isArray(teamPatch)) return null;
  const clean = {};

  if (typeof teamPatch.name === 'string') {
    clean.name = teamPatch.name.slice(0, 20);
  }
  if (teamPatch.score !== undefined) {
    const score = Number(teamPatch.score);
    if (Number.isFinite(score)) {
      clean.score = Math.max(0, Math.min(999, Math.floor(score)));
    }
  }
  for (const colorKey of ['colorMain', 'colorSecondary', 'colorTertiary', 'colorQuaternary']) {
    if (typeof teamPatch[colorKey] === 'string') {
      clean[colorKey] = teamPatch[colorKey].slice(0, 32);
    }
  }
  if ('logo' in teamPatch) {
    const normalized = normalizeLogoValue(teamPatch.logo);
    if (normalized !== undefined) {
      clean.logo = normalized;
    }
  }

  return Object.keys(clean).length > 0 ? clean : null;
};

const sanitizeLoadedState = (raw) => {
  const base = createDefaultState();
  if (!raw || typeof raw !== 'object') return base;

  const leftClean = sanitizeTeamPatch(raw.leftTeam);
  const rightClean = sanitizeTeamPatch(raw.rightTeam);
  if (leftClean) base.leftTeam = { ...base.leftTeam, ...leftClean };
  if (rightClean) base.rightTeam = { ...base.rightTeam, ...rightClean };

  if ('mainLogo' in raw) {
    const normalized = normalizeLogoValue(raw.mainLogo);
    if (normalized !== undefined) base.mainLogo = normalized;
  }
  if (typeof raw.period === 'string') base.period = raw.period.slice(0, 12);
  if (typeof raw.gameTitle === 'string') base.gameTitle = raw.gameTitle.slice(0, 100);
  if (typeof raw.banner === 'string') base.banner = raw.banner.slice(0, 200);
  if (VALID_TENTHS_MODES.has(raw.shotClockTenthsMode)) {
    base.shotClockTenthsMode = raw.shotClockTenthsMode;
  }

  const gameTimeMs = Number(raw.gameTimeMs);
  if (Number.isFinite(gameTimeMs) && gameTimeMs >= 0) {
    base.gameTimeMs = Math.min(gameTimeMs, 24 * 60 * 60 * 1000);
  }
  const shotClockMs = Number(raw.shotClockMs);
  if (Number.isFinite(shotClockMs)) {
    base.shotClockMs = shotClockMs < 0 ? -1 : Math.min(shotClockMs, 60 * 60 * 1000);
  }

  base.clock = formatGameClock(base.gameTimeMs);
  base.shotClock = formatShotClock(base.shotClockMs, base.shotClockTenthsMode);
  // Always start paused on reload so a restarted server never auto-runs or jumps time
  base.clockRunning = false;
  base.shotClockRunning = false;
  // Backward compatibility: existing gameState.json files without isGameActive were active games
  base.isGameActive = raw.isGameActive !== undefined ? Boolean(raw.isGameActive) : true;
  base.logEntries = Array.isArray(raw.logEntries) ? raw.logEntries : [];

  return base;
};

const formatGameLogText = (state, now = new Date()) => {
  const awayName = state.leftTeam?.name || 'AWAY';
  const awayScore = state.leftTeam?.score ?? 0;
  const homeName = state.rightTeam?.name || 'HOME';
  const homeScore = state.rightTeam?.score ?? 0;
  const entries = Array.isArray(state.logEntries) ? state.logEntries : [];

  const lines = [
    `GAME LOG: ${state.gameTitle || 'Unnamed Game'}`,
    `Generated: ${now.toLocaleString()}`,
    `--------------------------------------------------`,
    `Away Team: ${awayName} (Score: ${awayScore})`,
    `Home Team: ${homeName} (Score: ${homeScore})`,
    `Period: ${state.period || '1ST'}`,
    `--------------------------------------------------`,
    `ACTIVITY LOG:`,
    ...entries.map((entry) => `[${entry.systemTime}] [${entry.gameClock}] ${entry.event}`),
    `--------------------------------------------------`,
    `FINAL SCORE: ${awayName} ${awayScore} - ${homeScore} ${homeName}`,
    `--------------------------------------------------`,
  ];

  return lines.join('\n');
};

class GameEngine {
  constructor(initialState = null) {
    this.state = initialState ? sanitizeLoadedState(initialState) : createDefaultState();
    this.lastTickPerfMs = null;
  }

  getState() {
    return this.state;
  }

  addLogEntry(event, now = new Date()) {
    if (!this.state.isGameActive) return;
    if (!Array.isArray(this.state.logEntries)) {
      this.state.logEntries = [];
    }
    this.state.logEntries.push({
      systemTime: now.toLocaleTimeString(),
      gameClock: this.state.clock,
      event,
    });
  }

  startGame(clientState = null, now = new Date()) {
    if (clientState && typeof clientState === 'object') {
      this.applyPatch(clientState, null, { skipLogging: true });
    }
    this.state.isGameActive = true;
    if (!Array.isArray(this.state.logEntries)) {
      this.state.logEntries = [];
    }
    if (this.state.logEntries.length === 0) {
      this.addLogEntry('GAME STARTED', now);
    }
    return this.state;
  }

  resetGame(now = new Date()) {
    let logText = null;
    if (this.state.isGameActive) {
      this.addLogEntry('GAME ENDED', now);
      if (this.state.logEntries.length > 0) {
        logText = formatGameLogText(this.state, now);
      }
    }
    this.state = createDefaultState();
    this.lastTickPerfMs = null;
    return { state: this.state, logText };
  }

  applyPatch(patch, nowPerfMs = null, options = {}) {
    if (!patch || typeof patch !== 'object' || Array.isArray(patch)) {
      return { changed: false, broadcastPatch: null, forceSave: false };
    }

    const prev = this.state;
    const wasAnyRunning = prev.clockRunning || prev.shotClockRunning;
    const wasClockRunning = prev.clockRunning;
    const oldLeftScore = prev.leftTeam.score;
    const oldRightScore = prev.rightTeam.score;
    const oldPeriod = prev.period;

    const broadcastPatch = {};
    let changed = false;
    let forceSave = false;

    const leftClean = sanitizeTeamPatch(patch.leftTeam);
    if (leftClean) {
      prev.leftTeam = { ...prev.leftTeam, ...leftClean };
      broadcastPatch.leftTeam = leftClean;
      changed = true;
    }

    const rightClean = sanitizeTeamPatch(patch.rightTeam);
    if (rightClean) {
      prev.rightTeam = { ...prev.rightTeam, ...rightClean };
      broadcastPatch.rightTeam = rightClean;
      changed = true;
    }

    if ('mainLogo' in patch) {
      const normalized = normalizeLogoValue(patch.mainLogo);
      if (normalized !== undefined) {
        prev.mainLogo = normalized;
        broadcastPatch.mainLogo = normalized;
        changed = true;
      }
    }

    if (typeof patch.period === 'string') {
      const nextPeriod = patch.period.slice(0, 12);
      if (nextPeriod !== prev.period) {
        prev.period = nextPeriod;
        broadcastPatch.period = nextPeriod;
        changed = true;
        forceSave = true;
      }
    }

    if (typeof patch.gameTitle === 'string') {
      const nextTitle = patch.gameTitle.slice(0, 100);
      if (nextTitle !== prev.gameTitle) {
        prev.gameTitle = nextTitle;
        broadcastPatch.gameTitle = nextTitle;
        changed = true;
      }
    }

    if (typeof patch.banner === 'string') {
      const nextBanner = patch.banner.slice(0, 200);
      if (nextBanner !== prev.banner) {
        prev.banner = nextBanner;
        broadcastPatch.banner = nextBanner;
        changed = true;
      }
    }

    if (VALID_TENTHS_MODES.has(patch.shotClockTenthsMode) && patch.shotClockTenthsMode !== prev.shotClockTenthsMode) {
      prev.shotClockTenthsMode = patch.shotClockTenthsMode;
      prev.shotClock = formatShotClock(prev.shotClockMs, prev.shotClockTenthsMode);
      broadcastPatch.shotClockTenthsMode = prev.shotClockTenthsMode;
      broadcastPatch.shotClock = prev.shotClock;
      changed = true;
      forceSave = true;
    }

    if (patch.gameTimeMs !== undefined) {
      const ms = Number(patch.gameTimeMs);
      if (Number.isFinite(ms) && ms >= 0) {
        const clamped = Math.min(ms, 24 * 60 * 60 * 1000);
        prev.gameTimeMs = clamped;
        prev.clock = formatGameClock(clamped);
        broadcastPatch.gameTimeMs = prev.gameTimeMs;
        broadcastPatch.clock = prev.clock;
        changed = true;
      }
    }

    if (patch.shotClockMs !== undefined) {
      const ms = Number(patch.shotClockMs);
      if (Number.isFinite(ms)) {
        let clamped = ms < 0 ? -1 : Math.min(ms, 60 * 60 * 1000);
        if (clamped === 0 && prev.gameTimeMs <= 24000) {
          clamped = -1;
        }
        prev.shotClockMs = clamped;
        prev.shotClock = formatShotClock(clamped, prev.shotClockTenthsMode);
        broadcastPatch.shotClockMs = prev.shotClockMs;
        broadcastPatch.shotClock = prev.shotClock;
        changed = true;
      }
    }

    if (typeof patch.clockRunning === 'boolean') {
      const target = patch.clockRunning && prev.gameTimeMs > 0;
      if (target !== prev.clockRunning) {
        prev.clockRunning = target;
        broadcastPatch.clockRunning = target;
        changed = true;
      }
    }

    if (typeof patch.shotClockRunning === 'boolean') {
      const target = patch.shotClockRunning && prev.shotClockMs > 0;
      if (target !== prev.shotClockRunning) {
        prev.shotClockRunning = target;
        broadcastPatch.shotClockRunning = target;
        changed = true;
      }
    }

    const isAnyRunning = prev.clockRunning || prev.shotClockRunning;
    if (isAnyRunning && !wasAnyRunning) {
      this.lastTickPerfMs = nowPerfMs !== null ? nowPerfMs : performance.now();
    } else if (!isAnyRunning) {
      this.lastTickPerfMs = null;
    }

    if (!options.skipLogging && prev.isGameActive) {
      const now = new Date();
      if (prev.leftTeam.score !== oldLeftScore) {
        this.addLogEntry(`${prev.leftTeam.name || 'AWAY'} Score Changed: ${oldLeftScore} -> ${prev.leftTeam.score}`, now);
        forceSave = true;
      }
      if (prev.rightTeam.score !== oldRightScore) {
        this.addLogEntry(`${prev.rightTeam.name || 'HOME'} Score Changed: ${oldRightScore} -> ${prev.rightTeam.score}`, now);
        forceSave = true;
      }
      if (prev.period !== oldPeriod) {
        this.addLogEntry(`Period Changed: ${oldPeriod} -> ${prev.period}`, now);
        forceSave = true;
      }
      if (wasClockRunning && !prev.clockRunning) {
        this.addLogEntry('Game Clock Stopped', now);
        forceSave = true;
      } else if (!wasClockRunning && prev.clockRunning) {
        this.addLogEntry('Game Clock Started', now);
      }
    }

    return { changed, broadcastPatch: changed ? broadcastPatch : null, forceSave };
  }

  tick(nowPerfMs = performance.now()) {
    const s = this.state;
    if (!s.clockRunning && !s.shotClockRunning) {
      this.lastTickPerfMs = null;
      return { changed: false, shouldBroadcast: false, forceSave: false, syncPayload: null };
    }

    const rawDelta = this.lastTickPerfMs !== null ? nowPerfMs - this.lastTickPerfMs : 50;
    const delta = Math.max(0, Math.min(rawDelta, 1000));
    this.lastTickPerfMs = nowPerfMs;

    if (delta === 0) {
      return { changed: false, shouldBroadcast: false, forceSave: false, syncPayload: null };
    }

    const prevGameTenths = Math.ceil(s.gameTimeMs / 100);
    const prevShotTenths = s.shotClockMs < 0 ? -1 : Math.ceil(s.shotClockMs / 100);
    const prevClockRunning = s.clockRunning;
    const prevShotClockRunning = s.shotClockRunning;

    let forceSave = false;

    if (s.clockRunning) {
      let newGameTimeMs = s.gameTimeMs - delta;
      if (newGameTimeMs <= 0) {
        newGameTimeMs = 0;
        s.clockRunning = false;
        s.shotClockRunning = false;
        forceSave = true;
        this.addLogEntry('Game Clock Expired (0.0)');
      }
      s.gameTimeMs = newGameTimeMs;
      s.clock = formatGameClock(newGameTimeMs);
    }

    if (s.shotClockRunning) {
      let newShotClockMs = s.shotClockMs - delta;
      if (newShotClockMs <= 0) {
        newShotClockMs = s.gameTimeMs <= 24000 ? -1 : 0;
        s.shotClockRunning = false;
        forceSave = true;
      }
      s.shotClockMs = newShotClockMs;
      s.shotClock = formatShotClock(newShotClockMs, s.shotClockTenthsMode);
    }

    if (s.gameTimeMs <= 24000 && s.shotClockMs === 0) {
      s.shotClockMs = -1;
      s.shotClock = formatShotClock(-1, s.shotClockTenthsMode);
    }

    if (!s.clockRunning && !s.shotClockRunning) {
      this.lastTickPerfMs = null;
    }

    const newGameTenths = Math.ceil(s.gameTimeMs / 100);
    const newShotTenths = s.shotClockMs < 0 ? -1 : Math.ceil(s.shotClockMs / 100);

    const shouldBroadcast =
      newGameTenths !== prevGameTenths ||
      newShotTenths !== prevShotTenths ||
      s.clockRunning !== prevClockRunning ||
      s.shotClockRunning !== prevShotClockRunning;

    const syncPayload = shouldBroadcast
      ? {
          gameTimeMs: s.gameTimeMs,
          shotClockMs: s.shotClockMs,
          clock: s.clock,
          shotClock: s.shotClock,
          clockRunning: s.clockRunning,
          shotClockRunning: s.shotClockRunning,
        }
      : null;

    return { changed: true, shouldBroadcast, forceSave, syncPayload };
  }
}

module.exports = {
  DEFAULT_STATE,
  VALID_TENTHS_MODES,
  createDefaultState,
  formatGameClock,
  formatShotClock,
  sanitizeLoadedState,
  formatGameLogText,
  GameEngine,
};
