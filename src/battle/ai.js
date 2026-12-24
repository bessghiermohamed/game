/* Unit AI, velocity-smoothed locomotion, crowd separation and timed strike resolution. */
import { COLORS as C, LEFT_BASE_X, RIGHT_BASE_X } from '../core/data.js';
import { clamp, damp, compact } from '../core/math.js';
import { makeUnit, damageUnit, damageBase, addFloater, addParticles, addRing, findNearestFoe } from './combat.js';

const RANGED_WEAPONS = new Set(['bow', 'rifle', 'laser', 'drone', 'cart']);

export function spawnEnemy(sim, def) {
  const lane = sim.rand() * 18 - 9;
  const u = makeUnit(sim, def, 'right', RIGHT_BASE_X - 28 - sim.rand() * 18, lane);
  sim.enemies.push(u);
  return u;
}

function startAttack(sim, u, target, isBase, isHeal) {
  u.attackDur = clamp(u.cd * 0.62, 0.3, 0.68);
  u.attacking = true;
  u.attackT = 0.001;
  u.atkTimer = u.cd;
  u.facing = target && !isBase ? (target.x >= u.x ? 1 : -1) : (u.side === 'left' ? 1 : -1);
  const crit = u.side === 'left' && sim.rand() < sim.bonus.crit;
  const dmg = u.dmg * (crit ? 1.8 : 1) * (u.rage > 0 ? 1.55 : 1);
  u.pending = {
    t: u.attackDur * (RANGED_WEAPONS.has(u.weapon) ? 0.34 : 0.36),
    target,
    isBase: !!isBase,
    crit,
    dmg,
    heal: !!isHeal
  };
}

function fireStrike(sim, u, p) {
  if (u.dead || sim.ended) return;
  const dir = u.facing || (u.side === 'left' ? 1 : -1);
  const ground = sim.groundY + u.lane;

  if (p.heal) {
    const ally = p.target;
    if (!ally || ally.dead) return;
    const healMul = (u.side === 'left' ? (1 + (sim.baseLevels.spawnLvl || 0) * 0.12) * sim.diff : sim.stageScale * 0.8 * sim.diff);
    const amount = Math.round(u.heal * healMul);
    ally.hp = Math.min(ally.maxHp, ally.hp + amount);
    u.healAnim = 0.45;
    addFloater(sim, '+' + amount, ally.x, sim.groundY + ally.lane - 52 * ally.size, C.green, 12);
    addParticles(sim, ally.x, sim.groundY + ally.lane - 26, C.green, 6, 0.8);
    addRing(sim, ally.x, sim.groundY + ally.lane, 18, C.green, 0.35);
    sim.hooks.sound('heal');
    return;
  }

  if (RANGED_WEAPONS.has(u.weapon)) {
    const sx = u.x + dir * 16 * u.size;
    const sy = ground - (u.flying ? 58 : 31) * u.size;
    const tx = p.isBase ? (u.side === 'left' ? RIGHT_BASE_X : LEFT_BASE_X) : (p.target ? p.target.x : u.x + dir * u.range);
    const targetAlive = p.target && !p.target.dead;
    const ty = p.isBase
      ? sim.groundY - 26
      : (targetAlive ? sim.groundY + p.target.lane - (p.target.flying ? 58 : 30) * p.target.size : ground - 26);
    sim.shots.push({
      x: sx, y: sy, px: sx, py: sy,
      tx, ty, target: p.target || null, isBase: p.isBase,
      dmg: p.dmg, crit: p.crit, side: u.side, splash: u.splash,
      speed: u.weapon === 'bow' ? 340 : 560,
      weapon: u.weapon, life: 2.2, done: false
    });
    if (sim.shots.length > 300) sim.shots.splice(0, sim.shots.length - 300);
    u.recoil = 1;
    sim.hooks.sound('shoot');
    return;
  }

  // Melee impact lands on the strike frame (after windup), with weighty impact feedback.
  sim.hooks.sound('slash');
  if (p.isBase) {
    const targetSide = u.side === 'left' ? 'right' : 'left';
    damageBase(sim, targetSide, p.dmg);
    addParticles(sim, u.side === 'left' ? RIGHT_BASE_X - 16 : LEFT_BASE_X + 16, sim.groundY - 24, C.red, 5, 1);
    return;
  }

  const target = p.target;
  if (!target || target.dead) return;
  if (Math.abs(target.x - u.x) > u.range + 34) return; // target escaped the swing
  damageUnit(sim, target, p.dmg, u.side, p.crit);
  if (!target.dead && !target.flying) target.vx += dir * 14; // subtle hit impulse, smoothed by motor

  if (u.splash > 0) {
    const foes = u.side === 'left' ? sim.enemies : sim.allies;
    for (let i = 0; i < foes.length; i++) {
      const t = foes[i];
      if (t !== target && !t.dead && Math.abs(t.x - target.x) <= u.splash) {
        damageUnit(sim, t, p.dmg * 0.55, u.side, false);
      }
    }
    addRing(sim, target.x, sim.groundY + target.lane - 18, u.splash, C.gold, 0.3);
  }
}

function updateUnit(sim, u, foes, dir, dt) {
  if (u.dead) {
    u.deadT += dt;
    u.vx = damp(u.vx, 0, 10, dt);
    u.x += u.vx * dt;
    u.moveBlend = 0;
    u.action = 'dead';
    return;
  }

  u.spawnT = Math.min(1, u.spawnT + dt * 4.5);
  u.hurt = Math.max(0, u.hurt - dt);
  u.flash = Math.max(0, u.flash - dt * 6);
  u.recoil = Math.max(0, u.recoil - dt * 8);
  u.healAnim = Math.max(0, u.healAnim - dt);
  u.freeze = Math.max(0, u.freeze - dt);
  u.rage = u.rage > 0 ? Math.max(0, u.rage - dt) : 0;
  if (u.side === 'left' && sim.rageTimer > 0) u.rage = Math.max(u.rage, 0.15);
  u.atkTimer = Math.max(0, u.atkTimer - dt);

  if (u.attacking) {
    u.attackT += dt / u.attackDur;
    if (u.attackT >= 1) { u.attackT = 0; u.attacking = false; }
  }

  if (u.freeze > 0) {
    u.vx = 0;
    u.x = u.px; // frozen solid: no interpolation drift
    u.moveBlend = 0;
    u.action = 'idle';
    return;
  }

  // Windup strike lands on its scheduled frame.
  if (u.pending) {
    u.pending.t -= dt;
    if (u.pending.t <= 0) {
      const p = u.pending;
      u.pending = null;
      fireStrike(sim, u, p);
      if (sim.ended) return;
    }
  }

  // Shaman heal priority when a nearby squadmate is hurt.
  if (u.heal > 0 && u.atkTimer <= 0 && !u.pending) {
    let patient = null, lowestRatio = 0.98;
    for (let i = 0; i < sim.healGroup.length; i++) {
      const a = sim.healGroup[i];
      if (a.dead || a === u) continue;
      if (Math.abs(a.x - u.x) > u.healRange || Math.abs(a.lane - u.lane) > 22) continue;
      const ratio = a.hp / a.maxHp;
      if (ratio < lowestRatio) { lowestRatio = ratio; patient = a; }
    }
    if (patient) {
      startAttack(sim, u, patient, false, true);
      u.vx = damp(u.vx, 0, 20, dt);
      u.moveBlend = damp(u.moveBlend, 0, 16, dt);
      u.x += u.vx * dt;
      u.action = 'attack';
      return;
    }
  }

  const foe = findNearestFoe(foes, u.x);
  const baseX = u.side === 'left' ? RIGHT_BASE_X : LEFT_BASE_X;
  const foeDist = foe ? Math.abs(foe.x - u.x) : Infinity;
  const baseDist = Math.abs(baseX - u.x);

  const foeInRange = foe && foeDist <= u.range;
  const baseInRange = baseDist <= u.range + 22;

  u.shoved = Math.max(0, (u.shoved || 0) - dt);
  let desiredVx = 0;
  if (u.shoved > 0) {
    // Shockwave knockback: smooth decelerating slide backward instead of teleporting.
    u.vx = damp(u.vx, -u.facing * 135, 6, dt);
    u.x = clamp(u.x + u.vx * dt, LEFT_BASE_X + 18, RIGHT_BASE_X - 18);
    u.lane = damp(u.lane, u.laneTarget, 3.5, dt);
    return;
  }
  if (foeInRange || baseInRange) {
    // Brake to a smooth stop at weapon range.
    u.facing = foeInRange ? (foe.x >= u.x ? 1 : -1) : (dir > 0 ? 1 : -1);
    if (u.atkTimer <= 0 && !u.pending) {
      startAttack(sim, u, foeInRange ? foe : null, !foeInRange && baseInRange, false);
    }
  } else {
    const moveDir = foe ? (foe.x >= u.x ? 1 : -1) : dir;
    u.facing = moveDir;
    const rageBoost = u.rage > 0 ? 1.25 : 1;
    const windupSlow = u.pending ? 0.45 : 1; // ease off while swinging without full stop
    desiredVx = moveDir * u.speed * rageBoost * windupSlow;
  }

  // Smooth acceleration & braking (no instant velocity snaps).
  const accelRate = Math.abs(desiredVx) > Math.abs(u.vx) ? 11 : 20;
  u.vx = damp(u.vx, desiredVx, accelRate, dt);
  if (desiredVx === 0 && Math.abs(u.vx) < 0.7) u.vx = 0;
  u.x += u.vx * dt;
  u.x = clamp(u.x, LEFT_BASE_X + 18, RIGHT_BASE_X - 18);

  // Gentle drift toward preferred lane so squads spread naturally.
  const targetLane = u.laneTarget + (u.flying ? Math.sin(sim.time * 2.2 + u.stride) * 2 : 0);
  u.lane = damp(u.lane, targetLane, 3.5, dt);
}

/*
 * Soft crowd separation: prevents warriors stacking into one overlapping point
 * while still letting formations pack tightly in melee. Works on (x, lane) with
 * lane weighted so units in different rows can pass more freely.
 */
function applySeparation(sim, dt) {
  const aList = sim.allies, eList = sim.enemies;
  const groups = [aList, eList];
  // Same-side spacing (generous formation breathing room)
  for (const list of groups) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dead || a.freeze > 0) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dead || b.freeze > 0 || a.flying !== b.flying) continue;
        separatePair(a, b, (a.radius + b.radius) * 1.5 + 4, dt);
      }
    }
  }
  // Opposing body-blocking so melee lines do not walk through each other
  for (let i = 0; i < aList.length; i++) {
    const a = aList[i];
    if (a.dead || a.freeze > 0 || a.flying) continue;
    for (let j = 0; j < eList.length; j++) {
      const b = eList[j];
      if (b.dead || b.freeze > 0 || b.flying) continue;
      const minGap = (a.radius + b.radius) * 1.05;
      if (Math.abs(a.x - b.x) < minGap + 2) separatePair(a, b, minGap, dt, 3.2);
    }
  }
}

function separatePair(a, b, minX, dt, minLane = 4.5) {
  const dx = b.x - a.x;
  if (Math.abs(dx) >= minX) return;
  const dl = b.lane - a.lane;
  const laneWeight = clamp(1 - Math.abs(dl) / 14, 0.3, 1);
  const overlap = (minX - Math.abs(dx)) * laneWeight;
  if (overlap <= 0) return;

  const relax = 1 - Math.exp(-18 * dt);
  // dirB points from a toward b; positive separation movement moves b by +dirB and a by -dirB.
  const dirB = dx === 0 ? (a.uid < b.uid ? 1 : -1) : (dx > 0 ? 1 : -1);
  const lo = LEFT_BASE_X + 18, hi = RIGHT_BASE_X - 18;
  const corr = overlap * relax;

  // Positional projection with wall transfer: if one unit is pinned against an arena
  // boundary, its blocked displacement is transferred to the partner instead of vanishing.
  let nbx = clamp(b.x + dirB * (corr * 0.5), lo, hi);
  const gotB = (nbx - b.x) * dirB;
  const wantA = corr - Math.max(0, gotB);
  let nax = clamp(a.x - dirB * wantA, lo, hi);
  const gotA = (a.x - nax) * dirB;
  const rem = wantA - gotA;
  if (rem > 1e-4) nbx = clamp(nbx + dirB * rem, lo, hi);
  a.x = nax;
  b.x = nbx;

  // Encourage slightly different depth lanes when packed tightly.
  if (Math.abs(dl) < minLane) {
    const lSign = dl === 0 ? (a.uid < b.uid ? -1 : 1) : (dl > 0 ? 1 : -1);
    a.lane = clamp(a.lane - lSign * 0.8, -10, 10);
    b.lane = clamp(b.lane + lSign * 0.8, -10, 10);
  }
}

export function updateArmies(sim, dt) {
  sim.healGroup = sim.allies;
  for (let i = 0; i < sim.allies.length; i++) {
    const u = sim.allies[i];
    updateUnit(sim, u, sim.enemies, 1, dt);
    if (sim.ended) break;
  }
  if (!sim.ended) {
    sim.healGroup = sim.enemies;
    for (let i = 0; i < sim.enemies.length; i++) {
      const u = sim.enemies[i];
      updateUnit(sim, u, sim.allies, -1, dt);
      if (sim.ended) break;
    }
  }

  if (!sim.ended) applySeparation(sim, dt);

  // Locomotion blend & foot-locked stride advance derived from ACTUAL displacement.
  for (const list of [sim.allies, sim.enemies]) {
    for (let i = 0; i < list.length; i++) {
      const u = list[i];
      if (u.dead) continue;
      if (u.freeze > 0) { u.action = 'idle'; continue; }
      const moved = Math.abs(u.x - u.px);
      const speedNow = dt > 0 ? moved / dt : 0;
      const targetBlend = clamp(speedNow / Math.max(1, u.speed * 0.55), 0, 1);
      u.moveBlend = damp(u.moveBlend, targetBlend, 16, dt);
      if (!u.flying && u.moveBlend > 0.03) {
        // Stride frequency tied to distance travelled -> feet do not skate on ground.
        const strideAmp = 7.5 * u.size;
        u.stride += (moved * Math.PI) / (2 * strideAmp);
      }
      u.action = u.shoved > 0 || u.attacking ? (u.shoved > 0 ? 'idle' : 'attack') : (u.moveBlend > 0.15 ? 'walk' : 'idle');
    }
  }

  const keepCorpse = u => !u.dead || u.deadT < 1.35;
  compact(sim.allies, keepCorpse);
  compact(sim.enemies, keepCorpse);
}
