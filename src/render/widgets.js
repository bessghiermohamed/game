/* Ink & Paper Zine component kit: paper header, labeled bottom navigation,
   ink buttons with hard-offset press state, tinted cost buttons, toggles,
   segmented tabs, progress bars, badges and pips. All widgets register
   semantic hit regions on the UIContext so tests tap by ID, never pixels. */
import { COLORS as C, HEADER_H, NAV_H, W } from '../core/data.js';
import { TYPE } from '../core/theme.js';
import { fmt } from '../core/save.js';
import { clamp } from '../core/math.js';
import {
  mixColor, roundRectPath, chamferPath, line, poly, txt, display, eyebrow,
  fillCircle, inkBox
} from './primitives.js';
import { iconGem, iconCoin, drawGear, drawNavIcon } from './icons.js';

/* Section label + optional trailing rule. */
export function sectionLabel(ctx, text, x, y, opts = {}) {
  eyebrow(ctx, text, x, y, opts.color || C.inkMuted, opts.align || 'left', opts.lineW);
}

/* Screen title in Bangers with a marker underline. */
export function screenTitle(ctx, text, x, y, opts = {}) {
  const size = opts.size || TYPE.heading;
  display(ctx, text, x, y, size, opts.color || C.ink, { align: opts.align || 'left', spacing: 1 });
}

/* Paper panel: surface fill + 2px ink border + optional hard offset shadow.
   opts: { fill, border, lw, r, shadow, shape, dashed, seed, wobble } */
export function panel(ctx, x, y, w, h, opts = {}) {
  const o = typeof opts === 'string' ? { border: opts } : (opts || {});
  inkBox(ctx, x, y, w, h, {
    fill: o.fill === undefined ? C.surface : o.fill,
    border: o.border || C.border,
    lw: o.lw == null ? 2 : o.lw,
    r: o.r == null ? 12 : o.r,
    shadow: o.shadow,
    shape: o.shape,
    dashed: o.dashed,
    seed: o.seed,
    wobble: o.wobble
  });
}

/* Rounded progress bar with ink outline and optional diagonal hatch stripes. */
export function progressBar(ctx, x, y, w, h, ratio, color, bg, opts = {}) {
  const r = Math.min(w / 2, h / 2);
  const track = bg || C.surfaceAlt;
  ctx.fillStyle = track;
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  const rr = clamp(ratio, 0, 1);
  const fillW = rr * w;
  if (fillW > 0.5) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, r);
    ctx.clip();
    ctx.fillStyle = color || C.brand;
    ctx.fillRect(x, y, fillW, h);
    if (opts.hatch) {
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = '#FFFFFF';
      const gap = Math.max(6, h * 1.1);
      for (let sx = x - h; sx < x + fillW + h; sx += gap) {
        ctx.beginPath();
        ctx.moveTo(sx, y + h);
        ctx.lineTo(sx + h * 0.6, y);
        ctx.lineTo(sx + h * 0.6 + gap * 0.42, y);
        ctx.lineTo(sx + gap * 0.42, y + h);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  }
  if (opts.outline !== false) {
    ctx.strokeStyle = opts.outline || C.border;
    ctx.lineWidth = opts.lw || 1.6;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.stroke();
  }
}

/* Paper header: 56px surface strip, ink rule, Bangers title, currency pills, gear. */
export function drawHeader(ctx, ui, title, opts = {}) {
  const showBack = opts.back !== false;
  const y = opts.y || 0;
  const h = opts.h || HEADER_H;
  ui.pushLayer('chrome');

  ctx.fillStyle = C.surface;
  ctx.fillRect(0, y, W, h);
  // Double ink rule: bold 2px + thin hairline below for the zine masthead feel
  ctx.fillStyle = C.border;
  ctx.fillRect(0, y + h - 2, W, 2);

  let tx = 14;
  if (showBack) {
    const bx = 8, by = y + (h - 36) / 2;
    inkBox(ctx, bx, by, 36, 36, { fill: C.surfaceAlt, border: C.border, lw: 2, r: 10, shadow: [2, 2, C.shadow] });
    ctx.strokeStyle = C.ink;
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(bx + 22, by + 10);
    ctx.lineTo(bx + 13, by + 18);
    ctx.lineTo(bx + 22, by + 26);
    ctx.stroke();
    ui.region('nav:back', 0, y, 50, h);
    tx = 54;
  }

  // Tappable currency pills (jump to Shop)
  const gemW = 58, coinW = 64, pillH = 28;
  const gearX = W - 26, gearY = y + h / 2;
  const coinX = gearX - 30 - coinW;
  const gemX = coinX - 6 - gemW;
  const py = y + (h - pillH) / 2;

  // Shrink the display title so it can never collide with the currency pills.
  // display() adds ~1px letter-spacing per character, so include it in the measurement.
  const maxTitleW = gemX - tx - 10;
  let titleSize = 27;
  const titleW = size => {
    ctx.font = size + 'px "Bangers"';
    return ctx.measureText(title).width + title.length * 1;
  };
  while (titleW(titleSize) > maxTitleW && titleSize > 15) titleSize -= 1;
  display(ctx, title, tx, y + h / 2 + 1, titleSize, C.ink, { align: 'left', spacing: 1 });

  const drawPill = (px, pw, kind, val) => {
    inkBox(ctx, px, py, pw, pillH, {
      fill: kind === 'gem' ? C.gemTint : C.goldTint,
      border: C.border, lw: 2, r: 14, shadow: [2, 2, C.shadow]
    });
    if (kind === 'gem') iconGem(ctx, px + 14, py + pillH / 2, 8);
    else iconCoin(ctx, px + 14, py + pillH / 2, 8);
    txt(ctx, fmt(val), px + 25, py + pillH / 2 + 0.5, 12, kind === 'gem' ? C.gemInk : C.goldInk, 'left', '700');
  };
  drawPill(gemX, gemW, 'gem', opts.gems != null ? opts.gems : 0);
  drawPill(coinX, coinW, 'coin', opts.coins != null ? opts.coins : 0);
  ui.region('hud:gems', gemX, py - 2, gemW, pillH + 4);
  ui.region('hud:coins', coinX, py - 2, coinW, pillH + 4);

  // Gear button
  inkBox(ctx, gearX - 17, gearY - 17, 34, 34, { fill: C.surfaceAlt, border: C.border, lw: 2, r: 10, shadow: [2, 2, C.shadow] });
  drawGear(ctx, gearX, gearY, 10, C.ink);
  ui.region('nav:settings', gearX - 22, y, 44, h);
  ui.popLayer();
}

/* Centered 4-segment strip (Day Paper / Ink Night, sub-tabs, etc.). */
export function segmented(ctx, ui, id, x, y, w, h, items, activeIdx, opts = {}) {
  const n = items.length;
  const gap = 4;
  const sw = (w - gap * (n - 1)) / n;
  for (let i = 0; i < n; i++) {
    const sx = x + i * (sw + gap);
    const active = i === activeIdx;
    const pressed = ui.isPressed(id, sx, y) && ui.pressedRegion && ui.pressedRegion.data === (opts.data ? opts.data[i] : i);
    const fill = active ? (opts.activeFill || C.brand) : C.surface;
    inkBox(ctx, sx, y + (pressed ? 1 : 0), sw, h, {
      fill, border: C.border, lw: active ? 2.2 : 1.8, r: opts.r == null ? 10 : opts.r,
      shadow: active ? [2, 2, C.shadow] : null
    });
    txt(ctx, items[i], sx + sw / 2, y + h / 2 + 0.5, opts.size || 12, active ? (opts.activeColor || C.onBrand) : C.inkSoft, 'center', '700');
    if (opts.data) ui.region(id, sx, y, sw, h, opts.data[i]);
  }
}

/* Small pill badge with count or dot. */
export function badge(ctx, x, y, text, opts = {}) {
  const fs = opts.size || 10;
  const padX = opts.padX == null ? 5 : opts.padX;
  ctx.font = '700 ' + fs + 'px "Space Grotesk", "Segoe UI", sans-serif';
  const tw = ctx.measureText(String(text)).width;
  const w = Math.max(opts.minW || 16, tw + padX * 2);
  const h = opts.h || 16;
  const bx = opts.align === 'center' ? x - w / 2 : (opts.align === 'right' ? x - w : x);
  ctx.fillStyle = opts.bg || C.vermilion;
  roundRectPath(ctx, bx, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = opts.border || C.border;
  ctx.lineWidth = 1.6;
  ctx.stroke();
  txt(ctx, String(text), bx + w / 2, y + 0.5, fs, opts.color || C.onVermilion, 'center', '700');
  return w;
}

/* Pill-shaped ink button.
   opts: { fill, color, border, size, shadow, disabled, active, r, icon, shape } */
export function inkButton(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const disabled = !!opts.disabled;
  const pressed = !disabled && ui.isPressed(id, x, y);
  const fill = disabled ? C.surfaceAlt : (opts.fill || C.brand);
  const color = disabled ? C.inkMuted : (opts.color || C.onBrand);
  const border = opts.border || C.border;
  const r = opts.r == null ? 12 : opts.r;
  const shape = opts.shape || 'round';
  const sh = opts.shadow === false ? null : (opts.shadow || [0, 3, C.shadow]);
  const by = pressed ? y + 2 : y;
  const bh = pressed ? h - 2 : h;
  if (sh && !pressed) {
    ctx.fillStyle = sh[2] || C.shadow;
    if (shape === 'chamfer') chamferPath(ctx, x + sh[0], y + sh[1], w, h, r);
    else roundRectPath(ctx, x + sh[0], y + sh[1], w, h, r);
    ctx.fill();
  }
  let fillC = fill;
  if (pressed) fillC = mixColor(fill, C.ink, 0.12);
  inkBox(ctx, x, by, w, bh, { fill: fillC, border, lw: opts.lw || 2, r, shape, shadow: null });
  const fs = opts.size || TYPE.button;
  if (opts.icon) {
    ctx.font = '700 ' + fs + 'px "Space Grotesk", "Segoe UI", sans-serif';
    const tw = ctx.measureText(String(label)).width;
    const total = 18 + 5 + tw;
    const sx = x + (w - total) / 2;
    opts.icon(ctx, sx + 8, by + bh / 2, 14, color);
    txt(ctx, label, sx + 23, by + bh / 2 + 0.5, fs, color, 'left', '700');
  } else {
    txt(ctx, label, x + w / 2, by + bh / 2 + 0.5, fs, color, 'center', '700');
  }
  if (!disabled) return ui.region(id, x, y, w, h, opts.data);
  return null;
}

/* Back-compat alias used by screens. */
export function blueButton(ctx, ui, id, x, y, w, h, label, opts = {}) {
  return inkButton(ctx, ui, id, x, y, w, h, label, opts);
}

/* Currency cost button with tinted, AA-readable states:
   - affordable: tinted paper with ink text + colored border (never gray-on-gray)
   - unaffordable: vermilion tint + vermilion ink
   - maxed/disabled: surfaceAlt + inkMuted
   opts: { currency:'coin'|'gem', cost, affordable, maxed, disabled, label, size, data, fill, border, color } */
export function costButton(ctx, ui, id, x, y, w, h, opts = {}) {
  const maxed = !!opts.maxed;
  const currency = opts.currency || 'coin';
  const affordable = opts.affordable !== false;
  const disabled = !!opts.disabled || maxed;
  const pressed = !disabled && ui.isPressed(id, x, y);
  const r = opts.r == null ? 10 : opts.r;

  let fill, color, border;
  if (opts.fill) {
    fill = disabled ? C.surfaceAlt : opts.fill;
    color = opts.color || C.onBrand;
    border = opts.border || C.border;
  } else if (maxed || (disabled && !opts.label)) {
    fill = C.surfaceAlt; color = C.inkMuted; border = C.line;
  } else if (opts.label) {
    fill = opts.disabled ? C.surfaceAlt : (currency === 'gem' ? C.gemTint : C.brandTint);
    color = opts.disabled ? C.inkMuted : (currency === 'gem' ? C.gemInk : C.brandInk);
    border = opts.disabled ? C.line : (currency === 'gem' ? C.gem : C.brand);
  } else if (currency === 'gem') {
    fill = affordable ? C.gemTint : C.vermilionTint;
    color = affordable ? C.gemInk : C.vermilionInk;
    border = affordable ? C.gem : C.vermilion;
  } else {
    fill = affordable ? C.goldTint : C.vermilionTint;
    color = affordable ? C.goldInk : C.vermilionInk;
    border = affordable ? C.goldDark : C.vermilion;
  }

  const sh = opts.shadow === false ? null : [0, 2.5, C.shadow];
  const by = pressed ? y + 1.5 : y;
  const bh = pressed ? h - 1.5 : h;
  if (sh && !pressed) {
    ctx.fillStyle = C.shadow;
    roundRectPath(ctx, x, y + sh[1], w, h, r);
    ctx.fill();
  }
  inkBox(ctx, x, by, w, bh, { fill: pressed ? mixColor(fill, C.ink, 0.08) : fill, border, lw: 2, r, shadow: null });

  if (maxed || opts.label) {
    txt(ctx, maxed ? 'MAX' : opts.label, x + w / 2, by + bh / 2 + 0.5, opts.size || 12, color, 'center', '700');
  } else {
    const label = fmt(opts.cost);
    const fs = opts.size || 13;
    const iconR = Math.min(8.5, h * 0.3);
    ctx.font = '700 ' + fs + 'px "Space Grotesk", "Segoe UI", sans-serif';
    const textW = ctx.measureText(String(label)).width;
    const totalW = iconR * 2 + 5 + textW;
    const sx = x + (w - totalW) / 2;
    const cy = by + bh / 2;
    if (currency === 'gem') iconGem(ctx, sx + iconR, cy, iconR);
    else iconCoin(ctx, sx + iconR, cy, iconR);
    txt(ctx, label, sx + iconR * 2 + 5, cy + 0.5, fs, color, 'left', '700');
  }
  if (!disabled) return ui.region(id, x, y, w, h, opts.data);
  return null;
}

/* Toggle switch (44x24 track, 18px knob). */
export function toggleSwitch(ctx, ui, id, x, y, on, opts = {}) {
  const w = opts.w || 44, h = opts.h || 24;
  const pressed = ui.isPressed(id, x, y);
  const fill = on ? (opts.onColor || C.brand) : C.surfaceAlt;
  inkBox(ctx, x, y + (pressed ? 1 : 0), w, h, { fill, border: C.border, lw: 2, r: h / 2, shadow: [0, 2, C.shadow] });
  const kx = on ? x + w - h / 2 : x + h / 2;
  const ky = y + h / 2 + (pressed ? 1 : 0);
  fillCircle(ctx, kx, ky, h / 2 - 4, on ? C.onBrand : C.inkMuted);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(kx, ky, h / 2 - 4, 0, Math.PI * 2);
  ctx.stroke();
  return ui.region(id, x, y, w, h, opts.data);
}

/* Level pips (filled/empty) — used for base upgrade levels and card levels. */
export function pips(ctx, x, y, total, filled, opts = {}) {
  const gap = opts.gap || 3;
  const s = opts.size || 4;
  for (let i = 0; i < total; i++) {
    ctx.fillStyle = i < filled ? (opts.color || C.brand) : (opts.bg || C.surfaceAlt);
    roundRectPath(ctx, x + i * (s + gap), y, s, opts.h || s, s / 2);
    ctx.fill();
  }
}

/* Circular icon button (44px min target). */
export function circleButton(ctx, ui, id, cx, cy, r, iconFn, opts = {}) {
  const pressed = ui.isPressed(id, cx - r, cy - r);
  const by = cy + (pressed ? 1 : 0);
  fillCircle(ctx, cx, cy + 2.5, r, C.shadow);
  fillCircle(ctx, cx, by, r, opts.fill || C.surface);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, by, r, 0, Math.PI * 2);
  ctx.stroke();
  if (iconFn) iconFn(ctx, cx, by, r * 1.15, opts.color || C.ink);
  if (!opts.disabled) return ui.region(id, cx - r, cy - r, r * 2, r * 2, opts.data);
  return null;
}

const NAV_TABS = [
  { id: 'mobs', label: 'Units' },
  { id: 'cards', label: 'Cards' },
  { id: 'battle', label: 'Battle' },
  { id: 'evolution', label: 'Evolve' },
  { id: 'shop', label: 'Shop' }
];

/* Labeled 5-tab bottom bar: 64px, paper surface, ink rule on top.
   Active tab = ink icon + Bangers label + cobalt underline; center Battle is a raised sticker. */
export function drawBottomNav(ctx, ui, active, notif, H, opts = {}) {
  const y = H - NAV_H;
  const step = W / NAV_TABS.length;
  ui.pushLayer('chrome');

  // Paper bar
  ctx.fillStyle = C.surface;
  ctx.fillRect(0, y, W, NAV_H);
  ctx.fillStyle = C.border;
  ctx.fillRect(0, y, W, 2);

  // Regular tabs first (center slot left empty; the raised sticker draws last)
  for (let i = 0; i < NAV_TABS.length; i++) {
    const tab = NAV_TABS[i];
    const id = tab.id;
    if (id === 'battle') continue;
    const cx = step * (i + 0.5);
    const isActive = id === active;
    const pressed = ui.isPressed('nav:' + id, i * step, y);
    const iconY = y + (pressed ? 20 : 19);
    const labelY = y + 50;

    if (isActive) {
      // Notebook "divider tab" indicator: thick marker underline
      ctx.fillStyle = C.brand;
      roundRectPath(ctx, cx - 20, y + 4, 40, 4, 2);
      ctx.fill();
    }
    drawNavIcon(ctx, id, cx, iconY, 22, isActive ? C.brand : C.inkSoft);
    txt(ctx, tab.label, cx, labelY, isActive ? 11.5 : 11, isActive ? C.ink : C.inkSoft, 'center', isActive ? '700' : '600');

    // Numeric claim badge (never a mystery dot)
    const n = notif && notif[id];
    if (n) {
      const bx = cx + 13, by = y + 14;
      if (typeof n === 'number' && n > 1) badge(ctx, bx - 8, by, n > 9 ? '9+' : String(n), { bg: C.vermilion, color: C.onVermilion, size: 9, h: 15, minW: 15, padX: 4 });
      else badge(ctx, bx, by, '', { bg: C.vermilion, color: C.onVermilion, size: 9, h: 12, minW: 12, padX: 0 });
    }
    ui.region('nav:' + id, i * step, y, step, NAV_H);
  }

  // Raised center Battle button: a 40px disc that lives ENTIRELY inside the
  // 64px bar (no protrusion into the content area, so it never covers rows).
  {
    const ci = 2;
    const cx = step * (ci + 0.5);
    const isActive = active === 'battle';
    const pressed = ui.isPressed('nav:battle', ci * step, y);
    const r = 19;
    const cy = y + 25 + (pressed ? 1 : 0);
    fillCircle(ctx, cx, cy + 3, r, C.shadow);
    fillCircle(ctx, cx, cy, r, isActive ? C.vermilion : C.brand);
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
    drawNavIcon(ctx, 'battle', cx, cy, 19, C.onBrand);
    display(ctx, 'Battle', cx, y + 57, 14, isActive ? C.vermilionInk : C.ink, { align: 'center', spacing: 0.6 });
    const n = notif && notif.battle;
    if (n) badge(ctx, cx + 14, cy - 13, '', { bg: C.vermilion, color: C.onVermilion, size: 9, h: 12, minW: 12, padX: 0 });
    ui.region('nav:battle', ci * step, y, step, NAV_H);
  }
  ui.popLayer();
}

/* Era banner / paper bookmark tag used by headers of sections. */
export function tag(ctx, x, y, text, opts = {}) {
  const fs = opts.size || 10;
  ctx.font = '700 ' + fs + 'px "Space Grotesk", "Segoe UI", sans-serif';
  const tw = ctx.measureText(String(text)).width;
  const w = tw + 14, h = fs + 8;
  const tx = opts.align === 'right' ? x - w : x;
  inkBox(ctx, tx, y, w, h, { fill: opts.fill || C.surfaceAlt, border: opts.border || C.border, lw: 1.6, r: 6 });
  txt(ctx, String(text), tx + w / 2, y + h / 2 + 0.5, fs, opts.color || C.ink, 'center', '700');
  return w;
}

/* Kept for compatibility: in-battle base building drawing. */
export function drawBase(ctx, x, groundY, side, hpRatio, era) {
  const col = side === 'left' ? C.brand : (era === 1 ? '#8F44C8' : C.green);
  ctx.save();
  ctx.translate(x, groundY);
  const w = 48, h = 52;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (era <= 1) {
    poly(ctx, [[-w / 2, 0], [-w / 2, -h * 0.55], [0, -h], [w / 2, -h * 0.55], [w / 2, 0]], col, 2.4, side === 'left' ? 401 : 402, 0.4, true);
    poly(ctx, [[-10, 0], [-10, -20], [0, -28], [10, -20], [10, 0]], col, 1.8, 403, 0.3, true);
  } else {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.strokeRect(-w / 2, -h * 0.8, w, h * 0.8);
    for (let i = 0; i < 3; i++) ctx.strokeRect(-w / 2 + i * 17, -h, 13, h * 0.24);
    ctx.fillStyle = C.surfaceAlt;
    ctx.fillRect(-8, -20, 16, 20);
    ctx.strokeRect(-8, -20, 16, 20);
  }
  line(ctx, 0, -h, 0, -h - 22, col, 2.2, 410, 0.2);
  const dir = side === 'left' ? 1 : -1;
  poly(ctx, [[0, -h - 22], [dir * 20, -h - 17], [0, -h - 11]], col, 2.2, 411, 0.15, true);
  ctx.restore();

  // Base HP bar with ink border
  const bw = 54;
  ctx.fillStyle = C.hpTrack;
  roundRectPath(ctx, x - bw / 2, groundY - 94, bw, 7, 3.5);
  ctx.fill();
  ctx.fillStyle = side === 'left' ? C.brand : C.vermilion;
  const fw = Math.max(0, bw * clamp(hpRatio, 0, 1));
  if (fw > 0.5) {
    roundRectPath(ctx, x - bw / 2, groundY - 94, fw, 7, 3.5);
    ctx.fill();
  }
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 1.4;
  roundRectPath(ctx, x - bw / 2, groundY - 94, bw, 7, 3.5);
  ctx.stroke();
}

/* Gem-cost button with gem icon (back-compat signature). */
export function gemUpgradeButton(ctx, ui, id, x, y, w, h, amount, disabled) {
  return costButton(ctx, ui, id, x, y, w, h, {
    currency: 'gem', cost: amount, affordable: !disabled, disabled: !!disabled
  });
}
