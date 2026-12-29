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

export const DEFAULT_PAYLOAD_BY_FORMAT = {
  player_card: {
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
  },
  player_note: {
    position: 'F',
    playerNumber: '7',
    firstName: 'JUAN',
    lastName: 'SANTOS',
    line1: '24.6 career PPG vs opponent',
    line2: '2nd most in League History,',
    line2Accent: '(All-Time Leader 28.4)',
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
  },
  coach_official: {
    categoryTag: 'HEAD COACH',
    title: 'COACH CARLOS CRUZ',
    subtitle: 'HEAD COACH · 3RD SEASON',
    badgeValue: '18-4',
    badgeLabel: 'SEASON',
  },
};

export function getFormatPayload(format, rawPayload) {
  const defaults = DEFAULT_PAYLOAD_BY_FORMAT[format] || DEFAULT_PAYLOAD_BY_FORMAT.player_card;
  const saved = rawPayload && typeof rawPayload === 'object' ? rawPayload : {};
  return { ...defaults, ...saved };
}
