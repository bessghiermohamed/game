/* Mobs screen with Base | Mobs | Evolution sub-tabs. */
import { COLORS as C, W, ERAS, UNITS, BASE_UPGRADES, STARTER_MOBS, UNIT_BY_ID, CARD_MAX } from '../core/data.js';
import { clamp } from '../core/math.js';
import { upgradeCost, evolveCost, difficultyMult, saveGame, fmt } from '../core/save.js';
import { roundRectPath, sketchRoundRect, txt, line, poly } from '../render/primitives.js';
import { iconCoin, drawCardIcon, drawNavIcon } from '../render/icons.js';
import { drawStickman } from '../render/stickman.js';
import { panel, drawHeader, blueButton, costButton } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

const TABS = [
  { id: 'base', label: 'Base' },
  { id: 'mobs', label: 'Mobs' },
  { id: 'evolution', label: 'Evolution' }
];

export function renderMobs(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Mobs', { back: true, gems: s.gems, coins: s.coins });

  // Fixed sub-tab strip (never scrolls under header)
  const y = 48, h = 30, seg = (W - 24) / 3;
  ui.pushLayer('chrome');
  ctx.fillStyle = C.tealDark;
  ctx.fillRect(12, y, W - 24, h);
  TABS.forEach((t, i) => {
    const tx = 12 + i * seg;
    const active = app.subTab === t.id;
    if (active) {
      ctx.fillStyle = C.tealLight;
      ctx.fillRect(tx, y, seg, h);
    }
    txt(ctx, t.label, tx + seg / 2, y + h / 2 + 0.5, 13, '#FFFFFF', 'center', active ? '700' : '600');
    ui.region('mobs:tab', tx, y, seg, h, t.id);
  });
  ui.popLayer();

  const scrollTop = y + h + 4;
  if (app.subTab === 'base') {
    const sy = beginScroll(ctx, app, BASE_UPGRADES.length * 74 + 60, scrollTop);
    drawBaseTab(ctx, app, sy);
    endScroll(ctx, app);
  } else if (app.subTab === 'mobs') {
    const rows = Math.ceil(UNITS.length / 3);
    const contentH = 108 + (rows - 1) * 142 + 134 + 16;
    const sy = beginScroll(ctx, app, contentH, scrollTop);
    drawMobsTab(ctx, app, sy);
    endScroll(ctx, app);
  } else {
    const sy = beginScroll(ctx, app, 380, scrollTop);
    drawEvolutionTab(ctx, app, sy);
    endScroll(ctx, app);
  }

  drawScreenFooter(ctx, app);
}

function drawBaseTab(ctx, app, sy) {
  const { ui, save: s } = app;
  const spLvl = s.base.spawnLvl || 0;
  txt(ctx, 'Spawn units lvl ' + spLvl + '/' + 30, 20, 100 + sy, 12, C.blue, 'left', '700');
  txt(ctx, 'Coins x' + (1 + (s.base.coinBoost || 0) * 0.1).toFixed(1), W - 20, 100 + sy, 12, C.goldDark, 'right', '700');

  BASE_UPGRADES.forEach((u, i) => {
    const y = 114 + i * 74 + sy;
    panel(ctx, 12, y, W - 24, 66, C.pencilDark, 0.5, '#FFFFFF');
    drawCardIcon(ctx, u.icon, 38, y + 33, 30, C.blue);
    txt(ctx, u.name, 62, y + 17, 12, C.ink, 'left', '700');
    txt(ctx, u.desc, 62, y + 34, 9, C.pencilDark, 'left', '600');
    txt(ctx, 'LV ' + (s.base[u.id] || 0) + '/' + u.max, 62, y + 52, 10, C.blue, 'left', '700');

    const lvl = s.base[u.id] || 0;
    const maxed = lvl >= u.max;
    const cost = upgradeCost(u.id, s);
    costButton(ctx, ui, 'base:buy', W - 94, y + 19, 82, 28, {
      cost, maxed, data: u.id, affordable: s.coins >= cost
    });
  });
}

function drawLockIcon(ctx, cx, cy, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.25, s * 0.38, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = color;
  roundRectPath(ctx, cx - s * 0.55, cy - s * 0.25, s * 1.1, s * 0.9, 2);
  ctx.fill();
}

function drawMobsTab(ctx, app, sy) {
  const { ui, save: s } = app;
  txt(ctx, 'Tap a warrior to equip (max 3) or unlock', W / 2, 96 + sy, 11, C.pencilDark, 'center', '600');

  // Uniform card grid: every label and status pill sits strictly INSIDE its own card border.
  UNITS.forEach((u, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 11 + col * 115, y = 108 + row * 142 + sy;
    const cw = 108, ch = 134;
    const eraLocked = u.era > s.era;
    const owned = s.mobs.includes(u.id);
    const inDeck = s.deck.includes(u.id);

    ctx.fillStyle = eraLocked ? '#EDF1F6' : '#FFFFFF';
    roundRectPath(ctx, x, y, cw, ch, 8);
    ctx.fill();
    sketchRoundRect(ctx, x, y, cw, ch, 8,
      inDeck ? C.blue : (eraLocked ? C.pencil : C.pencilDark),
      inDeck ? 2.4 : 1.5, null, 1000 + i, 0.4);

    txt(ctx, u.name, x + cw / 2, y + 15, 10, eraLocked ? C.pencilDark : C.ink, 'center', '700');

    // Preview stickman clipped cleanly inside its card body
    ctx.save();
    roundRectPath(ctx, x + 4, y + 23, cw - 8, 76, 5);
    ctx.clip();
    drawStickman(ctx, x + cw / 2 - 2, y + 93, {
      color: eraLocked ? '#B4BFCE' : (inDeck ? C.blue : '#6E7E96'),
      facing: 1,
      size: Math.min(1.05, 0.68 + u.size * 0.16),
      weapon: u.weapon,
      shield: !eraLocked && (u.shield || u.weapon === 'sword'),
      accent: eraLocked ? null : u.accent,
      accentTail: !eraLocked && u.accentTail,
      flying: !!u.flying,
      action: eraLocked ? 'idle' : 'attack',
      attacking: !eraLocked,
      attackT: 0.42,
      moveBlend: 0,
      stride: 0,
      time: app.time,
      seed: i + 1
    });
    ctx.restore();

    // Bottom status pill (purely visual; single card hit region below handles taps)
    const px = x + 10, pw = cw - 20, py = y + 104, ph = 22;
    if (eraLocked) {
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      drawLockIcon(ctx, x + cw / 2 - 17, py + 11, 9, C.pencilDark);
      txt(ctx, 'Era ' + (u.era + 1), x + cw / 2 - 5, py + 11.5, 10, C.pencilDark, 'left', '700');
    } else if (inDeck) {
      ctx.fillStyle = C.blue;
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      txt(ctx, 'EQUIPPED', x + cw / 2, py + 11.5, 10, '#FFFFFF', 'center', '700');
    } else if (owned) {
      ctx.fillStyle = '#EDF3FF';
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      sketchRoundRect(ctx, px, py, pw, ph, 6, C.blueSoft, 1.3, null, 1100 + i, 0.25);
      txt(ctx, 'EQUIP', x + cw / 2, py + 11.5, 10, C.blue, 'center', '700');
    } else {
      ctx.fillStyle = '#FFF7E0';
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      sketchRoundRect(ctx, px, py, pw, ph, 6, '#E4C26A', 1.3, null, 1150 + i, 0.25);
      const label = fmt(u.unlock);
      const tw = label.length * 6.5;
      iconCoin(ctx, x + cw / 2 - (tw + 15) / 2 + 5, py + 11, 6.5);
      txt(ctx, label, x + cw / 2 - (tw + 15) / 2 + 14, py + 11.5, 11, C.goldDark, 'left', '700');
    }

    ui.region('mobs:unit', x, y, cw, ch, u.id);
  });
}

function drawEvolutionTab(ctx, app, sy) {
  const { ui, save: s } = app;
  const era = ERAS[clamp(s.era, 0, 4)];
  const next = ERAS[clamp(s.era + 1, 0, 4)];
  const maxed = s.era >= 4;

  const cy = 108 + sy;
  txt(ctx, era.title, W / 2, cy, 24, C.ink, 'center', '700');
  txt(ctx, 'Difficulty x ' + difficultyMult(s) + (maxed ? ' (Max Era)' : ''), W / 2, cy + 28, 13, C.pencilDark, 'center', '600');

  // Visual unit -> DNA -> next era unit showcase
  const yFig = cy + 116;
  const eraUnits = UNITS.filter(u => u.era === s.era);
  const nextUnits = UNITS.filter(u => u.era <= Math.min(4, s.era + 1));
  const curU = eraUnits[0] || UNITS[0];
  const nxtU = maxed ? curU : (nextUnits.filter(u => u.era === s.era + 1)[0] || curU);

  drawStickman(ctx, 64, yFig, {
    color: C.blue, size: 1.2, facing: 1, weapon: curU.weapon, action: 'attack', attacking: true, attackT: 0.42, time: app.time, seed: 21, accent: curU.accent
  });
  drawNavIcon(ctx, 'mobs', 180, yFig - 44, 34, C.blue);
  for (const ax of [106, 202]) {
    line(ctx, ax, yFig - 44, ax + 32, yFig - 44, C.blue, 2.2, ax, 0.2);
    poly(ctx, [[ax + 26, yFig - 49], [ax + 33, yFig - 44], [ax + 26, yFig - 39]], C.blue, 2, ax + 1, 0);
  }
  drawStickman(ctx, 296, yFig, {
    color: maxed ? C.blue : (ERAS[Math.min(4, s.era + 1)].enemyColor || C.blue), size: 1.2, facing: -1,
    weapon: nxtU.weapon, flying: !!nxtU.flying, action: 'attack', attacking: true, attackT: 0.42, time: app.time, seed: 22
  });
  txt(ctx, era.name, 64, yFig + 20, 11, C.ink, 'center', '600');
  txt(ctx, maxed ? era.name : next.name, 296, yFig + 20, 11, C.ink, 'center', '600');
  txt(ctx, 'Unlock stronger era warriors and multiply power!', W / 2, yFig + 58, 11, C.ink, 'center', '600');
  txt(ctx, 'Coins, base upgrades and cards reset to the new era.', W / 2, yFig + 76, 10, C.pencilDark, 'center', '600');

  if (maxed) {
    blueButton(ctx, ui, 'evo:max', 88, yFig + 104, 184, 44, 'MAX EVOLUTION', { size: 15, disabled: true, fill: C.purple, border: C.purpleDark });
    txt(ctx, 'Endless difficulty: x' + difficultyMult(s), W / 2, yFig + 168, 11, C.pencilDark, 'center', '600');
  } else {
    const cost = evolveCost(s);
    costButton(ctx, ui, 'evo:go', 88, yFig + 104, 184, 44, { cost, size: 17, affordable: s.coins >= cost });
  }
}

/*
 * Evolution progression: grants current/next era warriors, resets era-local
 * economy and restarts the stage ladder for the new era. Deck is always valid.
 */
export function performEvolution(app) {
  const s = app.save;
  const cost = evolveCost(s);
  app.modal = null;
  if (s.era >= ERAS.length - 1) return false;
  if (s.coins < cost) {
    app.toast('Need ' + cost + ' coins');
    if (app.sfx) app.sfx.error();
    return false;
  }

  s.coins -= cost;
  s.era = Math.min(4, s.era + 1);
  s.evolution += 1;
  s.stage = s.era * 6 + 1;
  s.base = {};

  // Grant the new era's warriors directly (sorted by unlock cost), topped up to 4 owned,
  // and put the 3 strongest/current-era choices into the active battle deck.
  const byPriority = UNITS.filter(u => u.era <= s.era)
    .slice()
    .sort((a, b) => (b.era - a.era) || (a.unlock - b.unlock));
  const picked = [];
  const pushUnique = id => { if (id && !picked.includes(id)) picked.push(id); };
  byPriority.forEach(u => pushUnique(u.id));
  STARTER_MOBS.forEach(pushUnique);

  s.deck = picked.slice(0, 3);
  s.mobs = [...new Set([...picked.slice(0, 4), ...STARTER_MOBS])];

  s.cards = { health: { owned: true, level: 1 }, damage: { owned: true, level: 1 } };
  s.slots = ['health', 'damage', null, null];
  s.slotUnlocks = 2;
  saveGame(s, app.storage);
  app.startBattle(s.stage);
  if (app.sfx) app.sfx.upgrade();
  app.toast('Evolved to ' + ERAS[s.era].name + '!');
  return true;
}
