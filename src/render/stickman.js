/* Skeletal stickman renderer with 2-bone IK legs, foot-locked walk cycles and blended poses.
   Poses are computed from continuous quantities (moveBlend, stride, attackT, recoil, hurt)
   rather than discrete state strings, eliminating snaps, leg tangling and foot skating. */
import { COLORS as C } from '../core/data.js';
import { clamp, lerp, solveIK, easeOutCubic, easeInCubic, smoothstep } from '../core/math.js';
import { seg, circle, poly, fillCircle, roundRectPath, mixColor } from './primitives.js';

/* Piecewise keyframe track: keys = [[time, value], ...] sorted by time.
   `curve` selects easing per segment via optional 3rd entry on target key. */
const EASINGS = { lin: t => t, out: easeOutCubic, in: easeInCubic, smooth: smoothstep };

function track(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const k1 = keys[i], k0 = keys[i - 1];
    if (t <= k1[0]) {
      const u = (t - k0[0]) / Math.max(0.0001, k1[0] - k0[0]);
      const fn = EASINGS[k1[2] || 'smooth'] || smoothstep;
      return lerp(k0[1], k1[1], fn(u));
    }
  }
  return keys[keys.length - 1][1];
}

// Melee weapon angle relative to +X (radians): -0.75 idle -> -2.35 cocked overhead -> +0.62 chop
const MELEE_ANGLE_KEYS = [[0, -0.75], [0.32, -2.35, 'out'], [0.5, 0.62, 'in'], [1, -0.75, 'out']];
const MELEE_CROUCH_KEYS = [[0, 0], [0.32, 0.6, 'out'], [0.5, 1, 'out'], [1, 0]];
const MELEE_LEAN_KEYS = [[0, 0], [0.32, -0.12, 'out'], [0.5, 0.22, 'out'], [1, 0]];

export function drawStickman(ctx, x, y, o) {
  const s = o.size || 1;
  const baseCol = o.color || C.blue;
  const facing = o.facing || 1;
  const seed = (o.seed || 1) * 7.13;
  const time = o.time || 0;
  const dead = !!o.dead || o.action === 'dead';
  const deadT = o.deadT || 0;
  const flying = !!o.flying;

  ctx.save();

  // Ground shadow (stays on ground plane even for flying units)
  if (!dead) {
    const hScale = flying ? 0.7 : 1;
    ctx.fillStyle = 'rgba(50,72,105,0.14)';
    ctx.beginPath();
    ctx.ellipse(x, y + 1, 10 * s * hScale, 2.5 * s * hScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(x, y);

  let alpha = 1;
  if (dead) {
    const fall = easeInCubic(Math.min(1, deadT / 0.38));
    const settle = deadT > 0.38 ? Math.sin(Math.min(1, (deadT - 0.38) * 10) * Math.PI) * 0.05 : 0;
    ctx.translate(0, -2 * s);
    ctx.rotate(facing * (fall * 1.52 + settle));
    ctx.translate(0, 2 * s);
    alpha = clamp(1 - Math.max(0, deadT - 0.5) / 0.8, 0, 1);
  }

  const spawnT = o.spawnT == null ? 1 : o.spawnT;
  alpha *= clamp(spawnT * 1.8, 0, 1);
  const spawnScale = 0.55 + 0.45 * easeOutCubic(spawnT);
  ctx.globalAlpha = alpha;
  ctx.scale(facing * spawnScale, spawnScale);

  const flyLift = flying ? (50 * s + Math.sin(time * 3.4 + seed) * 3) : 0;
  ctx.translate(0, -flyLift);

  // Hurt knockback is a smooth positional ease-out, not high-frequency jitter.
  const hurtPush = (o.hurt || 0) * -9 * s;
  const recoil = o.recoil || 0;
  const atkT = o.attackT || 0;
  const attacking = !dead && (o.attacking != null ? o.attacking : o.action === 'attack') && atkT > 0;
  const wp = o.weapon || 'club';
  const isRanged = wp === 'bow' || wp === 'rifle' || wp === 'laser' || wp === 'drone';
  const isMeleeSwing = attacking && !isRanged && wp !== 'staff' && wp !== 'cart';

  const mb = dead ? 0 : clamp(o.moveBlend != null ? o.moveBlend : (o.action === 'walk' ? 1 : 0), 0, 1);
  const stride = o.stride != null ? o.stride : (o.phase || 0);

  // Pose curves
  const swingAngle = isMeleeSwing ? track(atkT, MELEE_ANGLE_KEYS) : -0.75;
  const crouchAmt = isMeleeSwing ? track(atkT, MELEE_CROUCH_KEYS) : (attacking ? 0.25 * Math.sin(atkT * Math.PI) : 0);
  const atkLean = isMeleeSwing ? track(atkT, MELEE_LEAN_KEYS) : (attacking ? Math.sin(atkT * Math.PI) * 0.12 : 0);
  const crouch = crouchAmt * 2.4 * s;

  // Foot-locked stepping: feet plant at y=0 during stance, lift during swing.
  const amp = 7.5 * s * mb;
  const liftMax = 5.2 * s * mb;
  const spread = 1 + crouchAmt * 0.35;
  const backRest = -4.2 * s * spread - (isMeleeSwing ? crouchAmt * 2 * s : 0);
  const frontRest = 4.2 * s * spread + (isMeleeSwing ? crouchAmt * 4 * s : 0);

  const pBack = stride, pFront = stride + Math.PI;
  const fxBack = lerp(backRest, Math.cos(pBack) * amp, mb);
  const fxFront = lerp(frontRest, Math.cos(pFront) * amp, mb);
  const fyBack = -Math.max(0, -Math.sin(pBack)) * liftMax;
  const fyFront = -Math.max(0, -Math.sin(pFront)) * liftMax;

  const bob = Math.abs(Math.sin(stride)) * 1.8 * s * mb;
  const breath = Math.sin(time * 3.1 + seed) * 0.45 * (1 - mb);
  const leanAngle = 0.06 * mb + atkLean;

  const hipX = leanAngle * 10 * s;
  const hipY = -16.5 * s - bob + crouch;
  const Ltorso = 15.5 * s;
  const shX = hipX + Math.sin(leanAngle) * Ltorso;
  const shY = hipY - Math.cos(leanAngle) * Ltorso + breath * 0.5;
  const hx = shX + Math.sin(leanAngle) * 6.5 * s + 0.6 * s;
  const hy = shY - Math.cos(leanAngle) * 8.8 * s;

  // Smooth hurt flash (lerp toward white, never strobe-blinking)
  const col = o.flash > 0.02 ? mixColor(baseCol, '#FFFFFF', o.flash * 0.8) : baseCol;
  const backCol = o.flash > 0.02 ? mixColor(col, C.paper, 0.2) : mixColor(baseCol, '#FFFFFF', 0.22);

  ctx.strokeStyle = col;
  ctx.lineWidth = (o.boss || o.big ? 3.4 : 2.5) * Math.min(1.55, s);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // War cart chassis sits in front on the ground (wheels spin with travel distance)
  if (wp === 'cart') drawCartBody(ctx, s, o.accent || '#E95AA8', stride, mb);

  // Back leg (slightly lighter for depth) + back arm with optional shield
  drawLeg(ctx, hipX - 0.8 * s, hipY, fxBack, fyBack, s, backCol);

  const legSwing = -Math.cos(stride) * 4.5 * s * mb;
  const backHandX = shX - 6.5 * s + legSwing * 0.7 - crouchAmt * 1.5 * s;
  const backHandY = shY + 10.5 * s + breath;
  const backElbow = solveIK(shX - 1.5 * s, shY + 2 * s, backHandX, backHandY, 7.2 * s, 7.2 * s, -1);
  ctx.strokeStyle = backCol;
  ctx.beginPath();
  ctx.moveTo(shX - 1.5 * s, shY + 2 * s);
  ctx.lineTo(backElbow.kx, backElbow.ky);
  ctx.lineTo(backHandX, backHandY);
  ctx.stroke();

  // Torso
  ctx.strokeStyle = col;
  seg(ctx, hipX, hipY, shX, shY);

  // Front leg (full color, drawn over hip joint)
  drawLeg(ctx, hipX + 0.8 * s, hipY, fxFront, fyFront, s, col);

  // Head (stable per-unit seed so outline never boils frame-to-frame)
  const lw = ctx.lineWidth;
  circle(ctx, hx, hy, 6.2 * s, col, Math.max(2, lw * 0.88), null, 200 + (seed % 97), 0.22);
  ctx.lineWidth = lw;

  // Face (local +X is forward)
  ctx.fillStyle = o.enemy ? '#1F2A38' : col;
  fillCircle(ctx, hx + 2.4 * s, hy - 0.5 * s, 1.05 * s, ctx.fillStyle);
  fillCircle(ctx, hx + 4.5 * s, hy - 0.5 * s, 1.0 * s, ctx.fillStyle);
  if (o.enemy) {
    // determined brow
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.4 * s;
    seg(ctx, hx + 1.2 * s, hy - 3 * s, hx + 5.2 * s, hy - 2.1 * s);
    ctx.lineWidth = lw;
  }

  // Headband + fluttering tail ribbons (flutter rate scales with real speed)
  if (o.accent) {
    ctx.strokeStyle = o.accent;
    ctx.lineWidth = 2.3 * s;
    seg(ctx, hx - 5.6 * s, hy - 3.4 * s, hx + 5.6 * s, hy - 3.8 * s);
    ctx.lineWidth = lw;
    if (o.accentTail !== false) {
      const flutter = Math.sin(time * (8 + mb * 10) + seed) * (1.2 + mb * 2.2);
      const tailY = hy - 2.8 * s;
      const tx1 = hx - 11 * s - mb * 3 * s, ty1 = tailY + 2 * s + flutter;
      const tx2 = hx - 14 * s - mb * 4 * s, ty2 = tailY - 1 * s + flutter * 1.3;
      ctx.strokeStyle = o.accent;
      ctx.lineWidth = 1.9 * s;
      seg(ctx, hx - 5.4 * s, tailY, tx1, ty1);
      seg(ctx, hx - 5.4 * s, tailY + 0.8 * s, tx2, ty2);
      ctx.lineWidth = lw;
    }
  }

  // Shield on back arm
  if (o.shield) {
    ctx.save();
    ctx.fillStyle = o.accent || '#D6E2FF';
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.ellipse(backHandX - 1.5 * s, backHandY + 1 * s, 5.4 * s, 8.6 * s, 0.12, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // Front weapon arm: compute hand target & weapon angle per weapon family
  let handX, handY, weaponAngle;
  let pull = 0;

  if (isMeleeSwing) {
    const reach = track(atkT, [[0, 7], [0.32, 4], [0.5, 15], [1, 7]]);
    const lift = track(atkT, [[0, 10], [0.32, 5], [0.5, 8], [1, 10]]);
    handX = shX + reach * s;
    handY = shY + lift * s;
    weaponAngle = swingAngle;
  } else if (wp === 'bow') {
    pull = attacking ? track(atkT, [[0, 0], [0.34, 1, 'out'], [0.44, 1, 'lin'], [0.55, 0, 'out'], [1, 0]]) : 0;
    handX = shX + (10 - recoil * 1.5) * s;
    handY = shY + 5.5 * s + Math.sin(stride) * 1.2 * s * mb;
    weaponAngle = -0.04 - pull * 0.04;
  } else if (isRanged) {
    handX = shX + (8.5 - recoil * 3.2) * s;
    handY = shY + 6.5 * s + Math.sin(stride) * 1.2 * s * mb;
    weaponAngle = -0.04 - recoil * 0.12;
  } else if (wp === 'staff') {
    const castLift = o.healAnim > 0 ? (o.healAnim / 0.45) : (attacking ? Math.sin(atkT * Math.PI) : 0);
    handX = shX + (6 + castLift * 2) * s;
    handY = shY + (10 - castLift * 5) * s;
    weaponAngle = -1.25 - castLift * 0.35;
  } else if (wp === 'cart') {
    handX = shX + 12 * s;
    handY = shY + 11 * s;
    weaponAngle = -0.2;
  } else {
    // Idle / walk weapon arm counter-swings against legs
    const armSw = Math.sin(stride) * 4.5 * s * mb;
    handX = shX + (6.5 * s) + armSw;
    handY = shY + 10 * s - Math.abs(Math.cos(stride)) * 1.5 * s * mb;
    weaponAngle = -0.75 + Math.sin(stride) * 0.08 * mb;
  }

  // Elbow bends naturally backward (bend = -1)
  const frontShoulderX = shX + 1.5 * s, frontShoulderY = shY + 2 * s;
  const elbow = solveIK(frontShoulderX, frontShoulderY, handX, handY, 7.4 * s, 7.4 * s, -1);
  ctx.strokeStyle = col;
  ctx.beginPath();
  ctx.moveTo(frontShoulderX, frontShoulderY);
  ctx.lineTo(elbow.kx, elbow.ky);
  ctx.lineTo(handX, handY);
  ctx.stroke();

  // Melee slash arc (translucent swoosh behind weapon during strike phase)
  if (isMeleeSwing && atkT > 0.3 && atkT < 0.58) {
    const fade = Math.sin(((atkT - 0.3) / 0.28) * Math.PI);
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5.5 * s;
    ctx.globalAlpha = fade * 0.75;
    ctx.beginPath();
    ctx.arc(shX, shY + 4 * s, 23 * s, swingAngle - 0.9, swingAngle + 0.15);
    ctx.stroke();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5 * s;
    ctx.globalAlpha = fade * 0.4;
    ctx.stroke();
    ctx.restore();
  }

  drawWeapon(ctx, handX, handY, wp, s, col, weaponAngle, pull, recoil, time, o);

  // Status visuals
  if ((o.freeze || 0) > 0) {
    ctx.fillStyle = 'rgba(105,199,255,0.24)';
    ctx.strokeStyle = '#5BBEFF';
    ctx.lineWidth = 1.6;
    roundRectPath(ctx, -13 * s, -52 * s, 26 * s, 54 * s, 3);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.lineWidth = 1.4;
    seg(ctx, -9 * s, -44 * s, -3 * s, -30 * s);
  }
  if ((o.rage || 0) > 0 && !dead) {
    ctx.strokeStyle = 'rgba(233,69,50,0.75)';
    ctx.lineWidth = 1.6 * s;
    for (let i = 0; i < 3; i++) {
      const rx = -8 * s + i * 7 * s;
      const wave = Math.sin(time * 16 + i * 2 + seed) * 2 * s;
      seg(ctx, rx, hy - 11 * s, rx + wave, hy - 17 * s);
    }
  }

  ctx.restore();

  // Health bar in unmirrored screen coordinates
  const hp = o.hpRatio;
  if (!dead && hp != null && hp < 0.999 && hp > 0) {
    const bw = Math.min(40, 24 * s), bh = 3.5;
    const bx = x - bw / 2;
    const by = y - (flying ? 104 : 56) * s - ((o.boss || o.big) ? 14 : 0);
    ctx.fillStyle = C.hpTrack || '#E3DAC8';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = o.enemy ? C.red : C.blue;
    ctx.fillRect(bx, by, bw * clamp(hp, 0, 1), bh);
  }
}

function drawLeg(ctx, hx, hy, fx, fy, s, color) {
  const ik = solveIK(hx, hy, fx, fy, 9.2 * s, 9.2 * s, 1);
  ctx.strokeStyle = color;
  ctx.beginPath();
  ctx.moveTo(hx, hy);
  ctx.lineTo(ik.kx, ik.ky);
  ctx.lineTo(ik.fx, ik.fy);
  ctx.stroke();
  // tiny foot toe
  ctx.beginPath();
  ctx.moveTo(ik.fx - 0.8 * s, ik.fy);
  ctx.lineTo(ik.fx + 2.6 * s, ik.fy);
  ctx.stroke();
}

function drawCartBody(ctx, s, acc, stride, mb) {
  ctx.save();
  ctx.strokeStyle = acc;
  ctx.fillStyle = '#FFF2F8';
  ctx.lineWidth = 2 * s;
  roundRectPath(ctx, 10 * s, -19 * s, 26 * s, 13 * s, 3);
  ctx.fill();
  ctx.stroke();
  // cannon barrel
  ctx.strokeStyle = '#5A6472';
  ctx.lineWidth = 4 * s;
  seg(ctx, 26 * s, -14 * s, 41 * s, -18 * s);
  // rotating wheels
  for (const wx of [15 * s, 31 * s]) {
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = acc;
    ctx.lineWidth = 1.8 * s;
    ctx.beginPath();
    ctx.arc(wx, -4 * s, 4.5 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    const a = stride * 0.9 + wx;
    ctx.lineWidth = 1.2 * s;
    seg(ctx, wx + Math.cos(a) * 3.6 * s, -4 * s + Math.sin(a) * 3.6 * s, wx - Math.cos(a) * 3.6 * s, -4 * s - Math.sin(a) * 3.6 * s);
  }
  ctx.restore();
}

function drawWeapon(ctx, hx, hy, wp, s, col, ang, pull, recoil, time, o) {
  ctx.save();
  ctx.translate(hx, hy);
  ctx.rotate(ang);
  ctx.strokeStyle = col;
  ctx.fillStyle = col;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const lw = Math.max(1.8, 2.2 * s);
  ctx.lineWidth = lw;

  switch (wp) {
    case 'broom':
      seg(ctx, -4 * s, 0, 17 * s, 0);
      ctx.fillStyle = '#D9B27A';
      ctx.strokeStyle = col;
      ctx.beginPath();
      ctx.moveTo(15 * s, -3 * s);
      ctx.lineTo(25 * s, -6 * s);
      ctx.lineTo(25 * s, 6 * s);
      ctx.lineTo(15 * s, 3 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.lineWidth = 1;
      for (let i = -1; i <= 1; i++) seg(ctx, 17 * s, i * 1.5 * s, 24 * s, i * 2.5 * s);
      break;
    case 'club':
      seg(ctx, -3 * s, 0, 16 * s, 0);
      ctx.lineWidth = lw * 1.5;
      seg(ctx, 12 * s, 0, 19 * s, 0);
      circle(ctx, 18 * s, 0, 4 * s, col, lw * 0.8, null, 310, 0.15);
      break;
    case 'bone':
      ctx.lineWidth = lw * 1.6;
      seg(ctx, -2 * s, 0, 19 * s, 0);
      ctx.lineWidth = lw * 0.9;
      circle(ctx, 20 * s, -2.5 * s, 2.6 * s, col, lw * 0.8, null, 311, 0);
      circle(ctx, 20 * s, 2.5 * s, 2.6 * s, col, lw * 0.8, null, 312, 0);
      circle(ctx, -3 * s, -2.2 * s, 2.2 * s, col, lw * 0.7, null, 313, 0);
      break;
    case 'sword':
      ctx.lineWidth = lw * 1.2;
      seg(ctx, -4 * s, 0, 20 * s, 0);
      ctx.lineWidth = lw;
      seg(ctx, 0, -4.5 * s, 0, 4.5 * s); // crossguard
      ctx.fillStyle = '#EEF4FF';
      ctx.beginPath();
      ctx.moveTo(2 * s, -1.6 * s);
      ctx.lineTo(20 * s, -1.2 * s);
      ctx.lineTo(24 * s, 0);
      ctx.lineTo(20 * s, 1.2 * s);
      ctx.lineTo(2 * s, 1.6 * s);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    case 'axe':
      ctx.lineWidth = lw * 1.15;
      seg(ctx, -3 * s, 0, 20 * s, 0);
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(12 * s, 0);
      ctx.quadraticCurveTo(22 * s, 2 * s, 25 * s, -8 * s);
      ctx.lineTo(14 * s, -8 * s);
      ctx.closePath();
      ctx.fill();
      break;
    case 'bow':
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(1 * s, -11 * s);
      ctx.quadraticCurveTo(8 * s, 0, 1 * s, 11 * s);
      ctx.stroke();
      const nockX = -pull * 7 * s;
      ctx.lineWidth = 1.1 * s;
      ctx.beginPath();
      ctx.moveTo(1 * s, -11 * s);
      ctx.lineTo(nockX, 0);
      ctx.lineTo(1 * s, 11 * s);
      ctx.stroke();
      if (pull > 0.12) {
        ctx.lineWidth = 1.6 * s;
        seg(ctx, nockX - 2 * s, 0, 16 * s, 0);
        poly(ctx, [[13 * s, -2.5 * s], [17 * s, 0], [13 * s, 2.5 * s]], col, 1.4 * s, 340, 0);
      }
      break;
    case 'staff':
      seg(ctx, -4 * s, 0, 19 * s, 0);
      if (o.healAnim > 0 || pull > 0) {
        fillCircle(ctx, 21 * s, 0, 8 * s, C.green, 0.22);
      }
      fillCircle(ctx, 21 * s, 0, 4.2 * s, C.green);
      ctx.strokeStyle = col;
      ctx.lineWidth = 1.6 * s;
      ctx.stroke();
      break;
    case 'rifle':
    case 'laser': {
      ctx.strokeStyle = '#26303D';
      ctx.lineWidth = 3.4 * s;
      seg(ctx, -5 * s, 0.5 * s, 19 * s, -0.5 * s);
      ctx.lineWidth = 2 * s;
      seg(ctx, -2 * s, 1 * s, -4 * s, 5 * s);
      if (wp === 'laser') {
        ctx.strokeStyle = '#43B7FF';
        ctx.lineWidth = 2 * s;
        seg(ctx, 8 * s, -0.5 * s, 23 * s, -0.8 * s);
      }
      if (recoil > 0.35) {
        const f = (recoil - 0.35) / 0.65;
        fillCircle(ctx, 23 * s, -0.5 * s, 6 * s * f, '#FFD447', f);
        fillCircle(ctx, 22 * s, -0.5 * s, 3 * s * f, '#FFFFFF', f);
      }
      break;
    }
    case 'cart':
      // hands grip push-bar of cart (cart chassis drawn separately)
      ctx.strokeStyle = o.accent || '#E95AA8';
      ctx.lineWidth = 2.2 * s;
      seg(ctx, -3 * s, 0, 4 * s, 0);
      break;
    case 'drone':
      // compact pulse blaster
      ctx.strokeStyle = col;
      ctx.fillStyle = '#EAF2FF';
      roundRectPath(ctx, -4 * s, -3.5 * s, 18 * s, 7 * s, 3);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#43B7FF';
      ctx.lineWidth = 2 * s;
      seg(ctx, 13 * s, 0, 20 * s, 0);
      if (recoil > 0.4) fillCircle(ctx, 22 * s, 0, 4 * s * recoil, '#43B7FF', recoil);
      break;
    case 'titan':
      ctx.lineWidth = lw * 1.6;
      seg(ctx, -4 * s, 0, 22 * s, 0);
      circle(ctx, 23 * s, 0, 7 * s, col, lw * 1.2, '#DCE6F5', 390, 0.2);
      break;
  }
  ctx.restore();
}
