/* Notebook paper + seamless parallax pencil scenery per era + world-locked ground details. */
import { COLORS as C, W } from '../core/data.js';
import { getThemeMode } from '../core/theme.js';
import { line, poly, circle, roundRectPath } from './primitives.js';
import { hash } from './primitives.js';

const TILE_W = 720;
const TILE_H = 300;
const cache = new Map();

let currentScale = 1;
export function setRenderScale(scale) {
  const v = Math.max(1, Math.min(2.5, scale || 1));
  if (Math.abs(v - currentScale) > 0.01) {
    currentScale = v;
    cache.clear();
  }
}

function makeSurface(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * currentScale);
  cv.height = Math.round(h * currentScale);
  const c = cv.getContext('2d');
  c.scale(currentScale, currentScale);
  return { cv, c };
}

export function getPaper(w, h) {
  const key = 'paper:' + getThemeMode() + ':' + w + 'x' + h + ':' + currentScale;
  let cv = cache.get(key);
  if (cv) return cv;
  const s = makeSurface(w, h);
  const cw = s.cv.width, ch = s.cv.height;
  // Rasterize in exact device pixels so grid lines stay sharp at any DPR and never alias.
  s.c.setTransform(1, 0, 0, 1, 0, 0);
  s.c.fillStyle = C.paper;
  s.c.fillRect(0, 0, cw, ch);
  const minor = Math.max(6, Math.round(9 * currentScale));
  const major = minor * 5;
  s.c.fillStyle = C.grid;
  for (let x = 0; x < cw; x += minor) s.c.fillRect(x, 0, 1, ch);
  for (let y = 0; y < ch; y += minor) s.c.fillRect(0, y, cw, 1);
  s.c.fillStyle = C.gridMajor || '#D9CEB8';
  for (let x = 0; x < cw; x += major) s.c.fillRect(x, 0, 2, ch);
  for (let y = 0; y < ch; y += major) s.c.fillRect(0, y, cw, 2);
  cv = s.cv;
  cache.set(key, cv);
  return cv;
}

/* Draw fn at x and wrapped offsets so tiles never show a seam. */
function wrapped(ctx, x, fn) {
  fn(x);
  fn(x - TILE_W);
  fn(x + TILE_W);
}

function drawFarTile(ctx, era) {
  const p = C.sceneryLight || '#CBD2DD', p2 = C.sceneryFar || '#B4BCC9', p3 = C.sceneryMid || '#9FA9B8';
  const base = TILE_H - 12;

  if (era === 0) {
    // Rolling volcanic mountain ridge (seamless periodic silhouette)
    ctx.strokeStyle = p; ctx.fillStyle = p; ctx.globalAlpha = 0.32; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, TILE_H);
    for (let x = 0; x <= TILE_W; x += 10) {
      const t = (x / TILE_W) * Math.PI * 2;
      const y = base - 48 - Math.sin(t * 3 + 0.6) * 22 - Math.sin(t * 7 + 1.2) * 12 - Math.sin(t * 13) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(TILE_W, TILE_H);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.globalAlpha = 1;

    // Two volcanoes with smoke puffs
    for (const vx of [150, 520]) {
      wrapped(ctx, vx, x => {
        poly(ctx, [[x - 58, base], [x - 10, base - 112], [x + 12, base - 112], [x + 62, base]], p2, 1.8, 11, 1, true);
        poly(ctx, [[x - 9, base - 112], [x, base - 120], [x + 10, base - 112]], p2, 1.4, 12, 0.8);
        for (let i = 0; i < 4; i++) {
          circle(ctx, x + Math.sin(i * 1.7) * 10 + i * 5, base - 140 - i * 22, 7 + i * 2.5, p3, 1.2, null, 20 + i, 0.3);
        }
      });
    }
    for (const rx of [60, 310, 410, 660]) {
      wrapped(ctx, rx, x => poly(ctx, [[x - 22, base], [x - 8, base - 22], [x + 14, base - 17], [x + 24, base]], p, 1.3, 30 + x, 0.7, true));
    }
  } else if (era === 1) {
    // Jungle trunks, giant leaves, hanging vines
    for (let i = 0; i < 9; i++) {
      const tx = 25 + i * 82;
      const h = 120 + (i % 3) * 36;
      wrapped(ctx, tx, x => {
        line(ctx, x, base, x + 4, base - h, p2, 3, 40 + i, 0.8);
        for (const dir of [-1, 1]) {
          poly(ctx, [[x + 3, base - h * 0.72], [x + dir * 30, base - h * 0.95], [x + dir * 8, base - h * 0.66]], p, 1.3, 50 + i + dir, 0.6, true);
          poly(ctx, [[x + 3, base - h * 0.5], [x + dir * 24, base - h * 0.6], [x + 3, base - h * 0.44]], p, 1.2, 60 + i + dir, 0.6, true);
        }
        // vine loop
        ctx.strokeStyle = p3; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(x + 26, base - h * 0.55, 12, 0, Math.PI * 1.6); ctx.stroke();
      });
    }
  } else if (era === 2) {
    // Castle curtain walls, crenellations and towers
    ctx.strokeStyle = p; ctx.lineWidth = 1.6; ctx.fillStyle = 'rgba(196,210,227,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, TILE_H);
    for (let x = 0; x < TILE_W; x += 18) {
      const merlon = (Math.floor(x / 18) % 2 === 0);
      const top = base - 62 + (merlon ? 0 : 10);
      ctx.lineTo(x, top); ctx.lineTo(x + 18, top);
    }
    ctx.lineTo(TILE_W, TILE_H); ctx.closePath();
    ctx.fill(); ctx.stroke();

    for (const tx of [80, 260, 470, 650]) {
      wrapped(ctx, tx, x => {
        ctx.fillStyle = C.paper; ctx.strokeStyle = p2; ctx.lineWidth = 1.6;
        ctx.fillRect(x - 22, base - 135, 44, 135);
        ctx.strokeRect(x - 22, base - 135, 44, 135);
        poly(ctx, [[x - 27, base - 135], [x, base - 172], [x + 27, base - 135]], p2, 1.6, 70 + x, 0.6, true);
        ctx.fillStyle = p3;
        ctx.fillRect(x - 5, base - 108, 10, 20);
        ctx.fillRect(x - 5, base - 68, 10, 20);
      });
    }
  } else if (era === 3) {
    // Modern skyline with window grids + crane
    const heights = [95, 145, 110, 170, 125, 155, 105, 138, 90];
    heights.forEach((bh, i) => {
      const bx = 8 + i * 80;
      wrapped(ctx, bx, x => {
        ctx.fillStyle = p; ctx.globalAlpha = 0.22;
        ctx.strokeStyle = p; ctx.lineWidth = 1.5;
        ctx.fillRect(x, base - bh, 52, bh);
        ctx.globalAlpha = 1;
        ctx.strokeRect(x, base - bh, 52, bh);
        ctx.strokeStyle = p3; ctx.lineWidth = 1.1;
        for (let r = 0; r < Math.floor(bh / 22) - 1; r++) {
          for (let c = 0; c < 3; c++) ctx.strokeRect(x + 8 + c * 15, base - bh + 9 + r * 20, 8, 9);
        }
      });
    });
    wrapped(ctx, 600, x => {
      line(ctx, x, base, x, base - 205, p2, 2, 82, 0.5);
      line(ctx, x - 50, base - 200, x + 85, base - 200, p2, 2, 83, 0.5);
      line(ctx, x + 65, base - 200, x + 65, base - 140, p, 1.2, 84, 0);
    });
  } else {
    // AI era: sleek neon spires, floating rings and drones
    for (let i = 0; i < 8; i++) {
      const sx = 20 + i * 90, sh = 110 + (i % 3) * 42;
      wrapped(ctx, sx, x => {
        poly(ctx, [[x, base], [x + 12, base - sh], [x + 44, base - sh], [x + 56, base]], p2, 1.5, 90 + i, 0.5, true);
        line(ctx, x + 14, base - sh + 18, x + 42, base - sh + 18, '#8EAEE8', 1.3, 100 + i, 0);
        line(ctx, x + 11, base - sh + 40, x + 45, base - sh + 40, '#8EAEE8', 1.3, 110 + i, 0);
      });
    }
    for (const fx of [160, 540]) {
      wrapped(ctx, fx, x => {
        circle(ctx, x, base - 200, 10, p2, 1.4, null, 120, 0);
        line(ctx, x - 18, base - 200, x + 18, base - 200, p2, 1.4, 121, 0);
      });
    }
  }

  // Soft horizon baseline inside the tile
  line(ctx, 0, TILE_H - 1, TILE_W, TILE_H - 1, p3, 1.2, 130, 0);
}

function getFarLayer(era) {
  const key = 'far:' + getThemeMode() + ':' + era + ':' + currentScale;
  let cv = cache.get(key);
  if (cv) return cv;
  const s = makeSurface(TILE_W, TILE_H);
  drawFarTile(s.c, era);
  cv = s.cv;
  cache.set(key, cv);
  return cv;
}

/* Screen-space sky & parallax background (camLeft = interpolated camera left edge in world px). */
export function drawBattleBackground(ctx, era, groundY, H, camLeft, time) {
  ctx.drawImage(getPaper(W, H), 0, 0, W, H);

  // Faint drifting pencil clouds (very slow parallax)
  ctx.save();
  ctx.strokeStyle = C.cloud || '#C4CCD8';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const span = W + 140;
    const cx = (((i * 115 - camLeft * 0.16 - time * 2.5) % span) + span) % span - 70;
    const cy = groundY - 205 - (i % 2) * 58 - i * 14;
    if (cy < 62) continue;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, Math.PI * 0.85, Math.PI * 1.95);
    ctx.arc(cx + 13, cy - 6, 13, Math.PI * 0.95, Math.PI * 1.95);
    ctx.arc(cx + 28, cy, 10, Math.PI * 1.05, Math.PI * 2.1);
    ctx.stroke();
  }
  ctx.restore();

  const far = getFarLayer(era);
  const scaleOff = -((camLeft * 0.34) % TILE_W);
  const drawY = groundY - TILE_H + 22;
  ctx.drawImage(far, scaleOff - TILE_W, drawY, TILE_W, TILE_H);
  ctx.drawImage(far, scaleOff, drawY, TILE_W, TILE_H);
  if (scaleOff + TILE_W * 2 < W) ctx.drawImage(far, scaleOff + TILE_W * 2, drawY, TILE_W, TILE_H);
}

/* World-space ground line & pebbles — drawn inside camera transform so motion reads clearly. */
export function drawGroundStrip(ctx, camLeft, viewW, groundY) {
  ctx.fillStyle = getThemeMode() === 'dark' ? 'rgba(123,162,255,0.08)' : 'rgba(29,72,201,0.06)';
  ctx.fillRect(camLeft - 20, groundY, viewW + 40, 30);
  ctx.fillStyle = C.ink;
  ctx.fillRect(camLeft - 20, groundY - 1, viewW + 40, 2.4);

  const startCell = Math.floor((camLeft - 32) / 32);
  const endCell = Math.ceil((camLeft + viewW + 32) / 32);
  ctx.strokeStyle = C.pencilDark;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  for (let c = startCell; c <= endCell; c++) {
    const h1 = hash(c * 17.3), h2 = hash(c * 41.7), h3 = hash(c * 91.1);
    const px = c * 32 + h1 * 26;
    // small pebble/tick below ground
    ctx.beginPath();
    ctx.moveTo(px - 3, groundY + 5 + h2 * 11);
    ctx.lineTo(px + 4, groundY + 5.5 + h2 * 11);
    ctx.stroke();
    // occasional tiny grass sprout above ground
    if (h3 > 0.55) {
      const gx = px + 14;
      ctx.beginPath();
      ctx.moveTo(gx - 3, groundY); ctx.lineTo(gx - 4.5, groundY - 4);
      ctx.moveTo(gx, groundY); ctx.lineTo(gx + 0.5, groundY - 5.5);
      ctx.moveTo(gx + 3, groundY); ctx.lineTo(gx + 4.5, groundY - 3.5);
      ctx.stroke();
    }
  }
}
