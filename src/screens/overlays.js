/* Result overlay, modal dialog and toast notifications (Ink & Paper Zine).
   Result and modal regions live in the 'modal' layer so taps can NEVER fall
   through to buttons on the battlefield or menus underneath. */
import { COLORS as C, W } from '../core/data.js';
import { fmt } from '../core/save.js';
import { roundRectPath, txt, display, inkBox, sticker, fillCircle } from '../render/primitives.js';
import { iconCoin, iconGem } from '../render/icons.js';
import { inkButton } from '../render/widgets.js';

export function renderResultOverlay(ctx, app) {
  const r = app.result;
  const { ui } = app;
  ui.pushLayer('modal');

  ctx.fillStyle = C.scrim;
  ctx.fillRect(0, 0, W, app.layout.h);
  ui.region('overlay:block', 0, 0, W, app.layout.h); // swallow taps on dimmed backdrop

  const pw = W - 44, ph = 348;
  const y = Math.round((app.layout.h - ph) * 0.44);
  const px = 22;
  // Paper sticker sheet with hard offset shadow
  inkBox(ctx, px, y, pw, ph, { fill: C.surface, border: C.border, lw: 2.6, r: 16, shadow: [5, 6, C.shadow] });

  // Victory burst behind the title (vermilion) or defeat cross (ink)
  const cx = W / 2;
  if (r.win) {
    fillCircle(ctx, cx, y + 46, 44, C.vermilionTint);
    ctx.strokeStyle = C.vermilion;
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r0 = 40, r1 = i % 2 === 0 ? 54 : 48;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, y + 46 + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, y + 46 + Math.sin(a) * r1);
      ctx.stroke();
    }
  }
  display(ctx, r.win ? 'VICTORY!' : 'DEFEAT', cx, y + 48, 46, r.win ? C.vermilion : C.ink, {
    align: 'center', spacing: 1.2
  });
  display(ctx, 'STAGE ' + r.stage, cx, y + 88, 16, C.inkSoft, { align: 'center', spacing: 1 });

  // Reward plate
  inkBox(ctx, px + 24, y + 108, pw - 48, r.gems > 0 ? 72 : 56, { fill: C.goldTint, border: C.goldDark, lw: 2, r: 12 });
  const gy = r.gems > 0 ? y + 128 : y + 136;
  iconCoin(ctx, cx - 44, gy, 15);
  txt(ctx, '+' + fmt(r.reward), cx - 22, gy + 1, 24, C.goldInk, 'left', '700');
  if (r.gems > 0) {
    iconGem(ctx, cx - 44, y + 160, 11);
    txt(ctx, '+' + r.gems + ' gems', cx - 26, y + 160.5, 15, C.gemInk, 'left', '700');
  }

  const dblLabel = r.doubled ? 'REWARD DOUBLED!' : (r.spinning ? 'SPINNING...' : 'DOUBLE REWARD');
  inkButton(ctx, ui, 'result:double', 56, y + 198, W - 112, 44, dblLabel, {
    size: 15,
    disabled: r.doubled || r.spinning,
    fill: r.doubled ? C.green : C.gem,
    color: r.doubled ? C.onGreen : C.onGem,
    border: C.border,
    shadow: [0, 4, C.shadow]
  });

  inkButton(ctx, ui, 'result:next', 56, y + 254, W - 112, 44, r.win ? 'NEXT STAGE' : 'RETRY', {
    size: 15, fill: C.brand, color: C.onBrand, border: C.border, shadow: [0, 4, C.shadow]
  });
  inkButton(ctx, ui, 'result:menu', 56, y + 306, W - 112, 32, 'MENU', {
    size: 12, fill: C.surfaceAlt, color: C.ink, border: C.border, shadow: [0, 2, C.shadow]
  });

  ui.popLayer();
}

export function renderModalOverlay(ctx, app) {
  const m = app.modal;
  if (!m) return;
  const { ui } = app;
  ui.pushLayer('modal');

  ctx.fillStyle = C.scrim;
  ctx.fillRect(0, 0, W, app.layout.h);
  ui.region('overlay:block', 0, 0, W, app.layout.h); // swallow backdrop taps (modal also blocks result screen)

  const ph = 232;
  const my = Math.round((app.layout.h - ph) * 0.5);
  inkBox(ctx, 24, my, W - 48, ph, { fill: C.surface, border: C.border, lw: 2.6, r: 16, shadow: [5, 6, C.shadow] });

  display(ctx, m.title, W / 2, my + 38, 28, C.brandInk, { align: 'center', spacing: 1 });
  const lines = String(m.text).split('\n');
  lines.forEach((ln, i) => txt(ctx, ln, W / 2, my + 80 + i * 22, 12.5, C.inkSoft, 'center', '600'));

  const count = m.buttons.length;
  const bw = Math.min(136, (W - 84 - (count - 1) * 10) / count);
  const totalW = count * bw + (count - 1) * 10;
  const startX = (W - totalW) / 2;

  m.buttons.forEach((btn, i) => {
    const bx = startX + i * (bw + 10);
    const primary = i > 0;
    inkButton(ctx, ui, 'modal:btn', bx, my + 176, bw, 42, btn.label, {
      size: 13, data: i,
      fill: primary ? C.brand : C.surfaceAlt,
      color: primary ? C.onBrand : C.ink,
      border: C.border,
      shadow: [0, 3, C.shadow]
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
  const ty = app.layout.h - 64 - 48;
  inkBox(ctx, 28, ty, W - 56, 36, { fill: C.ink, border: C.border, lw: 2, r: 18, shadow: [0, 3, C.shadow] });
  txt(ctx, t.text, W / 2, ty + 18.5, 12.5, C.paper, 'center', '700');
  ctx.restore();
}
