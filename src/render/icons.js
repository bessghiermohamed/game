/* Vector icons for currency, navigation, stat cards and superpowers. */
import { COLORS as C } from '../core/data.js';
import { line, poly, circle, fillCircle, roundRectPath, sketchRoundRect } from './primitives.js';

export function iconGem(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = C.purple;
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.85);
  ctx.lineTo(r * 0.45, -r * 0.85);
  ctx.lineTo(r * 0.95, -r * 0.2);
  ctx.lineTo(0, r * 0.95);
  ctx.lineTo(-r * 0.95, -r * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#D98BFF';
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.85);
  ctx.lineTo(r * 0.45, -r * 0.85);
  ctx.lineTo(r * 0.2, -r * 0.2);
  ctx.lineTo(-r * 0.2, -r * 0.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = C.purpleDark;
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-r * 0.45, -r * 0.85);
  ctx.lineTo(r * 0.45, -r * 0.85);
  ctx.lineTo(r * 0.95, -r * 0.2);
  ctx.lineTo(0, r * 0.95);
  ctx.lineTo(-r * 0.95, -r * 0.2);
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
  ctx.strokeStyle = C.goldDark;
  ctx.lineWidth = Math.max(1.2, r * 0.16);
  ctx.stroke();
  ctx.strokeStyle = '#FFF3B0';
  ctx.lineWidth = Math.max(1, r * 0.13);
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.65, Math.PI * 1.05, Math.PI * 1.85);
  ctx.stroke();
  ctx.strokeStyle = C.goldDark;
  ctx.lineWidth = Math.max(1.2, r * 0.14);
  ctx.beginPath();
  ctx.moveTo(-r * 0.3, -r * 0.05);
  ctx.lineTo(r * 0.3, -r * 0.05);
  ctx.stroke();
  ctx.restore();
}

export function iconMeat(ctx, x, y, r) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.3);
  // bone ends
  ctx.fillStyle = '#FFF8EE';
  ctx.strokeStyle = '#D9C6B0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(-r * 1.05, -r * 0.25, r * 0.32, 0, Math.PI * 2);
  ctx.arc(-r * 1.05, r * 0.25, r * 0.32, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(-r * 1.05, -r * 0.2, r * 0.6, r * 0.4);
  // meat body
  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.ellipse(r * 0.1, 0, r * 0.95, r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#B62B1D';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.fillStyle = '#FF8A7A';
  ctx.beginPath();
  ctx.ellipse(r * 0.0, -r * 0.2, r * 0.42, r * 0.2, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawGear(ctx, x, y, r, color) {
  ctx.save();
  ctx.translate(x, y);
  const col = color || '#FFFFFF';
  ctx.fillStyle = col;
  ctx.strokeStyle = col;
  ctx.beginPath();
  for (let i = 0; i < 32; i++) {
    const tooth = i % 4 === 1 || i % 4 === 2;
    const rr = tooth ? r : r * 0.72;
    const a = (i / 32) * Math.PI * 2;
    const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C.teal;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawNavIcon(ctx, id, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  const col = color || '#FFFFFF';
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.5;
  if (id === 'shop') {
    poly(ctx, [[-r * 0.95, -r * 0.55], [-r * 0.7, -r * 0.55], [-r * 0.45, r * 0.35], [r * 0.7, r * 0.35], [r * 0.9, -r * 0.35], [-r * 0.55, -r * 0.35]], col, 1.9, 4, 0.25);
    circle(ctx, -r * 0.3, r * 0.68, r * 0.16, col, 1.8, null, 5, 0);
    circle(ctx, r * 0.5, r * 0.68, r * 0.16, col, 1.8, null, 6, 0);
  } else if (id === 'mobs') {
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) {
      const t = i / 8;
      const yy = t * r * 0.95;
      const xx = Math.sin(t * Math.PI * 1.2) * r * 0.55;
      if (i === -8) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    ctx.beginPath();
    for (let i = -8; i <= 8; i++) {
      const t = i / 8;
      const yy = t * r * 0.95;
      const xx = -Math.sin(t * Math.PI * 1.2) * r * 0.55;
      if (i === -8) ctx.moveTo(xx, yy); else ctx.lineTo(xx, yy);
    }
    ctx.stroke();
    for (let i = -3; i <= 3; i += 2) {
      const t = i / 4;
      const yy = t * r * 0.85;
      const xx = Math.sin(t * Math.PI * 1.2) * r * 0.5;
      line(ctx, xx, yy, -xx, yy, col, 1.3, 10 + i, 0);
    }
  } else if (id === 'battle') {
    line(ctx, -r * 0.8, -r * 0.8, r * 0.8, r * 0.8, col, 2.4, 31, 0.2);
    line(ctx, r * 0.8, -r * 0.8, -r * 0.8, r * 0.8, col, 2.4, 32, 0.2);
    line(ctx, -r * 0.85, r * 0.3, -r * 0.3, r * 0.85, col, 2.2, 33, 0);
    line(ctx, r * 0.85, r * 0.3, r * 0.3, r * 0.85, col, 2.2, 34, 0);
  } else if (id === 'cards') {
    sketchRoundRect(ctx, -r * 0.72, -r * 0.82, r * 1.44, r * 1.64, 4, col, 2);
    line(ctx, 0, r * 0.38, 0, -r * 0.4, col, 2.4, 41, 0);
    poly(ctx, [[-r * 0.34, -r * 0.02], [0, -r * 0.42], [r * 0.34, -r * 0.02]], col, 2.4, 42, 0);
  } else if (id === 'evolution') {
    ctx.beginPath();
    for (let i = 0; i <= 28; i++) {
      const a = i * 0.38, rr = (i / 28) * r * 0.85;
      const px = Math.cos(a) * rr, py = Math.sin(a) * rr * 0.8;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
    fillCircle(ctx, r * 0.75, -r * 0.65, 2.2, col);
    fillCircle(ctx, -r * 0.6, r * 0.7, 1.6, col);
  }
  ctx.restore();
}

export function drawCardIcon(ctx, id, x, y, s, color) {
  const col = color || C.blue;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2.3;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.5;
  switch (id) {
    case 'hand': { // heart for health
      ctx.fillStyle = '#E94532';
      ctx.beginPath();
      ctx.moveTo(0, r * 0.65);
      ctx.bezierCurveTo(-r * 1.1, -r * 0.05, -r * 0.65, -r * 0.95, 0, -r * 0.4);
      ctx.bezierCurveTo(r * 0.65, -r * 0.95, r * 1.1, -r * 0.05, 0, r * 0.65);
      ctx.fill();
      break;
    }
    case 'sword':
      line(ctx, -r * 0.55, r * 0.55, r * 0.55, -r * 0.55, col, 3.2, 53, 0.2);
      line(ctx, -r * 0.52, r * 0.05, -r * 0.05, r * 0.52, col, 2.8, 54, 0.2);
      break;
    case 'clock':
      circle(ctx, 0, 0, r * 0.72, col, 2.3, null, 55, 0.1);
      line(ctx, 0, 0, 0, -r * 0.45, col, 2.4, 56, 0);
      line(ctx, 0, 0, r * 0.3, r * 0.18, col, 2.4, 57, 0);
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
      circle(ctx, 0, 0, r * 0.32, col, 2.4, null, 58, 0);
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4;
        line(ctx, Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85, col, 2.2, 70 + i, 0);
      }
      break;
    case 'up':
      line(ctx, 0, r * 0.6, 0, -r * 0.5, col, 2.8, 80, 0);
      poly(ctx, [[-r * 0.42, -r * 0.08], [0, -r * 0.55], [r * 0.42, -r * 0.08]], col, 2.8, 81, 0);
      break;
    case 'base':
      poly(ctx, [[-r * 0.7, r * 0.55], [-r * 0.7, -r * 0.2], [0, -r * 0.65], [r * 0.7, -r * 0.2], [r * 0.7, r * 0.55]], col, 2.4, 82, 0.2, true);
      break;
    case 'army':
      for (let i = -1; i <= 1; i++) {
        circle(ctx, i * r * 0.48, -r * 0.32, r * 0.18, col, 2, null, 83 + i, 0);
        line(ctx, i * r * 0.48, -r * 0.1, i * r * 0.48, r * 0.5, col, 2, 86 + i, 0);
      }
      break;
    default:
      circle(ctx, 0, 0, r * 0.6, col, 2);
  }
  ctx.restore();
}

export function drawPowerIcon(ctx, id, x, y, s, color) {
  const col = color || C.blue;
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const r = s * 0.5;
  switch (id) {
    case 'meteor':
      fillCircle(ctx, r * 0.25, r * 0.25, r * 0.36, col);
      line(ctx, -r * 0.65, -r * 0.65, r * 0.05, r * 0.05, col, 3, 91, 0);
      line(ctx, -r * 0.35, -r * 0.75, r * 0.1, r * 0.3, '#FFB36B', 1.6, 92, 0);
      break;
    case 'rage':
      poly(ctx, [[r * 0.15, -r * 0.85], [-r * 0.55, r * 0.05], [-r * 0.05, r * 0.05], [-r * 0.2, r * 0.85], [r * 0.55, -r * 0.12], [r * 0.05, -r * 0.12]], col, 2.2, 93, 0, true);
      break;
    case 'heal':
      ctx.fillStyle = C.green;
      ctx.fillRect(-r * 0.18, -r * 0.62, r * 0.36, r * 1.24);
      ctx.fillRect(-r * 0.62, -r * 0.18, r * 1.24, r * 0.36);
      break;
    case 'dna': drawNavIcon(ctx, 'mobs', 0, 0, s * 0.9, col); break;
    case 'freeze':
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        line(ctx, 0, 0, Math.cos(a) * r * 0.8, Math.sin(a) * r * 0.8, col, 2, 95 + i, 0);
      }
      circle(ctx, 0, 0, r * 0.18, col, 1.6, null, 94, 0);
      break;
    case 'bolt':
      poly(ctx, [[r * 0.2, -r * 0.8], [-r * 0.45, r * 0.05], [0, r * 0.05], [-r * 0.2, r * 0.8], [r * 0.5, -r * 0.1], [r * 0.05, -r * 0.1]], col, 2.2, 101, 0, true);
      break;
    case 'wave':
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(0, r * 0.4, r * (0.35 + i * 0.23), Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      break;
    case 'plane':
      poly(ctx, [[-r * 0.8, r * 0.1], [r * 0.6, -r * 0.15], [r * 0.8, -r * 0.35], [r * 0.35, -r * 0.3], [-r * 0.15, -r * 0.65], [-r * 0.35, -r * 0.6], [-r * 0.15, -r * 0.15]], col, 2, 105, 0.1, true);
      break;
  }
  ctx.restore();
}
