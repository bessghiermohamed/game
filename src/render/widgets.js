/* Shared UI chrome widgets integrated with UIContext hit regions. */
import { COLORS as C, HEADER_H, W } from '../core/data.js';
import { fmt } from '../core/save.js';
import { clamp } from '../core/math.js';
import { mixColor, roundRectPath, sketchRoundRect, line, poly, txt, brackets } from './primitives.js';
import { iconGem, iconCoin, drawGear, drawNavIcon } from './icons.js';

export function panel(ctx, x, y, w, h, color, alpha, fill) {
  if (fill) {
    ctx.fillStyle = fill;
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
  }
  brackets(ctx, x, y, w, h, color || C.blue, alpha == null ? 0.85 : alpha, 2.3);
}

export function progressBar(ctx, x, y, w, h, ratio, color, bg) {
  const r = Math.min(w / 2, h / 2);
  ctx.fillStyle = bg || '#E5EDF6';
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  const fillW = clamp(ratio, 0, 1) * w;
  if (fillW > 0.5) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, r);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(x, y, fillW, h);
    ctx.restore();
  }
}

export function drawHeader(ctx, ui, title, opts = {}) {
  const showBack = opts.back !== false;
  ui.pushLayer('chrome');
  ctx.fillStyle = C.teal;
  ctx.fillRect(0, 0, W, HEADER_H);
  line(ctx, 0, HEADER_H, W, HEADER_H, C.tealDark, 2, 500, 0.2);

  let tx = 12;
  if (showBack) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 15);
    ctx.lineTo(13, 22);
    ctx.lineTo(22, 29);
    ctx.stroke();
    ui.region('nav:back', 0, 0, 44, HEADER_H);
    tx = 35;
  }
  txt(ctx, title, tx, HEADER_H * 0.5 + 1, 15, '#FFFFFF', 'left', '700');

  drawPill(ctx, 198, 22, 52, 'gem', fmt(opts.gems != null ? opts.gems : 0));
  drawPill(ctx, 260, 22, 56, 'coin', fmt(opts.coins != null ? opts.coins : 0));
  drawGear(ctx, 338, 22, 11, '#FFFFFF');
  ui.region('nav:settings', 318, 0, 42, HEADER_H);
  ui.popLayer();
}

export function drawPill(ctx, cx, cy, w, type, val) {
  ctx.fillStyle = '#25313F';
  roundRectPath(ctx, cx - w / 2, cy - 11, w, 22, 11);
  ctx.fill();
  if (type === 'gem') iconGem(ctx, cx - w / 2 + 12, cy, 7.5);
  else iconCoin(ctx, cx - w / 2 + 12, cy, 7.5);
  txt(ctx, val, cx - w / 2 + 23, cy + 0.5, 12, '#FFFFFF', 'left', '700');
}

const NAV_IDS = ['shop', 'mobs', 'battle', 'cards', 'evolution'];

export function drawBottomNav(ctx, ui, active, notif, H) {
  const y = H - 48, step = W / NAV_IDS.length;
  ui.pushLayer('chrome');
  ctx.fillStyle = C.teal;
  ctx.fillRect(0, y, W, 48);
  line(ctx, 0, y, W, y, C.tealDark, 2, 510, 0.2);

  for (let i = 0; i < NAV_IDS.length; i++) {
    const id = NAV_IDS[i];
    const cx = step * (i + 0.5), cy = y + 24;
    if (id === active) {
      ctx.fillStyle = C.blue;
      roundRectPath(ctx, cx - 23, y + 5, 46, 38, 6);
      ctx.fill();
    }
    drawNavIcon(ctx, id, cx, cy, 26, '#FFFFFF');
    if (notif && notif[id]) {
      ctx.fillStyle = '#4CE05A';
      ctx.beginPath();
      ctx.arc(cx + 14, y + 10, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ui.region('nav:' + id, i * step, y, step, 48);
  }
  ui.popLayer();
}

export function blueButton(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const disabled = !!opts.disabled;
  const pressed = !disabled && ui.isPressed(id, x, y);
  let fill = opts.fill || C.equipBlue;
  if (pressed) fill = mixColor(fill, '#000000', 0.14);
  const by = pressed ? y + 1 : y;

  ctx.fillStyle = fill;
  roundRectPath(ctx, x, by, w, h, opts.radius == null ? 6 : opts.radius);
  ctx.fill();
  sketchRoundRect(ctx, x, by, w, h, opts.radius == null ? 6 : opts.radius, opts.border || C.blueDark, 1.6, null, Math.round(x * 3 + y), 0.35);
  txt(ctx, label, x + w / 2, by + h / 2 + 0.5, opts.size || 13, opts.color || '#FFFFFF', 'center', '700');

  if (!disabled) return ui.region(id, x, y, w, h, opts.data);
  return null;
}

export function costButton(ctx, ui, id, x, y, w, h, opts = {}) {
  const maxed = !!opts.maxed;
  const currency = opts.currency || 'coin';
  const affordable = opts.affordable !== false;
  const disabled = !!opts.disabled;
  const pressed = !disabled && ui.isPressed(id, x, y);

  let fill = opts.fill || (maxed ? C.grey : (currency === 'gem' ? C.purple : (affordable ? C.equipBlue : '#8A96A6')));
  if (disabled && !maxed) fill = '#9AA6B4';
  if (pressed) fill = mixColor(fill, '#000000', 0.14);
  const by = pressed ? y + 1 : y;

  ctx.fillStyle = fill;
  roundRectPath(ctx, x, by, w, h, 6);
  ctx.fill();
  sketchRoundRect(ctx, x, by, w, h, 6, opts.border || (currency === 'gem' ? C.purpleDark : C.blueDark), 1.6, null, Math.round(x + y), 0.35);

  if (maxed || opts.label) {
    txt(ctx, maxed ? 'MAX' : opts.label, x + w / 2, by + h / 2 + 0.5, opts.size || 13, '#FFFFFF', 'center', '700');
  } else {
    const label = fmt(opts.cost);
    const fs = opts.size || 14;
    const iconR = Math.min(9, h * 0.3);
    const textW = String(label).length * fs * 0.58;
    const totalW = iconR * 2 + 5 + textW;
    const sx = x + (w - totalW) / 2;
    const cy = by + h / 2;
    if (currency === 'gem') iconGem(ctx, sx + iconR, cy, iconR);
    else iconCoin(ctx, sx + iconR, cy, iconR);
    txt(ctx, label, sx + iconR * 2 + 5, cy + 0.5, fs, opts.color || '#FFFFFF', 'left', '700');
  }

  if (!disabled && !maxed) return ui.region(id, x, y, w, h, opts.data);
  return null;
}

export function drawBase(ctx, x, groundY, side, hpRatio, era) {
  const col = side === 'left' ? C.blue : (era === 1 ? '#8F44C8' : C.green);
  ctx.save();
  ctx.translate(x, groundY);
  const w = 48, h = 52;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (era <= 1) {
    poly(ctx, [[-w / 2, 0], [-w / 2, -h * 0.55], [0, -h], [w / 2, -h * 0.55], [w / 2, 0]], col, 2.3, side === 'left' ? 401 : 402, 0.5, true);
    poly(ctx, [[-10, 0], [-10, -20], [0, -28], [10, -20], [10, 0]], col, 1.8, 403, 0.4, true);
  } else {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.3;
    ctx.strokeRect(-w / 2, -h * 0.8, w, h * 0.8);
    for (let i = 0; i < 3; i++) ctx.strokeRect(-w / 2 + i * 17, -h, 13, h * 0.24);
    ctx.fillStyle = '#DCE6F4';
    ctx.fillRect(-8, -20, 16, 20);
    ctx.strokeRect(-8, -20, 16, 20);
  }
  // Flag on pole
  line(ctx, 0, -h, 0, -h - 22, col, 2, 410, 0.2);
  const dir = side === 'left' ? 1 : -1;
  poly(ctx, [[0, -h - 22], [dir * 20, -h - 17], [0, -h - 11]], col, 2, 411, 0.2, true);
  ctx.restore();

  // Base HP bar with border
  const bw = 54;
  ctx.fillStyle = '#E7EDF5';
  ctx.fillRect(x - bw / 2, groundY - 92, bw, 6);
  ctx.fillStyle = side === 'left' ? C.blue : C.red;
  ctx.fillRect(x - bw / 2, groundY - 92, bw * clamp(hpRatio, 0, 1), 6);
  ctx.strokeStyle = C.pencilDark;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - bw / 2, groundY - 92, bw, 6);
}

export function gemUpgradeButton(ctx, ui, id, x, y, w, h, amount, disabled) {
  ctx.fillStyle = disabled ? C.grey : C.purple;
  roundRectPath(ctx, x, y, w, h, 5);
  ctx.fill();
  sketchRoundRect(ctx, x, y, w, h, 5, disabled ? C.pencilDark : C.purpleDark, 1.8, null, Math.round(x + y), 0.4);
  line(ctx, x + 14, y + h - 8, x + 14, y + 9, disabled ? '#DCE3EC' : '#42E04A', 3, 601, 0.2);
  line(ctx, x + 9, y + 14, x + 14, y + 9, disabled ? '#DCE3EC' : '#42E04A', 2.6, 602, 0);
  line(ctx, x + 19, y + 14, x + 14, y + 9, disabled ? '#DCE3EC' : '#42E04A', 2.6, 603, 0);
  iconGem(ctx, x + 37, y + h / 2, 7.5);
  txt(ctx, fmt(amount), x + 47, y + h / 2 + 0.5, 12, '#FFFFFF', 'left', '700');
  if (!disabled) return ui.region(id, x, y, w, h);
  return null;
}
