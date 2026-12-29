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
});

export const createDefaultGameState = () => ({
  ...DEFAULT_GAME_STATE,
  leftTeam: { ...DEFAULT_GAME_STATE.leftTeam },
  rightTeam: { ...DEFAULT_GAME_STATE.rightTeam },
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
  return merged;
};
