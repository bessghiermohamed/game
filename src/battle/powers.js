/* The 8 superpowers implemented as a clean handler table (no if/else chains). */
import { COLORS as C, POWERS, POWER_BY_ID, UNIT_BY_ID, RIGHT_BASE_X } from '../core/data.js';
import { damageUnit, damageBase, makeUnit, addFloater, addParticles, addRing, addBolt } from './combat.js';

function countAlive(list) {
  let n = 0;
  for (let i = 0; i < list.length; i++) if (!list[i].dead) n++;
  return n;
}

const POWER_HANDLERS = {
  meteor(sim) {
    const live = sim.enemies.filter(u => !u.dead);
    const spots = live.length ? live.slice(0, 6).map(t => t.x) : [RIGHT_BASE_X - 40];
    const pd = sim.diff;
    const count = Math.min(5, spots.length + 1);
    for (let i = 0; i < count; i++) {
      const sx = spots[i % spots.length] + (sim.rand() - 0.5) * 24;
      // Visual meteor streak descends from above; impact ring & damage burst immediately.
      sim.effects.push({ type: 'meteor', x: sx, y: sim.groundY - 12, life: 0.5, max: 0.5 });
      addRing(sim, sx, sim.groundY - 12, 62, C.red, 0.55);
      addParticles(sim, sx, sim.groundY - 12, '#FF8A3D', 16, 2);
      for (const e of live) {
        if (!e.dead && Math.abs(e.x - sx) < 62) damageUnit(sim, e, (90 + sim.stage * 12) * pd, 'left', true, true);
      }
      if (Math.abs(RIGHT_BASE_X - sx) < 62) damageBase(sim, 'right', 35 * pd, true);
      if (sim.ended) break;
    }
  },

  rage(sim) {
    sim.rageTimer = 8;
    for (const a of sim.allies) {
      if (!a.dead) addParticles(sim, a.x, sim.groundY + a.lane - 38, C.red, 5, 0.8);
    }
  },

  heal(sim) {
    for (const a of sim.allies) {
      if (a.dead) continue;
      const amount = Math.round(a.maxHp * 0.45);
      a.hp = Math.min(a.maxHp, a.hp + amount);
      addFloater(sim, '+' + amount, a.x, sim.groundY + a.lane - 54, C.green, 12);
      addParticles(sim, a.x, sim.groundY + a.lane - 30, C.green, 6, 0.8);
    }
    sim.playerBaseHp = Math.min(sim.playerBaseMax, sim.playerBaseHp + sim.playerBaseMax * 0.15);
    addRing(sim, sim.cam.x + sim.viewW * 0.5, sim.groundY - 10, 150, C.green, 0.6);
    sim.hooks.sound('heal');
  },

  clone(sim) {
    const live = sim.allies.filter(u => !u.dead);
    let best = null, score = -1;
    for (const a of live) {
      const sc = a.dmg * 2 + a.hp * 0.25;
      if (sc > score) { score = sc; best = a; }
    }
    const def = best ? (UNIT_BY_ID[best.id] || UNIT_BY_ID.janitor) : UNIT_BY_ID.janitor;
    const originX = best ? best.x : sim.cam.x + 60;
    for (let i = 0; i < 2; i++) {
      if (countAlive(sim.allies) >= sim.armyCap + 4) break;
      const cl = makeUnit(sim, def, 'left', originX - 16 - i * 16, best ? best.lane + (i ? 5 : -5) : (i * 8 - 4));
      cl.hp = Math.round(cl.hp * 0.9);
      cl.maxHp = cl.hp;
      sim.allies.push(cl);
      addFloater(sim, 'CLONE', cl.x, sim.groundY + cl.lane - 60, C.blue, 12);
      addParticles(sim, cl.x, sim.groundY + cl.lane - 28, C.purple, 10, 1.1);
    }
  },

  freeze(sim) {
    for (const e of sim.enemies) {
      if (e.dead) continue;
      e.freeze = 4;
      addParticles(sim, e.x, sim.groundY + e.lane - 30, '#69C7FF', 5, 0.8);
    }
    addRing(sim, sim.cam.x + sim.viewW * 0.55, sim.groundY - 24, 130, '#69C7FF', 0.6);
  },

  bolt(sim) {
    const targets = sim.enemies.filter(u => !u.dead).slice(0, 8);
    let prevX = targets.length ? targets[0].x - 40 : sim.cam.x + 180;
    let prevY = sim.groundY - 300;
    for (const e of targets) {
      if (sim.ended) break;
      const ty = sim.groundY + e.lane - 28 * e.size;
      addBolt(sim, prevX, prevY, e.x, ty, C.purple);
      prevX = e.x; prevY = ty;
      damageUnit(sim, e, (60 + sim.stage * 8) * sim.diff, 'left', false, true);
    }
  },

  barrage(sim) {
    for (const e of sim.enemies) {
      if (e.dead) continue;
      damageUnit(sim, e, (55 + sim.stage * 6) * sim.diff, 'left', false, true);
      if (!e.dead) e.shoved = 0.32;
      if (sim.ended) break;
    }
    addRing(sim, sim.cam.x + sim.viewW * 0.5, sim.groundY - 14, 165, C.gold, 0.6);
  },

  airstrike(sim) {
    const startX = sim.cam.x - 24;
    sim.airstrikes.push({ x: startX, px: startX, y: sim.groundY - 310, dir: 1, drop: 0.3, bombs: 0, maxBombs: 6, phase: sim.rand() * 6 });
  }
};

export function castPower(sim, id) {
  if (!sim || !sim.running || sim.ended) return false;
  const def = POWER_BY_ID[id];
  if (!def) return false;
  if (sim.stage < def.unlockStage) {
    sim.hooks.toast('Unlocks at Stage ' + def.unlockStage);
    sim.hooks.sound('error');
    return false;
  }
  if (sim.energy < 100) {
    sim.hooks.toast('Super ability not charged yet');
    sim.hooks.sound('error');
    return false;
  }

  sim.energy = 0;
  sim.superOpen = false;
  sim.tutSuper = false;
  sim.shake = 5;
  sim.hooks.daily('power', 1);
  sim.hooks.stat('powersUsed', 1);
  sim.hooks.sound('power');
  sim.banner(def.name + '!', def.color);

  POWER_HANDLERS[id](sim);
  return true;
}

export function powerList() { return POWERS; }
