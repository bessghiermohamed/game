/* Settings, lifetime statistics and confirmed progress reset. */
import { COLORS as C, W } from '../core/data.js';
import { fmt, difficultyMult } from '../core/save.js';
import { txt } from '../render/primitives.js';
import { panel, drawHeader, blueButton } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

export const SETTINGS_OPTS = [
  { key: 'sfx', label: 'Sound Effects' },
  { key: 'music', label: 'Background Music' },
  { key: 'shake', label: 'Screen Shake' },
  { key: 'tutorial', label: 'Battle Hints' },
  { key: 'reducedMotion', label: 'Reduce Effects Motion' }
];

export function renderSettings(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Settings', { back: true, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 686);

  SETTINGS_OPTS.forEach((o, i) => {
    const y = 58 + i * 52 + sy;
    panel(ctx, 14, y, W - 28, 44, C.pencilDark, 0.5, '#FFFFFF');
    txt(ctx, o.label, 26, y + 22, 12, C.ink, 'left', '700');
    const on = !!s.settings[o.key];
    blueButton(ctx, ui, 'settings:toggle', W - 86, y + 8, 62, 28, on ? 'ON' : 'OFF', {
      size: 12, data: o.key, fill: on ? C.green : C.grey, border: on ? '#2A8A26' : C.pencilDark
    });
  });

  const y = 330 + sy;
  panel(ctx, 14, y, W - 28, 168, C.blue, 0.8, '#FFFFFF');
  txt(ctx, 'Your Progress', 26, y + 22, 14, C.blue, 'left', '700');
  const rows = [
    ['Coins Collected', fmt(s.stats.coinsCollected)],
    ['Battles Won', String(s.stats.wins)],
    ['Enemies Defeated', fmt(s.stats.kills)],
    ['Best Stage', String(s.stats.bestStage)],
    ['Evolution Level', s.evolution + ' (x' + difficultyMult(s) + ')']
  ];
  rows.forEach((r, i) => {
    txt(ctx, r[0], 26, y + 48 + i * 24, 11, C.pencilDark, 'left', '600');
    txt(ctx, r[1], W - 26, y + 48 + i * 24, 11, C.ink, 'right', '700');
  });

  const hy = 510 + sy;
  panel(ctx, 14, hy, W - 28, 106, C.blue, 0.8, '#FFFFFF');
  txt(ctx, 'How to Play', 26, hy + 20, 14, C.blue, 'left', '700');
  txt(ctx, 'Drag the battlefield to look around. Tap warrior', 26, hy + 44, 11, C.ink, 'left', '600');
  txt(ctx, 'cards below the field to spend Meat and summon.', 26, hy + 63, 11, C.ink, 'left', '600');
  txt(ctx, 'Charge SUPER for powers. Destroy the enemy base!', 26, hy + 82, 11, C.ink, 'left', '600');

  blueButton(ctx, ui, 'settings:reset', 88, 634 + sy, 184, 34, 'RESET PROGRESS', {
    size: 12, fill: C.red, border: '#A82B1E'
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
