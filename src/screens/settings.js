/* Settings, lifetime statistics and confirmed progress reset.
   Ink & Paper Zine: theme selector, real toggle switches, ledger stats, how-to card.
   The whole screen is laid out to fit the 600px-tall minimum viewport without
   scrolling (visible window = 600 - 64 nav = 536 logical px). */
import { COLORS as C, W, HEADER_H } from '../core/data.js';
import { fmt, difficultyMult } from '../core/save.js';
import { txt, display, inkBox } from '../render/primitives.js';
import { drawHeader, inkButton, segmented, toggleSwitch, sectionLabel } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

export const SETTINGS_OPTS = [
  { key: 'sfx', label: 'Sound Effects', hint: 'Battle blips, coins and hits' },
  { key: 'music', label: 'Background Music', hint: 'Low ambient loop' },
  { key: 'shake', label: 'Screen Shake', hint: 'Impact punch on heavy hits' },
  { key: 'tutorial', label: 'Battle Hints', hint: 'Summon & SUPER reminders' },
  { key: 'reducedMotion', label: 'Reduce Motion', hint: 'Calmer particles & banners' }
];

export function renderSettings(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Settings', { back: true, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 620, HEADER_H);
  const top = HEADER_H;

  // --- Appearance: Day Paper / Ink Night ---
  sectionLabel(ctx, 'APPEARANCE', 18, top + 14 + sy, { color: C.inkMuted, lineW: W - 36 });
  const mode = s.settings.theme === 'dark' ? 1 : 0;
  segmented(ctx, ui, 'settings:theme', 14, top + 26 + sy, W - 28, 38, ['Day Paper', 'Ink Night'], mode, {
    data: ['light', 'dark'], size: 12.5, activeFill: C.ink, activeColor: C.paper
  });

  // --- Gameplay toggles ---
  sectionLabel(ctx, 'GAMEPLAY & AUDIO', 18, top + 86 + sy, { color: C.inkMuted, lineW: W - 36 });
  SETTINGS_OPTS.forEach((o, i) => {
    const y = top + 98 + i * 42 + sy;
    inkBox(ctx, 12, y, W - 24, 36, { fill: C.surface, border: C.border, lw: 1.8, r: 10 });
    txt(ctx, o.label, 24, y + 18, 12.5, C.ink, 'left', '700');
    const on = !!s.settings[o.key];
    toggleSwitch(ctx, ui, 'settings:toggle', W - 62, y + 6, on, { data: o.key, w: 40, h: 24 });
    // generous 44px+ hit area around the switch
    ui.region('settings:toggle', W - 86, y, 74, 36, o.key);
  });

  // --- Stats ledger ---
  const py = top + 318 + sy;
  inkBox(ctx, 12, py, W - 24, 122, { fill: C.surface, border: C.border, lw: 2, r: 12, shadow: [3, 3, C.shadow] });
  display(ctx, 'Your Progress', 24, py + 17, 18, C.ink, { align: 'left', spacing: 0.8 });
  const rows = [
    ['Coins Collected', fmt(s.stats.coinsCollected)],
    ['Battles Won', String(s.stats.wins)],
    ['Enemies Defeated', fmt(s.stats.kills)],
    ['Best Stage', String(s.stats.bestStage)],
    ['Evolution Level', s.evolution + ' (x' + difficultyMult(s) + ')']
  ];
  rows.forEach((r, i) => {
    const ry = py + 42 + i * 16;
    txt(ctx, r[0], 24, ry, 11, C.inkMuted, 'left', '600');
    txt(ctx, r[1], W - 24, ry, 11, C.ink, 'right', '700');
  });

  // --- How to play ---
  const hy = top + 450 + sy;
  inkBox(ctx, 12, hy, W - 24, 74, { fill: C.brandTint, border: C.border, lw: 2, r: 12 });
  display(ctx, 'How to Play', 24, hy + 16, 17, C.brandInk, { align: 'left', spacing: 0.8 });
  txt(ctx, 'Drag the battlefield to look around. Tap warrior', 24, hy + 37, 11, C.ink, 'left', '600');
  txt(ctx, 'cards below the field to spend Meat and summon.', 24, hy + 52, 11, C.ink, 'left', '600');
  txt(ctx, 'Charge SUPER for powers. Destroy the enemy base!', 24, hy + 67, 11, C.ink, 'left', '600');

  inkButton(ctx, ui, 'settings:reset', 88, top + 536 + sy, 184, 38, 'RESET PROGRESS', {
    size: 12.5, fill: C.vermilion, color: C.onVermilion
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
