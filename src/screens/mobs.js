/* Units screen (nav: Units / Evolve) with Warriors | Base | Evolution sub-tabs.
   Ink & Paper Zine design: trading-card unit tiles, ledger rows for Base,
   and a sticky evolve CTA that never overlaps the scroll list. */
import { COLORS as C, W, NAV_H, ERAS, UNITS, BASE_UPGRADES, STARTER_MOBS, UNIT_BY_ID } from '../core/data.js';
import { TYPE } from '../core/theme.js';
import { clamp } from '../core/math.js';
import { upgradeCost, evolveCost, difficultyMult, saveGame, fmt } from '../core/save.js';
import { roundRectPath, chamferPath, txt, display, inkBox, line, poly, fillCircle, sticker, eyebrow } from '../render/primitives.js';
import { iconCoin, iconMeat, drawCardIcon, drawNavIcon } from '../render/icons.js';
import { drawStickman } from '../render/stickman.js';
import { drawHeader, costButton, inkButton, segmented, pips, progressBar } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

const TABS = [
  { id: 'mobs', label: 'Warriors' },
  { id: 'base', label: 'Base' },
  { id: 'evolution', label: 'Evolution' }
];

export function renderMobs(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, app.subTab === 'evolution' ? 'Evolve' : 'Units', { back: true, gems: s.gems, coins: s.coins });

  // Fixed sub-tab strip (never scrolls under header)
  const y = 64, h = 38;
  ui.pushLayer('chrome');
  const activeIdx = TABS.findIndex(t => t.id === app.subTab);
  segmented(ctx, ui, 'mobs:tab', 12, y, W - 24, h, TABS.map(t => t.label), activeIdx < 0 ? 0 : activeIdx, {
    data: TABS.map(t => t.id), activeFill: C.ink, activeColor: C.paper, size: 12.5
  });
  ui.popLayer();

  const scrollTop = y + h + 10;
  if (app.subTab === 'base') {
    const contentH = BASE_UPGRADES.length * 76 + 76;
    const sy = beginScroll(ctx, app, contentH, scrollTop);
    drawBaseTab(ctx, app, sy);
    endScroll(ctx, app);
  } else if (app.subTab === 'mobs') {
    const rows = Math.ceil(UNITS.length / 3);
    const contentH = 30 + rows * 148 + 12;
    const sy = beginScroll(ctx, app, contentH, scrollTop);
    drawMobsTab(ctx, app, sy);
    endScroll(ctx, app);
  } else {
    drawEvolutionTab(ctx, app, scrollTop);
  }

  drawScreenFooter(ctx, app);
}

function drawBaseTab(ctx, app, sy) {
  const { ui, save: s } = app;
  const spLvl = s.base.spawnLvl || 0;
  eyebrow(ctx, 'SPAWN POWER LV ' + spLvl + '/30', 18, 132 + sy, C.brandInk, 'left');
  eyebrow(ctx, 'COINS ×' + (1 + (s.base.coinBoost || 0) * 0.1).toFixed(1), W - 18, 132 + sy, C.goldInk, 'right');

  BASE_UPGRADES.forEach((u, i) => {
    const y = 148 + i * 76 + sy;
    const lvl = s.base[u.id] || 0;
    const maxed = lvl >= u.max;
    const cost = upgradeCost(u.id, s);

    inkBox(ctx, 12, y, W - 24, 68, { fill: C.surface, border: C.border, lw: 2, r: 12, shadow: [3, 3, C.shadow] });

    // Icon plate
    inkBox(ctx, 20, y + 12, 44, 44, { fill: C.brandTint, border: C.border, lw: 1.8, r: 10 });
    drawCardIcon(ctx, u.icon, 42, y + 34, 26, C.brand);

    txt(ctx, u.name, 74, y + 17, 13.5, C.ink, 'left', '700');
    txt(ctx, u.desc, 74, y + 33, 11, C.inkMuted, 'left', '600');
    // Level pips + numeric level
    pips(ctx, 74, y + 46, Math.min(10, u.max), Math.round((lvl / u.max) * Math.min(10, u.max)), { size: 4, h: 5, gap: 2.5 });
    txt(ctx, lvl + '/' + u.max, 74 + Math.min(10, u.max) * 6.5 + 6, y + 49, 10.5, maxed ? C.greenInk : C.brandInk, 'left', '700');

    costButton(ctx, ui, 'base:buy', W - 102, y + 19, 80, 30, {
      cost, maxed, data: u.id, affordable: s.coins >= cost, size: 12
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
  const top = 64 + 38 + 10;
  txt(ctx, 'Tap a warrior to equip (max 3) or unlock', W / 2, top + 14 + sy, 11.5, C.inkMuted, 'center', '600');

  // Trading-card unit grid: every label and pill sits strictly INSIDE its own card.
  UNITS.forEach((u, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 11 + col * 115, y = top + 30 + row * 148 + sy;
    const cw = 108, ch = 140;
    const eraLocked = u.era > s.era;
    const owned = s.mobs.includes(u.id);
    const inDeck = s.deck.includes(u.id);

    inkBox(ctx, x, y, cw, ch, {
      fill: eraLocked ? C.surfaceAlt : C.surface,
      border: inDeck ? C.brand : C.border,
      lw: inDeck ? 2.8 : 2,
      r: 10,
      shadow: inDeck ? [3, 4, C.shadow] : [2, 2, C.shadow]
    });

    // Name band
    ctx.fillStyle = inDeck ? C.brand : (eraLocked ? C.surfaceAlt : C.brandTint);
    roundRectPath(ctx, x + 2, y + 2, cw - 4, 20, 8);
    ctx.fill();
    txt(ctx, u.name, x + cw / 2, y + 12.5, u.name.length > 10 ? 9 : 10, inDeck ? C.onBrand : (eraLocked ? C.inkMuted : C.ink), 'center', '700');

    // Preview stickman clipped cleanly inside its card body
    ctx.save();
    roundRectPath(ctx, x + 3, y + 23, cw - 6, 86, 6);
    ctx.clip();
    if (eraLocked) {
      // Diagonal hatch wash to signal locked
      ctx.fillStyle = C.surfaceAlt;
      ctx.fillRect(x + 3, y + 23, cw - 6, 86);
      ctx.strokeStyle = C.line;
      ctx.lineWidth = 1.2;
      for (let k = -86; k < cw + 86; k += 10) {
        ctx.beginPath();
        ctx.moveTo(x + k, y + 109);
        ctx.lineTo(x + k + 86, y + 23);
        ctx.stroke();
      }
    }
    drawStickman(ctx, x + cw / 2 - 2, y + 98, {
      color: eraLocked ? C.inkMuted : (inDeck ? C.unitBlue : C.inkSoft),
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

    // Meat cost chip (top-right corner of art area) for owned / unlocked preview
    if (!eraLocked) {
      inkBox(ctx, x + cw - 30, y + 26, 26, 15, { fill: C.goldTint, border: C.goldDark, lw: 1.4, r: 7.5 });
      iconMeat(ctx, x + cw - 22.5, y + 33.5, 5);
      txt(ctx, String(u.cost), x + cw - 17, y + 34, 10, C.goldInk, 'left', '700');
    }

    // Bottom status pill (purely visual; single card hit region below handles taps)
    const px = x + 8, pw = cw - 16, py = y + 111, ph = 22;
    if (eraLocked) {
      inkBox(ctx, px, py, pw, ph, { fill: C.surfaceAlt, border: C.line, lw: 1.4, r: 8 });
      drawLockIcon(ctx, x + cw / 2 - 24, py + 11, 8, C.inkMuted);
      txt(ctx, 'Era ' + (u.era + 1), x + cw / 2 - 14, py + 11.5, 10, C.inkMuted, 'left', '700');
    } else if (inDeck) {
      inkBox(ctx, px, py, pw, ph, { fill: C.brand, border: C.border, lw: 1.6, r: 8 });
      txt(ctx, 'EQUIPPED', x + cw / 2, py + 11.5, 10, C.onBrand, 'center', '700');
    } else if (owned) {
      inkBox(ctx, px, py, pw, ph, { fill: C.brandTint, border: C.brand, lw: 1.6, r: 8 });
      txt(ctx, 'EQUIP', x + cw / 2, py + 11.5, 10.5, C.brandInk, 'center', '700');
    } else {
      inkBox(ctx, px, py, pw, ph, { fill: C.goldTint, border: C.goldDark, lw: 1.6, r: 8 });
      const label = fmt(u.unlock);
      ctx.font = '700 11px "Space Grotesk", "Segoe UI", sans-serif';
      const tw = ctx.measureText(label).width;
      const startX = x + cw / 2 - (tw + 17) / 2;
      iconCoin(ctx, startX + 6, py + 11, 6.5);
      txt(ctx, label, startX + 15, py + 11.5, 11, C.goldInk, 'left', '700');
    }

    ui.region('mobs:unit', x, y, cw, ch, u.id);
  });
}

/* Evolution tab: era title, unit showcase, and a sticky bottom CTA that
   stays pinned above the navigation bar so it is always reachable. */
function drawEvolutionTab(ctx, app, top) {
  const { ui, save: s } = app;
  const era = ERAS[clamp(s.era, 0, 4)];
  const next = ERAS[clamp(s.era + 1, 0, 4)];
  const maxed = s.era >= 4;

  // --- Scrollable body ---
  const ctaH = 100;
  const H = app.layout.h;
  const navTop = H - NAV_H;
  const panelY = navTop - ctaH;
  const bodyH = top + 336 + 14;
  const sy = beginScroll(ctx, app, bodyH, top, { bottom: panelY });

  // Era title block
  display(ctx, era.title, 18, top + 28 + sy, 34, C.ink, { align: 'left', spacing: 1 });
  inkBox(ctx, 18, top + 48 + sy, 104, 22, { fill: C.vermilionTint, border: C.vermilion, lw: 1.6, r: 11 });
  txt(ctx, 'DIFFICULTY ×' + difficultyMult(s), 70, top + 59.5 + sy, 10.5, C.vermilionInk, 'center', '700');

  // Era pips 1..5
  for (let i = 0; i < 5; i++) {
    const px = 18 + i * 22, py = top + 82 + sy;
    const done = i < s.era, cur = i === s.era;
    fillCircle(ctx, px + 7, py + 7, cur ? 7 : 5.5, cur ? C.vermilion : (done ? C.ink : C.surfaceAlt));
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(px + 7, py + 7, cur ? 7 : 5.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  txt(ctx, 'ERA ' + (s.era + 1) + ' / 5', W - 18, top + 89 + sy, 11, C.inkMuted, 'right', '700');

  // Showcase stage: two units facing each other with DNA arrow between
  const stageY = top + 128 + sy;
  inkBox(ctx, 12, stageY, W - 24, 176, { fill: C.surface, border: C.border, lw: 2.2, r: 14, shadow: [4, 4, C.shadow] });
  const eraUnits = UNITS.filter(u => u.era === s.era);
  const nextUnits = UNITS.filter(u => u.era === s.era + 1);
  const curU = eraUnits[0] || UNITS[0];
  const nxtU = maxed ? curU : (nextUnits[0] || curU);
  const yFig = stageY + 126;

  // Left: current era unit on a paper tile
  inkBox(ctx, 26, stageY + 16, 120, 120, { fill: C.brandTint, border: C.border, lw: 1.8, r: 10 });
  ctx.save();
  roundRectPath(ctx, 28, stageY + 18, 116, 116, 8);
  ctx.clip();
  drawStickman(ctx, 82, yFig - 6, {
    color: C.unitBlue, size: 1.15, facing: 1, weapon: curU.weapon, action: 'attack', attacking: true, attackT: 0.42, time: app.time, seed: 21, accent: curU.accent, accentTail: curU.accentTail, shield: curU.shield || curU.weapon === 'sword'
  });
  ctx.restore();

  // Right: next era unit
  inkBox(ctx, W - 146, stageY + 16, 120, 120, { fill: maxed ? C.surfaceAlt : C.vermilionTint, border: C.border, lw: 1.8, r: 10 });
  ctx.save();
  roundRectPath(ctx, W - 144, stageY + 18, 116, 116, 8);
  ctx.clip();
  drawStickman(ctx, W - 86, yFig - 6, {
    color: maxed ? C.inkMuted : C.vermilion, size: 1.15, facing: -1, weapon: nxtU.weapon, flying: !!nxtU.flying, action: 'attack', attacking: true, attackT: 0.42, time: app.time, seed: 22, accent: nxtU.accent, accentTail: nxtU.accentTail, shield: nxtU.shield || nxtU.weapon === 'sword'
  });
  ctx.restore();

  // Center: DNA / arrow
  drawNavIcon(ctx, 'mobs', W / 2, stageY + 66, 34, C.brand);
  line(ctx, W / 2 - 26, stageY + 98, W / 2 + 26, stageY + 98, C.brand, 2.4, 640, 0);
  poly(ctx, [[W / 2 + 18, stageY + 92], [W / 2 + 27, stageY + 98], [W / 2 + 18, stageY + 104]], C.brand, 2.4, 641, 0);

  txt(ctx, era.name, 86, stageY + 152, 11.5, C.ink, 'center', '700');
  txt(ctx, maxed ? 'MAX ERA' : next.name, W - 86, stageY + 152, 11.5, maxed ? C.inkMuted : C.vermilionInk, 'center', '700');

  txt(ctx, 'Unlock stronger era warriors and multiply power!', W / 2, stageY + 194, 11, C.inkSoft, 'center', '600');
  txt(ctx, 'Coins, base upgrades and cards reset to the new era.', W / 2, stageY + 212, 11, C.inkMuted, 'center', '600');

  endScroll(ctx, app);

  // --- Sticky CTA panel above the nav bar ---
  ctx.fillStyle = C.surfaceAlt;
  ctx.fillRect(0, panelY, W, ctaH);
  ctx.fillStyle = C.border;
  ctx.fillRect(0, panelY, W, 2);

  ui.pushLayer('chrome');
  if (maxed) {
    inkButton(ctx, ui, 'evo:max', 40, panelY + 12, W - 80, 44, 'MAX EVOLUTION', {
      size: 16, disabled: true, fill: C.surfaceAlt, color: C.inkMuted, border: C.line, shadow: false
    });
    txt(ctx, 'Endless difficulty: ×' + difficultyMult(s), W / 2, panelY + 78, 11.5, C.inkMuted, 'center', '600');
  } else {
    const cost = evolveCost(s);
    costButton(ctx, ui, 'evo:go', 40, panelY + 12, W - 80, 44, {
      cost, size: 18, affordable: s.coins >= cost, r: 14
    });
    txt(ctx, 'Evolve to ' + next.name + '  •  power ×' + difficultyMult({ evolution: s.evolution + 1 }).toFixed(2), W / 2, panelY + 80, 11.5, C.inkMuted, 'center', '600');
  }
  ui.popLayer();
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
