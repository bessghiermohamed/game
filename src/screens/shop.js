/* Shop, lucky wheel and daily tasks screens. */
import { COLORS as C, W, DAILY_DEFS, WHEEL_PRIZES } from '../core/data.js';
import { todayKey } from '../core/save.js';
import { roundRectPath, sketchRoundRect, txt } from '../render/primitives.js';
import { iconGem, iconCoin, drawCardIcon } from '../render/icons.js';
import { panel, drawHeader, blueButton, costButton, progressBar } from '../render/widgets.js';
import { beginScroll, endScroll, drawScreenFooter } from './common.js';

export function renderShop(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Shop', { back: false, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 620);

  // --- Daily reward streak ---
  panel(ctx, 12, 52 + sy, W - 24, 114, C.blue, 0.85, '#FFFFFF');
  txt(ctx, 'Daily Reward', 24, 68 + sy, 14, C.blue, 'left', '700');
  txt(ctx, 'Streak: ' + (s.dailyGiftStreak || 0) + ' days', W - 24, 68 + sy, 10, C.pencilDark, 'right', '700');

  const day = ((s.dailyGiftStreak || 0) % 7) + 1;
  const claimedToday = s.dailyGiftDay === todayKey();
  for (let i = 0; i < 7; i++) {
    const x = 20 + i * 46, y = 80 + sy;
    const active = i === day - 1;
    const done = claimedToday && i < day;
    ctx.fillStyle = active ? '#E6EEFF' : '#F2F6FB';
    roundRectPath(ctx, x, y, 41, 44, 5);
    ctx.fill();
    sketchRoundRect(ctx, x, y, 41, 44, 5, active ? C.blue : C.pencil, 1.4, null, 900 + i, 0.3);
    txt(ctx, 'D' + (i + 1), x + 20.5, y + 10, 9, active ? C.blue : C.pencilDark, 'center', '700');
    if (i % 2 === 0) iconCoin(ctx, x + 20.5, y + 26, 7.5);
    else iconGem(ctx, x + 20.5, y + 26, 7.5);
    if (done) txt(ctx, '✓', x + 32, y + 9, 10, C.green, 'center', '700');
  }
  blueButton(ctx, ui, 'shop:gift', 110, 131 + sy, 140, 27, claimedToday ? 'CLAIMED TODAY' : 'CLAIM REWARD', {
    size: 11, disabled: claimedToday, fill: claimedToday ? C.grey : C.equipBlue, border: claimedToday ? C.pencilDark : C.blueDark
  });

  // --- Lucky wheel ---
  panel(ctx, 12, 178 + sy, W - 24, 214, C.blue, 0.85, '#FFFFFF');
  txt(ctx, 'Lucky Wheel', 24, 194 + sy, 14, C.blue, 'left', '700');
  const freeSpin = s.wheelDay !== todayKey();
  txt(ctx, freeSpin ? 'Free daily spin available!' : 'Extra spins cost 100 gems', W - 24, 194 + sy, 9, freeSpin ? C.green : C.pencilDark, 'right', '600');

  const cx = 180, cy = 286 + sy, r = 68;
  // _wheelAngle is updated during the spin and on completion, so the wheel never snaps back to 0.
  const off = app.wheel ? app.wheel.angle : (app._wheelAngle || 0);
  for (let i = 0; i < 8; i++) {
    const a0 = -Math.PI / 2 + (i * Math.PI) / 4 + off;
    const a1 = a0 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#EDF3FF' : '#FFF6DE';
    ctx.fill();
    ctx.strokeStyle = C.blueSoft;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    const am = (a0 + a1) / 2;
    const pr = WHEEL_PRIZES[i];
    ctx.save();
    ctx.translate(cx + Math.cos(am) * 44, cy + Math.sin(am) * 44);
    ctx.rotate(am + Math.PI / 2);
    if (pr.coins) iconCoin(ctx, 0, -5, 7);
    else if (pr.gems) iconGem(ctx, 0, -5, 7);
    else drawCardIcon(ctx, 'star', 0, -5, 13, C.purple);
    txt(ctx, pr.coins ? String(pr.coins) : (pr.gems ? String(pr.gems) : 'CARD'), 0, 10, 8, C.ink, 'center', '700');
    ctx.restore();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.blue;
  ctx.lineWidth = 2;
  ctx.stroke();
  txt(ctx, 'SPIN', cx, cy, 8, C.blue, 'center', '700');

  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r + 4);
  ctx.lineTo(cx - 7, cy - r - 9);
  ctx.lineTo(cx + 7, cy - r - 9);
  ctx.closePath();
  ctx.fill();

  const spinDisabled = !!app.wheel;
  costButton(ctx, ui, 'shop:spin', 104, 368 + sy, 152, 27, {
    currency: freeSpin ? 'coin' : 'gem',
    cost: 100,
    label: spinDisabled ? 'SPINNING...' : (freeSpin ? 'FREE SPIN' : null),
    disabled: spinDisabled,
    size: 12
  });

  // --- Card pack offer ---
  ctx.fillStyle = '#EEF4FF';
  roundRectPath(ctx, 14, 404 + sy, W - 28, 54, 8);
  ctx.fill();
  drawCardIcon(ctx, 'star', 40, 431 + sy, 26, C.purple);
  txt(ctx, 'Special Card Pack', 62, 422 + sy, 12, C.ink, 'left', '700');
  txt(ctx, 'Upgrade a random owned card', 62, 440 + sy, 10, C.pencilDark, 'left', '600');
  costButton(ctx, ui, 'shop:pack', W - 96, 417 + sy, 80, 28, { cost: 500, size: 12 });

  // --- Achievement ---
  const achDone = !!s.gemAch;
  ctx.fillStyle = '#F5EEFF';
  roundRectPath(ctx, 14, 468 + sy, W - 28, 54, 8);
  ctx.fill();
  iconGem(ctx, 40, 495 + sy, 10);
  txt(ctx, 'Warrior Achievement', 62, 486 + sy, 12, C.ink, 'left', '700');
  txt(ctx, 'Win 3 battles (' + Math.min(3, s.stats.wins) + '/3)', 62, 504 + sy, 10, C.pencilDark, 'left', '600');
  const achReady = !achDone && s.stats.wins >= 3;
  blueButton(ctx, ui, 'shop:ach',
    achDone || !achReady ? W - 96 : W - 104,
    481 + sy,
    achDone || !achReady ? 80 : 88,
    28,
    achDone ? 'CLAIMED' : (achReady ? 'CLAIM +25' : Math.min(3, s.stats.wins) + '/3 WINS'), {
      size: 10,
      disabled: !achReady,
      fill: achReady ? C.green : C.grey,
      border: achReady ? '#2A8A26' : C.pencilDark
    });

  // --- Daily tasks shortcut ---
  panel(ctx, 12, 534 + sy, W - 24, 64, C.pencilDark, 0.5, '#FFFFFF');
  txt(ctx, 'Daily Tasks', 26, 558 + sy, 13, C.ink, 'left', '700');
  const readyCount = DAILY_DEFS.filter(d => !s.dailyClaimed[d.id] && (s.daily[d.id] || 0) >= d.goal).length;
  txt(ctx, readyCount ? readyCount + ' reward(s) ready to claim!' : 'Complete missions for coins & gems',
    26, 578 + sy, 10, readyCount ? C.green : C.pencilDark, 'left', '600');
  blueButton(ctx, ui, 'shop:tasks', W - 100, 549 + sy, 80, 32, 'OPEN', { size: 12, fill: C.teal, border: C.tealDark });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}

export function renderDaily(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Daily Tasks', { back: true, gems: s.gems, coins: s.coins });

  const contentH = DAILY_DEFS.length * 92 + 50;
  const sy = beginScroll(ctx, app, contentH);
  txt(ctx, 'Complete tasks to earn coins & gems', W / 2, 62 + sy, 12, C.pencilDark, 'center', '600');

  DAILY_DEFS.forEach((def, i) => {
    const y = 82 + i * 92 + sy;
    panel(ctx, 14, y, W - 28, 80, C.blue, 0.8, '#FFFFFF');
    txt(ctx, def.name, 26, y + 20, 13, C.ink, 'left', '700');
    const prog = Math.min(def.goal, s.daily[def.id] || 0);
    txt(ctx, Math.floor(prog) + '/' + def.goal, W - 26, y + 20, 12, C.blue, 'right', '700');
    progressBar(ctx, 26, y + 36, W - 52, 8, prog / def.goal, C.blue);
    iconCoin(ctx, 36, y + 60, 7);
    txt(ctx, def.reward.coins, 48, y + 60, 11, C.ink, 'left', '700');
    iconGem(ctx, 108, y + 60, 7);
    txt(ctx, def.reward.gems, 120, y + 60, 11, C.ink, 'left', '700');

    const claimed = !!s.dailyClaimed[def.id];
    const ready = prog >= def.goal && !claimed;
    blueButton(ctx, ui, 'daily:claim', W - 106, y + 46, 80, 26, claimed ? 'DONE' : 'CLAIM', {
      size: 11, data: def.id, disabled: !ready,
      fill: ready ? C.green : C.grey, border: ready ? '#2A8A26' : C.pencilDark
    });
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}
