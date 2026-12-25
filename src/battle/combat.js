/* Low-level combat primitives: unit construction, damage, healing and transient FX buffers.
   Operates only on the passed BattleSim instance — no global state, no DOM. */
import { surfaceColor } from '../core/theme.js';
import { COLORS as C, ERAS, LEFT_BASE_X, RIGHT_BASE_X } from '../core/data.js';
import { clamp } from '../core/math.js';

let nextUid = 1;

export function trimFx(arr, max) {
  if (arr.length > max) arr.splice(0, arr.length - max);
}

export function addFloater(sim, text, x, y, color, size, vy) {
  sim.floaters.push({
    text, x, y,
    color: color || C.ink,
    size: size || 12,
    life: 0.95, max: 0.95,
    vy: vy == null ? -42 : vy
  });
  trimFx(sim.floaters, 70);
}

export function addParticles(sim, x, y, color, n, spread) {
  const s = spread || 1;
  for (let i = 0; i < n; i++) {
    const a = sim.rand() * Math.PI * 2;
    const sp = (0.35 + sim.rand() * 0.65) * 85 * s;
    sim.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 45 * s,
      r: 1.3 + sim.rand() * 2.1,
      color,
      life: 0.32 + sim.rand() * 0.32,
      max: 0.64
    });
  }
  trimFx(sim.particles, 420);
}

export function addRing(sim, x, y, r, color, life) {
  sim.effects.push({ type: 'ring', x, y, r: 4, maxR: r, color, life: life || 0.45, max: life || 0.45 });
  trimFx(sim.effects, 100);
}

export function addBolt(sim, x1, y1, x2, y2, color) {
  // Precompute jagged midpoint once so lightning does not flicker randomly per render frame.
  const mx = (x1 + x2) * 0.5 + (sim.rand() - 0.5) * 34;
  const my = (y1 + y2) * 0.5 + (sim.rand() - 0.5) * 30;
  const mx2 = x2 * 0.25 + x1 * 0.75 + (sim.rand() - 0.5) * 24;
  const my2 = y2 * 0.25 + y1 * 0.75 + (sim.rand() - 0.5) * 22;
  sim.effects.push({ type: 'bolt', x1, y1, mx, my, mx2, my2, x2, y2, color: color || C.purple, life: 0.3, max: 0.3 });
  trimFx(sim.effects, 100);
}

export function chargeEnergy(sim, amount) {
  if (amount <= 0 || sim.ended) return;
  const mul = 1 + (sim.baseLevels.superCharge || 0) * 0.08;
  sim.energy = Math.min(100, sim.energy + amount * mul * sim.bonus.superMul);
}

export function makeUnit(sim, def, side, x, lane, extra) {
  const isAlly = side === 'left';
  const lvlMul = isAlly ? 1 + (sim.baseLevels.spawnLvl || 0) * 0.12 : 1;
  const eraMul = 1 + sim.era * 0.15;
  const hpMul = isAlly ? lvlMul * sim.bonus.healthMul * sim.diff : sim.stageScale * 0.72 * sim.diff * eraMul;
  const dmgMul = isAlly ? lvlMul * sim.bonus.damageMul * sim.diff : sim.stageScale * 0.62 * sim.diff * eraMul;
  const hp = Math.round(def.hp * hpMul);
  const laneVal = lane == null ? (sim.rand() * 18 - 9) : lane;
  const dir = isAlly ? 1 : -1;

  return Object.assign({
    uid: nextUid++,
    id: def.id || def.name,
    name: def.name,
    side,
    enemy: !isAlly,
    x,
    px: x,
    lane: laneVal,
    plane: laneVal,
    laneTarget: laneVal,
    vx: dir * (def.speed || 40) * 0.6, // gentle initial march speed; smoothly accelerated
    facing: dir,
    hp,
    maxHp: hp,
    dmg: def.dmg * dmgMul,
    range: def.range,
    speed: def.speed,
    cd: def.cd / (isAlly ? sim.bonus.speedMul : 1),
    atkTimer: def.cd * 0.25,
    attackT: 0,
    attackDur: 0.45,
    attacking: false,
    pending: null, // windup strike resolved on impact frame
    action: 'walk',
    stride: sim.rand() * Math.PI * 2,
    moveBlend: 0.7,
    weapon: def.weapon,
    size: def.size || 1,
    radius: 9 * (def.size || 1) + (def.boss ? 8 : 0),
    splash: def.splash || 0,
    heal: def.heal || 0,
    healRange: def.healRange || 0,
    flying: !!def.flying,
    shield: !!def.shield || def.weapon === 'sword',
    accent: def.accent || null,
    accentTail: !!def.accentTail,
    hurt: 0, flash: 0, freeze: 0, rage: 0, recoil: 0, healAnim: 0,
    dead: false, deadT: 0, spawnT: 0,
    color: isAlly ? C.blue : surfaceColor(ERAS[sim.era].enemyColor),
    reward: def.reward || Math.round(6 + sim.stage * 1.5),
    boss: !!def.boss
  }, extra || {});
}

export function damageUnit(sim, u, amount, fromSide, isCrit, fromPower = false) {
  if (!sim || sim.ended || !u || u.dead || amount <= 0) return;
  // Armor reduces incoming damage on the player's OWN units only.
  const armor = u.side === 'left' ? sim.bonus.armor : 0;
  const final = Math.max(1, Math.round(amount * (1 - armor)));
  u.hp -= final;
  u.hurt = 0.22;
  u.flash = 1;
  const hitY = sim.groundY + u.lane - (u.flying ? 52 : 44) * u.size;
  addFloater(sim, (isCrit ? '!' : '') + final, u.x + (sim.rand() - 0.5) * 12, hitY,
    isCrit ? C.purple : (u.enemy ? C.ink : C.red), isCrit ? 14 : 11);
  addParticles(sim, u.x, hitY + 8 * u.size, C.red, isCrit ? 6 : 3, 0.9);
  sim.hooks.sound('hit');

  // Superpower damage never refills the super meter (prevents infinite self-chaining).
  if (fromSide === 'left' && !fromPower) chargeEnergy(sim, final * 0.11);

  if (u.hp <= 0) {
    u.hp = 0;
    u.dead = true;
    u.deadT = 0;
    u.action = 'dead';
    u.pending = null;
    u.attacking = false;
    sim.hooks.sound('death');
    addParticles(sim, u.x, sim.groundY + u.lane - 20 * u.size, C.red, u.boss ? 16 : 8, 1.4);
    if (u.enemy) {
      sim.kills++;
      sim.hooks.stat('kills', 1);
      sim.hooks.daily('kill', 1);
      const coinGain = Math.round(u.reward * (1 + (sim.baseLevels.coinBoost || 0) * 0.1) * sim.bonus.coinMul);
      sim.coinsEarned += coinGain;
      sim.coinCollected += coinGain;
      sim.hooks.daily('coins', coinGain);
      sim.meat = Math.min(sim.maxMeat, sim.meat + (u.boss ? 4 : 0.4));
      addFloater(sim, '+' + coinGain + ' $', u.x, hitY - 12, C.goldDark, 12);
      addParticles(sim, u.x, hitY + 20, C.gold, 4, 0.8);
      if (!fromPower) chargeEnergy(sim, u.boss ? 28 : 6);
    }
  }
}

export function damageBase(sim, side, dmg, fromPower = false) {
  if (!sim || sim.ended || dmg <= 0) return;
  const bx = side === 'left' ? LEFT_BASE_X : RIGHT_BASE_X;
  const by = sim.groundY;
  if (side === 'left') {
    sim.playerBaseHp = Math.max(0, sim.playerBaseHp - dmg);
    addFloater(sim, '-' + Math.round(dmg), bx + 6, by - 92, C.red, 12);
  } else {
    sim.enemyBaseHp = Math.max(0, sim.enemyBaseHp - dmg);
    addFloater(sim, '-' + Math.round(dmg), bx - 6, by - 92, C.red, 12);
    if (!fromPower) chargeEnergy(sim, dmg * 0.06);
  }
  addParticles(sim, bx + (side === 'left' ? 18 : -18), by - 24, C.red, 5, 1);
  sim.shake = clamp(Math.max(sim.shake, 1.4) + dmg * 0.015, 0, 6);
  sim.hooks.sound('hit');

  if (sim.enemyBaseHp <= 0) sim.finish(true);
  else if (sim.playerBaseHp <= 0) sim.finish(false);
}

export function findNearestFoe(list, x) {
  let best = null, bestDist = Infinity;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.dead) continue;
    const d = Math.abs(t.x - x);
    if (d < bestDist) { bestDist = d; best = t; }
  }
  return best;
}
