#!/usr/bin/env node
/* Dependency-free Node smoke test: boots the real game scripts against a
   minimal DOM/Canvas stub and exercises boot, spawning, every screen,
   superpowers, finish/overlay input blocking, and save sanitisation.
   Complements tools/verify.mjs (which needs a real Chromium): this one runs
   anywhere Node >= 18 does, so `npm test` works before every build.
   Usage: node tools/smoke.mjs */
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const ORDER = ['data.js', 'audio.js', 'draw.js', 'battle.js', 'game.js'];

/* ---------- minimal DOM / Canvas stub ---------- */
const canvasListeners = {};
function makeCtx() {
  const store = {};
  return new Proxy(store, {
    get(t, p) {
      if (typeof p === 'symbol') return undefined;
      if (p in t) return t[p];
      return () => undefined; // every Canvas2D method is a no-op
    },
    set(t, p, v) { t[p] = v; return true; }
  });
}
function makeCanvas() {
  return {
    width: 360, height: 640, style: {}, _ctx: null,
    getContext() { if (!this._ctx) this._ctx = makeCtx(); return this._ctx; },
    addEventListener(type, fn) { (canvasListeners[type] ||= []).push(fn); },
    setPointerCapture() {},
    getBoundingClientRect() { return { left: 0, top: 0, width: 360, height: 640 }; }
  };
}
const mainCanvas = makeCanvas();
const storage = new Map();
let rafCb = null;
let nowMs = performance.now();

const sandbox = {
  console, performance,
  setInterval, clearInterval, setTimeout, clearTimeout,
  navigator: {},
  innerWidth: 360, innerHeight: 640, devicePixelRatio: 2,
  document: {
    hidden: false,
    getElementById: id => (id === 'game' ? mainCanvas : null),
    createElement: () => makeCanvas(),
    addEventListener() {}
  },
  localStorage: {
    getItem: k => (storage.has(k) ? storage.get(k) : null),
    setItem: (k, v) => storage.set(k, String(v)),
    removeItem: k => storage.delete(k)
  },
  addEventListener() {},
  requestAnimationFrame: cb => { rafCb = cb; return 1; }
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
vm.createContext(sandbox);

function frames(n) {
  for (let i = 0; i < n; i++) {
    const cb = rafCb;
    if (!cb) break;
    rafCb = null;
    nowMs += 1000 / 60;
    cb(nowMs);
  }
}
function tap(x, y) {
  const ev = { clientX: x, clientY: y, pointerId: 1, preventDefault() {} };
  for (const fn of canvasListeners.pointerdown || []) fn(ev);
  for (const fn of canvasListeners.pointerup || []) fn(ev);
}

const failures = [];
function check(name, cond) {
  if (cond) console.log('  ok   ' + name);
  else { failures.push(name); console.log('  FAIL ' + name); }
}

try {
  for (const f of ORDER) {
    vm.runInContext(readFileSync(resolve(root, 'src', f), 'utf8'), sandbox, { filename: f });
  }
  const { G, EOD, BATTLE } = sandbox;

  console.log('boot');
  check('starts on battle screen', G.screen === 'battle' && !!G.battle);
  check('12 units / 8 cards / 8 powers defined',
    EOD.UNITS.length === 12 && EOD.CARD_DEFS.length === 8 && EOD.POWERS.length === 8);
  check('starter deck has 3 owned warriors', G.save.deck.length === 3 &&
    G.save.deck.every(id => G.save.mobs.includes(id)));
  frames(30);
  check('game time advances', G.time > 0.3);

  console.log('battle');
  BATTLE.spawnPlayer(0);
  check('spawnPlayer(0) summons a warrior', G.battle.allies.filter(u => !u.dead).length >= 1);
  G.battle.energy = 100;
  BATTLE.usePower('meteor');
  // Damage dealt by the power itself re-charges a few points, so the charge
  // is spent but not necessarily exactly zero afterwards.
  check('meteor consumes the super charge', G.battle.energy < 100 && G.battle.energy >= 0);
  frames(180); // ~3s: first wave spawns and fights
  check('waves spawn enemies', G.battle.wave >= 1);
  for (let i = 0; i < 5; i++) { G.battle.waveTimer = 0; frames(2); } // force boss wave
  check('boss wave spawns a boss', G.battle.enemies.some(u => u.boss));
  const realStage = G.battle.stage;
  G.battle.stage = 20; // unlock every power for this pass
  for (const pw of EOD.POWERS) { G.battle.energy = 100; BATTLE.usePower(pw.id); frames(2); }
  frames(120); // let airstrike planes finish their runs
  G.battle.stage = realStage;
  check('all superpowers run without throwing', true);

  console.log('screens render without throwing');
  for (const s of ['shop', 'daily', 'cards', 'levels', 'settings']) {
    G.screen = s; frames(3);
    check('screen: ' + s, true);
  }
  for (const tab of ['base', 'mobs', 'evolution']) {
    G.screen = 'mobs'; G.subTab = tab; frames(3);
    check('mobs tab: ' + tab, true);
  }
  G.screen = 'battle'; frames(5);

  console.log('finish + overlay input blocking');
  BATTLE.finish(true);
  check('result is set and battlefield stays on battle screen',
    !!G.result && G.result.win && G.screen === 'battle');
  frames(3);
  tap(317, 76); // LEVELS button drawn underneath the result panel
  check('tap does not fall through the result overlay', G.screen === 'battle' && !!G.result);
  tap(180, 410); // NEXT STAGE button of the result panel
  check('NEXT STAGE starts the next battle', !G.result && G.battle.stage === 2);

  console.log('save sanitisation');
  G.save.coins = 4242;
  EOD.save(G.save);
  check('save round-trip preserves coins', EOD.load().coins === 4242);
  storage.set(EOD.SAVE_KEY, JSON.stringify({
    coins: -50, gems: 'NaN-ish', stage: 3, evolution: 1,
    base: { meatCap: 999, meatRegen: -4 },
    cards: { health: { owned: true, level: 999 }, damage: { owned: true, level: 1 }, bogus: { owned: true, level: 5 } },
    slots: ['bogus', 'health', 'health', 'damage'],
    slotUnlocks: 4,
    mobs: ['janitor', 'janitor', 'nope'], deck: ['janitor', 'janitor', 'ghost'],
    daily: { win: -2 }, dailyGiftStreak: -3,
    stats: { wins: 'x' }, settings: { sfx: false }
  }));
  const c = EOD.load();
  check('negative coins clamped', c.coins === 0);
  check('non-numeric gems replaced by default', c.gems === 30);
  check('base upgrade levels clamped to [0,max]', c.base.meatCap === 20 && c.base.meatRegen === 0);
  check('card levels clamped to [1,20], unknown cards dropped',
    c.cards.health.level === 20 && !c.cards.bogus);
  check('slots are known, owned and unique',
    c.slots[0] === null && c.slots.filter(s => s === 'health').length === 1);
  check('mobs/deck de-duplicated to known ids',
    new Set(c.deck).size === c.deck.length && c.deck.every(id => c.mobs.includes(id)));
  check('stats/streak clamped', c.stats.wins === 0 && c.dailyGiftStreak === 0);
  check('todayKey is zero-padded', /^\d{4}-\d{2}-\d{2}$/.test(EOD.todayKey()));
} catch (err) {
  console.error('FAIL  exception:', err && err.stack || err);
  process.exitCode = 1;
}

if (!process.exitCode) {
  if (failures.length) {
    console.error(`FAIL  ${failures.length} check(s) failed: ${failures.join('; ')}`);
    process.exitCode = 1;
  } else {
    console.log('PASS  all smoke checks passed');
  }
}
