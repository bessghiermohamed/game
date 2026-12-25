/* Ink & Paper Zine primitives: hand-inked shapes, hard offset sticker shadows,
   chamfered cuts, marker strokes, display/UI typography helpers and cached color mixing. */
import { COLORS as C } from '../core/data.js';
import { FONT_UI, FONT_DISPLAY, TYPE } from '../core/theme.js';
import { clamp } from '../core/math.js';

export function hash(n) {
  let x = Math.imul(Math.floor(n * 100) ^ 0x9E3779B9, 0x85EBCA6B);
  x ^= x >>> 13;
  x = Math.imul(x, 0xC2B2AE35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function jit(seed, i, amp) {
  if (!amp) return 0;
  return (hash(seed * 13.37 + i * 91.7) - 0.5) * amp;
}

export function line(ctx, x1, y1, x2, y2, color, width, seed, wobble) {
  const s = seed || 1;
  const amp = wobble == null ? 0.6 : wobble;
  ctx.strokeStyle = color || C.ink;
  ctx.lineWidth = width || 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (amp <= 0) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  } else {
    ctx.moveTo(x1 + jit(s, 1, amp * 0.4), y1 + jit(s, 2, amp * 0.4));
    const mx = (x1 + x2) * 0.5 + jit(s, 3, amp * 1.4);
    const my = (y1 + y2) * 0.5 + jit(s, 4, amp * 1.4);
    ctx.quadraticCurveTo(mx, my, x2 + jit(s, 5, amp * 0.4), y2 + jit(s, 6, amp * 0.4));
  }
  ctx.stroke();
}

/* Plain straight segment — cheap, stable, ideal for limbs and weapons. */
export function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

export function poly(ctx, pts, color, width, seed, wobble, close) {
  if (!pts || pts.length < 2) return;
  const s = seed || 1, amp = wobble == null ? 0.7 : wobble;
  ctx.strokeStyle = color || C.brand;
  ctx.lineWidth = width || 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = pts[i][0] + jit(s, i * 2 + 10, amp);
    const py = pts[i][1] + jit(s, i * 2 + 11, amp);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  if (close) ctx.closePath();
  ctx.stroke();
}

export function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r == null ? 8 : r, w * 0.5, h * 0.5));
  ctx.beginPath();
  if (r === 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

/* Chamfered "ticket" cut: top-left and bottom-right corners sliced at 45deg. */
export function chamferPath(ctx, x, y, w, h, c) {
  const k = Math.max(0, Math.min(c == null ? 8 : c, w * 0.45, h * 0.45));
  ctx.beginPath();
  ctx.moveTo(x + k, y);
  ctx.lineTo(x + w, y);
  ctx.lineTo(x + w, y + h - k);
  ctx.lineTo(x + w - k, y + h);
  ctx.lineTo(x, y + h);
  ctx.lineTo(x, y + k);
  ctx.closePath();
}

export function sketchRoundRect(ctx, x, y, w, h, r, color, width, fill, seed, wobble) {
  const s = seed || Math.abs(Math.round(x * 7 + y * 13)) || 1;
  const col = color || C.brand;
  const lw = width || 2.2;
  if (fill) {
    ctx.fillStyle = fill;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
  }
  const amp = wobble == null ? 0.7 : wobble;
  line(ctx, x + r, y, x + w - r, y, col, lw, s + 1, amp);
  line(ctx, x + w, y + r, x + w, y + h - r, col, lw, s + 2, amp);
  line(ctx, x + w - r, y + h, x + r, y + h, col, lw, s + 3, amp);
  line(ctx, x, y + h - r, x, y + r, col, lw, s + 4, amp);

  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  const corners = [
    [x + w - r, y + r, -Math.PI / 2, 0],
    [x + w - r, y + h - r, 0, Math.PI / 2],
    [x + r, y + h - r, Math.PI / 2, Math.PI],
    [x + r, y + r, Math.PI, Math.PI * 1.5]
  ];
  for (let i = 0; i < 4; i++) {
    const c = corners[i];
    ctx.beginPath();
    ctx.arc(c[0], c[1], r, c[2], c[3]);
    ctx.stroke();
  }
}

/* Hard offset "sticker" shadow (risograph misregistration — zero blur). */
export function stickerShadow(ctx, x, y, w, h, r, dx, dy, color, shape) {
  const offX = dx == null ? 3 : dx, offY = dy == null ? 3 : dy;
  ctx.fillStyle = color || C.shadow;
  if (shape === 'chamfer') chamferPath(ctx, x + offX, y + offY, w, h, r);
  else roundRectPath(ctx, x + offX, y + offY, w, h, r);
  ctx.fill();
}

/* Inked box with optional hard offset shadow and chamfered corners.
   opts: { fill, border, lw, r, shadow:[dx,dy,color], shape:'round'|'chamfer', seed, wobble, dashed } */
export function inkBox(ctx, x, y, w, h, opts = {}) {
  const shape = opts.shape || 'round';
  const r = opts.r == null ? 10 : opts.r;
  const lw = opts.lw == null ? 2 : opts.lw;
  const sh = opts.shadow;
  if (sh) {
    ctx.fillStyle = sh[2] || C.shadow;
    if (shape === 'chamfer') chamferPath(ctx, x + sh[0], y + sh[1], w, h, r);
    else roundRectPath(ctx, x + sh[0], y + sh[1], w, h, r);
    ctx.fill();
  }
  if (opts.fill) {
    ctx.fillStyle = opts.fill;
    if (shape === 'chamfer') chamferPath(ctx, x, y, w, h, r);
    else roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
  }
  if (opts.border !== 'none') {
    ctx.save();
    ctx.strokeStyle = opts.border || C.border;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    if (opts.dashed) ctx.setLineDash(opts.dashed);
    if (shape === 'chamfer') {
      chamferPath(ctx, x, y, w, h, r);
    } else if (opts.wobble) {
      ctx.restore();
      sketchRoundRect(ctx, x, y, w, h, r, opts.border || C.border, lw, null, opts.seed, opts.wobble);
      return;
    } else {
      roundRectPath(ctx, x, y, w, h, r);
    }
    ctx.stroke();
    ctx.restore();
  }
}

export function brackets(ctx, x, y, w, h, color, alpha, thickness) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  const col = color || C.brand;
  const L = Math.min(16, w * 0.22, h * 0.3);
  const sw = thickness || 2.4;
  line(ctx, x, y + L, x, y, col, sw, 1, 0.4);
  line(ctx, x, y, x + L, y, col, sw, 2, 0.4);
  line(ctx, x + w - L, y, x + w, y, col, sw, 3, 0.4);
  line(ctx, x + w, y, x + w, y + L, col, sw, 4, 0.4);
  line(ctx, x, y + h - L, x, y + h, col, sw, 5, 0.4);
  line(ctx, x, y + h, x + L, y + h, col, sw, 6, 0.4);
  line(ctx, x + w - L, y + h, x + w, y + h, col, sw, 7, 0.4);
  line(ctx, x + w, y + h - L, x + w, y + h, col, sw, 8, 0.4);
  ctx.restore();
}

export function circle(ctx, x, y, r, color, width, fill, seed, wobble) {
  const s = seed || 1, wob = wobble == null ? 0.25 : wobble;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = color || C.ink;
  ctx.lineWidth = width || 2;
  ctx.beginPath();
  ctx.arc(x + jit(s, 2, wob), y + jit(s, 3, wob), Math.max(0.5, r + jit(s, 4, wob)), 0, Math.PI * 2);
  ctx.stroke();
}

export function fillCircle(ctx, x, y, r, color, alpha) {
  ctx.save();
  if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function ring(ctx, x, y, r, color, width, alpha) {
  ctx.save();
  if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width || 2;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/* UI text (Space Grotesk). `spacing` optional letter-spacing in px (for tracked eyebrows). */
export function txt(ctx, s, x, y, size, color, align, weight, font, spacing) {
  ctx.font = (weight || '600') + ' ' + (Math.round((size || 14) * 10) / 10) + 'px ' + (font || FONT_UI);
  ctx.fillStyle = color || C.ink;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  if (spacing) {
    try { ctx.letterSpacing = spacing + 'px'; } catch (e) { /* older engines */ }
  }
  ctx.fillText(String(s), x, y);
  if (spacing) {
    try { ctx.letterSpacing = '0px'; } catch (e) { /* noop */ }
  }
}

/* Display text (Bangers). opts: { color, align, size, outline, outlineW, spacing, alpha, strokeOnly } */
export function display(ctx, s, x, y, size, color, opts = {}) {
  const px = Math.round((size || 26) * 10) / 10;
  ctx.save();
  if (opts.alpha != null) ctx.globalAlpha *= opts.alpha;
  ctx.font = px + 'px ' + FONT_DISPLAY;
  ctx.textAlign = opts.align || 'center';
  ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = (opts.spacing == null ? 0.8 : opts.spacing) + 'px'; } catch (e) { /* noop */ }
  if (opts.outline) {
    ctx.lineJoin = 'round';
    ctx.lineWidth = opts.outlineW || 4;
    ctx.strokeStyle = opts.outline;
    ctx.strokeText(String(s), x, y);
  }
  if (!opts.strokeOnly) {
    ctx.fillStyle = color || C.ink;
    ctx.fillText(String(s), x, y);
  }
  ctx.restore();
}

/* Tracked uppercase section label: "── EYEBROW ─────────" */
export function eyebrow(ctx, s, x, y, color, align, lineW) {
  const col = color || C.inkMuted;
  ctx.font = '700 ' + TYPE.eyebrow + 'px ' + FONT_UI;
  ctx.fillStyle = col;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  try { ctx.letterSpacing = '1.4px'; } catch (e) { /* noop */ }
  ctx.fillText(String(s).toUpperCase(), x, y);
  try { ctx.letterSpacing = '0px'; } catch (e) { /* noop */ }
  if (lineW) {
    const tw = ctx.measureText(String(s).toUpperCase()).width + 8;
    const y2 = Math.round(y);
    if ((align || 'left') === 'left') {
      ctx.fillStyle = C.line;
      ctx.fillRect(x + tw + 4, y2, Math.max(0, lineW - tw - 4), 1.5);
    }
  }
}

/* Marker highlighter stroke behind text (low-opacity color bar). */
export function marker(ctx, x, y, w, h, color, alpha, seed) {
  ctx.save();
  ctx.globalAlpha *= alpha == null ? 0.9 : alpha;
  ctx.fillStyle = color || C.gold;
  const s = seed || 1;
  ctx.beginPath();
  ctx.moveTo(x + jit(s, 1, 1.5), y + h * 0.25);
  ctx.lineTo(x + w + jit(s, 2, 1.5), y + jit(s, 3, 1.5));
  ctx.lineTo(x + w - 2 + jit(s, 4, 1.5), y + h + jit(s, 5, 1.2));
  ctx.lineTo(x + 2 + jit(s, 6, 1.5), y + h - 1);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/* Rough hand-inked underline stroke. */
export function underline(ctx, x1, x2, y, color, width, seed) {
  line(ctx, x1, y, x2, y + 0.5, color || C.brand, width || 3, seed || 7, 1.4);
}

/* Small rotated sticker label ("NEW", "FREE", stage number). */
export function sticker(ctx, s, cx, cy, opts = {}) {
  const fs = opts.size || 9.5;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(opts.rot == null ? -0.08 : opts.rot);
  ctx.font = '700 ' + fs + 'px ' + FONT_UI;
  try { ctx.letterSpacing = '0.6px'; } catch (e) { /* noop */ }
  const tw = ctx.measureText(String(s)).width;
  const w = tw + (opts.padX == null ? 12 : opts.padX * 2);
  const h = fs + (opts.padY == null ? 8 : opts.padY * 2);
  ctx.fillStyle = opts.bg || C.vermilion;
  roundRectPath(ctx, -w / 2, -h / 2, w, h, h / 2);
  ctx.fill();
  if (opts.border !== 'none') {
    ctx.strokeStyle = opts.border || C.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }
  ctx.fillStyle = opts.color || C.onVermilion;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(s), 0, 0.5);
  ctx.restore();
  return w;
}

/* Color helpers with caching (no repeated hex parsing in hot loops). */
const rgbCache = new Map();
function parseHex(hex) {
  let v = rgbCache.get(hex);
  if (v) return v;
  const clean = String(hex).replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  const n = parseInt(full || '000000', 16);
  v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  rgbCache.set(hex, v);
  return v;
}

export function mixColor(a, b, t) {
  const k = Math.round(clamp(t, 0, 1) * 20);
  if (k <= 0) return a;
  if (k >= 20) return b;
  const ca = parseHex(a), cb = parseHex(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * (k / 20));
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * (k / 20));
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * (k / 20));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

/* Perceived luminance (0..1) to choose ink vs paper text on arbitrary fills. */
export function isLightColor(hex) {
  const c = parseHex(hex);
  return (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255 > 0.62;
}
