/* Result overlay, modal dialog and toast notifications.
   Result and modal regions live in the 'modal' layer so taps can NEVER fall
   through to buttons on the battlefield or menus underneath. */
import { COLORS as C, W } from '../core/data.js';
import { fmt } from '../core/save.js';
import { roundRectPath, txt } from '../render/primitives.js';
import { iconCoin, iconGem } from '../render/icons.js';
import { panel, blueButton } from '../render/widgets.js';

export function renderResultOverlay(ctx, app) {
  const r = app.result;
  const { ui } = app;
  ui.pushLayer('modal');

  ctx.fillStyle = 'rgba(12,40,48,0.55)';
  ctx.fillRect(0, 0, W, app.layout.h);
  ui.region('overlay:block', 0, 0, W, app.layout.h); // swallow taps on dimmed backdrop

  const y = Math.round((app.layout.h - 326) * 0.46);
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, 24, y, W - 48, 326, 12);
  ctx.fill();
  panel(ctx, 24, y, W - 48, 326, C.blue, 0.9);

  txt(ctx, r.win ? 'VICTORY!' : 'DEFEAT', W / 2, y + 42, 28, r.win ? C.blue : C.red, 'center', '700');
  txt(ctx, 'Stage ' + r.stage, W / 2, y + 74, 13, C.pencilDark, 'center', '600');

  iconCoin(ctx, 118, y + 126, 15);
  txt(ctx, '+' + fmt(r.reward), 142, y + 126, 20, C.goldDark, 'left', '700');
  if (r.gems > 0) {
    iconGem(ctx, 140, y + 160, 12);
    txt(ctx, '+' + r.gems, 158, y + 160, 16, C.purple, 'left', '700');
  }

  const dblLabel = r.doubled ? 'REWARD DOUBLED!' : (r.spinning ? 'SPINNING...' : 'DOUBLE REWARD');
  blueButton(ctx, ui, 'result:double', 64, y + 188, W - 128, 40, dblLabel, {
    size: 14, disabled: r.doubled || r.spinning,
    fill: r.doubled ? C.green : C.purple, border: r.doubled ? '#2A8A26' : C.purpleDark
  });

  blueButton(ctx, ui, 'result:next', 64, y + 242, W - 128, 36, r.win ? 'NEXT STAGE' : 'RETRY', {
    size: 14, fill: C.equipBlue, border: C.blueDark
  });
  blueButton(ctx, ui, 'result:menu', 64, y + 286, W - 128, 30, 'MENU', {
    size: 12, fill: C.teal, border: C.tealDark
  });

  ui.popLayer();
}

export function renderModalOverlay(ctx, app) {
  const m = app.modal;
  if (!m) return;
  const { ui } = app;
  ui.pushLayer('modal');

  ctx.fillStyle = 'rgba(10,30,40,0.6)';
  ctx.fillRect(0, 0, W, app.layout.h);
  ui.region('overlay:block', 0, 0, W, app.layout.h); // swallow backdrop taps (modal also blocks result screen)

  const my = Math.round((app.layout.h - 210) * 0.5);
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, 28, my, W - 56, 210, 12);
  ctx.fill();
  panel(ctx, 28, my, W - 56, 210, C.blue, 0.9);

  txt(ctx, m.title, W / 2, my + 36, 20, C.blue, 'center', '700');
  const lines = String(m.text).split('\n');
  lines.forEach((ln, i) => txt(ctx, ln, W / 2, my + 76 + i * 22, 11, C.ink, 'center', '600'));

  const count = m.buttons.length;
  const bw = Math.min(134, (W - 84 - (count - 1) * 8) / count);
  const totalW = count * bw + (count - 1) * 8;
  const startX = (W - totalW) / 2;

  m.buttons.forEach((btn, i) => {
    const bx = startX + i * (bw + 8);
    blueButton(ctx, ui, 'modal:btn', bx, my + 160, bw, 34, btn.label, {
      size: 12, data: i, fill: i === 0 ? C.grey : C.equipBlue, border: i === 0 ? C.pencilDark : C.blueDark
    });
  });

  ui.popLayer();
}

export function renderToast(ctx, app) {
  const t = app.toastMsg;
  if (!t || t.life <= 0) return;
  const alpha = Math.min(1, t.life * 2.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#253544';
  roundRectPath(ctx, 24, app.layout.h - 152, W - 48, 32, 10);
  ctx.fill();
  txt(ctx, t.text, W / 2, app.layout.h - 136, 11, '#FFFFFF', 'center', '700');
  ctx.restore();
}
