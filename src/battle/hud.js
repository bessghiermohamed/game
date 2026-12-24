/* Battle HUD layout and rendering.
   INVARIANT: every summon card and every HUD button is drawn ENTIRELY below
   `layout.dockY`, which itself is strictly below the ground line `layout.groundY`.
   Cards can therefore never overlap or hide stickmen on the battlefield. */
import { COLORS as C, W, HEADER_H, DOCK_H, WORLD_W, LEFT_BASE_X, RIGHT_BASE_X, UNIT_BY_ID, POWERS } from '../core/data.js';
import { clamp, easeOutCubic } from '../core/math.js';
import { roundRectPath, sketchRoundRect, txt, line, ring, fillCircle } from '../render/primitives.js';
import { iconMeat, iconCoin, drawCardIcon, drawPowerIcon } from '../render/icons.js';
import { drawStickman } from '../render/stickman.js';
import { blueButton, progressBar } from '../render/widgets.js';

export function battleLayout(H) {
  const dockY = H - DOCK_H;
  return {
    dockY,
    dockH: DOCK_H,
    groundY: dockY - 30, // 30px clear strip below ground before HUD begins
    headerH: HEADER_H
  };
}

export function drawBattleTopChrome(ctx, ui, sim, save, camLeft) {
  // Small stage chip (top-right, below header or beside coin box)
  const y = HEADER_H + 7;
  // Coin collected badge
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  roundRectPath(ctx, 10, y, 98, 23, 6);
  ctx.fill();
  iconCoin(ctx, 23, y + 11.5, 7);
  txt(ctx, 'Coins +' + sim.coinCollected, 34, y + 12, 10, C.goldDark, 'left', '700');

  // Stage badge -> levels screen
  blueButton(ctx, ui, 'hud:stage', W - 90, y, 80, 23, 'STAGE ' + sim.stage, {
    size: 10, fill: '#E8F0FF', border: C.blue, color: C.blue
  });

  drawMinimap(ctx, ui, sim, camLeft, y + 5);

  // Boss health bar when a boss is on the field
  let boss = null;
  for (const e of sim.enemies) if (e.boss && !e.dead) { boss = e; break; }
  if (boss) {
    const bw = 168, bx = (W - bw) / 2, by = y + 28;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    roundRectPath(ctx, bx - 4, by - 3, bw + 8, 18, 5);
    ctx.fill();
    progressBar(ctx, bx, by, bw, 8, boss.hp / boss.maxHp, C.red, '#F3D6D2');
    txt(ctx, 'BOSS  ' + Math.max(0, Math.ceil(boss.hp)), W / 2, by + 11, 8, C.red, 'center', '700');
  }
}

function drawMinimap(ctx, ui, sim, camLeft, cy) {
  const mx = 118, mw = 140, mh = 10;
  const my = cy - 4;
  ctx.fillStyle = 'rgba(38,48,61,0.18)';
  roundRectPath(ctx, mx, my, mw, mh, 5);
  ctx.fill();

  const toMini = x => mx + clamp(x / WORLD_W, 0, 1) * mw;
  // bases
  ctx.fillStyle = C.blue;
  ctx.fillRect(toMini(LEFT_BASE_X) - 2.5, my - 2, 5, mh + 4);
  ctx.fillStyle = C.red;
  ctx.fillRect(toMini(RIGHT_BASE_X) - 2.5, my - 2, 5, mh + 4);

  for (const u of sim.allies) {
    if (u.dead) continue;
    fillCircle(ctx, toMini(u.x), my + mh / 2, 1.8, C.blue);
  }
  for (const e of sim.enemies) {
    if (e.dead) continue;
    fillCircle(ctx, toMini(e.x), my + mh / 2, e.boss ? 3 : 1.8, e.boss ? '#8E1B1B' : '#E94532');
  }

  // camera viewport bracket
  const vx0 = toMini(camLeft), vx1 = toMini(camLeft + sim.viewW);
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(vx0, my - 1, Math.max(4, vx1 - vx0), mh + 2);

  ui.region('hud:minimap', mx - 6, my - 8, mw + 12, mh + 16, { mx, mw });
}

export function drawBattleDock(ctx, ui, sim, dockY, H, time) {
  const cardY = dockY + 34;
  const cardH = 86;

  // Opaque bottom dock — nothing from the battlefield can draw over cards
  ctx.fillStyle = C.teal;
  ctx.fillRect(0, dockY, W, H - dockY);
  ctx.fillStyle = C.tealDark;
  ctx.fillRect(0, dockY, W, 2);

  // Resource strip above cards (still inside dock)
  const sy = dockY + 15;
  iconMeat(ctx, 20, sy, 8);
  txt(ctx, Math.floor(sim.meat) + '/' + sim.maxMeat, 31, sy, 11, '#FFFFFF', 'left', '700');
  progressBar(ctx, 74, sy - 5, 72, 10, sim.meat / sim.maxMeat, C.gold, C.tealDeep);
  txt(ctx, '+' + sim.meatRate.toFixed(1) + '/s', 150, sy, 8, '#C7F2F2', 'left', '700');

  const alive = sim.countAlive(sim.allies);
  const atCap = alive >= sim.armyCap;
  drawCardIcon(ctx, 'army', 222, sy, 15, atCap ? '#FFB4A8' : '#C7F2F2');
  txt(ctx, alive + '/' + sim.armyCap, 234, sy, 10, atCap ? '#FFD2C9' : '#FFFFFF', 'left', '700');
  txt(ctx, 'WAVE ' + Math.max(1, sim.wave), W - 10, sy, 9, '#C7F2F2', 'right', '700');

  // Left utility buttons
  blueButton(ctx, ui, 'hud:menu', 8, cardY, 48, 40, 'MENU', {
    size: 9, fill: '#0A6466', border: '#084F51'
  });
  blueButton(ctx, ui, 'hud:levels', 8, cardY + 46, 48, 40, 'LEVELS', {
    size: 8, fill: '#E8F0FF', border: C.blue, color: C.blue
  });

  // Three summon cards — 100% inside the dock
  const cardW = 72, stepX = 80, startX = 64;
  for (let i = 0; i < 3; i++) {
    const def = UNIT_BY_ID[sim.deck[i]];
    const x = startX + i * stepX;
    const afford = !!def && sim.meat >= def.cost && alive < sim.armyCap;
    const meatEnough = !!def && sim.meat >= def.cost;
    const selected = sim.selectedCard === i;
    const press = sim.pressFx[i] || 0;

    ctx.save();
    if (press > 0.01) {
      const sc = 1 - press * 0.08;
      ctx.translate(x + cardW / 2, cardY + cardH / 2);
      ctx.scale(sc, sc);
      ctx.translate(-(x + cardW / 2), -(cardY + cardH / 2));
    }

    ctx.fillStyle = afford ? '#FFFFFF' : '#C6CEDA';
    roundRectPath(ctx, x, cardY, cardW, cardH, 8);
    ctx.fill();
    sketchRoundRect(ctx, x, cardY, cardW, cardH, 8,
      afford ? (selected ? C.blue : '#4B78E8') : '#8B97A8', afford ? 2.2 : 1.6, null, 830 + i, 0.4);

    if (def) {
      txt(ctx, def.name, x + cardW / 2, cardY + 11, def.name.length > 11 ? 7 : 8, afford ? C.ink : '#5E6B7E', 'center', '700');

      // Preview clipped strictly inside the card so weapons never spill onto neighbours
      ctx.save();
      roundRectPath(ctx, x + 3, cardY + 18, cardW - 6, cardH - 40, 5);
      ctx.clip();
      const previewScale = Math.min(1.0, 0.72 + def.size * 0.15);
      const action = press > 0.2 ? 'attack' : 'idle';
      drawStickman(ctx, x + cardW / 2 - 2, cardY + 64, {
        color: afford ? C.blue : '#7D8BA0',
        facing: 1,
        size: previewScale,
        weapon: def.weapon,
        shield: def.shield || def.weapon === 'sword',
        accent: def.accent,
        accentTail: def.accentTail,
        action,
        attackT: action === 'attack' ? 0.44 : 0,
        moveBlend: 0,
        stride: 0,
        time,
        seed: i + 3,
        hpRatio: null
      });
      ctx.restore();

      // Meat cost pill inside card bottom
      ctx.fillStyle = afford ? '#EDF3FF' : '#AEB8C6';
      roundRectPath(ctx, x + 9, cardY + cardH - 20, cardW - 18, 16, 8);
      ctx.fill();
      iconMeat(ctx, x + cardW / 2 - 12, cardY + cardH - 12, 6.5);
      txt(ctx, String(def.cost), x + cardW / 2 - 2, cardY + cardH - 11.5, 12, meatEnough ? C.ink : C.red, 'left', '700');
    }

    ctx.restore();
    // Hitbox matches the drawn card rect 1:1 and never leaves the dock
    ui.region('hud:summon', x, cardY, cardW, cardH, i);
  }

  // Right SUPER charge button
  const sx = 304, sw = 48, cx = sx + sw / 2;
  const ready = sim.energy >= 100;
  const pulse = ready ? 0.5 + 0.5 * Math.sin(time * 7) : 0;
  ctx.fillStyle = ready ? '#123E5C' : '#0B6B6D';
  roundRectPath(ctx, sx, cardY, sw, cardH, 8);
  ctx.fill();
  sketchRoundRect(ctx, sx, cardY, sw, cardH, 8, ready ? C.gold : '#2B9B9D', ready ? 2.5 : 1.5, null, 880, 0.3);

  ring(ctx, cx, cardY + 30, 19, '#2A555F', 3.5);
  if (sim.energy > 0) {
    ctx.strokeStyle = ready ? C.gold : C.purple;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(cx, cardY + 30, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(sim.energy / 100, 0, 1));
    ctx.stroke();
  }
  drawPowerIcon(ctx, ready ? 'meteor' : 'burst', cx, cardY + 30, 22, ready ? C.gold : '#8FD3D4');
  txt(ctx, ready ? 'READY' : Math.floor(sim.energy) + '%', cx, cardY + 60, 10, ready ? C.gold : '#FFFFFF', 'center', '700');
  txt(ctx, 'SUPER', cx, cardY + 74, 8, ready ? '#FFF3B0' : '#C7F2F2', 'center', '700');
  ui.region('hud:super', sx, cardY, sw, cardH);

  // First-battle spawn hint sits in the 30px strip BELOW ground, never over units
  if (sim.tutSpawn && alive === 0) {
    const bob = Math.sin(time * 5) * 2.5;
    const ax = startX + cardW / 2;
    txt(ctx, 'Tap a warrior card to summon!', W / 2, dockY - 17 + bob * 0.4, 10, C.blue, 'center', '700');
    line(ctx, ax, dockY - 10, ax, dockY - 3, C.blue, 2.2, 890, 0);
  }
}

export function drawSuperWheel(ctx, ui, sim, save, screenH) {
  ui.pushLayer('overlay');
  const H = screenH || 640;
  ctx.fillStyle = 'rgba(10,30,45,0.52)';
  ctx.fillRect(0, 0, W, H);
  ui.region('overlay:block', 0, 0, W, H); // swallow taps on dimmed battlefield while picking a power

  const cx = W / 2, cy = Math.round(HEADER_H + (sim.groundY - HEADER_H) * 0.48);
  const r = 122;

  // Panel backdrop brackets
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, r + 8, 0, Math.PI * 2);
  ctx.fill();

  for (let i = 0; i < POWERS.length; i++) {
    const p = POWERS[i];
    const a0 = -Math.PI / 2 + i * Math.PI / 4;
    const a1 = a0 + Math.PI / 4;
    const locked = sim.stage < p.unlockStage;

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = locked ? '#E7ECF2' : (i % 2 === 0 ? '#EEF4FF' : '#FFFFFF');
    ctx.fill();
    ctx.strokeStyle = C.blueSoft;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    const am = (a0 + a1) / 2;
    const ix = cx + Math.cos(am) * 76, iy = cy + Math.sin(am) * 76;
    drawPowerIcon(ctx, p.icon, ix, iy - 8, 26, locked ? C.grey : p.color);
    txt(ctx, p.name, ix, iy + 12, p.name.length > 8 ? 7 : 8, locked ? C.grey : C.ink, 'center', '700');
    txt(ctx, locked ? 'Stage ' + p.unlockStage : (p.unlockStage <= 3 ? 'READY' : 'OPEN'), ix, iy + 23, 7, locked ? C.red : C.green, 'center', '700');

    ui.region('power:cast', 0, 0, 0, 0, p.id, { cx, cy, r: r - 3, r0: 34, a0, a1, full: false });
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = C.blue;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.fillStyle = C.blue;
  ctx.beginPath();
  ctx.arc(cx, cy, 33, 0, Math.PI * 2);
  ctx.fill();
  txt(ctx, 'SUPER', cx, cy - 7, 10, '#FFFFFF', 'center', '700');
  txt(ctx, 'POWER', cx, cy + 7, 10, '#FFFFFF', 'center', '700');

  blueButton(ctx, ui, 'power:close', cx - 58, cy + r + 18, 116, 34, 'CLOSE', {
    size: 12, fill: '#EDF2F8', border: C.pencilDark, color: C.ink
  });
  txt(ctx, 'Choose a power — battle paused', cx, cy - r - 18, 11, '#FFFFFF', 'center', '700');

  ui.popLayer();
}

export function drawBattleBanner(ctx, sim) {
  if (!sim.banners.length) return;
  for (let i = 0; i < sim.banners.length; i++) {
    const b = sim.banners[i];
    const alpha = clamp(Math.min(b.life / 0.4, (b.max - b.life) * 5 + 0.2), 0, 1);
    const y = HEADER_H + 66 + i * 24 - (1 - easeOutCubic(1 - b.life / b.max)) * 6;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = '700 20px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#FFFFFF';
    ctx.strokeText(b.text, W / 2, y);
    ctx.fillStyle = b.color;
    ctx.fillText(b.text, W / 2, y);
    ctx.restore();
  }
}
