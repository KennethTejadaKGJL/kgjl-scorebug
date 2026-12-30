export const SHOT_CLOCK_TENTHS_MODES = [
  { value: 'under10', label: 'Under 10.0s (Default)' },
  { value: 'under5', label: 'Under 5.0s (FIBA / NBA)' },
  { value: 'always', label: 'Full Shot Clock Duration' },
];

export const PERIOD_FORMATS = [
  { value: '4quarters', label: '4 Quarters' },
  { value: '2halves', label: '2 Halves' },
  { value: '1period', label: '1 Period' },
];

export const DEFAULT_GAME_STATE = Object.freeze({
  leftTeam: Object.freeze({
    name: 'AWAY',
    score: 0,
    fouls: 0,
    timeouts: 2,
    possession: false,
    colorMain: '#73110a',
    colorSecondary: '#ffecae',
    colorTertiary: '#ffecae',
    colorQuaternary: '#efefef',
    logo: null,
  }),
  rightTeam: Object.freeze({
    name: 'HOME',
    score: 0,
    fouls: 0,
    timeouts: 2,
    possession: false,
    colorMain: '#e9e9e9',
    colorSecondary: '#0a285b',
    colorTertiary: '#0a285b',
    colorQuaternary: '#0a285b',
    logo: null,
  }),
  mainLogo: null,
  clock: '10:00',
  period: '1ST',
  periodFormat: '4quarters',
  defaultPeriodTimeMs: 10 * 60 * 1000,
  isEndOfPeriod: false,
  isFinal: false,
  shotClock: '24',
  shotClockTenthsMode: 'under10',
  fullShotClockMs: 24000,
  shortShotClockMs: 14000,
  timeoutClock: '1:00',
  timeoutClockMs: 60000,
  timeoutClockRunning: false,
  teamTimeoutDurationMs: 60000,
  officialTimeoutDurationMs: 60000,
  broadcastTimeoutDurationMs: 60000,
  timeoutsFirstHalf: 2,
  timeoutsSecondHalf: 3,
  timeoutsOT: 1,
  lastTwoMinTimeoutCap: 2,
  bonusFoulThreshold: 4,
  showPossessionArrows: true,
  showTvSponsors: true,
  tvSponsorLeft: 'YOUR AD HERE',
  tvSponsorRight: 'YOUR AD HERE',
  gameTitle: '',
  banner: 'KGJL SCOREBUG',
  clockRunning: false,
  shotClockRunning: false,
  gameTimeMs: 10 * 60 * 1000,
  shotClockMs: 24000,
  isGameActive: false,
  uiTheme: 'dark',
  uiStyle: 'obsidian',
  broadcastGraphics: Object.freeze({
    scorebugVisible: true,
    leftLowerThird: Object.freeze({
      visible: false,
      format: 'player_card',
      position: 'F',
      playerNumber: '0',
      playerName: '',
      headerTag: 'TONIGHT',
      headshot: null,
      stats: Object.freeze([
        Object.freeze({ label: 'PTS', value: '0' }),
        Object.freeze({ label: '3-PT FG', value: '0-0' }),
        Object.freeze({ label: 'AST', value: '0' }),
        Object.freeze({ label: 'REB', value: '0' }),
      ]),
      tickerNote: '',
      autoHideSec: 0,
      payload: Object.freeze({}),
    }),
    rightLowerThird: Object.freeze({
      visible: false,
      format: 'player_card',
      position: 'G',
      playerNumber: '11',
      playerName: '',
      headerTag: 'TONIGHT',
      headshot: null,
      stats: Object.freeze([
        Object.freeze({ label: 'PTS', value: '0' }),
        Object.freeze({ label: '3-PT FG', value: '0-0' }),
        Object.freeze({ label: 'AST', value: '0' }),
        Object.freeze({ label: 'REB', value: '0' }),
      ]),
      tickerNote: '',
      autoHideSec: 0,
      payload: Object.freeze({}),
    }),
    standaloneLowerThird: Object.freeze({
      visible: false,
      format: 'player_card',
      theme: 'away',
      position: 'center',
      replaceScorebug: true,
      autoHideSec: 0,
      payload: Object.freeze({}),
    }),
    overlay2: Object.freeze({
      visible: false,
      template: 'lineups',
      title: 'STARTING LINEUPS',
      payload: Object.freeze({}),
    }),
    overlay3: Object.freeze({
      visible: false,
      template: 'shot_chart',
      title: 'TEAM SHOT CHART',
      payload: Object.freeze({}),
    }),
  }),
});

export const createDefaultGameState = () => ({
  ...DEFAULT_GAME_STATE,
  leftTeam: { ...DEFAULT_GAME_STATE.leftTeam },
  rightTeam: { ...DEFAULT_GAME_STATE.rightTeam },
  broadcastGraphics: {
    scorebugVisible: true,
    leftLowerThird: {
      ...DEFAULT_GAME_STATE.broadcastGraphics.leftLowerThird,
      stats: DEFAULT_GAME_STATE.broadcastGraphics.leftLowerThird.stats.map((s) => ({ ...s })),
      payload: {},
    },
    rightLowerThird: {
      ...DEFAULT_GAME_STATE.broadcastGraphics.rightLowerThird,
      stats: DEFAULT_GAME_STATE.broadcastGraphics.rightLowerThird.stats.map((s) => ({ ...s })),
      payload: {},
    },
    standaloneLowerThird: {
      ...DEFAULT_GAME_STATE.broadcastGraphics.standaloneLowerThird,
      payload: {},
    },
    overlay2: { ...DEFAULT_GAME_STATE.broadcastGraphics.overlay2, payload: {} },
    overlay3: { ...DEFAULT_GAME_STATE.broadcastGraphics.overlay3, payload: {} },
  },
});

export const mergeGameState = (prev, patch) => {
  if (!patch || typeof patch !== 'object') return prev;
  const merged = { ...prev, ...patch };
  if (patch.leftTeam) {
    merged.leftTeam = { ...prev.leftTeam, ...patch.leftTeam };
  }
  if (patch.rightTeam) {
    merged.rightTeam = { ...prev.rightTeam, ...patch.rightTeam };
  }
  if (patch.broadcastGraphics && typeof patch.broadcastGraphics === 'object') {
    const prevBg = prev.broadcastGraphics || DEFAULT_GAME_STATE.broadcastGraphics;
    const patchBg = patch.broadcastGraphics;
    const prevLeft = prevBg.leftLowerThird || DEFAULT_GAME_STATE.broadcastGraphics.leftLowerThird;
    const prevRight = prevBg.rightLowerThird || DEFAULT_GAME_STATE.broadcastGraphics.rightLowerThird;
    const prevStandalone =
      prevBg.standaloneLowerThird || DEFAULT_GAME_STATE.broadcastGraphics.standaloneLowerThird;
    merged.broadcastGraphics = {
      scorebugVisible:
        typeof patchBg.scorebugVisible === 'boolean'
          ? patchBg.scorebugVisible
          : prevBg.scorebugVisible !== false,
      leftLowerThird: patchBg.leftLowerThird
        ? {
            ...prevLeft,
            ...patchBg.leftLowerThird,
            payload:
              patchBg.leftLowerThird.payload !== undefined
                ? patchBg.leftLowerThird.payload
                : prevLeft.payload,
          }
        : prevLeft,
      rightLowerThird: patchBg.rightLowerThird
        ? {
            ...prevRight,
            ...patchBg.rightLowerThird,
            payload:
              patchBg.rightLowerThird.payload !== undefined
                ? patchBg.rightLowerThird.payload
                : prevRight.payload,
          }
        : prevRight,
      standaloneLowerThird: patchBg.standaloneLowerThird
        ? {
            ...prevStandalone,
            ...patchBg.standaloneLowerThird,
            payload:
              patchBg.standaloneLowerThird.payload !== undefined
                ? patchBg.standaloneLowerThird.payload
                : prevStandalone.payload,
          }
        : prevStandalone,
      overlay2: patchBg.overlay2
        ? { ...prevBg.overlay2, ...patchBg.overlay2 }
        : prevBg.overlay2,
      overlay3: patchBg.overlay3
        ? { ...prevBg.overlay3, ...patchBg.overlay3 }
        : prevBg.overlay3,
    };
  }
  return merged;
};

const HYDRATION_SNAPSHOT_SYM = Symbol('scorebug.hydrationSnapshot');

export const markHydrationSnapshot = (state) => {
  if (state && typeof state === 'object') {
    Object.defineProperty(state, HYDRATION_SNAPSHOT_SYM, {
      value: true,
      enumerable: false,
      configurable: true,
    });
  }
  return state;
};

export const isHydrationSnapshot = (state) => Boolean(state && state[HYDRATION_SNAPSHOT_SYM]);

