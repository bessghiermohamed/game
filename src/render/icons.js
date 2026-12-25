/* Inked vector icons for currency, navigation, cards and superpowers.
   Stroke-first style with consistent 2.2–2.6px weights so glyphs read crisply at 20–26px. */
import { COLORS as C } from '../core/data.js';
import { line, poly, circle, fillCircle, roundRectPath, sketchRoundRect } from './primitives.js';

export function iconGem(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  const body = C.gem || C.purple;
  const edge = C.name === 'dark' ? '#3B1D6E' : '#3A137A';
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, -r * 0.85);
  ctx.lineTo(r * 0.48, -r * 0.85);
  ctx.lineTo(r * 0.98, -r * 0.18);
  ctx.lineTo(0, r * 0.95);
  ctx.lineTo(-r * 0.98, -r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D9A6FF';
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, -r * 0.85);
  ctx.lineTo(r * 0.48, -r * 0.85);
  ctx.lineTo(r * 0.22, -r * 0.18);
  ctx.lineTo(-r * 0.22, -r * 0.18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.48, -r * 0.85);
  ctx.lineTo(r * 0.48, -r * 0.85);
  ctx.lineTo(r * 0.98, -r * 0.18);
  ctx.lineTo(0, r * 0.95);
  ctx.lineTo(-r * 0.98, -r * 0.18);
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

export function iconCoin(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = C.gold;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.name === 'dark' ? '#7A5000' : '#8A5E00';
  ctx.lineWidth = Math.max(1.3, r * 0.18);
  ctx.stroke();
  ctx.strokeStyle = '#FFF3B0';
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.64, Math.PI * 1.05, Math.PI * 1.8);
  ctx.stroke();
  ctx.strokeStyle = '#8A5E00';
  ctx.lineWidth = Math.max(1.3, r * 0.16);
  ctx.beginPath();
  ctx.moveTo(-r * 0.28, -r * 0.02);
  ctx.lineTo(r * 0.28, -r * 0.02);
  ctx.moveTo(0, -r * 0.32);
  ctx.lineTo(0, r * 0.32);
  ctx.stroke();
  ctx.restore();
}

export function iconMeat(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.3);
  // Bone
  ctx.fillStyle = '#FFF8EE';
  ctx.strokeStyle = C.name === 'dark' ? '#7C6A55' : '#B49E85';
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.beginPath();
  ctx.arc(-r * 1.02, -r * 0.24, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-r * 1.02, r * 0.24, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Meat body
  ctx.fillStyle = C.vermilion || C.red;
  ctx.beginPath();
  ctx.ellipse(r * 0.12, 0, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.name === 'dark' ? '#1A0B09' : '#7A1A10';
  ctx.lineWidth = Math.max(1.1, r * 0.15);
  ctx.stroke();
  ctx.fillStyle = '#FF9C8C';
  ctx.beginPath();
  ctx.ellipse(r * 0.0, -r * 0.2, r * 0.42, r * 0.18, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* Gear icon with a true cut-out center (theme aware). */
export function drawGear(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  const col = color || C.ink;
  ctx.fillStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const tooth = i % 4 === 1 || i % 4 === 2;
    const rr = tooth ? r : r * 0.72;
    const a = (i / 32) * Math.PI * 2;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill('evenodd');
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/* Navigation glyphs. `s` is the icon box size; drawn centered on (x, y). */
export function drawNavIcon(ctx, id, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  const col = color || C.ink;
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = Math.max(2, s * 0.095);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.5;
  if (id === 'shop') {
    // Market stall / gift bag with handle
    roundRectPath(ctx, -r * 0.78, -r * 0.34, r * 1.56, r * 1.24, r * 0.2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, -r * 0.34, r * 0.42, Math.PI, 0);
    ctx.stroke();
    line(ctx, 0, 0.02 * r, 0, r * 0.56, col, ctx.lineWidth, 4, 0);
    line(ctx, -r * 0.34, r * 0.2, r * 0.34, r * 0.2, col, ctx.lineWidth, 5, 0);
  } else if (id === 'mobs') {
    // Two fighter silhouettes (heads + shoulders)
    circle(ctx, -r * 0.34, -r * 0.44, r * 0.26, col, ctx.lineWidth, null, 11, 0);
    ctx.beginPath();
    ctx.arc(-r * 0.34, r * 0.66, r * 0.62, Math.PI * 1.12, Math.PI * 1.88);
    ctx.stroke();
    circle(ctx, r * 0.42, -r * 0.3, r * 0.22, col, ctx.lineWidth, null, 12, 0);
    ctx.beginPath();
    ctx.arc(r * 0.42, r * 0.74, r * 0.52, Math.PI * 1.16, Math.PI * 1.84);
    ctx.stroke();
  } else if (id === 'battle') {
    // Crossed swords
    const lw = Math.max(2.4, s * 0.115);
    line(ctx, -r * 0.72, r * 0.72, r * 0.78, -r * 0.78, col, lw, 31, 0);
    line(ctx, r * 0.72, r * 0.72, -r * 0.78, -r * 0.78, col, lw, 32, 0);
    line(ctx, -r * 0.86, r * 0.36, -r * 0.36, r * 0.86, col, lw * 0.9, 33, 0);
    line(ctx, r * 0.86, r * 0.36, r * 0.36, r * 0.86, col, lw * 0.9, 34, 0);
  } else if (id === 'cards') {
    // Overlapping cards
    roundRectPath(ctx, -r * 0.78, -r * 0.62, r * 1.12, r * 1.5, r * 0.16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.1, -r * 0.74);
    ctx.lineTo(r * 0.62, -r * 0.74);
    ctx.quadraticCurveTo(r * 0.82, -r * 0.74, r * 0.82, -r * 0.52);
    ctx.lineTo(r * 0.82, r * 0.56);
    ctx.stroke();
    line(ctx, -r * 0.22, -r * 0.12, -r * 0.22, r * 0.42, col, ctx.lineWidth, 41, 0);
    line(ctx, -r * 0.48, r * 0.14, -r * 0.22, -r * 0.14, col, ctx.lineWidth, 42, 0);
    line(ctx, r * 0.04, r * 0.14, -r * 0.22, -r * 0.14, col, ctx.lineWidth, 43, 0);
  } else if (id === 'evolution') {
    // Ascending arrow with double chevron
    const lw = Math.max(2.2, s * 0.105);
    line(ctx, -r * 0.62, r * 0.68, r * 0.58, -r * 0.6, col, lw, 51, 0);
    poly(ctx, [[-r * 0.18, -r * 0.68], [r * 0.66, -r * 0.68], [r * 0.66, r * 0.18]], col, lw, 52, 0);
    poly(ctx, [[-r * 0.62, -r * 0.1], [-r * 0.1, -r * 0.1], [-r * 0.1, -r * 0.62]], col, lw, 53, 0);
  }
  ctx.restore();
}

export function drawCardIcon(ctx, id, x, y, s, color) {
  const col = color || C.brand;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = Math.max(2, s * 0.085);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.5;
  switch (id) {
    case 'hand': { // heart for health
      ctx.fillStyle = C.vermilion || C.red;
      ctx.beginPath();
      ctx.moveTo(0, r * 0.68);
      ctx.bezierCurveTo(-r * 1.1, -r * 0.05, -r * 0.65, -r * 0.95, 0, -r * 0.38);
      ctx.bezierCurveTo(r * 0.65, -r * 0.95, r * 1.1, -r * 0.05, 0, r * 0.68);
      ctx.fill();
      ctx.strokeStyle = C.name === 'dark' ? '#1A0B09' : '#7A1A10';
      ctx.lineWidth = Math.max(1.3, s * 0.06);
      ctx.stroke();
      break;
    }
    case 'sword':
      line(ctx, -r * 0.55, r * 0.55, r * 0.55, -r * 0.55, col, s * 0.14, 53, 0);
      line(ctx, -r * 0.52, r * 0.05, -r * 0.05, r * 0.52, col, s * 0.12, 54, 0);
      break;
    case 'clock':
      circle(ctx, 0, 0, r * 0.72, col, s * 0.09, null, 55, 0);
      line(ctx, 0, 0, 0, -r * 0.45, col, s * 0.1, 56, 0);
      line(ctx, 0, 0, r * 0.3, r * 0.18, col, s * 0.1, 57, 0);
      break;
    case 'meat': iconMeat(ctx, 0, 0, r * 0.85); break;
    case 'coin': iconCoin(ctx, 0, 0, r * 0.85); break;
    case 'star':
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const rr = i % 2 ? r * 0.36 : r * 0.85;
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = col;
      ctx.fill();
      break;
    case 'cross':
      ctx.fillStyle = C.green;
      ctx.fillRect(-r * 0.18, -r * 0.55, r * 0.36, r * 1.1);
      ctx.fillRect(-r * 0.55, -r * 0.18, r * 1.1, r * 0.36);
      sketchRoundRect(ctx, -r * 0.75, -r * 0.75, r * 1.5, r * 1.5, 4, C.green, 2.2);
      break;
    case 'burst':
      circle(ctx, 0, 0, r * 0.32, col, s * 0.09, null, 58, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        line(ctx, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, col, s * 0.085, 70 + i, 0);
      }
      break;
    case 'up':
      line(ctx, 0, r * 0.6, 0, -r * 0.5, col, s * 0.11, 80, 0);
      poly(ctx, [[-r * 0.42, -r * 0.08], [0, -r * 0.55], [r * 0.42, -r * 0.08]], col, s * 0.11, 81, 0);
      break;
    case 'base':
      poly(ctx, [[-r * 0.7, r * 0.55], [-r * 0.7, -r * 0.2], [0, -r * 0.65], [r * 0.7, -r * 0.2], [r * 0.7, r * 0.55]], col, s * 0.1, 82, 0, true);
      break;
    case 'army':
      for (let i = -1; i <= 1; i++) {
        circle(ctx, i * r * 0.48, -r * 0.32, r * 0.18, col, s * 0.08, null, 83 + i, 0);
        line(ctx, i * r * 0.48, -r * 0.1, i * r * 0.48, r * 0.5, col, s * 0.08, 86 + i, 0);
      }
      break;
    default:
      circle(ctx, 0, 0, r * 0.6, col, s * 0.09);
  }
  ctx.restore();
}

export function drawPowerIcon(ctx, id, x, y, s, color) {
  const col = color || C.brand;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = Math.max(2, s * 0.085);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.5;
  switch (id) {
    case 'meteor':
      fillCircle(ctx, r * 0.25, r * 0.25, r * 0.36, col);
      line(ctx, -r * 0.65, -r * 0.65, r * 0.05, r * 0.05, col, s * 0.12, 91, 0);
      line(ctx, -r * 0.35, -r * 0.75, r * 0.1, r * 0.3, '#FFB36B', 1.6, 92, 0);
      break;
    case 'rage':
      poly(ctx, [[r * 0.15, -r * 0.85], [-r * 0.55, r * 0.05], [-r * 0.05, r * 0.05], [-r * 0.2, r * 0.85], [r * 0.55, -r * 0.12], [r * 0.05, -r * 0.12]], col, s * 0.09, 93, 0, true);
      break;
    case 'heal':
      ctx.fillStyle = C.green;
      ctx.fillRect(-r * 0.18, -r * 0.62, r * 0.36, r * 1.24);
      ctx.fillRect(-r * 0.62, -r * 0.18, r * 1.24, r * 0.36);
      break;
    case 'dna':
      drawNavIcon(ctx, 'mobs', 0, 0, s * 0.9, col);
      break;
    case 'freeze':
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        line(ctx, 0, 0, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, col, s * 0.09, 95 + i, 0);
      }
      circle(ctx, 0, 0, r * 0.18, col, s * 0.08, null, 94, 0);
      break;
    case 'bolt':
      poly(ctx, [[r * 0.2, -r * 0.8], [-r * 0.45, r * 0.05], [0, r * 0.05], [-r * 0.2, r * 0.8], [r * 0.5, -r * 0.1], [r * 0.05, -r * 0.1]], col, s * 0.09, 101, 0, true);
      break;
    case 'wave':
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, r * 0.4, r * (0.35 + i * 0.23), Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      break;
    case 'plane':
      poly(ctx, [[-r * 0.8, r * 0.1], [r * 0.6, -r * 0.15], [r * 0.8, -r * 0.35], [r * 0.35, -r * 0.3], [-r * 0.15, -r * 0.65], [-r * 0.35, -r * 0.6], [-r * 0.15, -r * 0.15]], col, s * 0.085, 105, 0.1, true);
      break;
  }
  ctx.restore();
}
