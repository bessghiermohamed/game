/* Battlefield rendering: interpolated camera & entities, parallax scenery, world FX and HUD. */
import { COLORS as C, LEFT_BASE_X, RIGHT_BASE_X } from '../core/data.js';
import { lerp } from '../core/math.js';
import { drawBattleBackground, drawGroundStrip } from '../render/background.js';
import { drawStickman } from '../render/stickman.js';
import { drawBase, drawHeader, drawBottomNav } from '../render/widgets.js';
import { notifDots } from '../screens/common.js';
import { ring, poly, seg, txt } from '../render/primitives.js';
import { drawBattleTopChrome, drawBattleDock, drawSuperWheel, drawBattleBanner } from './hud.js';

// Reusable draw-order buffer (avoids concat/sort allocations each frame)
const drawBuffer = [];

function drawProjectiles(ctx, sim, alpha) {
  for (let i = 0; i < sim.shots.length; i++) {
    const p = sim.shots[i];
    const x = lerp(p.px, p.x, alpha), y = lerp(p.py, p.y, alpha);
    if (p.weapon === 'bow') {
      const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(ang);
      ctx.strokeStyle = '#26303D';
      ctx.lineWidth = 1.8;
      seg(ctx, -8, 0, 5, 0);
      ctx.fillStyle = '#26303D';
      ctx.beginPath();
      ctx.moveTo(7, 0); ctx.lineTo(2, -2.8); ctx.lineTo(2, 2.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.weapon === 'laser' || p.weapon === 'drone') {
      const tail = p.side === 'left' ? -11 : 11;
      ctx.strokeStyle = '#43B7FF';
      ctx.lineWidth = 3;
      seg(ctx, x + tail, y, x, y);
      ctx.fillStyle = '#D8F4FF';
      ctx.beginPath();
      ctx.arc(x, y, 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#FFD447';
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#E94532';
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
  }
}

function drawEffects(ctx, sim, alpha) {
  for (const e of sim.effects) {
    const t = Math.max(0, e.life / e.max);
    if (e.type === 'ring') {
      ring(ctx, e.x, e.y, e.r, e.color, 2.8, t);
      ring(ctx, e.x, e.y, e.r * 0.62, e.color, 1.4, t * 0.6);
    } else if (e.type === 'bolt') {
      ctx.save();
      ctx.globalAlpha = t;
      ctx.strokeStyle = '#E6C2FF';
      ctx.lineWidth = 5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(e.x1, e.y1);
      ctx.lineTo(e.mx, e.my);
      ctx.lineTo(e.mx2, e.my2);
      ctx.lineTo(e.x2, e.y2);
      ctx.stroke();
      ctx.strokeStyle = e.color;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
    } else if (e.type === 'meteor') {
      // Falling fireball trail converging on impact point
      const prog = 1 - t;
      const sx = lerp(e.x + 95, e.x, prog), sy = lerp(e.y - 290, e.y, prog);
      ctx.save();
      ctx.globalAlpha = Math.min(1, t * 2);
      ctx.strokeStyle = '#FF8A3D';
      ctx.lineWidth = 7;
      ctx.lineCap = 'round';
      seg(ctx, sx + 45, sy - 130 * t, sx, sy);
      ctx.strokeStyle = '#FFD447';
      ctx.lineWidth = 3.5;
      seg(ctx, sx + 25, sy - 70 * t, sx, sy);
      ctx.fillStyle = '#E94532';
      ctx.beginPath();
      ctx.arc(sx, sy, 10 * (0.5 + t * 0.5), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (e.type === 'flash') {
      ctx.save();
      ctx.globalAlpha = t * 0.8;
      ctx.fillStyle = '#FFF3B0';
      ctx.beginPath();
      ctx.arc(e.x, e.y, e.r * (1.4 - t * 0.4), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  for (const a of sim.airstrikes) {
    const ax = lerp(a.px, a.x, alpha == null ? 1 : alpha);
    const ay = a.y + Math.sin(sim.time * 5 + a.phase) * 3;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.scale(a.dir, 1);
    ctx.fillStyle = '#DCE8FF';
    poly(ctx, [[-20, 0], [15, -3], [22, -10], [7, -9], [-3, -15], [-9, -14], [-4, -4]], C.blue, 2, 815, 0.3, true);
    ctx.fillStyle = C.blue;
    ctx.fill();
    ctx.restore();
  }
}

export function renderBattle(ctx, ui, app, alpha) {
  const sim = app.battle;
  if (!sim) return;
  const save = app.save;
  const layout = app.layout;
  const groundY = layout.groundY;

  const camLeft = lerp(sim.cam.px, sim.cam.x, alpha);

  ctx.save();
  if (sim.shakeEnabled && sim.shake > 0 && !save.settings.reducedMotion) {
    const s = sim.shake;
    ctx.translate((Math.sin(sim.time * 91) * s) * 0.6, (Math.cos(sim.time * 77) * s) * 0.6);
  }

  drawBattleBackground(ctx, sim.era, groundY, layout.h, camLeft, sim.time);

  // World space (translated by -camLeft)
  ctx.save();
  ctx.translate(-camLeft, 0);

  drawGroundStrip(ctx, camLeft, sim.viewW, groundY);

  drawBase(ctx, LEFT_BASE_X, groundY, 'left', sim.playerBaseHp / sim.playerBaseMax, sim.era);
  drawBase(ctx, RIGHT_BASE_X, groundY, 'right', sim.enemyBaseHp / sim.enemyBaseMax, sim.era);
  txt(ctx, 'YOU', LEFT_BASE_X, groundY - 103, 9, C.blue, 'center', '700');
  txt(ctx, 'ENEMY', RIGHT_BASE_X, groundY - 103, 9, C.red, 'center', '700');

  // Collect & sort units by depth lane then x (reused array)
  const total = sim.allies.length + sim.enemies.length;
  if (drawBuffer.length < total) {
    for (let i = drawBuffer.length; i < total + 32; i++) drawBuffer.push(null);
  }
  drawBuffer.length = total;
  let idx = 0;
  for (let i = 0; i < sim.allies.length; i++) drawBuffer[idx++] = sim.allies[i];
  for (let i = 0; i < sim.enemies.length; i++) drawBuffer[idx++] = sim.enemies[i];
  drawBuffer.sort((a, b) => (a.lane - b.lane) || (a.x - b.x));

  for (let i = 0; i < drawBuffer.length; i++) {
    const u = drawBuffer[i];
    if (!u) continue;
    const ux = lerp(u.px, u.x, alpha);
    const ulane = lerp(u.plane, u.lane, alpha);
    const uy = groundY + ulane;
    // Frustum cull offscreen units with margin for large bosses
    if (ux < camLeft - 90 || ux > camLeft + sim.viewW + 90) continue;

    drawStickman(ctx, ux, uy, {
      color: u.color,
      facing: u.facing || (u.side === 'left' ? 1 : -1),
      size: u.size,
      stride: u.stride,
      moveBlend: u.moveBlend,
      action: u.action,
      attacking: u.attacking,
      attackT: u.attackT,
      weapon: u.weapon,
      enemy: u.enemy,
      hurt: u.hurt,
      flash: u.flash,
      recoil: u.recoil,
      healAnim: u.healAnim,
      freeze: u.freeze,
      rage: u.rage,
      accent: u.accent,
      accentTail: u.accentTail,
      shield: u.shield,
      flying: u.flying,
      boss: u.boss,
      hpRatio: u.hp / u.maxHp,
      dead: u.dead,
      deadT: u.deadT,
      spawnT: u.spawnT,
      time: sim.time,
      seed: u.uid
    });
  }

  drawProjectiles(ctx, sim, alpha);
  drawEffects(ctx, sim, alpha);

  // Particles
  for (let i = 0; i < sim.particles.length; i++) {
    const p = sim.particles[i];
    ctx.globalAlpha = Math.max(0, p.life / p.max);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Floating damage/reward numbers
  for (let i = 0; i < sim.floaters.length; i++) {
    const f = sim.floaters[i];
    ctx.save();
    ctx.globalAlpha = Math.min(1, f.life * 2.4);
    ctx.font = '700 ' + Math.round(f.size) + 'px "Space Grotesk", "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = C.surface;
    ctx.globalAlpha *= 0.9;
    ctx.lineWidth = 3.2;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.globalAlpha = Math.min(1, f.life * 2.4);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  ctx.restore(); // end world space

  // Screen-space battle HUD
  drawBattleBanner(ctx, sim);
  drawBattleTopChrome(ctx, ui, sim, save, camLeft);

  // Battle header + labeled bottom navigation (same chrome as every menu screen)
  drawHeader(ctx, ui, 'Battle', { back: true, gems: save.gems, coins: save.coins });
  drawBottomNav(ctx, ui, 'battle', notifDots(save), layout.h);

  drawBattleDock(ctx, ui, sim, layout.dockY, layout.h, sim.time);

  if (sim.superOpen) drawSuperWheel(ctx, ui, sim, save, layout.h);

  ctx.restore();
}
