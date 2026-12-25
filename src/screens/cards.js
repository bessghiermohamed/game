/* Stat cards collection: equipped loadout, selected-card detail sheet and card grid.
   Ink & Paper Zine: paper cards with ink frames, tinted icon medallions, hard offset shadows. */
import { COLORS as C, W, CARD_DEFS, CARD_BY_ID, CARD_MAX, SLOT_UNLOCK_COSTS } from '../core/data.js';
import { roundRectPath, txt, display, inkBox, line, fillCircle, eyebrow } from '../render/primitives.js';
import { iconGem, drawCardIcon } from '../render/icons.js';
import { drawHeader, costButton, inkButton, sectionLabel } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

export const CARD_UNLOCK_COST = 50;

/* Per-card accent tints for icon medallions (falls back to brand tint). */
const CARD_TINT = {
  health: { light: '#E3EAFC', dark: '#233154', ink: '#1B43B8' },
  damage: { light: '#FBE7E1', dark: '#3E2422', ink: '#A92215' },
  speed: { light: '#FBF0CC', dark: '#3B311A', ink: '#7A5000' },
  meat: { light: '#FBE7E1', dark: '#3E2422', ink: '#A92215' },
  coins: { light: '#FBF0CC', dark: '#3B311A', ink: '#7A5000' },
  crit: { light: '#F1E7FC', dark: '#322445', ink: '#5B21B6' },
  armor: { light: '#E1F2E4', dark: '#1D3A27', ink: '#186333' },
  power: { light: '#E3EAFC', dark: '#233154', ink: '#1B43B8' }
};
function tintFor(id) {
  const t = CARD_TINT[id] || CARD_TINT.health;
  return C.name === 'dark' ? t.dark : t.light;
}
function inkFor(id) {
  const t = CARD_TINT[id] || CARD_TINT.health;
  return C.name === 'dark' ? C.gemInk : t.ink;
}

export function renderCards(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Cards', { back: true, gems: s.gems, coins: s.coins });

  const top = 64;
  const sy = beginScroll(ctx, app, 790, top);

  sectionLabel(ctx, 'EQUIPPED  ' + s.slots.slice(0, s.slotUnlocks).filter(Boolean).length + '/' + s.slotUnlocks, 18, top + 16 + sy, { color: C.inkMuted });

  // --- Equipment slots ---
  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 83, y = top + 28 + sy, size = 74;
    const unlocked = i < s.slotUnlocks;

    if (!unlocked) {
      const canUnlockNow = i === s.slotUnlocks; // sequential unlock only
      const cost = SLOT_UNLOCK_COSTS[i];
      inkBox(ctx, x, y, size, size, {
        fill: C.surfaceAlt, border: C.line, lw: 1.8, r: 12,
        dashed: canUnlockNow ? null : [4, 4], shadow: null
      });
      txt(ctx, 'SLOT ' + (i + 1), x + size / 2, y + 16, 9, C.inkMuted, 'center', '700');
      drawCardIcon(ctx, 'up', x + size / 2, y + 34, 18, canUnlockNow ? C.goldInk : C.inkMuted);
      iconGem(ctx, x + 18, y + 56, 6.5);
      txt(ctx, String(cost), x + 27, y + 56.5, 11.5, canUnlockNow ? C.gemInk : C.inkMuted, 'left', '700');
      if (canUnlockNow) {
        inkBox(ctx, x, y, size, size, { border: C.gem, lw: 2.2, r: 12, shadow: [2, 2, C.shadow] });
        ui.region('cards:slotUnlock', x, y, size, size, i);
      }
      continue;
    }

    const cid = s.slots[i];
    if (!cid) {
      inkBox(ctx, x, y, size, size, { fill: C.surface, border: C.line, lw: 1.8, r: 12, dashed: [5, 4] });
      txt(ctx, 'EMPTY', x + size / 2, y + size / 2, 10, C.inkMuted, 'center', '700');
      continue;
    }

    const def = CARD_BY_ID[cid];
    const lvl = s.cards[cid] ? s.cards[cid].level : 1;
    inkBox(ctx, x, y, size, size, { fill: C.surface, border: C.border, lw: 2.2, r: 12, shadow: [3, 3, C.shadow] });
    fillCircle(ctx, x + size / 2, y + 32, 18, tintFor(def.id));
    drawCardIcon(ctx, def.icon, x + size / 2, y + 32, 26, inkFor(def.id));
    txt(ctx, def.name, x + size / 2, y + 57, 8.5, C.ink, 'center', '700');
    txt(ctx, 'Lv ' + lvl, x + size / 2, y + 68, 9.5, C.inkMuted, 'center', '700');

    // Remove X badge (non-overlapping region in the corner)
    fillCircle(ctx, x + size - 2, y + 2, 10, C.surface);
    fillCircle(ctx, x + size - 2, y + 2, 8, C.vermilion);
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x + size - 2, y + 2, 8, 0, Math.PI * 2);
    ctx.stroke();
    line(ctx, x + size - 5.5, y - 1.5, x + size + 1.5, y + 5.5, C.onVermilion, 1.8, 1211, 0);
    line(ctx, x + size + 1.5, y - 1.5, x + size - 5.5, y + 5.5, C.onVermilion, 1.8, 1212, 0);

    ui.region('cards:remove', x + size - 20, y - 8, 26, 24, i);
    ui.region('cards:select', x, y + 20, size - 14, size - 20, cid);
  }

  // --- Detail sheet for selected card ---
  const def = CARD_BY_ID[app.selectedCard] || CARD_DEFS[0];
  const inst = s.cards[def.id] || { owned: false, level: 1 };
  const py = top + 112 + sy;
  inkBox(ctx, 12, py, W - 24, 108, { fill: C.surface, border: C.border, lw: 2.2, r: 14, shadow: [4, 4, C.shadow] });
  // Icon medallion
  fillCircle(ctx, 40, py + 32, 20, tintFor(def.id));
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(40, py + 32, 20, 0, Math.PI * 2);
  ctx.stroke();
  drawCardIcon(ctx, def.icon, 40, py + 32, 26, inkFor(def.id));

  display(ctx, def.name, 68, py + 24, 20, C.ink, { align: 'left', spacing: 0.8 });
  txt(ctx, def.format(inst.level * def.perLevel), 68, py + 45, 12, C.inkSoft, 'left', '600');
  txt(ctx, 'LEVEL ' + inst.level + (inst.level >= CARD_MAX ? ' / MAX' : ' / ' + CARD_MAX), W - 24, py + 22, 10.5, C.inkMuted, 'right', '700');

  // Level progress bar
  const barX = 68, barW = W - 24 - 68 - 16;
  // (bar sits under the stat line)
  ctx.fillStyle = C.surfaceAlt;
  roundRectPath(ctx, barX, py + 56, barW, 6, 3);
  ctx.fill();
  ctx.fillStyle = C.brand;
  roundRectPath(ctx, barX, py + 56, Math.max(3, barW * (inst.level / CARD_MAX)), 6, 3);
  ctx.fill();
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.2;
  roundRectPath(ctx, barX, py + 56, barW, 6, 3);
  ctx.stroke();

  if (!inst.owned) {
    txt(ctx, 'Unlock to equip this bonus', 22, py + 82, 11, C.inkMuted, 'left', '600');
    costButton(ctx, ui, 'cards:unlock', W - 112, py + 68, 94, 30, { currency: 'gem', cost: CARD_UNLOCK_COST, data: def.id, size: 12 });
  } else if (inst.level >= CARD_MAX) {
    txt(ctx, 'Maximum level reached', 22, py + 82, 11, C.greenInk, 'left', '700');
    inkButton(ctx, ui, 'cards:maxBadge', W - 112, py + 68, 94, 30, 'MAX LEVEL', {
      size: 10.5, disabled: true, fill: C.surfaceAlt, color: C.inkMuted, border: C.line, shadow: false
    });
  } else {
    const nextVal = (inst.level + 1) * def.perLevel;
    txt(ctx, 'Next: ' + def.format(nextVal), 22, py + 82, 11, C.greenInk, 'left', '700');
    const upCost = inst.level * 20;
    costButton(ctx, ui, 'cards:upgrade', W - 112, py + 68, 94, 30, {
      currency: 'gem', cost: upCost, affordable: s.gems >= upCost, size: 12
    });
  }

  // --- Card grid ---
  sectionLabel(ctx, 'ALL CARDS', 18, py + 134, { color: C.inkMuted, lineW: W - 36 });
  CARD_DEFS.forEach((c, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 14 + col * 112, y = py + 148 + row * 150;
    const cw = 104, ch = 132;
    const ci = s.cards[c.id] || { owned: false, level: 1 };
    const equipped = s.slots.indexOf(c.id) >= 0 && s.slots.indexOf(c.id) < s.slotUnlocks;
    const selected = app.selectedCard === c.id;

    inkBox(ctx, x, y, cw, ch, {
      fill: ci.owned ? C.surface : C.surfaceAlt,
      border: selected ? C.brand : (ci.owned ? C.border : C.line),
      lw: selected ? 2.8 : 1.8,
      r: 12,
      shadow: ci.owned ? [2.5, 3, C.shadow] : null
    });

    if (ci.owned) {
      fillCircle(ctx, x + cw / 2, y + 40, 24, tintFor(c.id));
      drawCardIcon(ctx, c.icon, x + cw / 2, y + 40, 30, inkFor(c.id));
      txt(ctx, 'Lv ' + ci.level, x + 9, y + 13, 9.5, C.inkMuted, 'left', '700');
      txt(ctx, c.name, x + cw / 2, y + 76, c.name.length > 10 ? 8.5 : 9.5, C.ink, 'center', '700');
    } else {
      fillCircle(ctx, x + cw / 2, y + 40, 24, C.surfaceAlt);
      drawCardIcon(ctx, c.icon, x + cw / 2, y + 40, 28, C.inkMuted);
      txt(ctx, c.name, x + cw / 2, y + 76, c.name.length > 10 ? 8.5 : 9.5, C.inkMuted, 'center', '700');
    }

    if (equipped) {
      fillCircle(ctx, x + cw - 10, y + 10, 9, C.brand);
      ctx.strokeStyle = C.border;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(x + cw - 10, y + 10, 9, 0, Math.PI * 2);
      ctx.stroke();
      line(ctx, x + cw - 14, y + 10, x + cw - 11, y + 13, C.onBrand, 2, 1251, 0);
      line(ctx, x + cw - 11, y + 13, x + cw - 6, y + 6, C.onBrand, 2, 1252, 0);
    }

    // Action button inside the card (36px tall for comfortable thumbs)
    if (equipped) {
      inkButton(ctx, ui, 'cards:unequip', x + 7, y + 92, cw - 14, 32, 'Equipped', {
        size: 11.5, data: c.id, fill: C.brand, color: C.onBrand, border: C.border, shadow: [0, 2, C.shadow], r: 9
      });
    } else if (ci.owned) {
      inkButton(ctx, ui, 'cards:equip', x + 7, y + 92, cw - 14, 32, 'Equip', {
        size: 12, data: c.id, fill: C.brandTint, color: C.brandInk, border: C.brand, shadow: [0, 2, C.shadow], r: 9
      });
    } else {
      costButton(ctx, ui, 'cards:unlock', x + 7, y + 92, cw - 14, 32, {
        currency: 'gem', cost: CARD_UNLOCK_COST, data: c.id, size: 12, r: 9,
        affordable: s.gems >= CARD_UNLOCK_COST
      });
    }
    // Tapping the card art itself selects it (owned)
    if (ci.owned) ui.region('cards:select', x, y, cw, 88, c.id);
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
