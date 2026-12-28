export const SHOT_CLOCK_TENTHS_MODES = [
  { value: 'under10', label: 'Under 10.0s (Default)' },
  { value: 'under5', label: 'Under 5.0s (FIBA / NBA)' },
  { value: 'always', label: 'Full Shot Clock Duration' },
];

export const DEFAULT_GAME_STATE = Object.freeze({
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
  clockRunning: false,
  shotClockRunning: false,
  gameTimeMs: 10 * 60 * 1000,
  shotClockMs: 24000,
  isGameActive: false,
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
