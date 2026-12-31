import test from 'node:test';
import assert from 'node:assert/strict';
import { getThreePointPalette, getTickerThemePalette } from '../src/utils/color.js';
import {
  createDefaultGameState,
  isHydrationSnapshot,
  markHydrationSnapshot,
  mergeGameState,
} from '../src/constants/defaultState.js';

test('getThreePointPalette adapts dark-pill team colors (light glove, team ink, gold flash)', () => {
  const palette = getThreePointPalette({
    colorMain: '#73110a',
    colorSecondary: '#efefef',
    colorTertiary: '#73110a',
    colorQuaternary: '#efefef',
  });

  assert.equal(palette.gloveFill, '#efefef');
  assert.equal(palette.gloveStroke, '#73110a');
  assert.equal(palette.badgeFill, '#73110a');
  assert.equal(palette.badgeOutline, '#efefef');
  assert.equal(palette.scoreFlashColor, '#c9a24b');
  assert.match(palette.gloveEdgeLight, /^#[0-9a-f]{6}$/i);
  assert.match(palette.gloveEdgeMid, /^#[0-9a-f]{6}$/i);
  assert.match(palette.gloveEdgeDark, /^#[0-9a-f]{6}$/i);
  assert.notEqual(palette.gloveEdgeLight, palette.gloveEdgeDark);
  assert.match(palette.badgeEdgeLight, /^#[0-9a-f]{6}$/i);
  assert.match(palette.badgeEdgeDark, /^#[0-9a-f]{6}$/i);
});

test('getThreePointPalette adapts light-pill team colors (dark accent glove, light ink, accent flash)', () => {
  const palette = getThreePointPalette({
    colorMain: '#efefef',
    colorSecondary: '#1d4ed8',
    colorTertiary: '#1d4ed8',
    colorQuaternary: '#b91c1c',
  });

  assert.equal(palette.gloveFill, '#1d4ed8');
  assert.equal(palette.gloveStroke, '#efefef');
  assert.equal(palette.badgeFill, '#efefef');
  assert.equal(palette.badgeOutline, '#1d4ed8');
  assert.equal(palette.scoreFlashColor, '#1d4ed8');
  assert.notEqual(palette.gloveHighlight, palette.gloveShade);
  assert.notEqual(palette.gloveEdgeLight, palette.gloveEdgeDark);
});

test('getThreePointPalette guarantees readable contrast when main and secondary colors match', () => {
  const darkMono = getThreePointPalette({
    colorMain: '#111111',
    colorSecondary: '#111111',
    colorTertiary: '#111111',
    colorQuaternary: '#111111',
  });
  assert.equal(darkMono.gloveFill, '#ffffff');
  assert.equal(darkMono.gloveStroke, '#111111');

  const lightMono = getThreePointPalette({
    colorMain: '#f5f5f5',
    colorSecondary: '#f5f5f5',
    colorTertiary: '#f5f5f5',
    colorQuaternary: '#f5f5f5',
  });
  assert.equal(lightMono.gloveFill, '#111827');
  assert.equal(lightMono.gloveStroke, '#f5f5f5');
  // Ultra-dark foam lifts its near edge slightly so 3D extrusion stays legible
  assert.notEqual(lightMono.gloveEdgeLight, '#111827');
  assert.notEqual(lightMono.gloveEdgeLight, lightMono.gloveEdgeDark);
});

test('hydration snapshot tag is non-enumerable and cleared automatically on live patches', () => {
  const hydrated = markHydrationSnapshot(createDefaultGameState());
  assert.equal(isHydrationSnapshot(hydrated), true);

  // Must never serialize over WebSocket / SAVE_STATE JSON
  const serialized = JSON.parse(JSON.stringify(hydrated));
  assert.equal(isHydrationSnapshot(serialized), false);
  assert.equal(Object.keys(hydrated).some((k) => k.includes('hydration')), false);

  // Any live patch creates a clean object that is NOT a hydration snapshot
  const patched = mergeGameState(hydrated, { leftTeam: { score: 3 } });
  assert.equal(isHydrationSnapshot(patched), false);
  assert.equal(patched.leftTeam.score, 3);
});

test('getTickerThemePalette computes opaque edge/center gradient tokens for away, home, and neutral', () => {
  const leftTeam = { colorMain: '#73110a', colorSecondary: '#ffecae' };
  const rightTeam = { colorMain: '#e9e9e9', colorSecondary: '#0a285b' };

  const away = getTickerThemePalette('away', leftTeam, rightTeam);
  assert.match(away.edgeBg, /^#[0-9a-f]{6}$/i);
  assert.match(away.centerBg, /^#[0-9a-f]{6}$/i);
  assert.notEqual(away.edgeBg, away.centerBg);
  assert.equal(away.textColor, '#f9fafb');
  assert.equal(away.badgeBg, '#ffecae');

  // Home has a very light colorMain (#e9e9e9), so it automatically picks deep secondary (#0a285b)
  const home = getTickerThemePalette('home', leftTeam, rightTeam);
  assert.equal(home.textColor, '#f9fafb');
  assert.equal(home.badgeBg, '#e9e9e9');
  assert.equal(home.badgeText, '#0e1320');

  const neutral = getTickerThemePalette('neutral', leftTeam, rightTeam);
  assert.equal(neutral.edgeBg, '#1c212c');
  assert.equal(neutral.badgeBg, '#f0cb69');
});
