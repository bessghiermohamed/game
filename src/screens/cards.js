/* Stat cards collection, equip slots and upgrades screen. */
import { COLORS as C, W, CARD_DEFS, CARD_BY_ID, CARD_MAX, SLOT_UNLOCK_COSTS } from '../core/data.js';
import { roundRectPath, sketchRoundRect, txt, line } from '../render/primitives.js';
import { iconGem, drawCardIcon } from '../render/icons.js';
import { panel, drawHeader, blueButton, costButton, gemUpgradeButton } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

export const CARD_UNLOCK_COST = 50;

export function renderCards(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Cards', { back: true, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 692);

  // --- Four equipment slots ---
  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 86, y = 52 + sy, size = 70;
    const unlocked = i < s.slotUnlocks;

    if (!unlocked) {
      const canUnlockNow = i === s.slotUnlocks; // sequential unlock only
      const cost = SLOT_UNLOCK_COSTS[i];
      ctx.fillStyle = '#F7F3E6';
      roundRectPath(ctx, x, y, size, size, 7);
      ctx.fill();
      txt(ctx, 'SLOT ' + (i + 1), x + size / 2, y + 18, 9, '#B09055', 'center', '700');
      drawCardIcon(ctx, 'up', x + size / 2, y + 34, 18, canUnlockNow ? '#D9B87A' : C.grey);
      iconGem(ctx, x + 22, y + 55, 6.5);
      txt(ctx, String(cost), x + 31, y + 55, 11, canUnlockNow ? C.red : C.grey, 'left', '700');
      if (canUnlockNow) ui.region('cards:slotUnlock', x, y, size, size, i);
      continue;
    }

    const cid = s.slots[i];
    ctx.fillStyle = cid ? '#FFFFFF' : '#F7F9FC';
    roundRectPath(ctx, x, y, size, size, 7);
    ctx.fill();

    if (!cid) {
      sketchRoundRect(ctx, x, y, size, size, 7, C.blueSoft, 1.6, null, 1200 + i, 0.4);
      txt(ctx, 'EMPTY', x + size / 2, y + size / 2, 10, C.blueSoft, 'center', '700');
      continue;
    }

    const def = CARD_BY_ID[cid];
    sketchRoundRect(ctx, x, y, size, size, 7, C.blue, 2.2, null, 1200 + i, 0.4);
    drawCardIcon(ctx, def.icon, x + size / 2, y + 34, 36, def.color);
    txt(ctx, 'Lv ' + (s.cards[cid] ? s.cards[cid].level : 1), x + size / 2, y + 61, 9, C.blue, 'center', '700');

    // Remove X badge (non-overlapping region in the corner)
    ctx.fillStyle = '#E8F0FF';
    ctx.beginPath();
    ctx.arc(x + size - 4, y + 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.blue;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    line(ctx, x + size - 8, y + 2, x + size, y + 10, C.blue, 1.8, 1211, 0);
    line(ctx, x + size, y + 2, x + size - 8, y + 10, C.blue, 1.8, 1212, 0);

    ui.region('cards:remove', x + size - 22, y, 24, 22, i);
    ui.region('cards:select', x, y + 22, size - 16, size - 22, cid);
  }

  // --- Detail panel for selected card ---
  const def = CARD_BY_ID[app.selectedCard] || CARD_DEFS[0];
  const inst = s.cards[def.id] || { owned: false, level: 1 };
  const py = 136 + sy;
  panel(ctx, 12, py, W - 24, 104, C.blue, 0.85, '#FFFFFF');
  txt(ctx, def.name, 24, py + 22, 16, C.blue, 'left', '700');
  txt(ctx, 'Level ' + inst.level + (inst.level >= CARD_MAX ? ' / MAX' : ' / ' + CARD_MAX), W - 24, py + 22, 11, C.ink, 'right', '700');
  txt(ctx, def.format(inst.level * def.perLevel), 24, py + 46, 12, C.ink, 'left', '600');

  if (!inst.owned) {
    txt(ctx, 'Unlock this card to equip its bonus in battle.', 24, py + 68, 10, C.pencilDark, 'left', '600');
    costButton(ctx, ui, 'cards:unlock', W - 110, py + 62, 92, 32, { currency: 'gem', cost: CARD_UNLOCK_COST, data: def.id, size: 12 });
  } else if (inst.level >= CARD_MAX) {
    txt(ctx, 'Maximum level reached', 24, py + 68, 10, C.green, 'left', '700');
    blueButton(ctx, ui, 'cards:maxBadge', W - 110, py + 62, 92, 32, 'MAX LEVEL', { size: 11, disabled: true, fill: C.grey, border: C.pencilDark });
  } else {
    const nextVal = (inst.level + 1) * def.perLevel;
    txt(ctx, 'Next: ' + def.format(nextVal), 24, py + 68, 10, C.green, 'left', '700');
    const upCost = inst.level * 20;
    gemUpgradeButton(ctx, ui, 'cards:upgrade', W - 110, py + 62, 94, 32, upCost, false);
  }

  // --- Card grid ---
  CARD_DEFS.forEach((c, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 18 + col * 112, y = 256 + row * 152 + sy;
    const cw = 96, ch = 88;
    const ci = s.cards[c.id] || { owned: false, level: 1 };
    const equipped = s.slots.indexOf(c.id) >= 0 && s.slots.indexOf(c.id) < s.slotUnlocks;
    const selected = app.selectedCard === c.id;

    ctx.fillStyle = ci.owned ? '#FFFFFF' : '#EFF2F6';
    roundRectPath(ctx, x, y, cw, ch, 7);
    ctx.fill();
    if (ci.owned) {
      sketchRoundRect(ctx, x, y, cw, ch, 7, selected ? C.blueDark : C.blue, selected ? 3 : 1.8, null, 1240 + i, 0.4);
      drawCardIcon(ctx, c.icon, x + cw / 2, y + 36, 42, c.color);
      txt(ctx, c.name, x + cw / 2, y + 74, c.name.length > 10 ? 7 : 8, C.ink, 'center', '700');
      txt(ctx, 'Lv ' + ci.level, x + 12, y + 12, 9, C.blue, 'left', '700');
    } else {
      drawCardIcon(ctx, c.icon, x + cw / 2, y + 40, 38, C.grey);
      txt(ctx, c.name, x + cw / 2, y + 76, c.name.length > 10 ? 7 : 8, C.grey, 'center', '700');
    }

    if (equipped) {
      // Equipped check badge
      ctx.fillStyle = C.blue;
      ctx.beginPath();
      ctx.arc(x + cw - 10, y + 10, 8, 0, Math.PI * 2);
      ctx.fill();
      line(ctx, x + cw - 14, y + 10, x + cw - 11, y + 13, '#FFFFFF', 2, 1251, 0);
      line(ctx, x + cw - 11, y + 13, x + cw - 6, y + 6, '#FFFFFF', 2, 1252, 0);

      blueButton(ctx, ui, 'cards:unequip', x + 8, y + 96, 80, 26, 'Equipped', {
        size: 11, data: c.id, fill: C.blueSoft, border: C.blue
      });
    } else if (ci.owned) {
      blueButton(ctx, ui, 'cards:equip', x + 8, y + 96, 80, 26, 'Equip', { size: 12, data: c.id });
    } else {
      costButton(ctx, ui, 'cards:unlock', x + 8, y + 96, 80, 26, {
        currency: 'gem', cost: CARD_UNLOCK_COST, data: c.id, size: 12
      });
    }
    // Tapping the card art itself selects it (owned) or unlocks it (unowned)
    if (ci.owned) ui.region('cards:select', x, y, cw, ch, c.id);
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
