/* Battle HUD layout and rendering (Ink & Paper Zine).
   INVARIANT: every summon card and every HUD button is drawn ENTIRELY below
   `layout.dockY`, which itself is strictly below the ground line `layout.groundY`.
   Cards can therefore never overlap or hide stickmen on the battlefield. */
import { COLORS as C, W, HEADER_H, NAV_H, DOCK_H, WORLD_W, LEFT_BASE_X, RIGHT_BASE_X, UNIT_BY_ID, POWERS } from '../core/data.js';
import { TYPE } from '../core/theme.js';
import { clamp, easeOutCubic } from '../core/math.js';
import { roundRectPath, chamferPath, txt, display, line, ring, fillCircle, inkBox, sticker } from '../render/primitives.js';
import { iconMeat, iconCoin, drawCardIcon, drawPowerIcon } from '../render/icons.js';
import { drawStickman } from '../render/stickman.js';
import { blueButton, progressBar, tag } from '../render/widgets.js';

/* `H` is the height of the play area ABOVE the 64px bottom navigation bar. */
export function battleLayout(H) {
  const playH = H - NAV_H;
  const dockY = playH - DOCK_H;
  return {
    playH,
    dockY,
    dockH: DOCK_H,
    groundY: dockY - 26, // clear strip below ground before the dock begins
    headerH: HEADER_H
  };
}

export function drawBattleTopChrome(ctx, ui, sim, save, camLeft) {
  const y = HEADER_H + 8;

  // Coins collected chip (left)
  inkBox(ctx, 8, y, 96, 26, { fill: C.surface, border: C.border, lw: 2, r: 13, shadow: [2, 2, C.shadow] });
  iconCoin(ctx, 22, y + 13, 7.5);
  txt(ctx, '+' + sim.coinCollected, 33, y + 13.5, 11.5, C.goldInk, 'left', '700');

  // Stage chip (right) -> levels screen
  inkBox(ctx, W - 88, y, 80, 26, { fill: C.brandTint, border: C.brand, lw: 2, r: 13, shadow: [2, 2, C.shadow] });
  display(ctx, 'STAGE ' + sim.stage, W - 48, y + 14, 14, C.brandInk, { align: 'center', spacing: 0.6 });
  ui.region('hud:stage', W - 92, y - 3, 90, 32);

  // Minimap strip between the chips
  drawMinimap(ctx, ui, sim, camLeft, y + 13);

  // Boss health bar when a boss is on the field
  let boss = null;
  for (const e of sim.enemies) if (e.boss && !e.dead) { boss = e; break; }
  if (boss) {
    const bw = 184, bx = (W - bw) / 2, by = y + 32;
    inkBox(ctx, bx - 8, by - 5, bw + 16, 24, { fill: C.surface, border: C.border, lw: 2, r: 12, shadow: [2, 2, C.shadow] });
    progressBar(ctx, bx, by, bw, 8, boss.hp / boss.maxHp, C.vermilion, C.vermilionTint, { lw: 1.4 });
    display(ctx, 'BOSS ' + Math.max(0, Math.ceil(boss.hp)), W / 2, by + 16, 11, C.vermilionInk, { align: 'center', spacing: 0.6 });
  }
}

function drawMinimap(ctx, ui, sim, camLeft, cy) {
  const mx = 112, mw = 130, mh = 12;
  const my = cy - mh / 2;
  inkBox(ctx, mx - 4, my - 4, mw + 8, mh + 8, { fill: C.surfaceAlt, border: C.border, lw: 2, r: 9 });

  const toMini = x => mx + clamp(x / WORLD_W, 0, 1) * mw;
  // bases
  ctx.fillStyle = C.brand;
  ctx.fillRect(toMini(LEFT_BASE_X) - 2, my - 2, 4, mh + 4);
  ctx.fillStyle = C.vermilion;
  ctx.fillRect(toMini(RIGHT_BASE_X) - 2, my - 2, 4, mh + 4);

  for (const u of sim.allies) {
    if (u.dead) continue;
    fillCircle(ctx, toMini(u.x), my + mh / 2, 2, C.brand);
  }
  for (const e of sim.enemies) {
    if (e.dead) continue;
    fillCircle(ctx, toMini(e.x), my + mh / 2, e.boss ? 3.2 : 2, e.boss ? C.vermilionInk : C.vermilion);
  }

  // camera viewport bracket
  const vx0 = toMini(camLeft), vx1 = toMini(camLeft + sim.viewW);
  ctx.strokeStyle = C.ink;
  ctx.lineWidth = 1.8;
  roundRectPath(ctx, vx0, my - 1, Math.max(5, vx1 - vx0), mh + 2, 2);
  ctx.stroke();

  ui.region('hud:minimap', mx - 8, my - 10, mw + 16, mh + 20, { mx, mw });
}

export function drawBattleDock(ctx, ui, sim, dockY, H, time) {
  const cardY = dockY + 38;
  const cardH = 86;
  const dockBottom = dockY + DOCK_H;

  // Opaque paper dock — nothing from the battlefield can draw over cards
  ctx.fillStyle = C.surfaceAlt;
  ctx.fillRect(0, dockY, W, dockBottom - dockY);
  ctx.fillStyle = C.border;
  ctx.fillRect(0, dockY, W, 2.4);

  // Resource strip above cards (still inside dock)
  const sy = dockY + 19;
  iconMeat(ctx, 22, sy, 8.5);
  txt(ctx, Math.floor(sim.meat) + '/' + sim.maxMeat, 34, sy, 12, C.ink, 'left', '700');
  progressBar(ctx, 86, sy - 6, 74, 12, sim.meat / sim.maxMeat, C.gold, C.surface, { lw: 1.8, hatch: true });
  txt(ctx, '+' + sim.meatRate.toFixed(1) + '/s', 166, sy, 10, C.goldInk, 'left', '700');

  const alive = sim.countAlive(sim.allies);
  const atCap = alive >= sim.armyCap;
  drawCardIcon(ctx, 'army', 212, sy, 16, atCap ? C.vermilion : C.inkSoft);
  txt(ctx, alive + '/' + sim.armyCap, 223, sy, 11.5, atCap ? C.vermilionInk : C.ink, 'left', '700');
  tag(ctx, W - 8, sy - 10, 'WAVE ' + Math.max(1, sim.wave), { align: 'right', fill: C.surface, size: 10 });

  // Left utility buttons (stacked, 44px+ tall touch targets)
  blueButton(ctx, ui, 'hud:menu', 8, cardY, 46, 40, 'MENU', {
    size: 10, fill: C.surface, color: C.ink, border: C.border, shadow: [0, 2.5, C.shadow]
  });
  blueButton(ctx, ui, 'hud:levels', 8, cardY + 46, 46, 40, 'MAP', {
    size: 10, fill: C.brandTint, color: C.brandInk, border: C.brand, shadow: [0, 2.5, C.shadow]
  });

  // Three summon cards — 100% inside the dock. Sticker cards with cost ribbon on top.
  const cardW = 72, stepX = 79, startX = 62;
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

    // Card body: paper sticker with hard shadow + thick ink border
    inkBox(ctx, x, cardY, cardW, cardH, {
      fill: afford ? C.surface : C.surfaceAlt,
      border: selected && afford ? C.brand : C.border,
      lw: selected && afford ? 2.8 : 2.2,
      r: 10,
      shadow: [0, 3, C.shadow]
    });

    if (def) {
      // Name plate across the top
      ctx.fillStyle = afford ? C.brandTint : C.surfaceAlt;
      roundRectPath(ctx, x + 2, cardY + 2, cardW - 4, 18, 8);
      ctx.fill();
      txt(ctx, def.name, x + cardW / 2, cardY + 11.5, def.name.length > 10 ? 8.5 : 9.5, afford ? C.ink : C.inkMuted, 'center', '700');

      // Preview clipped strictly inside the card so weapons never spill onto neighbours
      ctx.save();
      roundRectPath(ctx, x + 3, cardY + 20, cardW - 6, cardH - 44, 6);
      ctx.clip();
      const previewScale = Math.min(1.0, 0.72 + def.size * 0.15);
      const action = press > 0.2 ? 'attack' : 'idle';
      drawStickman(ctx, x + cardW / 2 - 2, cardY + 62, {
        color: afford ? C.unitBlue : C.inkMuted,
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

      // Meat cost ribbon (bottom pill)
      inkBox(ctx, x + 8, cardY + cardH - 21, cardW - 16, 17, {
        fill: meatEnough ? C.goldTint : C.vermilionTint,
        border: meatEnough ? C.goldDark : C.vermilion,
        lw: 1.6, r: 8.5
      });
      iconMeat(ctx, x + cardW / 2 - 11, cardY + cardH - 12.5, 6.5);
      txt(ctx, String(def.cost), x + cardW / 2 - 1, cardY + cardH - 12, 12.5, meatEnough ? C.ink : C.vermilionInk, 'left', '700');
    }

    ctx.restore();
    // Hitbox matches the drawn card rect 1:1 and never leaves the dock
    ui.region('hud:summon', x, cardY, cardW, cardH, i);
  }

  // Right SUPER charge button — big vermilion thumb button with charge ring
  const sx = 302, sw = 52, cx = sx + sw / 2;
  const ready = sim.energy >= 100;
  const pressSuper = ui.isPressed('hud:super', sx, cardY);
  const cy = cardY + (pressSuper ? 1 : 0);
  inkBox(ctx, sx, cy, sw, cardH, {
    fill: ready ? C.vermilion : C.surface,
    border: ready ? C.border : C.vermilion,
    lw: 2.4, r: 12, shadow: [0, 3, C.shadow]
  });
  ring(ctx, cx, cy + 31, 19, ready ? 'rgba(252,250,244,0.28)' : C.surfaceAlt, 4);
  if (sim.energy > 0) {
    ctx.strokeStyle = ready ? C.gold : C.vermilion;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy + 31, 19, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamp(sim.energy / 100, 0, 1));
    ctx.stroke();
  }
  drawPowerIcon(ctx, 'burst', cx, cy + 31, 20, ready ? C.onVermilion : C.vermilion);
  display(ctx, ready ? 'READY!' : Math.floor(sim.energy) + '%', cx, cy + 61, ready ? 15 : 14, ready ? C.onVermilion : C.ink, { align: 'center', spacing: 0.4 });
  txt(ctx, 'SUPER', cx, cy + 75, 8.5, ready ? 'rgba(252,250,244,0.85)' : C.inkMuted, 'center', '700');
  ui.region('hud:super', sx, cardY, sw, cardH);

  // First-battle spawn hint sits in the clear strip BELOW ground, never over units
  if (sim.tutSpawn && alive === 0) {
    const bob = Math.sin(time * 5) * 2.5;
    const ax = startX + cardW / 2;
    txt(ctx, 'Tap a warrior card to summon!', W / 2, dockY - 13 + bob * 0.3, 11.5, C.brandInk, 'center', '700');
    line(ctx, ax, dockY - 6, ax, dockY - 1, C.brand, 2.4, 890, 0);
  }
}

export function drawSuperWheel(ctx, ui, sim, save, screenH) {
  ui.pushLayer('overlay');
  const H = screenH || 640;
  ctx.fillStyle = C.scrim;
  ctx.fillRect(0, 0, W, H);
  ui.region('overlay:block', 0, 0, W, H); // swallow taps on dimmed battlefield while picking a power

  const cx = W / 2, cy = Math.round(HEADER_H + (sim.groundY - HEADER_H) * 0.5);
  const r = 120;

  // Paper sticker backdrop behind the wheel
  ctx.fillStyle = C.shadow;
  ctx.beginPath();
  ctx.arc(cx + 4, cy + 4, r + 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = C.surface;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 10, 0, Math.PI * 2);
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
    ctx.fillStyle = locked ? C.surfaceAlt : (i % 2 === 0 ? C.brandTint : C.surface);
    ctx.fill();
    ctx.strokeStyle = C.border;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    const am = (a0 + a1) / 2;
    const ix = cx + Math.cos(am) * 74, iy = cy + Math.sin(am) * 74;
    drawPowerIcon(ctx, p.icon, ix, iy - 9, 26, locked ? C.inkMuted : p.color);
    txt(ctx, p.name, ix, iy + 11, p.name.length > 8 ? 7.5 : 8.5, locked ? C.inkMuted : C.ink, 'center', '700');
    txt(ctx, locked ? 'Stage ' + p.unlockStage : 'TAP', ix, iy + 22, 7.5, locked ? C.vermilionInk : C.brandInk, 'center', '700');

    ui.region('power:cast', 0, 0, 0, 0, p.id, { cx, cy, r: r - 3, r0: 34, a0, a1, full: false });
  }

  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  fillCircle(ctx, cx, cy, 32, C.vermilion);
  ctx.strokeStyle = C.border;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 32, 0, Math.PI * 2);
  ctx.stroke();
  display(ctx, 'SUPER', cx, cy - 6, 14, C.onVermilion, { align: 'center', spacing: 0.4 });
  txt(ctx, 'POWER', cx, cy + 8, 8.5, C.onVermilion, 'center', '700');

  blueButton(ctx, ui, 'power:close', cx - 58, cy + r + 20, 116, 36, 'CLOSE', {
    size: 13, fill: C.surface, color: C.ink, border: C.border, shadow: [0, 3, C.shadow]
  });
  display(ctx, 'CHOOSE A POWER — BATTLE PAUSED', cx, cy - r - 22, 14, C.onBrand, { align: 'center', spacing: 0.8 });

  ui.popLayer();
}

export function drawBattleBanner(ctx, sim) {
  if (!sim.banners.length) return;
  for (let i = 0; i < sim.banners.length; i++) {
    const b = sim.banners[i];
    const alpha = clamp(Math.min(b.life / 0.4, (b.max - b.life) * 5 + 0.2), 0, 1);
    const y = HEADER_H + 74 + i * 26 - (1 - easeOutCubic(1 - b.life / b.max)) * 6;
    display(ctx, b.text, W / 2, y, 22, b.color, {
      align: 'center', outline: C.surface, outlineW: 5, alpha, spacing: 0.8
    });
  }
}
