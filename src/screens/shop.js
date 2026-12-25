/* Shop, lucky wheel and daily tasks screens.
   Ink & Paper Zine: compact gift streak strip, risograph wheel, offer rows, task tickets. */
import { COLORS as C, W, DAILY_DEFS, WHEEL_PRIZES } from '../core/data.js';
import { todayKey, fmt } from '../core/save.js';
import { roundRectPath, txt, display, inkBox, eyebrow, line, fillCircle, sticker } from '../render/primitives.js';
import { iconGem, iconCoin, drawCardIcon } from '../render/icons.js';
import { drawHeader, inkButton, costButton, progressBar, sectionLabel } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

/* Shared offer row: icon plate, title + subtitle, trailing button. */
function offerRow(ctx, ui, id, y, opts) {
  inkBox(ctx, 12, y, W - 24, 62, { fill: C.surface, border: C.border, lw: 2, r: 12, shadow: [3, 3, C.shadow] });
  inkBox(ctx, 20, y + 9, 44, 44, { fill: opts.tint, border: C.border, lw: 1.8, r: 10 });
  opts.icon(ctx, 42, y + 31, 24);
  txt(ctx, opts.title, 74, y + 20, 13.5, C.ink, 'left', '700');
  txt(ctx, opts.sub, 74, y + 38, 11, C.inkMuted, 'left', '600');
  if (opts.button) opts.button();
  else costButton(ctx, ui, id, W - 108, y + 16, 86, 30, { currency: 'coin', cost: opts.cost, affordable: opts.affordable !== false, data: opts.data, size: 12.5 });
}

export function renderShop(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Shop', { back: false, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 684);

  // --- Daily reward streak: compact paper ticket ---
  {
    const y = 66 + sy;
    inkBox(ctx, 12, y, W - 24, 92, { fill: C.goldTint, border: C.border, lw: 2, r: 12, shadow: [3, 3, C.shadow] });
    display(ctx, 'Daily Reward', 22, y + 16, 19, C.ink, { align: 'left', spacing: 0.8 });
    txt(ctx, 'STREAK ' + (s.dailyGiftStreak || 0) + ' DAYS', W - 22, y + 15, 10, C.goldInk, 'right', '700', undefined, 0.8);

    const day = ((s.dailyGiftStreak || 0) % 7) + 1;
    const claimedToday = s.dailyGiftDay === todayKey();
    const cellW = 40, gap = 4, x0 = 20;
    for (let i = 0; i < 7; i++) {
      const x = x0 + i * (cellW + gap), cy = y + 30;
      const active = i === day - 1;
      const done = claimedToday ? i < day : i < day - 1;
      inkBox(ctx, x, cy, cellW, 30, {
        fill: active ? C.brand : (done ? C.greenTint : C.surface),
        border: active ? C.border : C.line, lw: active ? 2 : 1.4, r: 7, shadow: active ? [0, 2, C.shadow] : null
      });
      const ink = active ? C.onBrand : (done ? C.greenInk : C.inkMuted);
      txt(ctx, 'D' + (i + 1), x + 6, cy + 8, 9, ink, 'left', '700');
      if (i % 2 === 0) iconCoin(ctx, x + 24, cy + 19, 6.5);
      else iconGem(ctx, x + 24, cy + 19, 6.5);
      if (done) {
        ctx.strokeStyle = C.greenInk;
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(x + cellW - 11, cy + 7);
        ctx.lineTo(x + cellW - 8, cy + 10);
        ctx.lineTo(x + cellW - 3, cy + 4);
        ctx.stroke();
      }
    }
    inkButton(ctx, ui, 'shop:gift', 110, y + 64, 140, 28, claimedToday ? 'CLAIMED TODAY' : 'CLAIM REWARD', {
      size: 11.5, disabled: claimedToday, fill: C.brand, r: 10
    });
  }

  // --- Lucky wheel: risograph sectors ---
  {
    const y = 190 + sy;
    inkBox(ctx, 12, y, W - 24, 228, { fill: C.surface, border: C.border, lw: 2, r: 14, shadow: [4, 4, C.shadow] });
    display(ctx, 'Lucky Wheel', 24, y + 20, 20, C.ink, { align: 'left', spacing: 0.8 });
    const freeSpin = s.wheelDay !== todayKey();
    txt(ctx, freeSpin ? 'FREE SPIN READY' : 'EXTRA SPIN · 100 GEMS', W - 24, y + 20, 10, freeSpin ? C.greenInk : C.inkMuted, 'right', '700', undefined, 0.8);

    const cx = W / 2, cy = y + 108, r = 66;
    const off = app.wheel ? app.wheel.angle : (app._wheelAngle || 0);
    // hard offset disc shadow
    fillCircle(ctx, cx, cy + 4, r + 6, C.shadow);
    for (let i = 0; i < 8; i++) {
      const a0 = -Math.PI / 2 + (i * Math.PI) / 4 + off;
      const a1 = a0 + Math.PI / 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = i % 2 ? C.brandTint : C.goldTint;
      ctx.fill();
      ctx.strokeStyle = C.border;
      ctx.lineWidth = 1.6;
      ctx.stroke();

      const am = (a0 + a1) / 2;
      const pr = WHEEL_PRIZES[i];
      ctx.save();
      ctx.translate(cx + Math.cos(am) * 42, cy + Math.sin(am) * 42);
      ctx.rotate(am + Math.PI / 2);
      if (pr.coins) iconCoin(ctx, 0, -5, 7);
      else if (pr.gems) iconGem(ctx, 0, -5, 7);
      else drawCardIcon(ctx, 'star', 0, -5, 13, C.gemInk);
      txt(ctx, pr.coins ? String(pr.coins) : (pr.gems ? String(pr.gems) : 'CARD'), 0, 10, 8.5, C.ink, 'center', '700');
      ctx.restore();
    }
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    fillCircle(ctx, cx, cy, 15, C.surface);
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 15, 0, Math.PI * 2);
    ctx.stroke();
    txt(ctx, 'SPIN', cx, cy + 0.5, 8.5, C.ink, 'center', '700');

    // Pointer triangle with ink outline
    ctx.beginPath();
    ctx.moveTo(cx, cy - r + 6);
    ctx.lineTo(cx - 8, cy - r - 10);
    ctx.lineTo(cx + 8, cy - r - 10);
    ctx.closePath();
    ctx.fillStyle = C.vermilion;
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 2;
    ctx.stroke();

    const spinDisabled = !!app.wheel;
    costButton(ctx, ui, 'shop:spin', W / 2 - 78, y + 186, 156, 32, {
      currency: freeSpin ? 'coin' : 'gem',
      cost: 100,
      label: spinDisabled ? 'SPINNING...' : (freeSpin ? 'FREE SPIN' : null),
      disabled: spinDisabled,
      size: 12.5,
      fill: spinDisabled ? undefined : C.brand,
      color: C.onBrand
    });
  }

  // --- Card pack offer ---
  offerRow(ctx, ui, 'shop:pack', 432 + sy, {
    tint: C.gemTint, title: 'Special Card Pack', sub: 'Upgrade a random owned card',
    icon: (c, x, y, s2) => drawCardIcon(c, 'star', x, y, s2, C.gemInk),
    cost: 500, affordable: s.coins >= 500
  });

  // --- Achievement ---
  {
    const y = 502 + sy;
    const achDone = !!s.gemAch;
    const achReady = !achDone && s.stats.wins >= 3;
    offerRow(ctx, ui, 'shop:ach', y, {
      tint: C.greenTint, title: 'Warrior Achievement', sub: 'Win 3 battles (' + Math.min(3, s.stats.wins) + '/3)',
      icon: (c, x, y2, r) => iconGem(c, x, y2, r * 0.42),
      button: () => inkButton(ctx, ui, 'shop:ach', W - 108, y + 16, 86, 30, achDone ? 'CLAIMED' : (achReady ? 'CLAIM +25' : Math.min(3, s.stats.wins) + '/3 WINS'), {
        size: 10.5, disabled: !achReady, fill: achReady ? C.green : undefined
      })
    });
  }

  // --- Daily tasks shortcut ---
  {
    const y = 572 + sy;
    const readyCount = DAILY_DEFS.filter(d => !s.dailyClaimed[d.id] && (s.daily[d.id] || 0) >= d.goal).length;
    inkBox(ctx, 12, y, W - 24, 64, { fill: C.brandTint, border: C.border, lw: 2, r: 12, shadow: [3, 3, C.shadow] });
    display(ctx, 'Daily Tasks', 24, y + 21, 19, C.ink, { align: 'left', spacing: 0.8 });
    txt(ctx, readyCount ? readyCount + ' reward' + (readyCount > 1 ? 's' : '') + ' ready to claim!' : 'Complete missions for coins & gems',
      24, y + 45, 11, readyCount ? C.greenInk : C.inkSoft, 'left', '700');
    inkButton(ctx, ui, 'shop:tasks', W - 112, y + 16, 88, 32, 'OPEN', { size: 12.5, fill: C.ink, color: C.paper });
  }

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}

export function renderDaily(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Daily Tasks', { back: true, gems: s.gems, coins: s.coins });

  const contentH = DAILY_DEFS.length * 92 + 48;
  const sy = beginScroll(ctx, app, contentH);
  txt(ctx, 'Complete tasks to earn coins & gems', 18, 70 + sy, 11.5, C.inkMuted, 'left', '600');

  DAILY_DEFS.forEach((def, i) => {
    const y = 84 + i * 92 + sy;
    const prog = Math.min(def.goal, s.daily[def.id] || 0);
    const claimed = !!s.dailyClaimed[def.id];
    const ready = prog >= def.goal && !claimed;
    inkBox(ctx, 12, y, W - 24, 82, {
      fill: C.surface, border: ready ? C.green : C.border, lw: ready ? 2.4 : 2, r: 12, shadow: [3, 3, C.shadow]
    });
    txt(ctx, def.name, 24, y + 20, 13.5, C.ink, 'left', '700');
    txt(ctx, Math.floor(prog) + '/' + def.goal, W - 24, y + 20, 12, ready ? C.greenInk : C.brandInk, 'right', '700');
    progressBar(ctx, 24, y + 36, W - 48, 9, prog / def.goal, ready ? C.green : C.brand, C.surfaceAlt, { hatch: true });

    // Reward chips
    inkBox(ctx, 24, y + 52, 74, 22, { fill: C.goldTint, border: C.line, lw: 1.4, r: 11 });
    iconCoin(ctx, 36, y + 63, 7);
    txt(ctx, fmt(def.reward.coins), 47, y + 63.5, 11.5, C.goldInk, 'left', '700');
    inkBox(ctx, 104, y + 52, 64, 22, { fill: C.gemTint, border: C.line, lw: 1.4, r: 11 });
    iconGem(ctx, 116, y + 63, 7);
    txt(ctx, fmt(def.reward.gems), 127, y + 63.5, 11.5, C.gemInk, 'left', '700');

    inkButton(ctx, ui, 'daily:claim', W - 106, y + 48, 82, 28, claimed ? 'DONE' : 'CLAIM', {
      size: 11.5, data: def.id, disabled: !ready, fill: ready ? C.green : undefined
    });
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
