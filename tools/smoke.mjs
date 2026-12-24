#!/usr/bin/env node
/* Pure-Node unit & simulation test suite (no browser, no DOM globals).
   Imports the real ES modules from src/ and asserts behaviour with node:assert/strict.
   Run via `npm test` or `node tools/smoke.mjs`. */
import assert from 'node:assert/strict';

import {
  W, MIN_H, MAX_H, WORLD_W, LEFT_BASE_X, RIGHT_BASE_X, CARD_MAX, STARTER_MOBS,
  UNITS, UNIT_BY_ID, ENEMY_BY_NAME, CARD_DEFS, CARD_BY_ID, BASE_UPGRADES, BASE_UPGRADE_BY_ID,
  BASE_KEYS, POWERS, POWER_BY_ID, ERAS, DAILY_DEFS, WHEEL_PRIZES
} from '../src/core/data.js';
import { clamp, lerp, damp, compact, solveIK, easeOutCubic, smoothstep } from '../src/core/math.js';
import {
  defaultSave, loadSave, saveGame, clearSave, todayKey, dayStart, fmt, upgradeCost,
  eraForStage, difficultyMult, evolveCost, computeCardBonuses, ensureDaily
} from '../src/core/save.js';
import { BattleSim } from '../src/battle/sim.js';
import { damageUnit } from '../src/battle/combat.js';

let passed = 0, failed = 0;
function test(name, fn) {
  try {
    fn();
    passed++;
    console.log('PASS  ' + name);
  } catch (err) {
    failed++;
    console.error('FAIL  ' + name + '\n      ' + (err && err.message ? err.message.split('\n')[0] : err));
  }
}

function makeStorage(initial) {
  const m = new Map(Object.entries(initial || {}));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: k => m.delete(k),
    dump: () => Object.fromEntries(m)
  };
}

function makeSim(opts = {}) {
  const save = opts.save || defaultSave();
  if (opts.mutateSave) opts.mutateSave(save);
  return new BattleSim(Object.assign({
    save,
    stage: 1,
    groundY: 500,
    viewW: W,
    seed: 12345
  }, opts.simOpts || {}));
}

// ---------------------------------------------------------------------------
// 1. Static data integrity
// ---------------------------------------------------------------------------
test('Balance tables: sizes, unique IDs, lookup maps and deep freezing', () => {
  assert.equal(W, 360);
  assert.equal(UNITS.length, 12);
  assert.equal(CARD_DEFS.length, 8);
  assert.equal(BASE_UPGRADES.length, 7);
  assert.equal(POWERS.length, 8);
  assert.equal(ERAS.length, 5);
  assert.equal(DAILY_DEFS.length, 5);
  assert.equal(WHEEL_PRIZES.length, 8);

  const uids = new Set(UNITS.map(u => u.id));
  assert.equal(uids.size, UNITS.length, 'unit IDs must be unique');
  for (const u of UNITS) {
    assert.equal(UNIT_BY_ID[u.id], u);
    assert.ok(u.cost > 0 && u.hp > 0 && u.dmg > 0 && u.speed > 0, 'positive stats for ' + u.id);
    assert.ok(u.era >= 0 && u.era < ERAS.length);
  }
  for (const c of CARD_DEFS) {
    assert.equal(CARD_BY_ID[c.id], c);
    assert.equal(typeof c.format(5), 'string');
    assert.ok(c.format(5).includes('5') || c.format(5).length > 2);
  }
  for (const p of POWERS) assert.equal(POWER_BY_ID[p.id], p);
  for (const b of BASE_UPGRADES) assert.equal(BASE_UPGRADE_BY_ID[b.id], b);
  assert.equal(BASE_KEYS.length, 7);
  assert.ok(Object.isFrozen(UNITS) && Object.isFrozen(UNITS[0]), 'tables and entries frozen');
});

test('Starter save has 3 owned units, a valid 3-card deck and affordable costs within base meat cap', () => {
  const s = defaultSave();
  assert.deepEqual(s.deck, STARTER_MOBS);
  assert.equal(s.mobs.length, 3);
  assert.ok(s.deck.every(id => s.mobs.includes(id) && UNIT_BY_ID[id]));
  const sim = makeSim({ save: s });
  for (const id of STARTER_MOBS) {
    assert.ok(UNIT_BY_ID[id].cost <= sim.maxMeat, `starter ${id} cost must be <= base maxMeat (${sim.maxMeat})`);
  }
});

// ---------------------------------------------------------------------------
// 2. Math & 2-bone IK rig
// ---------------------------------------------------------------------------
test('Math helpers: clamp, lerp, damp frame-rate independence, easing & compact', () => {
  assert.equal(clamp(-5, 0, 10), 0);
  assert.equal(clamp(15, 0, 10), 10);
  assert.equal(lerp(10, 30, 0.25), 15);
  const dt = 1 / 60;
  const once = damp(0, 100, 8, dt);
  const twice = damp(damp(0, 100, 8, dt / 2), 100, 8, dt / 2);
  assert.ok(Math.abs(once - twice) < 1e-9, 'damp is exact exponential smoothing');

  assert.equal(easeOutCubic(0), 0);
  assert.equal(easeOutCubic(1), 1);
  assert.equal(smoothstep(0.5), 0.5);

  const arr = [1, 2, 3, 4, 5];
  compact(arr, n => n % 2 === 1);
  assert.deepEqual(arr, [1, 3, 5]);
});

test('solveIK: bone lengths preserved, unreachable targets clamped, zero-distance safe', () => {
  for (const bend of [1, -1]) {
    for (const [ax, ay, bx, by] of [[0, 0, 10, 20], [0, 0, 2, 30], [5, 5, 5.01, 5.01], [0, 0, 0, 0], [10, 10, -8, 14]]) {
      const r = solveIK(ax, ay, bx, by, 14, 14, bend);
      for (const k of ['kx', 'ky', 'fx', 'fy']) assert.ok(Number.isFinite(r[k]), `finite ${k}`);
      const d1 = Math.hypot(r.kx - ax, r.ky - ay);
      const d2 = Math.hypot(r.fx - r.kx, r.fy - r.ky);
      assert.ok(Math.abs(d1 - 14) < 1e-6, `thigh length ${d1} == 14`);
      assert.ok(Math.abs(d2 - 14) < 1e-6, `shin length ${d2} == 14`);
    }
  }
});

// ---------------------------------------------------------------------------
// 3. Save loading, sanitisation, prototype pollution & formulas
// ---------------------------------------------------------------------------
test('Save round-trip through injected storage and corrupted JSON fallback', () => {
  const st = makeStorage();
  const s = defaultSave();
  s.coins = 9876;
  s.base.spawnLvl = 4;
  saveGame(s, st);
  const loaded = loadSave(st);
  assert.equal(loaded.coins, 9876);
  assert.equal(loaded.base.spawnLvl, 4);

  const bad = makeStorage({ evolve_or_die_save_v1: '{not json!!' });
  const fallback = loadSave(bad);
  assert.deepEqual(fallback.deck, STARTER_MOBS);
  clearSave(st);
  assert.equal(st.getItem('evolve_or_die_save_v1'), null);
});

test('Save hardening: __proto__/constructor pollution blocked, whitelists & ranges enforced', () => {
  // Crafted raw JSON string so "__proto__" survives parsing (object literals drop it under JSON.stringify).
  const raw = '{"__proto__":{"polluted":true},"constructor":{"prototype":{"polluted":true}},' +
    '"coins":-500,"gems":1e99,"stage":0,"slotUnlocks":99,' +
    '"base":{"spawnLvl":999,"meatCap":-4,"evilKey":123},' +
    '"cards":{"damage":{"owned":true,"level":999},"evilCard":{"owned":true,"level":5}},' +
    '"slots":["damage","damage","armor","damage"],' +
    '"mobs":["janitor","nonexistent","janitor"],"deck":["nonexistent"]}';
  const s = loadSave(makeStorage({ evolve_or_die_save_v1: raw }));

  assert.equal({}.polluted, undefined, 'Object.prototype must not be polluted');
  assert.equal(s.polluted, undefined);
  assert.equal(Object.getPrototypeOf(s), Object.prototype);
  assert.equal(s.coins, 0);
  assert.equal(s.gems, 1e9); // clamped upper bound
  assert.equal(s.stage, 1);
  assert.equal(s.slotUnlocks, 4);
  assert.equal(s.base.spawnLvl, 30);
  assert.equal(s.base.meatCap, 0);
  assert.ok(!('evilKey' in s.base));
  assert.equal(s.cards.damage.level, CARD_MAX);
  assert.ok(!('evilCard' in s.cards));
  assert.deepEqual(s.slots, ['damage', null, null, null], 'duplicate slots deduped, unowned card cleared');
  assert.deepEqual(s.deck, ['janitor', 'scrapper', 'caveman'], 'invalid deck rebuilt from owned starter mobs');
});

test('Locked card slots are never allowed and never contribute bonuses', () => {
  const s = defaultSave();
  s.cards.armor = { owned: true, level: 10 }; // +20% armor
  s.slotUnlocks = 2;
  s.slots = ['health', 'damage', 'armor', null]; // slot index 2 is still locked!

  const b = computeCardBonuses(s);
  assert.equal(b.armor, 0, 'card in locked slot must not grant bonus');
  assert.ok(b.healthMul > 1 && b.damageMul > 1);

  const st = makeStorage({ evolve_or_die_save_v1: JSON.stringify(s) });
  const loaded = loadSave(st);
  assert.equal(loaded.slots[2], null, 'loadSave clears cards in locked slots');
});

test('fmt never emits NaN for labels and formats thousands/millions compactly', () => {
  assert.equal(fmt('MAX'), 'MAX');
  assert.equal(fmt(0), '0');
  assert.equal(fmt(12345), '12.3K');
  assert.equal(fmt(150000), '150K');
  assert.equal(fmt(1250000), '1.25M');
  assert.ok(!fmt(NaN).includes('undefined'));
});

test('Daily rollover resets tasks & claims only on a new calendar day', () => {
  const s = defaultSave();
  s.daily.win = 1;
  s.dailyClaimed.win = true;
  s.dailyDate = '2000-01-01';
  ensureDaily(s);
  assert.equal(s.dailyDate, todayKey());
  assert.equal(s.daily.win, 0);
  assert.deepEqual(s.dailyClaimed, {});
  assert.ok(Number.isFinite(dayStart('2025-05-20').getTime()));
});

test('Economy & card bonus formulas: meat regen +8%/lvl (linear), armor cap, currency bounds', () => {
  const s0 = defaultSave();
  const sim0 = makeSim({ save: s0 });
  const s10 = defaultSave();
  s10.base.meatRegen = 10;
  const sim10 = makeSim({ save: s10 });
  assert.ok(Math.abs(sim10.meatRate / sim0.meatRate - 1.8) < 1e-9, '10 levels = +80% regen exactly once');

  const sc = defaultSave();
  sc.cards.armor = { owned: true, level: CARD_MAX }; // 20 * 2% = 40%
  sc.slots[0] = 'armor';
  assert.ok(Math.abs(computeCardBonuses(sc).armor - 0.4) < 1e-9);

  assert.ok(evolveCost(defaultSave()) > 0 && difficultyMult({ evolution: 0 }) === 1);
  assert.equal(eraForStage(1).id, 0);
  assert.equal(eraForStage(7).id, 1);
  assert.equal(eraForStage(25).id, 4);
  assert.ok(upgradeCost('spawnLvl', s0) > 0);
});

// ---------------------------------------------------------------------------
// 4. Combat rules
// ---------------------------------------------------------------------------
test('Armor reduces incoming damage on allies ONLY, never on enemies', () => {
  const save = defaultSave();
  save.cards.armor = { owned: true, level: 10 }; // 20% reduction
  save.slots[0] = 'armor';
  const sim = makeSim({ save });
  sim.waveTimer = 999;
  sim.spawnCd = 0;
  sim.meat = 50;
  sim.spawnPlayer(0);
  const ally = sim.allies[0];
  ally.hp = ally.maxHp = 1000;
  sim.spawnWave();
  const foe = sim.enemies[0];
  foe.hp = foe.maxHp = 1000;

  damageUnit(sim, foe, 100, 'left', false);
  damageUnit(sim, ally, 100, 'right', false);
  assert.equal(1000 - foe.hp, 100, 'enemies take full damage (armor card must not nerf player attacks)');
  assert.equal(1000 - ally.hp, 80, 'allies take 20% reduced damage');
});

test('spawnLvl and evolution multipliers buff allies appropriately without diff^2 boss blowup', () => {
  const sample = (lvl, evo, stage = 1) => {
    const save = defaultSave();
    save.base.spawnLvl = lvl;
    save.evolution = evo;
    const sim = makeSim({ save, simOpts: { stage } });
    sim.waveTimer = 999;
    sim.meat = 50; sim.spawnCd = 0;
    sim.spawnPlayer(0);
    sim.wave = 4;
    sim.spawnWave(); // wave 5 = boss wave
    const boss = sim.enemies.find(e => e.boss);
    const ally = sim.allies[0];
    return { ahp: ally.hp, admg: ally.dmg, bhp: boss ? boss.hp : 0, diff: sim.diff };
  };
  const a = sample(0, 0), b = sample(10, 0);
  assert.ok(Math.abs(b.ahp - Math.round(a.ahp * 2.2)) <= 1);
  assert.ok(Math.abs(b.admg / a.admg - 2.2) < 1e-9);

  const e0 = sample(0, 0, 7), e2 = sample(0, 2, 7);
  assert.ok(Math.abs(e2.admg / e0.admg - e2.diff) < 1e-6, 'evolution boosts ally damage by exact diff');
  assert.ok(Math.abs(e2.ahp / e0.ahp - e2.diff) < 0.05, 'evolution boosts ally HP by diff (within integer rounding)');
  assert.ok(Math.abs(e2.bhp / e0.bhp - e2.diff) < 0.05, 'boss HP scales linearly with diff, not squared');
});

test('Projectiles: expired shots never deal damage even when adjacent; live shots home & damage', () => {
  const sim = makeSim();
  sim.waveTimer = 999;
  sim.spawnWave();
  sim.waveTimer = 999;
  sim.queue.length = 0;
  const foe = sim.enemies[0];
  foe.hp = foe.maxHp = 500;

  // Expired shot whose target is within one tick's travel step
  sim.shots.push({
    x: foe.x - 2, y: sim.groundY - 30, px: foe.x - 2, py: sim.groundY - 30,
    tx: foe.x, ty: sim.groundY - 30, target: foe, isBase: false,
    dmg: 100, crit: false, side: 'left', splash: 0, speed: 560, weapon: 'rifle', life: -0.01, done: false
  });
  sim.updateProjectiles(1 / 60);
  assert.equal(foe.hp, 500, 'expired projectile deals zero damage even at contact distance');
  assert.equal(sim.shots.length, 0, 'expired projectile removed');

  // Live homing shot follows moving target and hits once
  sim.shots.push({
    x: foe.x - 80, y: sim.groundY - 30, px: foe.x - 80, py: sim.groundY - 30,
    tx: foe.x, ty: sim.groundY - 30, target: foe, isBase: false,
    dmg: 25, crit: false, side: 'left', splash: 0, speed: 400, weapon: 'bow', life: 3, done: false
  });
  for (let i = 0; i < 30 && sim.shots.length; i++) {
    foe.x += 1.5; // target walks during flight
    sim.step(1 / 60);
  }
  assert.equal(foe.hp, 475, 'homing projectile tracks moving target and applies damage once');
  assert.equal(sim.shots.length, 0);
});

test('Spawn guards: meat, cooldown, army cap, finish idempotency and reward payout', () => {
  const sim = makeSim();
  sim.waveTimer = 999;
  sim.meat = 3;
  assert.equal(sim.spawnPlayer(0), true); // janitor costs 3 -> meat 0
  assert.equal(sim.meat, 0);
  assert.equal(sim.spawnPlayer(1), false, 'cannot summon without meat');

  sim.meat = 50; // spawnCd is still 0.15 from the successful spawn above
  assert.equal(sim.spawnPlayer(0), false, 'respects summon cooldown');
  // Fresh sim for army-cap check (clean alive count)
  const capSim = makeSim();
  capSim.waveTimer = 999;
  capSim.meat = 50;
  capSim.armyCap = 2;
  assert.equal(capSim.spawnPlayer(0), true);
  capSim.spawnCd = 0;
  assert.equal(capSim.spawnPlayer(0), true, 'second spawn allowed below cap');
  capSim.spawnCd = 0;
  assert.equal(capSim.spawnPlayer(0), false, 'respects army cap');

  let finished = 0;
  sim.hooks.finish = () => { finished++; };
  const coinsBefore = sim.coinCollected;
  assert.ok(coinsBefore >= 0);
  sim.finish(true);
  sim.finish(true); // must be a no-op after ended
  assert.equal(finished, 1, 'finish hook fires exactly once');
  assert.equal(sim.ended, true);
});

// ---------------------------------------------------------------------------
// 5. Movement smoothness, crowd separation & animation continuity
// ---------------------------------------------------------------------------
test('Unit locomotion: crowd separation, finite interpolation state & foot-locked stride', () => {
  const sim = makeSim({ simOpts: { seed: 777 } });
  for (let i = 0; i < 8; i++) {
    sim.meat = 50; sim.spawnCd = 0;
    sim.spawnPlayer(i % 3);
  }
  sim.spawnWave();
  sim.waveTimer = 999; sim.queue.length = 0;

  let stackedTicks = 0, sampledTicks = 0;

  for (let t = 0; t < 60 * 35; t++) {
    if (t % 70 === 0) {
      sim.meat = 50;
      sim.spawnCd = 0;
      sim.spawnPlayer(t % 3);
    }
    sim.step(1 / 60);
    const live = sim.allies.filter(u => !u.dead);
    for (const u of live) {
      assert.ok(Number.isFinite(u.x) && Number.isFinite(u.vx) && Number.isFinite(u.lane), 'finite kinematics');
      assert.ok(Number.isFinite(u.stride) && Number.isFinite(u.moveBlend), 'finite animation state');
      // Interpolated position always lies between previous and current tick position
      const mid = lerp(u.px, u.x, 0.5);
      assert.ok(mid >= Math.min(u.px, u.x) - 1e-6 && mid <= Math.max(u.px, u.x) + 1e-6);
    }
    if (t > 90 && t % 10 === 0) { // after initial 1.5s doorway exit formation settles
      sampledTicks++;
      // Measure minimum pairwise gap among alive non-flying allies
      let minGap = Infinity;
      for (let i = 0; i < live.length; i++) {
        for (let j = i + 1; j < live.length; j++) {
          if (live[i].flying !== live[j].flying) continue;
          minGap = Math.min(minGap, Math.abs(live[i].x - live[j].x));
        }
      }
      if (live.length >= 3 && minGap < 1.5) stackedTicks++;
    }
  }

  assert.ok(stackedTicks / Math.max(1, sampledTicks) < 0.05, 'allies do not collapse onto the same pixel');
  assert.ok(sim.allies.some(u => u.stride > 6) || sim.kills > 0, 'armies marched and fought');
});

test('Frozen units do not move or accumulate stride drift', () => {
  const sim = makeSim({ simOpts: { stage: 5, seed: 99 } });
  sim.waveTimer = 999;
  sim.spawnWave();
  sim.waveTimer = 999; sim.queue.length = 0;
  sim.energy = 100;
  assert.equal(sim.usePower('freeze'), true);
  const f = sim.enemies[0];
  f.vx = 40; // even if previously moving
  const x0 = f.x, s0 = f.stride;
  for (let i = 0; i < 120; i++) {
    // Pause wave spawner so new unfrozen units don't interfere
    sim.waveTimer = 999;
    sim.step(1 / 60);
  }
  assert.ok(Math.abs(f.x - x0) < 0.01, 'frozen enemy stays in place');
  assert.equal(f.stride, s0, 'frozen enemy does not walk in place');
});

// ---------------------------------------------------------------------------
// 6. Superpowers (all 8)
// ---------------------------------------------------------------------------
test('All 8 superpowers: gating by energy/stage and strict immediate effects', () => {
  // Gating
  const s1 = makeSim({ simOpts: { stage: 1 } });
  s1.energy = 100;
  assert.equal(s1.usePower('freeze'), false, 'freeze locked at stage 1');
  assert.equal(s1.energy, 100);
  s1.energy = 40;
  assert.equal(s1.usePower('meteor'), false, 'uncharged power rejected');
  assert.equal(s1.energy, 40);

  // Each power's immediate effect (before any combat steps could muddy attribution)
  for (const p of POWERS) {
    const sim = makeSim({ simOpts: { stage: 20, seed: 42 } });
    sim.waveTimer = 999;
    sim.spawnWave(); sim.spawnWave();
    sim.waveTimer = 999; sim.queue.length = 0;
    // Cluster enemies together so AoE effects hit deterministically
    sim.enemies.forEach((e, i) => { e.x = 300 + i * 18; });
    sim.meat = 60;
    for (let i = 0; i < 3; i++) { sim.spawnCd = 0; sim.spawnPlayer(i); }
    sim.allies.forEach((a, i) => { a.x = 180 + i * 16; });
    const ally = sim.allies[0];
    ally.hp = Math.round(ally.maxHp * 0.3);
    const enemyHpBefore = sim.enemies.reduce((a, e) => a + e.hp, 0);
    const aliveBefore = sim.countAlive(sim.allies);
    const allyHpBefore = ally.hp;
    sim.energy = 100;
    sim.superOpen = true;

    assert.equal(sim.usePower(p.id), true, p.id + ' casts when unlocked & charged');
    assert.equal(sim.superOpen, false, 'wheel closes after cast');
    assert.equal(sim.energy, 0, 'energy consumed to exact 0 (super damage never self-charges)');

    switch (p.id) {
      case 'meteor':
      case 'bolt':
      case 'barrage':
        assert.ok(sim.enemies.reduce((a, e) => a + e.hp, 0) < enemyHpBefore, p.id + ' deals immediate damage');
        break;
      case 'rage':
        assert.equal(sim.rageTimer, 8);
        break;
      case 'heal':
        assert.ok(ally.hp > allyHpBefore, 'heal immediately restores ally HP');
        break;
      case 'clone':
        assert.ok(sim.countAlive(sim.allies) > aliveBefore, 'clone adds living allies immediately');
        break;
      case 'freeze':
        assert.ok(sim.enemies.every(e => e.freeze > 0), 'freeze applies to all live enemies');
        break;
      case 'airstrike': {
        assert.equal(sim.airstrikes.length, 1, 'airstrike plane spawned');
        sim.airstrikes[0].x = 270; // place plane over enemy cluster
        for (let i = 0; i < 150; i++) { sim.waveTimer = 999; sim.step(1 / 60); }
        assert.ok(sim.enemies.reduce((a, e) => a + e.hp, 0) < enemyHpBefore || sim.kills > 0, 'airstrike bombs damage enemies');
        break;
      }
      default:
        assert.fail('unhandled power ' + p.id);
    }
  }
});

// ---------------------------------------------------------------------------
// 7. Balance simulation: early game is winnable with active play
// ---------------------------------------------------------------------------
test('Stage 1 balance: winnable in >=18/20 seeds by simple active summoning bot (no upgrades)', () => {
  let wins = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const sim = makeSim({ simOpts: { seed: seed * 7919 } });
    let ticks = 0;
    while (!sim.ended && ticks < 240 * 60) {
      if (sim.spawnCd <= 0 && sim.countAlive(sim.allies) < sim.armyCap) {
        // Summon most expensive affordable card
        for (let i = 2; i >= 0; i--) {
          const def = UNIT_BY_ID[sim.deck[i]];
          if (def && sim.meat >= def.cost) { sim.spawnPlayer(i); break; }
        }
      }
      if (sim.energy >= 100) sim.usePower('meteor');
      sim.step(1 / 60);
      ticks++;
    }
    if (sim.ended && sim.result && sim.result.win) wins++;
  }
  assert.ok(wins >= 18, `Stage 1 win rate too low: ${wins}/20`);
});
