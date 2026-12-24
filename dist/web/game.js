(function() {
'use strict';
var __modules = {
"src/core/data.js": function(__exports, __require) {
  'use strict';

/* Balance tables, constants and lookup maps. All tables are deeply frozen.
   Pure data module — safe to import in Node or browser. */

const W = 360;
const MIN_H = 600;
const MAX_H = 820;
const HEADER_H = 44;
const DOCK_H = 128;

const WORLD_W = 1280;
const LEFT_BASE_X = 80;
const RIGHT_BASE_X = WORLD_W - 80;

const SAVE_KEY = 'evolve_or_die_save_v1';
const CARD_MAX = 20;
const STARTER_MOBS = Object.freeze(['janitor', 'scrapper', 'caveman']);

const COLORS = Object.freeze({
  teal: '#0F7E80',
  tealDark: '#0B6B6D',
  tealDeep: '#095557',
  tealLight: '#17999B',
  blue: '#2E5BDF',
  blueDark: '#1E45B8',
  blueSoft: '#6F91F0',
  purple: '#A83CE8',
  purpleDark: '#7E25B8',
  gold: '#F6BE2C',
  goldDark: '#D99416',
  red: '#E94532',
  green: '#42B23B',
  ink: '#26303D',
  pencil: '#A8B8CC',
  pencilDark: '#7E90AA',
  paper: '#F7FAFD',
  grid: '#E5ECF4',
  panel: '#FFFFFF',
  grey: '#9AA6B4',
  equipBlue: '#4168E0'
});

const ERAS = [
  { id: 0, name: 'Stone age', fromStage: 1, bg: 'volcano', enemyColor: '#43B03C', title: 'Stone age' },
  { id: 1, name: 'Wild tribe', fromStage: 7, bg: 'jungle', enemyColor: '#8F44C8', title: 'Wild tribe' },
  { id: 2, name: 'Castle era', fromStage: 13, bg: 'castle', enemyColor: '#47A94A', title: 'Castle era' },
  { id: 3, name: 'Technological era', fromStage: 19, bg: 'city', enemyColor: '#5C8CD8', title: 'Humans' },
  { id: 4, name: 'AI era', fromStage: 25, bg: 'ai', enemyColor: '#2E5BDF', title: 'Humans' }
];

/* Player warriors. cost = meat cost in battle, unlock = coin cost in Mobs.
   Speeds are in world pixels/second (world lane is 1280px wide). */
const UNITS = [
  { id: 'janitor', name: 'Janitor', era: 0, cost: 3, unlock: 0, hp: 46, dmg: 8, range: 34, speed: 58, cd: 0.85, weapon: 'broom', size: 1, accent: '#E94532', accentTail: true, desc: 'Cheeky frontliner with a heavy broom' },
  { id: 'scrapper', name: 'Scrapper', era: 0, cost: 5, unlock: 0, hp: 70, dmg: 14, range: 36, speed: 50, cd: 0.95, weapon: 'club', size: 1.05, desc: 'Smashes enemies with a scrap club' },
  { id: 'caveman', name: 'Caveman', era: 0, cost: 7, unlock: 450, hp: 120, dmg: 21, range: 38, speed: 44, cd: 1.1, weapon: 'bone', size: 1.1, accent: '#E94532', accentTail: true, desc: 'Tough prehistoric bruiser' },
  { id: 'archer', name: 'Archer', era: 1, cost: 6, unlock: 850, hp: 48, dmg: 13, range: 155, speed: 48, cd: 1.05, weapon: 'bow', size: 0.98, desc: 'Fires arrows from behind the line' },
  { id: 'shield', name: 'Shield Knight', era: 2, cost: 9, unlock: 1800, hp: 220, dmg: 18, range: 38, speed: 38, cd: 1.0, weapon: 'sword', size: 1.15, shield: true, desc: 'Armored wall with sword and shield' },
  { id: 'shaman', name: 'Shaman', era: 1, cost: 8, unlock: 3000, hp: 62, dmg: 9, heal: 20, healRange: 135, range: 120, speed: 44, cd: 1.25, weapon: 'staff', size: 1, desc: 'Heals nearby wounded warriors' },
  { id: 'viking', name: 'Viking', era: 2, cost: 11, unlock: 4800, hp: 185, dmg: 30, splash: 34, range: 42, speed: 46, cd: 1.2, weapon: 'axe', size: 1.18, desc: 'Wide sweeping axe splash damage' },
  { id: 'gunner', name: 'Gunner', era: 3, cost: 10, unlock: 7800, hp: 76, dmg: 24, range: 175, speed: 50, cd: 0.72, weapon: 'rifle', size: 1, desc: 'Rapid modern rifle fire' },
  { id: 'cart', name: 'War Cart', era: 3, cost: 14, unlock: 13000, hp: 270, dmg: 48, splash: 48, range: 135, speed: 32, cd: 1.9, weapon: 'cart', size: 1.24, accent: '#E95AA8', desc: 'Rolling cannon, heavy splash' },
  { id: 'drone', name: 'Drone', era: 4, cost: 12, unlock: 21000, hp: 88, dmg: 32, range: 185, speed: 78, cd: 0.85, weapon: 'drone', size: 0.95, flying: true, desc: 'Flying laser scout' },
  { id: 'titan', name: 'Titan', era: 4, cost: 20, unlock: 34000, hp: 560, dmg: 82, splash: 55, range: 54, speed: 28, cd: 1.5, weapon: 'titan', size: 1.65, desc: 'Giant unstoppable war machine' },
  { id: 'aibot', name: 'AI Warrior', era: 4, cost: 17, unlock: 52000, hp: 310, dmg: 58, range: 165, speed: 58, cd: 0.9, weapon: 'laser', size: 1.12, desc: 'Precision laser soldier' }
];

/* Enemy archetypes shared by the wave spawner. */
const ENEMY_TYPES = [
  { name: 'Grunt', hp: 34, dmg: 7, range: 34, speed: 50, cd: 1.05, weapon: 'club', size: 1, reward: 7 },
  { name: 'Spearman', hp: 42, dmg: 10, range: 68, speed: 46, cd: 1.15, weapon: 'bow', size: 1, reward: 10 },
  { name: 'Brute', hp: 105, dmg: 18, range: 38, speed: 38, cd: 1.25, weapon: 'axe', size: 1.2, reward: 18 },
  { name: 'Ranger', hp: 48, dmg: 14, range: 165, speed: 46, cd: 1.2, weapon: 'bow', size: 1, reward: 14 },
  { name: 'Soldier', hp: 80, dmg: 20, range: 175, speed: 48, cd: 0.9, weapon: 'rifle', size: 1.02, reward: 22 },
  { name: 'Mech', hp: 210, dmg: 34, range: 145, speed: 36, cd: 1.35, weapon: 'laser', size: 1.28, reward: 42 },
  { name: 'Boss', hp: 800, dmg: 46, range: 50, speed: 30, cd: 1.4, weapon: 'titan', size: 1.85, boss: true, reward: 220 }
];

/* Wave composition pools per era. */
const WAVE_POOLS = [
  ['Grunt', 'Grunt', 'Spearman', 'Brute'],
  ['Grunt', 'Spearman', 'Brute', 'Ranger', 'Brute'],
  ['Spearman', 'Brute', 'Ranger', 'Brute', 'Mech'],
  ['Soldier', 'Soldier', 'Ranger', 'Mech', 'Brute'],
  ['Mech', 'Soldier', 'Mech', 'Ranger', 'Mech']
];

const CARD_DEFS = [
  { id: 'health', name: 'HEALTH', format: v => 'Allied Health +' + v + '%', short: v => '+' + v + '% HP', perLevel: 3, stat: 'healthMul', color: '#3A72E8', icon: 'hand' },
  { id: 'damage', name: 'DAMAGE', format: v => 'Allied Damage +' + v + '%', short: v => '+' + v + '% DMG', perLevel: 4, stat: 'damageMul', color: '#E94532', icon: 'sword' },
  { id: 'speed', name: 'ATTACK SPEED', format: v => 'Attack Speed +' + v + '%', short: v => '+' + v + '% SPD', perLevel: 3, stat: 'speedMul', color: '#F6BE2C', icon: 'clock' },
  { id: 'meat', name: 'MEAT', format: v => 'Meat Regen +' + v + '%', short: v => '+' + v + '% MEAT', perLevel: 5, stat: 'meatMul', color: '#E94532', icon: 'meat' },
  { id: 'coins', name: 'COINS', format: v => 'Coins Collected +' + v + '%', short: v => '+' + v + '% COIN', perLevel: 6, stat: 'coinMul', color: '#F6BE2C', icon: 'coin' },
  { id: 'crit', name: 'CRIT', format: v => 'Critical Chance +' + v + '%', short: v => '+' + v + '% CRIT', perLevel: 3, stat: 'crit', color: '#A83CE8', icon: 'star' },
  { id: 'armor', name: 'ARMOR', format: v => 'Damage Reduction +' + v + '%', short: v => '+' + v + '% ARM', perLevel: 2, stat: 'armor', color: '#42B23B', icon: 'cross' },
  { id: 'power', name: 'SUPER POWER', format: v => 'Super Charge +' + v + '%', short: v => '+' + v + '% SUP', perLevel: 6, stat: 'superMul', color: '#2E5BDF', icon: 'burst' }
];

const BASE_UPGRADES = [
  { id: 'spawnLvl', name: 'Spawn units lvl', desc: 'Unit Health & Damage +12% / lvl', base: 120, scale: 1.36, max: 30, icon: 'up' },
  { id: 'meatCap', name: 'Meat capacity', desc: 'Max Meat +2 / lvl', base: 160, scale: 1.38, max: 20, icon: 'meat' },
  { id: 'meatRegen', name: 'Meat generation', desc: 'Meat Regen +8% / lvl', base: 180, scale: 1.38, max: 20, icon: 'clock' },
  { id: 'coinBoost', name: 'Coin multiplier', desc: 'Battle Coins +10% / lvl', base: 220, scale: 1.42, max: 20, icon: 'coin' },
  { id: 'baseHp', name: 'Base health', desc: 'Your Base HP +15% / lvl', base: 240, scale: 1.4, max: 25, icon: 'base' },
  { id: 'armyCap', name: 'Army limit', desc: 'Max alive units +3 / lvl', base: 260, scale: 1.44, max: 18, icon: 'army' },
  { id: 'superCharge', name: 'Super ability', desc: 'Super Charge +8% / lvl', base: 300, scale: 1.45, max: 20, icon: 'burst' }
];

const POWERS = [
  { id: 'meteor', name: 'METEOR', desc: 'Rain fire on the enemy army', unlockStage: 1, icon: 'meteor', color: '#E94532' },
  { id: 'rage', name: 'RAGE', desc: 'Allies +55% damage for 8s', unlockStage: 1, icon: 'rage', color: '#E94532' },
  { id: 'heal', name: 'HEAL', desc: 'Restore ally & base health', unlockStage: 1, icon: 'heal', color: '#42B23B' },
  { id: 'clone', name: 'CLONE', desc: 'Clone your strongest warrior', unlockStage: 1, icon: 'dna', color: '#2E5BDF' },
  { id: 'freeze', name: 'FREEZE', desc: 'Freeze all enemies for 4s', unlockStage: 4, icon: 'freeze', color: '#4CA9E8' },
  { id: 'bolt', name: 'LIGHTNING', desc: 'Chain lightning across foes', unlockStage: 8, icon: 'bolt', color: '#A83CE8' },
  { id: 'barrage', name: 'SHOCKWAVE', desc: 'Knock back and crush enemies', unlockStage: 12, icon: 'wave', color: '#F6BE2C' },
  { id: 'airstrike', name: 'AIRSTRIKE', desc: 'Bombard the enemy lines', unlockStage: 16, icon: 'plane', color: '#2E5BDF' }
];

const DAILY_DEFS = [
  { id: 'win', name: 'Win 1 battle', goal: 1, reward: { coins: 250, gems: 5 } },
  { id: 'spawn', name: 'Spawn 15 units', goal: 15, reward: { coins: 300, gems: 5 } },
  { id: 'kill', name: 'Defeat 40 enemies', goal: 40, reward: { coins: 400, gems: 8 } },
  { id: 'power', name: 'Use 2 superpowers', goal: 2, reward: { coins: 350, gems: 8 } },
  { id: 'coins', name: 'Collect 1000 coins', goal: 1000, reward: { coins: 500, gems: 10 } }
];

const WHEEL_PRIZES = [
  { label: '250 Coins', coins: 250 },
  { label: '10 Gems', gems: 10 },
  { label: '500 Coins', coins: 500 },
  { label: '5 Gems', gems: 5 },
  { label: 'Card Upgrade', card: 1 },
  { label: '1000 Coins', coins: 1000 },
  { label: '25 Gems', gems: 25 },
  { label: '400 Coins', coins: 400 }
];

const BASE_KEYS = BASE_UPGRADES.map(u => u.id);
const SLOT_UNLOCK_COSTS = [0, 0, 500, 1000];

function indexBy(list, key) {
  const map = Object.create(null);
  for (const item of list) map[item[key]] = item;
  return map;
}

const UNIT_BY_ID = indexBy(UNITS, 'id');
const ENEMY_BY_NAME = indexBy(ENEMY_TYPES, 'name');
const CARD_BY_ID = indexBy(CARD_DEFS, 'id');
const BASE_UPGRADE_BY_ID = indexBy(BASE_UPGRADES, 'id');
const POWER_BY_ID = indexBy(POWERS, 'id');

[ERAS, UNITS, ENEMY_TYPES, CARD_DEFS, BASE_UPGRADES, POWERS, DAILY_DEFS, WHEEL_PRIZES, WAVE_POOLS, BASE_KEYS, SLOT_UNLOCK_COSTS].forEach(list => {
  list.forEach(item => {
    if (item && typeof item === 'object') {
      if (item.reward) Object.freeze(item.reward);
      Object.freeze(item);
    }
  });
  Object.freeze(list);
});

  Object.assign(__exports, { W, MIN_H, MAX_H, HEADER_H, DOCK_H, WORLD_W, LEFT_BASE_X, RIGHT_BASE_X, SAVE_KEY, CARD_MAX, STARTER_MOBS, COLORS, ERAS, UNITS, ENEMY_TYPES, WAVE_POOLS, CARD_DEFS, BASE_UPGRADES, POWERS, DAILY_DEFS, WHEEL_PRIZES, BASE_KEYS, SLOT_UNLOCK_COSTS, UNIT_BY_ID, ENEMY_BY_NAME, CARD_BY_ID, BASE_UPGRADE_BY_ID, POWER_BY_ID });
},
"src/core/math.js": function(__exports, __require) {
  'use strict';

/* Pure math helpers shared by simulation and rendering. Zero DOM dependencies. */

function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

/* Frame-rate independent exponential smoothing. Higher `rate` converges faster. */
function damp(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

function easeOutCubic(t) {
  t = clamp(t, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

function easeInCubic(t) {
  t = clamp(t, 0, 1);
  return t * t * t;
}

function smoothstep(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

/* Remove items failing `keep` in place (no new array allocation per tick). */
function compact(list, keep) {
  let write = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    if (keep(item)) list[write++] = item;
  }
  list.length = write;
}

/*
 * Analytic 2-bone IK for a limb from joint A to target B with segment lengths l1, l2.
 * In stickman local space (+X is forward, +Y is down), knees bend forward (+X) via
 * the perpendicular (dy, -dx). Returns the joint position and clamped end point.
 */
function solveIK(ax, ay, bx, by, l1, l2, bend = 1) {
  const dx = bx - ax, dy = by - ay;
  const dist = Math.hypot(dx, dy);
  // Always keep a unit-length direction, even when foot target coincides with hip.
  const ux = dist > 1e-6 ? dx / dist : 0;
  const uy = dist > 1e-6 ? dy / dist : 1;
  const maxReach = (l1 + l2) * 0.999;
  const minReach = Math.abs(l1 - l2) + 0.01;
  const d = clamp(dist, minReach, maxReach);
  const fx = ax + ux * d, fy = ay + uy * d;
  const a = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a)) * bend;
  return {
    kx: ax + ux * a + uy * h,
    ky: ay + uy * a - ux * h,
    fx,
    fy
  };
}

  Object.assign(__exports, { clamp, lerp, damp, easeOutCubic, easeInCubic, smoothstep, compact, solveIK });
},
"src/core/save.js": function(__exports, __require) {
  'use strict';
  const { SAVE_KEY, CARD_MAX, STARTER_MOBS, ERAS, UNIT_BY_ID, CARD_DEFS, CARD_BY_ID, BASE_UPGRADES, BASE_UPGRADE_BY_ID, BASE_KEYS, DAILY_DEFS } = __require("src/core/data.js");
  const { clamp } = __require("src/core/math.js");
/* Persistent save schema, whitelist sanitisation, economy formulas and daily tasks.
   Pure functions: storage is injected so Node tests run without browser globals. */



function todayKey(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + m + '-' + day;
}

function defaultSave() {
  return {
    ver: 3,
    coins: 150,
    gems: 30,
    stage: 1,
    era: 0,
    evolution: 0,
    base: {},
    mobs: STARTER_MOBS.slice(),
    deck: STARTER_MOBS.slice(),
    cards: {
      health: { owned: true, level: 1 },
      damage: { owned: true, level: 1 }
    },
    slots: ['health', 'damage', null, null],
    slotUnlocks: 2,
    powersUsed: 0,
    gemAch: false,
    stats: { coinsCollected: 0, wins: 0, kills: 0, battles: 0, bestStage: 1 },
    dailyDate: todayKey(),
    daily: { win: 0, spawn: 0, kill: 0, power: 0, coins: 0 },
    dailyClaimed: {},
    wheelDay: '',
    dailyGiftDay: '',
    dailyGiftStreak: 0,
    settings: { sfx: true, music: false, shake: true, tutorial: true, reducedMotion: false },
    lastTab: 'battle'
  };
}

function isPlainObj(v) {
  return !!v && typeof v === 'object' && !Array.isArray(v) &&
    (Object.getPrototypeOf(v) === Object.prototype || Object.getPrototypeOf(v) === null);
}

function defaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) return globalThis.localStorage;
  } catch (e) { /* blocked storage */ }
  const mem = new Map();
  return { getItem: k => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)), removeItem: k => mem.delete(k) };
}

function setOwn(obj, key, val) {
  Object.defineProperty(obj, key, { value: val, writable: true, enumerable: true, configurable: true });
}

function loadSave(storage = defaultStorage()) {
  const s = defaultSave();
  let parsed = null;
  try {
    const raw = storage.getItem(SAVE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (isPlainObj(p)) parsed = p;
    }
  } catch (e) { /* corrupt or unavailable storage -> fresh save */ }

  if (parsed) {
    const num = (v, lo, hi, def) => {
      const n = Number(v);
      return Number.isFinite(n) ? clamp(n, lo, hi) : def;
    };
    const int = (v, lo, hi, def) => Math.floor(num(v, lo, hi, def));

    s.coins = num(parsed.coins, 0, 1e12, s.coins);
    s.gems = num(parsed.gems, 0, 1e9, s.gems);
    s.stage = int(parsed.stage, 1, 999, s.stage);
    s.era = int(parsed.era, 0, 4, s.era);
    s.evolution = int(parsed.evolution, 0, 50, s.evolution);
    s.slotUnlocks = int(parsed.slotUnlocks, 2, 4, 2);
    s.dailyGiftStreak = int(parsed.dailyGiftStreak, 0, 1e6, 0);
    s.powersUsed = int(parsed.powersUsed, 0, 1e9, s.powersUsed);
    s.gemAch = parsed.gemAch === true;
    for (const k of ['dailyDate', 'wheelDay', 'dailyGiftDay', 'lastTab']) {
      if (typeof parsed[k] === 'string') s[k] = parsed[k].slice(0, 20);
    }

    if (isPlainObj(parsed.base)) {
      s.base = {};
      for (const k of BASE_KEYS) {
        if (Object.prototype.hasOwnProperty.call(parsed.base, k)) {
          setOwn(s.base, k, int(parsed.base[k], 0, BASE_UPGRADE_BY_ID[k].max, 0));
        }
      }
    }

    if (isPlainObj(parsed.cards)) {
      s.cards = {};
      for (const def of CARD_DEFS) {
        const inst = parsed.cards[def.id];
        if (isPlainObj(inst)) {
          setOwn(s.cards, def.id, { owned: !!inst.owned, level: int(inst.level, 1, CARD_MAX, 1) });
        }
      }
    }
    for (const id of ['health', 'damage']) {
      if (!s.cards[id]) s.cards[id] = { owned: true, level: 1 };
      s.cards[id].owned = true;
    }

    if (isPlainObj(parsed.stats)) {
      s.stats.coinsCollected = int(parsed.stats.coinsCollected, 0, 1e15, 0);
      s.stats.wins = int(parsed.stats.wins, 0, 1e9, 0);
      s.stats.kills = int(parsed.stats.kills, 0, 1e9, 0);
      s.stats.battles = int(parsed.stats.battles, 0, 1e9, 0);
      s.stats.bestStage = int(parsed.stats.bestStage, 1, 999, 1);
    }
    if (isPlainObj(parsed.settings)) {
      for (const k of ['sfx', 'music', 'shake', 'tutorial', 'reducedMotion']) {
        if (typeof parsed.settings[k] === 'boolean') s.settings[k] = parsed.settings[k];
      }
    }

    if (Array.isArray(parsed.mobs)) {
      const clean = [];
      for (const id of parsed.mobs) {
        if (typeof id === 'string' && UNIT_BY_ID[id] && !clean.includes(id)) clean.push(id);
      }
      if (clean.length) s.mobs = clean;
    }
    // Keep starter warriors owned so a corrupted/truncated save can never soft-lock summoning.
    for (const id of STARTER_MOBS) if (!s.mobs.includes(id)) s.mobs.push(id);

    if (Array.isArray(parsed.deck)) {
      s.deck = parsed.deck.filter(id => typeof id === 'string' && s.mobs.includes(id));
      s.deck = [...new Set(s.deck)].slice(0, 3);
    }
    for (const id of s.mobs) {
      if (s.deck.length >= 3) break;
      if (!s.deck.includes(id)) s.deck.push(id);
    }

    if (Array.isArray(parsed.slots)) {
      const seen = new Set();
      for (let i = 0; i < 4; i++) {
        const v = parsed.slots[i];
        const ok = i < s.slotUnlocks && typeof v === 'string' && CARD_BY_ID[v] &&
          s.cards[v] && s.cards[v].owned && !seen.has(v);
        s.slots[i] = ok ? v : null;
        if (ok) seen.add(v);
      }
    }

    if (s.dailyDate === todayKey()) {
      if (isPlainObj(parsed.daily)) {
        for (const d of DAILY_DEFS) {
          if (Object.prototype.hasOwnProperty.call(parsed.daily, d.id)) {
            s.daily[d.id] = int(parsed.daily[d.id], 0, 1e9, 0);
          }
        }
      }
      if (isPlainObj(parsed.dailyClaimed)) {
        for (const d of DAILY_DEFS) {
          if (parsed.dailyClaimed[d.id] === true) setOwn(s.dailyClaimed, d.id, true);
        }
      }
    }
  }

  ensureDaily(s);
  return s;
}

function saveGame(s, storage = defaultStorage()) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* quota/private mode */ }
}

function clearSave(storage = defaultStorage()) {
  try { storage.removeItem(SAVE_KEY); } catch (e) {}
}

function ensureDaily(s) {
  if (s.dailyDate !== todayKey()) {
    s.dailyDate = todayKey();
    s.daily = { win: 0, spawn: 0, kill: 0, power: 0, coins: 0 };
    s.dailyClaimed = {};
  }
}

function bumpDaily(s, key, amount) {
  ensureDaily(s);
  s.daily[key] = (s.daily[key] || 0) + amount;
}

function fmt(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return String(n == null ? '' : n);
  const v = Math.floor(n);
  if (v >= 1000000) return (v / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
  if (v >= 100000) return Math.floor(v / 1000) + 'K';
  if (v >= 10000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(v);
}

function upgradeCost(key, s) {
  const def = BASE_UPGRADE_BY_ID[key];
  if (!def) return 1e9;
  const lvl = s && s.base ? (s.base[key] || 0) : 0;
  return Math.round(def.base * Math.pow(def.scale, lvl));
}

function eraForStage(stage) {
  let era = ERAS[0];
  for (const e of ERAS) if (stage >= e.fromStage) era = e;
  return era;
}

function difficultyMult(s) {
  const evo = s ? (Number(s.evolution) || 0) : 0;
  return Math.round(Math.pow(1.73, evo) * 100) / 100;
}

function evolveCost(s) {
  const evo = s ? (Number(s.evolution) || 0) : 0;
  return Math.round(1400 * Math.pow(1.73, evo));
}

function computeCardBonuses(s) {
  const b = { healthMul: 1, damageMul: 1, speedMul: 1, meatMul: 1, coinMul: 1, crit: 0, armor: 0, superMul: 1 };
  if (!s || !s.slots || !s.cards) return b;
  const unlocked = Math.max(2, Math.min(4, s.slotUnlocks || 2));
  for (let i = 0; i < unlocked; i++) {
    const cid = s.slots[i];
    if (!cid) continue;
    const def = CARD_BY_ID[cid];
    const inst = s.cards[cid];
    if (!def || !inst || !inst.owned) continue;
    const lvl = clamp(Number(inst.level) || 1, 1, CARD_MAX);
    b[def.stat] += (lvl * def.perLevel) / 100;
  }
  b.armor = Math.min(0.75, b.armor);
  b.crit = Math.min(0.8, b.crit);
  return b;
}

function dayStart(key) {
  const p = String(key || '').split('-').map(Number);
  return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
}

  Object.assign(__exports, { todayKey, defaultSave, loadSave, saveGame, clearSave, ensureDaily, bumpDaily, fmt, upgradeCost, eraForStage, difficultyMult, evolveCost, computeCardBonuses, dayStart });
},
"src/battle/combat.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, ERAS, LEFT_BASE_X, RIGHT_BASE_X } = __require("src/core/data.js");
  const { clamp } = __require("src/core/math.js");
/* Low-level combat primitives: unit construction, damage, healing and transient FX buffers.
   Operates only on the passed BattleSim instance — no global state, no DOM. */



let nextUid = 1;

function trimFx(arr, max) {
  if (arr.length > max) arr.splice(0, arr.length - max);
}

function addFloater(sim, text, x, y, color, size, vy) {
  sim.floaters.push({
    text, x, y,
    color: color || C.ink,
    size: size || 12,
    life: 0.95, max: 0.95,
    vy: vy == null ? -42 : vy
  });
  trimFx(sim.floaters, 70);
}

function addParticles(sim, x, y, color, n, spread) {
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

function addRing(sim, x, y, r, color, life) {
  sim.effects.push({ type: 'ring', x, y, r: 4, maxR: r, color, life: life || 0.45, max: life || 0.45 });
  trimFx(sim.effects, 100);
}

function addBolt(sim, x1, y1, x2, y2, color) {
  // Precompute jagged midpoint once so lightning does not flicker randomly per render frame.
  const mx = (x1 + x2) * 0.5 + (sim.rand() - 0.5) * 34;
  const my = (y1 + y2) * 0.5 + (sim.rand() - 0.5) * 30;
  const mx2 = x2 * 0.25 + x1 * 0.75 + (sim.rand() - 0.5) * 24;
  const my2 = y2 * 0.25 + y1 * 0.75 + (sim.rand() - 0.5) * 22;
  sim.effects.push({ type: 'bolt', x1, y1, mx, my, mx2, my2, x2, y2, color: color || C.purple, life: 0.3, max: 0.3 });
  trimFx(sim.effects, 100);
}

function chargeEnergy(sim, amount) {
  if (amount <= 0 || sim.ended) return;
  const mul = 1 + (sim.baseLevels.superCharge || 0) * 0.08;
  sim.energy = Math.min(100, sim.energy + amount * mul * sim.bonus.superMul);
}

function makeUnit(sim, def, side, x, lane, extra) {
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
    color: isAlly ? C.blue : ERAS[sim.era].enemyColor,
    reward: def.reward || Math.round(6 + sim.stage * 1.5),
    boss: !!def.boss
  }, extra || {});
}

function damageUnit(sim, u, amount, fromSide, isCrit, fromPower = false) {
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

function damageBase(sim, side, dmg, fromPower = false) {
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

function findNearestFoe(list, x) {
  let best = null, bestDist = Infinity;
  for (let i = 0; i < list.length; i++) {
    const t = list[i];
    if (t.dead) continue;
    const d = Math.abs(t.x - x);
    if (d < bestDist) { bestDist = d; best = t; }
  }
  return best;
}

  Object.assign(__exports, { trimFx, addFloater, addParticles, addRing, addBolt, chargeEnergy, makeUnit, damageUnit, damageBase, findNearestFoe });
},
"src/battle/ai.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, LEFT_BASE_X, RIGHT_BASE_X } = __require("src/core/data.js");
  const { clamp, damp, compact } = __require("src/core/math.js");
  const { makeUnit, damageUnit, damageBase, addFloater, addParticles, addRing, findNearestFoe } = __require("src/battle/combat.js");
/* Unit AI, velocity-smoothed locomotion, crowd separation and timed strike resolution. */




const RANGED_WEAPONS = new Set(['bow', 'rifle', 'laser', 'drone', 'cart']);

function spawnEnemy(sim, def) {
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

function updateArmies(sim, dt) {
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

  Object.assign(__exports, { spawnEnemy, updateArmies });
},
"src/battle/powers.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, POWERS, POWER_BY_ID, UNIT_BY_ID, RIGHT_BASE_X } = __require("src/core/data.js");
  const { damageUnit, damageBase, makeUnit, addFloater, addParticles, addRing, addBolt } = __require("src/battle/combat.js");
/* The 8 superpowers implemented as a clean handler table (no if/else chains). */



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

function castPower(sim, id) {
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

function powerList() { return POWERS; }

  Object.assign(__exports, { castPower, powerList });
},
"src/battle/sim.js": function(__exports, __require) {
  'use strict';
  const { W, WORLD_W, LEFT_BASE_X, RIGHT_BASE_X, UNIT_BY_ID, ENEMY_BY_NAME, WAVE_POOLS } = __require("src/core/data.js");
  const { clamp, lerp, damp, compact } = __require("src/core/math.js");
  const { computeCardBonuses, difficultyMult, eraForStage } = __require("src/core/save.js");
  const { makeUnit, damageUnit, damageBase, chargeEnergy, addFloater, addParticles, addRing } = __require("src/battle/combat.js");
  const { updateArmies, spawnEnemy } = __require("src/battle/ai.js");
  const { castPower } = __require("src/battle/powers.js");
/* Deterministic real-time lane battle simulation.
   Pure ES module: zero DOM/canvas access, save object is never mutated.
   Side effects (sound, toast, daily counters, stats, rewards) go through injected hooks. */







const NOOP = () => {};

class BattleSim {
  constructor(opts = {}) {
    const save = opts.save || {};
    const baseLevels = Object.assign({}, save.base || {});
    const bonus = computeCardBonuses(save);
    const stage = Math.max(1, Math.floor(opts.stage || save.stage || 1));
    const diff = difficultyMult(save);

    this.stage = stage;
    this.era = eraForStage(stage).id;
    this.diff = diff;
    this.stageScale = 1 + (stage - 1) * 0.16;
    this.viewW = opts.viewW || W;
    this.groundY = opts.groundY || 482;
    this.shakeEnabled = save.settings ? save.settings.shake !== false : true;

    const baseHp = Math.round((280 + stage * 55) * diff * (1 + (baseLevels.baseHp || 0) * 0.15));
    const enemyBaseHp = Math.round((230 + stage * 48) * this.stageScale * diff);
    const maxMeat = 10 + (baseLevels.meatCap || 0) * 2; // base cap 10 >= all starter costs (3, 5, 7)
    const armyCap = 10 + (baseLevels.armyCap || 0) * 3;

    this.running = true;
    this.ended = false;
    this.result = null;
    this.time = 0;
    this.meat = Math.min(maxMeat, 6);
    this.maxMeat = maxMeat;
    this.armyCap = armyCap;
    this.meatRate = 1.1 * (1 + (baseLevels.meatRegen || 0) * 0.08) * bonus.meatMul;
    this.bonus = bonus;
    this.baseLevels = baseLevels;
    this.deck = Array.isArray(opts.deck) ? opts.deck.slice(0, 3) : (save.deck || []).slice(0, 3);

    this.playerBaseHp = baseHp; this.playerBaseMax = baseHp;
    this.enemyBaseHp = enemyBaseHp; this.enemyBaseMax = enemyBaseHp;

    this.allies = [];
    this.enemies = [];
    this.queue = [];
    this.shots = [];
    this.particles = [];
    this.floaters = [];
    this.effects = [];
    this.airstrikes = [];
    this.banners = [];
    this.healGroup = this.allies;

    this.wave = 0;
    this.waveTimer = 1.4;
    this.energy = 0;
    this.superOpen = false;
    this.spawnCd = 0;
    this.selectedCard = 0;
    this.pressFx = [0, 0, 0];
    this.shake = 0;
    this.rageTimer = 0;
    this.coinCollected = 0;
    this.coinsEarned = 0;
    this.kills = 0;

    const firstBattle = !save.stats || save.stats.battles === 0;
    const tutorial = !save.settings || save.settings.tutorial !== false;
    this.tutSuper = tutorial && firstBattle;
    this.tutSpawn = tutorial && firstBattle;

    this.cam = { x: 0, px: 0, manualTimer: 0 };

    const noopHooks = { sound: NOOP, toast: NOOP, daily: NOOP, stat: NOOP, finish: NOOP };
    this.hooks = Object.assign({}, noopHooks, opts.hooks || {});

    // Deterministic xorshift32 PRNG for reproducible combat and clean tests.
    let state = (opts.seed || ((Date.now() ^ Math.imul(stage, 2654435761)) >>> 0)) || 123456789;
    this.rand = () => {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    };
  }

  setGroundY(y) { this.groundY = y; }

  refreshBonuses(save) {
    this.bonus = computeCardBonuses(save);
    this.meatRate = 1.1 * (1 + (this.baseLevels.meatRegen || 0) * 0.08) * this.bonus.meatMul;
  }

  banner(text, color) {
    this.banners.push({ text, color: color || '#E94532', life: 1.4, max: 1.4 });
    if (this.banners.length > 2) this.banners.shift();
  }

  countAlive(list) {
    let n = 0;
    for (let i = 0; i < list.length; i++) if (!list[i].dead) n++;
    return n;
  }

  spawnPlayer(index) {
    if (!this.running || this.ended || index < 0 || index >= this.deck.length) return false;
    const def = UNIT_BY_ID[this.deck[index]];
    if (!def) return false;
    if (this.countAlive(this.allies) >= this.armyCap) {
      this.hooks.toast('Army limit reached! Upgrade Army limit in Base.');
      this.hooks.sound('error');
      return false;
    }
    if (this.meat < def.cost) {
      this.hooks.sound('error');
      this.hooks.toast('Not enough Meat');
      return false;
    }
    if (this.spawnCd > 0) return false;

    this.meat -= def.cost;
    this.spawnCd = 0.15;
    this.selectedCard = index;
    this.pressFx[index] = 1;
    const u = makeUnit(this, def, 'left', LEFT_BASE_X + 24 + this.rand() * 18, this.rand() * 18 - 9);
    this.allies.push(u);
    this.tutSpawn = false;
    this.hooks.sound('spawn');
    addFloater(this, '-' + def.cost, u.x, this.groundY - 62, C_RED, 12);
    addParticles(this, u.x, this.groundY - 8, '#A8B8CC', 5, 1.1);
    this.hooks.daily('spawn', 1);
    return true;
  }

  usePower(id) {
    return castPower(this, id);
  }

  panCamera(dxScreen) {
    const maxLeft = Math.max(0, WORLD_W - this.viewW);
    this.cam.x = clamp(this.cam.x - dxScreen, 0, maxLeft);
    this.cam.px = this.cam.x; // 1:1 finger tracking during manual drag
    this.cam.manualTimer = 3.5;
  }

  focusCameraOn(worldX) {
    const maxLeft = Math.max(0, WORLD_W - this.viewW);
    this.cam.x = clamp(worldX - this.viewW * 0.5, 0, maxLeft);
    this.cam.px = this.cam.x;
    this.cam.manualTimer = 2.5;
  }

  snapToAction() {
    const focus = this.computeFocusX();
    const maxLeft = Math.max(0, WORLD_W - this.viewW);
    this.cam.x = clamp(focus - this.viewW * 0.5, 0, maxLeft);
    this.cam.px = this.cam.x;
    this.cam.manualTimer = 0;
  }

  computeFocusX() {
    let maxAlly = -Infinity, minEnemy = Infinity;
    for (let i = 0; i < this.allies.length; i++) {
      const u = this.allies[i];
      if (!u.dead && u.x > maxAlly) maxAlly = u.x;
    }
    for (let i = 0; i < this.enemies.length; i++) {
      const u = this.enemies[i];
      if (!u.dead && u.x < minEnemy) minEnemy = u.x;
    }
    const hasAlly = maxAlly > -Infinity, hasEnemy = minEnemy < Infinity;
    if (hasAlly && hasEnemy) return (maxAlly + minEnemy) * 0.5;
    if (hasAlly) return Math.min(RIGHT_BASE_X - 100, maxAlly + 40);
    if (hasEnemy) return Math.max(LEFT_BASE_X + 100, minEnemy - 40);
    return LEFT_BASE_X + this.viewW * 0.45;
  }

  updateCamera(dt) {
    this.cam.manualTimer = Math.max(0, this.cam.manualTimer - dt);
    if (this.cam.manualTimer > 0) return;
    const maxLeft = Math.max(0, WORLD_W - this.viewW);
    const targetLeft = clamp(this.computeFocusX() - this.viewW * 0.5, 0, maxLeft);
    this.cam.x = damp(this.cam.x, targetLeft, 4.5, dt);
  }

  spawnWave() {
    this.wave++;
    let pool = WAVE_POOLS[clamp(this.era, 0, WAVE_POOLS.length - 1)];
    // Gentle ramp on early waves: brutes/heavies join after wave 3 in stone age
    if (this.wave <= 3) pool = pool.filter(n => n !== 'Brute' && n !== 'Mech');
    if (!pool.length) pool = WAVE_POOLS[0];

    const count = Math.min(11, 1 + Math.floor(this.wave * 0.5) + Math.floor(this.stage / 6));
    const isBoss = this.wave % 5 === 0;

    if (isBoss) {
      const boss = makeUnit(this, ENEMY_BY_NAME.Boss, 'right', RIGHT_BASE_X - 26, 0);
      boss.hp = Math.round(boss.hp * (1 + this.stage * 0.14));
      boss.maxHp = boss.hp;
      this.enemies.push(boss);
      this.banner('BOSS WAVE!', '#E94532');
      this.hooks.sound('explode');
    }

    // First soldier marches out immediately; the rest stream out in formation.
    spawnEnemy(this, ENEMY_BY_NAME[pool[Math.floor(this.rand() * pool.length)]]);
    for (let i = 1; i < count; i++) {
      this.queue.push({
        name: pool[Math.floor(this.rand() * pool.length)],
        t: i * 0.22
      });
    }
    this.waveTimer = Math.max(3.4, 7.4 - this.stage * 0.12 - this.wave * 0.06);
  }

  finish(win) {
    if (this.ended) return;
    this.ended = true;
    this.running = false;
    this.superOpen = false;
    const mult = 1 + (this.baseLevels.coinBoost || 0) * 0.1;
    const reward = Math.round(((win ? 160 + this.stage * 42 : 40 + this.stage * 10) * this.diff + this.coinsEarned * 0.5) * mult * this.bonus.coinMul);
    const gems = win ? (this.stage % 5 === 0 ? 15 : 3) : 0;
    this.hooks.sound(win ? 'win' : 'lose');
    this.result = { win, reward, gems, doubled: false, spin: 0, spinning: false, stage: this.stage };
    this.hooks.finish(this.result);
  }

  step(dt) {
    if (!this.running || this.ended || this.superOpen) return;

    // Snapshot previous positions once per fixed step for render interpolation.
    this.cam.px = this.cam.x;
    for (let i = 0; i < this.allies.length; i++) { const u = this.allies[i]; u.px = u.x; u.plane = u.lane; }
    for (let i = 0; i < this.enemies.length; i++) { const u = this.enemies[i]; u.px = u.x; u.plane = u.lane; }
    for (let i = 0; i < this.shots.length; i++) { const p = this.shots[i]; p.px = p.x; p.py = p.y; }
    for (let i = 0; i < this.airstrikes.length; i++) { const a = this.airstrikes[i]; a.px = a.x; }

    this.time += dt;
    this.spawnCd = Math.max(0, this.spawnCd - dt);
    for (let i = 0; i < 3; i++) this.pressFx[i] = Math.max(0, this.pressFx[i] - dt * 6);
    this.rageTimer = Math.max(0, this.rageTimer - dt);
    this.shake = Math.max(0, this.shake - dt * 14);
    this.meat = Math.min(this.maxMeat, this.meat + this.meatRate * dt);
    chargeEnergy(this, dt * 1.2);

    this.waveTimer -= dt;
    if (this.waveTimer <= 0) this.spawnWave();

    // Staggered wave reinforcements emerging from enemy base.
    for (let i = 0; i < this.queue.length; i++) {
      const q = this.queue[i];
      q.t -= dt;
      if (q.t <= 0) { q.done = true; spawnEnemy(this, ENEMY_BY_NAME[q.name]); }
    }
    if (this.queue.length) compact(this.queue, q => !q.done);

    updateArmies(this, dt);
    if (this.ended) return;

    this.updateProjectiles(dt);
    if (this.ended) return;

    this.updateAirstrikes(dt);
    if (this.ended) return;

    this.updateFx(dt);
    this.updateCamera(dt);
  }

  updateProjectiles(dt) {
    for (let i = 0; i < this.shots.length; i++) {
      const p = this.shots[i];
      p.life -= dt;
      if (!p.isBase && p.target && !p.target.dead) {
        p.tx = p.target.x;
        p.ty = this.groundY + p.target.lane - (p.target.flying ? 58 : 30) * p.target.size;
      }
      const dx = p.tx - p.x, dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;
      if (p.life <= 0) {
        // Expired shots fizzle harmlessly — they can never deal damage after lifetime ends.
        addParticles(this, p.x, p.y, '#A8B8CC', 2, 0.4);
        p.done = true;
      } else if (dist <= step) {
        p.x = p.tx; p.y = p.ty;
        if (p.isBase) {
          damageBase(this, p.side === 'left' ? 'right' : 'left', p.dmg);
        } else if (p.target && !p.target.dead) {
          damageUnit(this, p.target, p.dmg, p.side, p.crit);
          if (p.splash > 0 && !this.ended) {
            const foes = p.side === 'left' ? this.enemies : this.allies;
            for (const t of foes) {
              if (t !== p.target && !t.dead && Math.abs(t.x - p.target.x) <= p.splash) {
                damageUnit(this, t, p.dmg * 0.5, p.side, false);
              }
            }
            addRing(this, p.tx, this.groundY - 20, p.splash, '#F6BE2C', 0.35);
          }
        }
        addParticles(this, p.x, p.y, p.weapon === 'laser' ? '#57C4FF' : '#F6BE2C', 3, 0.7);
        p.done = true;
      } else if (dist > 0.0001) {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
      if (this.ended) break;
    }
    compact(this.shots, p => !p.done);
  }

  updateAirstrikes(dt) {
    for (const a of this.airstrikes) {
      a.x += a.dir * 195 * dt;
      a.drop -= dt;
      if (a.drop <= 0 && a.bombs < a.maxBombs) {
        a.bombs++;
        a.drop = 0.24;
        const bx = a.x - 12;
        addRing(this, bx, this.groundY - 10, 48, '#E94532', 0.5);
        addParticles(this, bx, this.groundY - 14, '#D99416', 14, 1.8);
        this.effects.push({ type: 'flash', x: bx, y: this.groundY - 18, r: 36, life: 0.22, max: 0.22 });
        this.hooks.sound('explode');
        this.shake = Math.max(this.shake, 4);
        const dmg = (95 + this.stage * 8) * this.diff;
        for (const e of this.enemies) {
          if (!e.dead && Math.abs(e.x - bx) < 54) damageUnit(this, e, dmg, 'left', false, true);
        }
        if (Math.abs(RIGHT_BASE_X - bx) < 54) damageBase(this, 'right', (45 + this.stage * 5) * this.diff, true);
        if (this.ended) return;
      }
    }
    compact(this.airstrikes, a => a.bombs < a.maxBombs || (a.x > -60 && a.x < WORLD_W + 60));
  }

  updateFx(dt) {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 250 * dt;
    }
    compact(this.particles, p => p.life > 0);

    for (const f of this.floaters) {
      f.life -= dt;
      f.y += f.vy * dt;
      f.vy = damp(f.vy, -12, 4, dt);
    }
    compact(this.floaters, f => f.life > 0);

    for (const e of this.effects) {
      e.life -= dt;
      if (e.type === 'ring') e.r = lerp(e.r, e.maxR, 1 - Math.exp(-12 * dt));
    }
    compact(this.effects, e => e.life > 0);

    for (const b of this.banners) b.life -= dt;
    compact(this.banners, b => b.life > 0);
  }
}

const C_RED = '#E94532';

function createBattle(opts) {
  return new BattleSim(opts);
}

  Object.assign(__exports, { createBattle, BattleSim });
},
"src/render/primitives.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C } = __require("src/core/data.js");
  const { clamp } = __require("src/core/math.js");
/* Hand-drawn sketch primitives. Stable integer hashes (no per-frame line boiling),
   fast text rendering without save/restore churn, and cached color mixing. */



const FONT_STACK = '"Trebuchet MS", "Segoe UI", Arial, sans-serif';

function hash(n) {
  let x = Math.imul(Math.floor(n * 100) ^ 0x9E3779B9, 0x85EBCA6B);
  x ^= x >>> 13;
  x = Math.imul(x, 0xC2B2AE35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

function jit(seed, i, amp) {
  if (!amp) return 0;
  return (hash(seed * 13.37 + i * 91.7) - 0.5) * amp;
}

function line(ctx, x1, y1, x2, y2, color, width, seed, wobble) {
  const s = seed || 1;
  const amp = wobble == null ? 0.6 : wobble;
  ctx.strokeStyle = color || C.ink;
  ctx.lineWidth = width || 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (amp <= 0) {
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
  } else {
    ctx.moveTo(x1 + jit(s, 1, amp * 0.4), y1 + jit(s, 2, amp * 0.4));
    const mx = (x1 + x2) * 0.5 + jit(s, 3, amp * 1.4);
    const my = (y1 + y2) * 0.5 + jit(s, 4, amp * 1.4);
    ctx.quadraticCurveTo(mx, my, x2 + jit(s, 5, amp * 0.4), y2 + jit(s, 6, amp * 0.4));
  }
  ctx.stroke();
}

/* Plain straight segment — cheap, stable, ideal for limbs and weapons. */
function seg(ctx, x1, y1, x2, y2) {
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function poly(ctx, pts, color, width, seed, wobble, close) {
  if (!pts || pts.length < 2) return;
  const s = seed || 1, amp = wobble == null ? 0.7 : wobble;
  ctx.strokeStyle = color || C.blue;
  ctx.lineWidth = width || 2;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const px = pts[i][0] + jit(s, i * 2 + 10, amp);
    const py = pts[i][1] + jit(s, i * 2 + 11, amp);
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  if (close) ctx.closePath();
  ctx.stroke();
}

function roundRectPath(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r == null ? 8 : r, w * 0.5, h * 0.5));
  ctx.beginPath();
  if (r === 0) {
    ctx.rect(x, y, w, h);
    return;
  }
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function sketchRoundRect(ctx, x, y, w, h, r, color, width, fill, seed, wobble) {
  const s = seed || Math.abs(Math.round(x * 7 + y * 13)) || 1;
  const col = color || C.blue;
  const lw = width || 2.2;
  if (fill) {
    ctx.fillStyle = fill;
    roundRectPath(ctx, x, y, w, h, r);
    ctx.fill();
  }
  const amp = wobble == null ? 0.7 : wobble;
  line(ctx, x + r, y, x + w - r, y, col, lw, s + 1, amp);
  line(ctx, x + w, y + r, x + w, y + h - r, col, lw, s + 2, amp);
  line(ctx, x + w - r, y + h, x + r, y + h, col, lw, s + 3, amp);
  line(ctx, x, y + h - r, x, y + r, col, lw, s + 4, amp);

  ctx.strokeStyle = col;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  const corners = [
    [x + w - r, y + r, -Math.PI / 2, 0],
    [x + w - r, y + h - r, 0, Math.PI / 2],
    [x + r, y + h - r, Math.PI / 2, Math.PI],
    [x + r, y + r, Math.PI, Math.PI * 1.5]
  ];
  for (let i = 0; i < 4; i++) {
    const c = corners[i];
    ctx.beginPath();
    ctx.arc(c[0], c[1], r, c[2], c[3]);
    ctx.stroke();
  }
}

function brackets(ctx, x, y, w, h, color, alpha, thickness) {
  ctx.save();
  ctx.globalAlpha = alpha == null ? 1 : alpha;
  const col = color || C.blue;
  const L = Math.min(16, w * 0.22, h * 0.3);
  const sw = thickness || 2.4;
  line(ctx, x, y + L, x, y, col, sw, 1, 0.4);
  line(ctx, x, y, x + L, y, col, sw, 2, 0.4);
  line(ctx, x + w - L, y, x + w, y, col, sw, 3, 0.4);
  line(ctx, x + w, y, x + w, y + L, col, sw, 4, 0.4);
  line(ctx, x, y + h - L, x, y + h, col, sw, 5, 0.4);
  line(ctx, x, y + h, x + L, y + h, col, sw, 6, 0.4);
  line(ctx, x + w - L, y + h, x + w, y + h, col, sw, 7, 0.4);
  line(ctx, x + w, y + h - L, x + w, y + h, col, sw, 8, 0.4);
  ctx.restore();
}

function circle(ctx, x, y, r, color, width, fill, seed, wobble) {
  const s = seed || 1, wob = wobble == null ? 0.25 : wobble;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = color || C.ink;
  ctx.lineWidth = width || 2;
  ctx.beginPath();
  ctx.arc(x + jit(s, 2, wob), y + jit(s, 3, wob), Math.max(0.5, r + jit(s, 4, wob)), 0, Math.PI * 2);
  ctx.stroke();
}

function fillCircle(ctx, x, y, r, color, alpha) {
  ctx.save();
  if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function ring(ctx, x, y, r, color, width, alpha) {
  ctx.save();
  if (alpha != null) ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width || 2;
  ctx.beginPath();
  ctx.arc(x, y, Math.max(0, r), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function txt(ctx, s, x, y, size, color, align, weight, font) {
  ctx.font = (weight || '600') + ' ' + Math.round(size || 14) + 'px ' + (font || FONT_STACK);
  ctx.fillStyle = color || C.ink;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(s), x, y);
}

/* Color helpers with caching (no repeated hex parsing in hot loops). */
const rgbCache = new Map();
function parseHex(hex) {
  let v = rgbCache.get(hex);
  if (v) return v;
  const clean = String(hex).replace('#', '');
  const full = clean.length === 3 ? clean.split('').map(c => c + c).join('') : clean;
  const n = parseInt(full || '000000', 16);
  v = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  rgbCache.set(hex, v);
  return v;
}

function mixColor(a, b, t) {
  const k = Math.round(clamp(t, 0, 1) * 20);
  if (k <= 0) return a;
  if (k >= 20) return b;
  const ca = parseHex(a), cb = parseHex(b);
  const r = Math.round(ca[0] + (cb[0] - ca[0]) * (k / 20));
  const g = Math.round(ca[1] + (cb[1] - ca[1]) * (k / 20));
  const bl = Math.round(ca[2] + (cb[2] - ca[2]) * (k / 20));
  return 'rgb(' + r + ',' + g + ',' + bl + ')';
}

  Object.assign(__exports, { hash, line, seg, poly, roundRectPath, sketchRoundRect, brackets, circle, fillCircle, ring, txt, mixColor });
},
"src/render/background.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W } = __require("src/core/data.js");
  const { line, poly, circle, roundRectPath } = __require("src/render/primitives.js");
  const { hash } = __require("src/render/primitives.js");
/* Notebook paper + seamless parallax pencil scenery per era + world-locked ground details. */




const TILE_W = 720;
const TILE_H = 300;
const cache = new Map();

let currentScale = 1;
function setRenderScale(scale) {
  const v = Math.max(1, Math.min(2.5, scale || 1));
  if (Math.abs(v - currentScale) > 0.01) {
    currentScale = v;
    cache.clear();
  }
}

function makeSurface(w, h) {
  const cv = document.createElement('canvas');
  cv.width = Math.round(w * currentScale);
  cv.height = Math.round(h * currentScale);
  const c = cv.getContext('2d');
  c.scale(currentScale, currentScale);
  return { cv, c };
}

function getPaper(w, h) {
  const key = 'paper:' + w + 'x' + h + ':' + currentScale;
  let cv = cache.get(key);
  if (cv) return cv;
  const s = makeSurface(w, h);
  const cw = s.cv.width, ch = s.cv.height;
  // Rasterize in exact device pixels so grid lines stay sharp at any DPR and never alias.
  s.c.setTransform(1, 0, 0, 1, 0, 0);
  s.c.fillStyle = C.paper;
  s.c.fillRect(0, 0, cw, ch);
  const minor = Math.max(6, Math.round(9 * currentScale));
  const major = minor * 5;
  s.c.fillStyle = C.grid;
  for (let x = 0; x < cw; x += minor) s.c.fillRect(x, 0, 1, ch);
  for (let y = 0; y < ch; y += minor) s.c.fillRect(0, y, cw, 1);
  s.c.fillStyle = '#D6E2F0';
  for (let x = 0; x < cw; x += major) s.c.fillRect(x, 0, 2, ch);
  for (let y = 0; y < ch; y += major) s.c.fillRect(0, y, cw, 2);
  cv = s.cv;
  cache.set(key, cv);
  return cv;
}

/* Draw fn at x and wrapped offsets so tiles never show a seam. */
function wrapped(ctx, x, fn) {
  fn(x);
  fn(x - TILE_W);
  fn(x + TILE_W);
}

function drawFarTile(ctx, era) {
  const p = '#C6D3E4', p2 = '#B0C0D5', p3 = '#D5E0EE';
  const base = TILE_H - 12;

  if (era === 0) {
    // Rolling volcanic mountain ridge (seamless periodic silhouette)
    ctx.strokeStyle = p; ctx.fillStyle = 'rgba(196,210,227,0.28)'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, TILE_H);
    for (let x = 0; x <= TILE_W; x += 10) {
      const t = (x / TILE_W) * Math.PI * 2;
      const y = base - 48 - Math.sin(t * 3 + 0.6) * 22 - Math.sin(t * 7 + 1.2) * 12 - Math.sin(t * 13) * 5;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(TILE_W, TILE_H);
    ctx.closePath();
    ctx.fill(); ctx.stroke();

    // Two volcanoes with smoke puffs
    for (const vx of [150, 520]) {
      wrapped(ctx, vx, x => {
        poly(ctx, [[x - 58, base], [x - 10, base - 112], [x + 12, base - 112], [x + 62, base]], p2, 1.8, 11, 1, true);
        poly(ctx, [[x - 9, base - 112], [x, base - 120], [x + 10, base - 112]], p2, 1.4, 12, 0.8);
        for (let i = 0; i < 4; i++) {
          circle(ctx, x + Math.sin(i * 1.7) * 10 + i * 5, base - 140 - i * 22, 7 + i * 2.5, p3, 1.2, null, 20 + i, 0.3);
        }
      });
    }
    for (const rx of [60, 310, 410, 660]) {
      wrapped(ctx, rx, x => poly(ctx, [[x - 22, base], [x - 8, base - 22], [x + 14, base - 17], [x + 24, base]], p, 1.3, 30 + x, 0.7, true));
    }
  } else if (era === 1) {
    // Jungle trunks, giant leaves, hanging vines
    for (let i = 0; i < 9; i++) {
      const tx = 25 + i * 82;
      const h = 120 + (i % 3) * 36;
      wrapped(ctx, tx, x => {
        line(ctx, x, base, x + 4, base - h, p2, 3, 40 + i, 0.8);
        for (const dir of [-1, 1]) {
          poly(ctx, [[x + 3, base - h * 0.72], [x + dir * 30, base - h * 0.95], [x + dir * 8, base - h * 0.66]], p, 1.3, 50 + i + dir, 0.6, true);
          poly(ctx, [[x + 3, base - h * 0.5], [x + dir * 24, base - h * 0.6], [x + 3, base - h * 0.44]], p, 1.2, 60 + i + dir, 0.6, true);
        }
        // vine loop
        ctx.strokeStyle = p3; ctx.lineWidth = 1.1;
        ctx.beginPath(); ctx.arc(x + 26, base - h * 0.55, 12, 0, Math.PI * 1.6); ctx.stroke();
      });
    }
  } else if (era === 2) {
    // Castle curtain walls, crenellations and towers
    ctx.strokeStyle = p; ctx.lineWidth = 1.6; ctx.fillStyle = 'rgba(196,210,227,0.22)';
    ctx.beginPath();
    ctx.moveTo(0, TILE_H);
    for (let x = 0; x < TILE_W; x += 18) {
      const merlon = (Math.floor(x / 18) % 2 === 0);
      const top = base - 62 + (merlon ? 0 : 10);
      ctx.lineTo(x, top); ctx.lineTo(x + 18, top);
    }
    ctx.lineTo(TILE_W, TILE_H); ctx.closePath();
    ctx.fill(); ctx.stroke();

    for (const tx of [80, 260, 470, 650]) {
      wrapped(ctx, tx, x => {
        ctx.fillStyle = '#F7FAFD'; ctx.strokeStyle = p2; ctx.lineWidth = 1.6;
        ctx.fillRect(x - 22, base - 135, 44, 135);
        ctx.strokeRect(x - 22, base - 135, 44, 135);
        poly(ctx, [[x - 27, base - 135], [x, base - 172], [x + 27, base - 135]], p2, 1.6, 70 + x, 0.6, true);
        ctx.fillStyle = p3;
        ctx.fillRect(x - 5, base - 108, 10, 20);
        ctx.fillRect(x - 5, base - 68, 10, 20);
      });
    }
  } else if (era === 3) {
    // Modern skyline with window grids + crane
    const heights = [95, 145, 110, 170, 125, 155, 105, 138, 90];
    heights.forEach((bh, i) => {
      const bx = 8 + i * 80;
      wrapped(ctx, bx, x => {
        ctx.fillStyle = 'rgba(196,210,227,0.16)';
        ctx.strokeStyle = p; ctx.lineWidth = 1.5;
        ctx.fillRect(x, base - bh, 52, bh);
        ctx.strokeRect(x, base - bh, 52, bh);
        ctx.strokeStyle = p3; ctx.lineWidth = 1.1;
        for (let r = 0; r < Math.floor(bh / 22) - 1; r++) {
          for (let c = 0; c < 3; c++) ctx.strokeRect(x + 8 + c * 15, base - bh + 9 + r * 20, 8, 9);
        }
      });
    });
    wrapped(ctx, 600, x => {
      line(ctx, x, base, x, base - 205, p2, 2, 82, 0.5);
      line(ctx, x - 50, base - 200, x + 85, base - 200, p2, 2, 83, 0.5);
      line(ctx, x + 65, base - 200, x + 65, base - 140, p, 1.2, 84, 0);
    });
  } else {
    // AI era: sleek neon spires, floating rings and drones
    for (let i = 0; i < 8; i++) {
      const sx = 20 + i * 90, sh = 110 + (i % 3) * 42;
      wrapped(ctx, sx, x => {
        poly(ctx, [[x, base], [x + 12, base - sh], [x + 44, base - sh], [x + 56, base]], p2, 1.5, 90 + i, 0.5, true);
        line(ctx, x + 14, base - sh + 18, x + 42, base - sh + 18, '#8EAEE8', 1.3, 100 + i, 0);
        line(ctx, x + 11, base - sh + 40, x + 45, base - sh + 40, '#8EAEE8', 1.3, 110 + i, 0);
      });
    }
    for (const fx of [160, 540]) {
      wrapped(ctx, fx, x => {
        circle(ctx, x, base - 200, 10, p2, 1.4, null, 120, 0);
        line(ctx, x - 18, base - 200, x + 18, base - 200, p2, 1.4, 121, 0);
      });
    }
  }

  // Soft horizon baseline inside the tile
  line(ctx, 0, TILE_H - 1, TILE_W, TILE_H - 1, p3, 1.2, 130, 0);
}

function getFarLayer(era) {
  const key = 'far:' + era + ':' + currentScale;
  let cv = cache.get(key);
  if (cv) return cv;
  const s = makeSurface(TILE_W, TILE_H);
  drawFarTile(s.c, era);
  cv = s.cv;
  cache.set(key, cv);
  return cv;
}

/* Screen-space sky & parallax background (camLeft = interpolated camera left edge in world px). */
function drawBattleBackground(ctx, era, groundY, H, camLeft, time) {
  ctx.drawImage(getPaper(W, H), 0, 0, W, H);

  // Faint drifting pencil clouds (very slow parallax)
  ctx.save();
  ctx.strokeStyle = '#DCE6F3';
  ctx.lineWidth = 1.4;
  for (let i = 0; i < 4; i++) {
    const span = W + 140;
    const cx = (((i * 115 - camLeft * 0.16 - time * 2.5) % span) + span) % span - 70;
    const cy = groundY - 205 - (i % 2) * 58 - i * 14;
    if (cy < 62) continue;
    ctx.beginPath();
    ctx.arc(cx, cy, 11, Math.PI * 0.85, Math.PI * 1.95);
    ctx.arc(cx + 13, cy - 6, 13, Math.PI * 0.95, Math.PI * 1.95);
    ctx.arc(cx + 28, cy, 10, Math.PI * 1.05, Math.PI * 2.1);
    ctx.stroke();
  }
  ctx.restore();

  const far = getFarLayer(era);
  const scaleOff = -((camLeft * 0.34) % TILE_W);
  const drawY = groundY - TILE_H + 22;
  ctx.drawImage(far, scaleOff - TILE_W, drawY, TILE_W, TILE_H);
  ctx.drawImage(far, scaleOff, drawY, TILE_W, TILE_H);
  if (scaleOff + TILE_W * 2 < W) ctx.drawImage(far, scaleOff + TILE_W * 2, drawY, TILE_W, TILE_H);
}

/* World-space ground line & pebbles — drawn inside camera transform so motion reads clearly. */
function drawGroundStrip(ctx, camLeft, viewW, groundY) {
  ctx.fillStyle = 'rgba(111,145,240,0.05)';
  ctx.fillRect(camLeft - 20, groundY, viewW + 40, 30);
  ctx.fillStyle = C.ink;
  ctx.fillRect(camLeft - 20, groundY - 1, viewW + 40, 2.2);

  const startCell = Math.floor((camLeft - 32) / 32);
  const endCell = Math.ceil((camLeft + viewW + 32) / 32);
  ctx.strokeStyle = C.pencilDark;
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  for (let c = startCell; c <= endCell; c++) {
    const h1 = hash(c * 17.3), h2 = hash(c * 41.7), h3 = hash(c * 91.1);
    const px = c * 32 + h1 * 26;
    // small pebble/tick below ground
    ctx.beginPath();
    ctx.moveTo(px - 3, groundY + 5 + h2 * 11);
    ctx.lineTo(px + 4, groundY + 5.5 + h2 * 11);
    ctx.stroke();
    // occasional tiny grass sprout above ground
    if (h3 > 0.55) {
      const gx = px + 14;
      ctx.beginPath();
      ctx.moveTo(gx - 3, groundY); ctx.lineTo(gx - 4.5, groundY - 4);
      ctx.moveTo(gx, groundY); ctx.lineTo(gx + 0.5, groundY - 5.5);
      ctx.moveTo(gx + 3, groundY); ctx.lineTo(gx + 4.5, groundY - 3.5);
      ctx.stroke();
    }
  }
}

  Object.assign(__exports, { setRenderScale, getPaper, drawBattleBackground, drawGroundStrip });
},
"src/render/stickman.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C } = __require("src/core/data.js");
  const { clamp, lerp, solveIK, easeOutCubic, easeInCubic, smoothstep } = __require("src/core/math.js");
  const { seg, circle, poly, fillCircle, roundRectPath, mixColor } = __require("src/render/primitives.js");
/* Skeletal stickman renderer with 2-bone IK legs, foot-locked walk cycles and blended poses.
   Poses are computed from continuous quantities (moveBlend, stride, attackT, recoil, hurt)
   rather than discrete state strings, eliminating snaps, leg tangling and foot skating. */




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

function drawStickman(ctx, x, y, o) {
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
    ctx.fillStyle = '#E4EBF4';
    ctx.fillRect(bx - 1, by - 1, bw + 2, bh + 2);
    ctx.fillStyle = o.enemy ? C.red : C.green;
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

  Object.assign(__exports, { drawStickman });
},
"src/render/icons.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C } = __require("src/core/data.js");
  const { line, poly, circle, fillCircle, roundRectPath, sketchRoundRect } = __require("src/render/primitives.js");
/* Vector icons for currency, navigation, stat cards and superpowers. */



function iconGem(ctx, x, y, r) {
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

function iconCoin(ctx, x, y, r) {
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

function iconMeat(ctx, x, y, r) {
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

function drawGear(ctx, x, y, r, color) {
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

function drawNavIcon(ctx, id, x, y, s, color) {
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

function drawCardIcon(ctx, id, x, y, s, color) {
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

function drawPowerIcon(ctx, id, x, y, s, color) {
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

  Object.assign(__exports, { iconGem, iconCoin, iconMeat, drawGear, drawNavIcon, drawCardIcon, drawPowerIcon });
},
"src/render/widgets.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, HEADER_H, W } = __require("src/core/data.js");
  const { fmt } = __require("src/core/save.js");
  const { clamp } = __require("src/core/math.js");
  const { mixColor, roundRectPath, sketchRoundRect, line, poly, txt, brackets } = __require("src/render/primitives.js");
  const { iconGem, iconCoin, drawGear, drawNavIcon } = __require("src/render/icons.js");
/* Shared UI chrome widgets integrated with UIContext hit regions. */






function panel(ctx, x, y, w, h, color, alpha, fill) {
  if (fill) {
    ctx.fillStyle = fill;
    roundRectPath(ctx, x, y, w, h, 8);
    ctx.fill();
  }
  brackets(ctx, x, y, w, h, color || C.blue, alpha == null ? 0.85 : alpha, 2.3);
}

function progressBar(ctx, x, y, w, h, ratio, color, bg) {
  const r = Math.min(w / 2, h / 2);
  ctx.fillStyle = bg || '#E5EDF6';
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fill();
  const fillW = clamp(ratio, 0, 1) * w;
  if (fillW > 0.5) {
    ctx.save();
    roundRectPath(ctx, x, y, w, h, r);
    ctx.clip();
    ctx.fillStyle = color;
    ctx.fillRect(x, y, fillW, h);
    ctx.restore();
  }
}

function drawHeader(ctx, ui, title, opts = {}) {
  const showBack = opts.back !== false;
  ui.pushLayer('chrome');
  ctx.fillStyle = C.teal;
  ctx.fillRect(0, 0, W, HEADER_H);
  line(ctx, 0, HEADER_H, W, HEADER_H, C.tealDark, 2, 500, 0.2);

  let tx = 12;
  if (showBack) {
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(22, 15);
    ctx.lineTo(13, 22);
    ctx.lineTo(22, 29);
    ctx.stroke();
    ui.region('nav:back', 0, 0, 44, HEADER_H);
    tx = 35;
  }
  txt(ctx, title, tx, HEADER_H * 0.5 + 1, 15, '#FFFFFF', 'left', '700');

  drawPill(ctx, 198, 22, 52, 'gem', fmt(opts.gems != null ? opts.gems : 0));
  drawPill(ctx, 260, 22, 56, 'coin', fmt(opts.coins != null ? opts.coins : 0));
  drawGear(ctx, 338, 22, 11, '#FFFFFF');
  ui.region('nav:settings', 318, 0, 42, HEADER_H);
  ui.popLayer();
}

function drawPill(ctx, cx, cy, w, type, val) {
  ctx.fillStyle = '#25313F';
  roundRectPath(ctx, cx - w / 2, cy - 11, w, 22, 11);
  ctx.fill();
  if (type === 'gem') iconGem(ctx, cx - w / 2 + 12, cy, 7.5);
  else iconCoin(ctx, cx - w / 2 + 12, cy, 7.5);
  txt(ctx, val, cx - w / 2 + 23, cy + 0.5, 12, '#FFFFFF', 'left', '700');
}

const NAV_IDS = ['shop', 'mobs', 'battle', 'cards', 'evolution'];

function drawBottomNav(ctx, ui, active, notif, H) {
  const y = H - 48, step = W / NAV_IDS.length;
  ui.pushLayer('chrome');
  ctx.fillStyle = C.teal;
  ctx.fillRect(0, y, W, 48);
  line(ctx, 0, y, W, y, C.tealDark, 2, 510, 0.2);

  for (let i = 0; i < NAV_IDS.length; i++) {
    const id = NAV_IDS[i];
    const cx = step * (i + 0.5), cy = y + 24;
    if (id === active) {
      ctx.fillStyle = C.blue;
      roundRectPath(ctx, cx - 23, y + 5, 46, 38, 6);
      ctx.fill();
    }
    drawNavIcon(ctx, id, cx, cy, 26, '#FFFFFF');
    if (notif && notif[id]) {
      ctx.fillStyle = '#4CE05A';
      ctx.beginPath();
      ctx.arc(cx + 14, y + 10, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = C.teal;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    ui.region('nav:' + id, i * step, y, step, 48);
  }
  ui.popLayer();
}

function blueButton(ctx, ui, id, x, y, w, h, label, opts = {}) {
  const disabled = !!opts.disabled;
  const pressed = !disabled && ui.isPressed(id, x, y);
  let fill = opts.fill || C.equipBlue;
  if (pressed) fill = mixColor(fill, '#000000', 0.14);
  const by = pressed ? y + 1 : y;

  ctx.fillStyle = fill;
  roundRectPath(ctx, x, by, w, h, opts.radius == null ? 6 : opts.radius);
  ctx.fill();
  sketchRoundRect(ctx, x, by, w, h, opts.radius == null ? 6 : opts.radius, opts.border || C.blueDark, 1.6, null, Math.round(x * 3 + y), 0.35);
  txt(ctx, label, x + w / 2, by + h / 2 + 0.5, opts.size || 13, opts.color || '#FFFFFF', 'center', '700');

  if (!disabled) return ui.region(id, x, y, w, h, opts.data);
  return null;
}

function costButton(ctx, ui, id, x, y, w, h, opts = {}) {
  const maxed = !!opts.maxed;
  const currency = opts.currency || 'coin';
  const affordable = opts.affordable !== false;
  const disabled = !!opts.disabled;
  const pressed = !disabled && ui.isPressed(id, x, y);

  let fill = opts.fill || (maxed ? C.grey : (currency === 'gem' ? C.purple : (affordable ? C.equipBlue : '#8A96A6')));
  if (disabled && !maxed) fill = '#9AA6B4';
  if (pressed) fill = mixColor(fill, '#000000', 0.14);
  const by = pressed ? y + 1 : y;

  ctx.fillStyle = fill;
  roundRectPath(ctx, x, by, w, h, 6);
  ctx.fill();
  sketchRoundRect(ctx, x, by, w, h, 6, opts.border || (currency === 'gem' ? C.purpleDark : C.blueDark), 1.6, null, Math.round(x + y), 0.35);

  if (maxed || opts.label) {
    txt(ctx, maxed ? 'MAX' : opts.label, x + w / 2, by + h / 2 + 0.5, opts.size || 13, '#FFFFFF', 'center', '700');
  } else {
    const label = fmt(opts.cost);
    const fs = opts.size || 14;
    const iconR = Math.min(9, h * 0.3);
    const textW = String(label).length * fs * 0.58;
    const totalW = iconR * 2 + 5 + textW;
    const sx = x + (w - totalW) / 2;
    const cy = by + h / 2;
    if (currency === 'gem') iconGem(ctx, sx + iconR, cy, iconR);
    else iconCoin(ctx, sx + iconR, cy, iconR);
    txt(ctx, label, sx + iconR * 2 + 5, cy + 0.5, fs, opts.color || '#FFFFFF', 'left', '700');
  }

  if (!disabled && !maxed) return ui.region(id, x, y, w, h, opts.data);
  return null;
}

function drawBase(ctx, x, groundY, side, hpRatio, era) {
  const col = side === 'left' ? C.blue : (era === 1 ? '#8F44C8' : C.green);
  ctx.save();
  ctx.translate(x, groundY);
  const w = 48, h = 52;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (era <= 1) {
    poly(ctx, [[-w / 2, 0], [-w / 2, -h * 0.55], [0, -h], [w / 2, -h * 0.55], [w / 2, 0]], col, 2.3, side === 'left' ? 401 : 402, 0.5, true);
    poly(ctx, [[-10, 0], [-10, -20], [0, -28], [10, -20], [10, 0]], col, 1.8, 403, 0.4, true);
  } else {
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.3;
    ctx.strokeRect(-w / 2, -h * 0.8, w, h * 0.8);
    for (let i = 0; i < 3; i++) ctx.strokeRect(-w / 2 + i * 17, -h, 13, h * 0.24);
    ctx.fillStyle = '#DCE6F4';
    ctx.fillRect(-8, -20, 16, 20);
    ctx.strokeRect(-8, -20, 16, 20);
  }
  // Flag on pole
  line(ctx, 0, -h, 0, -h - 22, col, 2, 410, 0.2);
  const dir = side === 'left' ? 1 : -1;
  poly(ctx, [[0, -h - 22], [dir * 20, -h - 17], [0, -h - 11]], col, 2, 411, 0.2, true);
  ctx.restore();

  // Base HP bar with border
  const bw = 54;
  ctx.fillStyle = '#E7EDF5';
  ctx.fillRect(x - bw / 2, groundY - 92, bw, 6);
  ctx.fillStyle = side === 'left' ? C.blue : C.red;
  ctx.fillRect(x - bw / 2, groundY - 92, bw * clamp(hpRatio, 0, 1), 6);
  ctx.strokeStyle = C.pencilDark;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - bw / 2, groundY - 92, bw, 6);
}

function gemUpgradeButton(ctx, ui, id, x, y, w, h, amount, disabled) {
  ctx.fillStyle = disabled ? C.grey : C.purple;
  roundRectPath(ctx, x, y, w, h, 5);
  ctx.fill();
  sketchRoundRect(ctx, x, y, w, h, 5, disabled ? C.pencilDark : C.purpleDark, 1.8, null, Math.round(x + y), 0.4);
  line(ctx, x + 14, y + h - 8, x + 14, y + 9, disabled ? '#DCE3EC' : '#42E04A', 3, 601, 0.2);
  line(ctx, x + 9, y + 14, x + 14, y + 9, disabled ? '#DCE3EC' : '#42E04A', 2.6, 602, 0);
  line(ctx, x + 19, y + 14, x + 14, y + 9, disabled ? '#DCE3EC' : '#42E04A', 2.6, 603, 0);
  iconGem(ctx, x + 37, y + h / 2, 7.5);
  txt(ctx, fmt(amount), x + 47, y + h / 2 + 0.5, 12, '#FFFFFF', 'left', '700');
  if (!disabled) return ui.region(id, x, y, w, h);
  return null;
}

  Object.assign(__exports, { panel, progressBar, drawHeader, drawPill, drawBottomNav, blueButton, costButton, drawBase, gemUpgradeButton });
},
"src/battle/hud.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W, HEADER_H, DOCK_H, WORLD_W, LEFT_BASE_X, RIGHT_BASE_X, UNIT_BY_ID, POWERS } = __require("src/core/data.js");
  const { clamp, easeOutCubic } = __require("src/core/math.js");
  const { roundRectPath, sketchRoundRect, txt, line, ring, fillCircle } = __require("src/render/primitives.js");
  const { iconMeat, iconCoin, drawCardIcon, drawPowerIcon } = __require("src/render/icons.js");
  const { drawStickman } = __require("src/render/stickman.js");
  const { blueButton, progressBar } = __require("src/render/widgets.js");
/* Battle HUD layout and rendering.
   INVARIANT: every summon card and every HUD button is drawn ENTIRELY below
   `layout.dockY`, which itself is strictly below the ground line `layout.groundY`.
   Cards can therefore never overlap or hide stickmen on the battlefield. */







function battleLayout(H) {
  const dockY = H - DOCK_H;
  return {
    dockY,
    dockH: DOCK_H,
    groundY: dockY - 30, // 30px clear strip below ground before HUD begins
    headerH: HEADER_H
  };
}

function drawBattleTopChrome(ctx, ui, sim, save, camLeft) {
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

function drawBattleDock(ctx, ui, sim, dockY, H, time) {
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

function drawSuperWheel(ctx, ui, sim, save, screenH) {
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

function drawBattleBanner(ctx, sim) {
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

  Object.assign(__exports, { battleLayout, drawBattleTopChrome, drawBattleDock, drawSuperWheel, drawBattleBanner });
},
"src/battle/render.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, LEFT_BASE_X, RIGHT_BASE_X } = __require("src/core/data.js");
  const { lerp } = __require("src/core/math.js");
  const { drawBattleBackground, drawGroundStrip } = __require("src/render/background.js");
  const { drawStickman } = __require("src/render/stickman.js");
  const { drawBase, drawHeader } = __require("src/render/widgets.js");
  const { ring, poly, seg, txt } = __require("src/render/primitives.js");
  const { drawBattleTopChrome, drawBattleDock, drawSuperWheel, drawBattleBanner } = __require("src/battle/hud.js");
/* Battlefield rendering: interpolated camera & entities, parallax scenery, world FX and HUD. */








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

function renderBattle(ctx, ui, app, alpha) {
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
    ctx.font = '700 ' + Math.round(f.size) + 'px "Trebuchet MS", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
    ctx.restore();
  }

  ctx.restore(); // end world space

  // Screen-space battle HUD
  drawBattleBanner(ctx, sim);
  drawBattleTopChrome(ctx, ui, sim, save, camLeft);

  // Battle header drawn in chrome layer (above banner, below dock/modals)
  drawHeader(ctx, ui, 'Battle', { back: true, gems: save.gems, coins: save.coins });

  drawBattleDock(ctx, ui, sim, layout.dockY, layout.h, sim.time);

  if (sim.superOpen) drawSuperWheel(ctx, ui, sim, save, layout.h);

  ctx.restore();
}

  Object.assign(__exports, { renderBattle });
},
"src/engine/ui.js": function(__exports, __require) {
  'use strict';

/* Immediate-mode UI interaction context with pooled hit regions, explicit layers,
   clip rectangles (scrolled-off buttons never receive taps) and zero per-frame closures. */

/* Input isolation planes (NOT z-index):
   - 'screen' and 'chrome' belong to the SAME base interactive plane (page content + header/nav chrome).
   - 'overlay' (superpower wheel) and 'modal' (result/dialogs) isolate input to themselves.
   Within an active plane, hit testing scans in reverse draw order so later-drawn UI wins overlaps. */
const LAYER_PLANE = Object.freeze({ screen: 0, chrome: 0, overlay: 1, modal: 2 });
const NO_CLIP = [-1e9, -1e9, 1e9, 1e9];

class UIContext {
  constructor() {
    this.pool = [];
    this.cursor = 0;
    this.layerStack = ['screen'];
    this.currentLayer = 'screen';
    this.clipStack = [];
    this.clipPool = [];
    this.clipCursor = 0;
    this.pressedRegion = null;
  }

  beginFrame() {
    this.cursor = 0;
    this.clipCursor = 0;
    this.layerStack.length = 1;
    this.layerStack[0] = 'screen';
    this.currentLayer = 'screen';
    this.clipStack.length = 0;
  }

  pushLayer(name) {
    this.layerStack.push(name);
    this.currentLayer = name;
  }

  popLayer() {
    if (this.layerStack.length > 1) this.layerStack.pop();
    this.currentLayer = this.layerStack[this.layerStack.length - 1];
  }

  pushClip(x, y, w, h) {
    const prev = this.clipStack[this.clipStack.length - 1];
    const slot = this.clipPool[this.clipCursor] || (this.clipPool[this.clipCursor] = { x0: 0, y0: 0, x1: 0, y1: 0 });
    this.clipCursor++;
    slot.x0 = prev ? Math.max(prev.x0, x) : x;
    slot.y0 = prev ? Math.max(prev.y0, y) : y;
    slot.x1 = prev ? Math.min(prev.x1, x + w) : x + w;
    slot.y1 = prev ? Math.min(prev.y1, y + h) : y + h;
    this.clipStack.push(slot);
  }

  popClip() {
    if (this.clipStack.length) this.clipStack.pop();
  }

  region(id, x, y, w, h, data, circle) {
    const top = this.clipStack[this.clipStack.length - 1];
    if (top && (x + w <= top.x0 || x >= top.x1 || y + h <= top.y0 || y >= top.y1)) return null;

    const r = this.pool[this.cursor] || (this.pool[this.cursor] = {});
    this.cursor++;
    r.id = id;
    r.x = x;
    r.y = y;
    r.w = w;
    r.h = h;
    r.data = data == null ? null : data;
    r.layer = this.currentLayer;
    r.cx0 = top ? top.x0 : NO_CLIP[0];
    r.cy0 = top ? top.y0 : NO_CLIP[1];
    r.cx1 = top ? top.x1 : NO_CLIP[2];
    r.cy1 = top ? top.y1 : NO_CLIP[3];

    if (circle) {
      const c = r.circle || (r.circle = {});
      c.cx = circle.cx; c.cy = circle.cy; c.r = circle.r;
      c.r0 = circle.r0 || 0;
      c.a0 = circle.a0 == null ? -Math.PI : circle.a0;
      c.a1 = circle.a1 == null ? Math.PI : circle.a1;
      c.full = circle.full !== false;
    } else {
      r.circle = null;
    }
    return r;
  }

  isPressed(id, x, y) {
    const r = this.pressedRegion;
    return !!r && r.id === id && r.x === x && r.y === y;
  }

  activePlane() {
    let best = 0;
    for (let i = 0; i < this.cursor; i++) {
      const p = LAYER_PLANE[this.pool[i].layer];
      if (p > best) best = p;
    }
    return best;
  }

  hitTest(px, py) {
    const plane = this.activePlane();
    for (let i = this.cursor - 1; i >= 0; i--) {
      const r = this.pool[i];
      if (LAYER_PLANE[r.layer] !== plane) continue;
      if (px < r.cx0 || px > r.cx1 || py < r.cy0 || py > r.cy1) continue;
      if (r.circle) {
        const c = r.circle;
        const dx = px - c.cx, dy = py - c.cy;
        const d2 = dx * dx + dy * dy;
        if (d2 > c.r * c.r || (c.r0 && d2 < c.r0 * c.r0)) continue;
        if (!c.full) {
          let a = Math.atan2(dy, dx);
          // Normalize angle relative to a0
          while (a < c.a0) a += Math.PI * 2;
          while (a > c.a0 + Math.PI * 2) a -= Math.PI * 2;
          if (a > c.a1) continue;
        }
        return r;
      }
      if (px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h) return r;
    }
    return null;
  }

  /* Point inside an interactive region on the topmost active layer (what a real tap can reach).
     Used by automated UI tests to tap semantic IDs via real pointer events. */
  find(idOrPredicate) {
    const isFn = typeof idOrPredicate === 'function';
    const plane = this.activePlane();
    for (let i = this.cursor - 1; i >= 0; i--) {
      const r = this.pool[i];
      if (LAYER_PLANE[r.layer] !== plane) continue;
      if (isFn ? !idOrPredicate(r) : r.id !== idOrPredicate) continue;
      if (r.circle) {
        const c = r.circle;
        if (c.full) return { id: r.id, x: c.cx, y: c.cy - c.r * 0.5, region: r };
        const tau = Math.PI * 2;
        const span = (((c.a1 - c.a0) % tau) + tau) % tau;
        const am = c.a0 + span * 0.5;
        const rr = (c.r0 + c.r) * 0.5;
        return { id: r.id, x: c.cx + Math.cos(am) * rr, y: c.cy + Math.sin(am) * rr, region: r };
      }
      const x0 = Math.max(r.x, r.cx0), x1 = Math.min(r.x + r.w, r.cx1);
      const y0 = Math.max(r.y, r.cy0), y1 = Math.min(r.y + r.h, r.cy1);
      if (x1 <= x0 || y1 <= y0) continue;
      return { id: r.id, x: (x0 + x1) * 0.5, y: (y0 + y1) * 0.5, region: r };
    }
    return null;
  }
}

  Object.assign(__exports, { UIContext });
},
"src/engine/viewport.js": function(__exports, __require) {
  'use strict';
  const { W, MIN_H, MAX_H } = __require("src/core/data.js");
  const { clamp } = __require("src/core/math.js");
  const { setRenderScale } = __require("src/render/background.js");
/* DPR-aware responsive canvas sizing: logical width is fixed (360), logical height
   adapts to the device's aspect ratio (clamped) so modern tall Android phones fill
   the entire display without letterbox bands. */




function createViewport(canvas, stage) {
  const ctx = canvas.getContext('2d');
  const vp = {
    canvas,
    ctx,
    w: W,
    h: 640,
    dpr: 1,
    scale: 1,
    listeners: [],

    onResize(fn) { this.listeners.push(fn); },

    resize() {
      let availW = window.innerWidth, availH = window.innerHeight;
      if (stage && typeof getComputedStyle === 'function') {
        const cs = getComputedStyle(stage);
        const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
        const padY = (parseFloat(cs.paddingTop) || 0) + (parseFloat(cs.paddingBottom) || 0);
        availW = Math.max(200, stage.clientWidth - padX);
        availH = Math.max(300, stage.clientHeight - padY);
      }

      const aspect = availH / availW;
      this.w = W;
      this.h = Math.round(clamp(W * aspect, MIN_H, MAX_H));
      this.scale = Math.min(availW / this.w, availH / this.h);
      this.dpr = Math.min(window.devicePixelRatio || 1, 2.5);

      const cssW = (this.w * this.scale).toFixed(2);
      const cssH = (this.h * this.scale).toFixed(2);
      canvas.style.width = cssW + 'px';
      canvas.style.height = cssH + 'px';
      canvas.width = Math.round(this.w * this.scale * this.dpr);
      canvas.height = Math.round(this.h * this.scale * this.dpr);

      ctx.setTransform(canvas.width / this.w, 0, 0, canvas.height / this.h, 0, 0);
      ctx.imageSmoothingEnabled = true;
      setRenderScale(canvas.width / this.w);

      for (const fn of this.listeners) fn(this);
    },

    toLocal(clientX, clientY) {
      const r = canvas.getBoundingClientRect();
      return {
        x: (clientX - r.left) * (this.w / (r.width || this.w)),
        y: (clientY - r.top) * (this.h / (r.height || this.h))
      };
    }
  };

  vp.resize();
  window.addEventListener('resize', () => vp.resize());
  window.addEventListener('orientationchange', () => setTimeout(() => vp.resize(), 60));
  return vp;
}

  Object.assign(__exports, { createViewport });
},
"src/engine/audio.js": function(__exports, __require) {
  'use strict';

/* Procedural WebAudio sound effects and era-themed music. Zero external assets.
   Settings are read through an injected getter so this module touches no globals. */

let ctx = null, master = null, musicGain = null, noiseBuf = null;
let musicTimer = null, musicStep = 0;
let getSettings = () => ({ sfx: true, music: false });
let getEra = () => 0;
const lastPlayed = Object.create(null);

const SCALES = [
  [196.00, 233.08, 261.63, 293.66, 349.23, 392.00],
  [220.00, 246.94, 293.66, 329.63, 392.00, 440.00],
  [261.63, 293.66, 329.63, 392.00, 440.00, 523.25],
  [174.61, 220.00, 261.63, 329.63, 349.23, 440.00],
  [164.81, 207.65, 246.94, 311.13, 329.63, 415.30]
];
const PATTERN = [0, 2, 4, 2, 5, 3, 1, 2, 0, 3, 4, 5, 4, 2, 1, 0];

function configureAudio(settingsGetter, eraGetter) {
  if (settingsGetter) getSettings = settingsGetter;
  if (eraGetter) getEra = eraGetter;
}

function ensure() {
  if (!ctx) {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.9;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -18;
    limiter.knee.value = 20;
    limiter.ratio.value = 8;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.24;
    master.connect(limiter);
    limiter.connect(ctx.destination);

    musicGain = ctx.createGain();
    musicGain.gain.value = 0.16;
    musicGain.connect(master);

    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

function voice(freq, dur, type, vol, slideTo, delay, dest) {
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + (delay || 0);
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type || 'sine';
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(vol || 0.12, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g);
  g.connect(dest || master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

function tone(freq, dur, type, vol, slideTo, delay, throttleKey) {
  if (!getSettings().sfx) return;
  if (throttleKey) {
    const now = performance.now();
    if (now - (lastPlayed[throttleKey] || 0) < 34) return;
    lastPlayed[throttleKey] = now;
  }
  voice(freq, dur, type, vol, slideTo, delay, master);
}

function noise(dur, vol, filterFreq, delay, throttleKey) {
  if (!getSettings().sfx) return;
  if (throttleKey) {
    const now = performance.now();
    if (now - (lastPlayed[throttleKey] || 0) < 34) return;
    lastPlayed[throttleKey] = now;
  }
  const c = ensure();
  if (!c) return;
  const t = c.currentTime + (delay || 0);
  const src = c.createBufferSource();
  src.buffer = noiseBuf;
  const f = c.createBiquadFilter();
  f.type = 'lowpass';
  f.frequency.setValueAtTime(filterFreq || 1200, t);
  const g = c.createGain();
  g.gain.setValueAtTime(vol || 0.14, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f);
  f.connect(g);
  g.connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

function musicTick() {
  if (!ctx || !getSettings().music || (typeof document !== 'undefined' && document.hidden)) return;
  const scale = SCALES[Math.max(0, Math.min(4, Number(getEra()) || 0))];
  const f = scale[PATTERN[musicStep % PATTERN.length]];
  voice(f, 0.62, 'sine', 0.2, null, 0, musicGain);
  if (musicStep % 4 === 0) voice(f / 2, 1.15, 'triangle', 0.16, null, 0, musicGain);
  if (musicStep % 8 === 4) voice(f * 1.5, 0.35, 'sine', 0.08, null, 0.28, musicGain);
  musicStep++;
}

function syncMusic() {
  const want = !!getSettings().music;
  if (want && !musicTimer) {
    ensure();
    musicTick();
    musicTimer = setInterval(musicTick, 420);
  } else if (!want && musicTimer) {
    clearInterval(musicTimer);
    musicTimer = null;
  }
}

function unlockAudio() {
  ensure();
  syncMusic();
}

function suspendAudio() {
  if (ctx && ctx.state === 'running') ctx.suspend().catch(() => {});
}

const SFX = {
  click() { tone(620, 0.06, 'triangle', 0.07, 780, 0, 'click'); },
  spawn() { tone(340, 0.11, 'triangle', 0.11, 620, 0, 'spawn'); tone(520, 0.08, 'sine', 0.06, 820, 0.05); },
  coin() { tone(980, 0.08, 'sine', 0.09, null, 0, 'coin'); tone(1320, 0.14, 'sine', 0.09, 1500, 0.06); },
  gem() { tone(760, 0.09, 'triangle', 0.10, 1100); tone(1480, 0.16, 'sine', 0.07, 1760, 0.07); },
  hit() { noise(0.07, 0.10, 900, 0, 'hit'); tone(160, 0.07, 'square', 0.05, 90); },
  slash() { noise(0.09, 0.09, 2600, 0, 'slash'); tone(420, 0.07, 'sawtooth', 0.04, 190); },
  shoot() { noise(0.06, 0.12, 3200, 0, 'shoot'); tone(220, 0.06, 'square', 0.05, 90); },
  death() { tone(260, 0.18, 'sawtooth', 0.08, 75, 0, 'death'); noise(0.11, 0.08, 700); },
  explode() { noise(0.42, 0.28, 480, 0, 'explode'); tone(110, 0.36, 'sawtooth', 0.14, 35); },
  power() { tone(300, 0.28, 'sawtooth', 0.11, 900); tone(600, 0.32, 'sine', 0.09, 1200, 0.08); },
  heal() { tone(520, 0.18, 'sine', 0.08, 780); tone(660, 0.22, 'sine', 0.08, 1040, 0.09); },
  upgrade() {
    tone(440, 0.1, 'triangle', 0.10, 660);
    tone(660, 0.12, 'triangle', 0.10, 880, 0.09);
    tone(880, 0.18, 'sine', 0.09, 1320, 0.18);
  },
  win() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.24, 'triangle', 0.11, f * 1.01, i * 0.11)); },
  lose() { [420, 350, 280, 200].forEach((f, i) => tone(f, 0.24, 'sawtooth', 0.08, f * 0.9, i * 0.12)); },
  wheel() { tone(880 + Math.random() * 220, 0.04, 'sine', 0.05, null, 0, 'wheel'); },
  error() { tone(220, 0.12, 'square', 0.07, 160, 0, 'error'); },
  syncMusic
};

  Object.assign(__exports, { configureAudio, syncMusic, unlockAudio, suspendAudio, SFX });
},
"src/screens/common.js": function(__exports, __require) {
  'use strict';
  const { W, HEADER_H, ERAS, BASE_UPGRADES, DAILY_DEFS } = __require("src/core/data.js");
  const { clamp } = __require("src/core/math.js");
  const { upgradeCost, evolveCost, todayKey } = __require("src/core/save.js");
  const { drawBottomNav } = __require("src/render/widgets.js");
/* Shared menu screen helpers: scroll clipping, notification badges, navigation mapping. */





const SCROLL_SCREENS = new Set(['shop', 'daily', 'mobs', 'cards', 'levels', 'settings']);

function navActiveFor(screen, subTab) {
  if (screen === 'shop' || screen === 'daily') return 'shop';
  if (screen === 'cards') return 'cards';
  if (screen === 'mobs') return subTab === 'evolution' ? 'evolution' : 'mobs';
  return 'battle';
}

function notifDots(s) {
  let canClaimTask = false;
  for (const d of DAILY_DEFS) {
    if (!s.dailyClaimed[d.id] && (s.daily[d.id] || 0) >= d.goal) { canClaimTask = true; break; }
  }
  let canUpgradeBase = false;
  for (const u of BASE_UPGRADES) {
    if ((s.base[u.id] || 0) < u.max && s.coins >= upgradeCost(u.id, s)) { canUpgradeBase = true; break; }
  }
  let canUpgradeCard = false;
  for (const k in s.cards) {
    const c = s.cards[k];
    if (c && c.owned && c.level < 20 && c.level * 20 <= s.gems) { canUpgradeCard = true; break; }
  }
  return {
    shop: (s.dailyGiftDay !== todayKey()) || canClaimTask,
    mobs: canUpgradeBase,
    cards: canUpgradeCard,
    evolution: s.era < ERAS.length - 1 && s.coins >= evolveCost(s)
  };
}

/* Clips drawing AND hit testing to the visible scroll window. Returns Y offset `sy`. */
function beginScroll(ctx, app, contentHeight, scrollTop = HEADER_H + 2) {
  const bot = app.layout.h - 48;
  app.maxScroll = Math.max(0, contentHeight - (bot - scrollTop));
  app.scrollY = clamp(app.scrollY, 0, app.maxScroll);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, scrollTop, W, bot - scrollTop);
  ctx.clip();
  app.ui.pushClip(0, scrollTop, W, bot - scrollTop);
  return -app.scrollY;
}

function endScroll(ctx, app) {
  app.ui.popClip();
  ctx.restore();
}

function drawScreenFooter(ctx, app) {
  drawBottomNav(ctx, app.ui, navActiveFor(app.screen, app.subTab), notifDots(app.save), app.layout.h);
}

  Object.assign(__exports, { navActiveFor, notifDots, beginScroll, endScroll, drawScreenFooter, SCROLL_SCREENS });
},
"src/screens/shop.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W, DAILY_DEFS, WHEEL_PRIZES } = __require("src/core/data.js");
  const { todayKey } = __require("src/core/save.js");
  const { roundRectPath, sketchRoundRect, txt } = __require("src/render/primitives.js");
  const { iconGem, iconCoin, drawCardIcon } = __require("src/render/icons.js");
  const { panel, drawHeader, blueButton, costButton, progressBar } = __require("src/render/widgets.js");
  const { beginScroll, endScroll, drawScreenFooter } = __require("src/screens/common.js");
/* Shop, lucky wheel and daily tasks screens. */







function renderShop(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Shop', { back: false, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 620);

  // --- Daily reward streak ---
  panel(ctx, 12, 52 + sy, W - 24, 114, C.blue, 0.85, '#FFFFFF');
  txt(ctx, 'Daily Reward', 24, 68 + sy, 14, C.blue, 'left', '700');
  txt(ctx, 'Streak: ' + (s.dailyGiftStreak || 0) + ' days', W - 24, 68 + sy, 10, C.pencilDark, 'right', '700');

  const day = ((s.dailyGiftStreak || 0) % 7) + 1;
  const claimedToday = s.dailyGiftDay === todayKey();
  for (let i = 0; i < 7; i++) {
    const x = 20 + i * 46, y = 80 + sy;
    const active = i === day - 1;
    const done = claimedToday && i < day;
    ctx.fillStyle = active ? '#E6EEFF' : '#F2F6FB';
    roundRectPath(ctx, x, y, 41, 44, 5);
    ctx.fill();
    sketchRoundRect(ctx, x, y, 41, 44, 5, active ? C.blue : C.pencil, 1.4, null, 900 + i, 0.3);
    txt(ctx, 'D' + (i + 1), x + 20.5, y + 10, 9, active ? C.blue : C.pencilDark, 'center', '700');
    if (i % 2 === 0) iconCoin(ctx, x + 20.5, y + 26, 7.5);
    else iconGem(ctx, x + 20.5, y + 26, 7.5);
    if (done) txt(ctx, '✓', x + 32, y + 9, 10, C.green, 'center', '700');
  }
  blueButton(ctx, ui, 'shop:gift', 110, 131 + sy, 140, 27, claimedToday ? 'CLAIMED TODAY' : 'CLAIM REWARD', {
    size: 11, disabled: claimedToday, fill: claimedToday ? C.grey : C.equipBlue, border: claimedToday ? C.pencilDark : C.blueDark
  });

  // --- Lucky wheel ---
  panel(ctx, 12, 178 + sy, W - 24, 214, C.blue, 0.85, '#FFFFFF');
  txt(ctx, 'Lucky Wheel', 24, 194 + sy, 14, C.blue, 'left', '700');
  const freeSpin = s.wheelDay !== todayKey();
  txt(ctx, freeSpin ? 'Free daily spin available!' : 'Extra spins cost 100 gems', W - 24, 194 + sy, 9, freeSpin ? C.green : C.pencilDark, 'right', '600');

  const cx = 180, cy = 286 + sy, r = 68;
  // _wheelAngle is updated during the spin and on completion, so the wheel never snaps back to 0.
  const off = app.wheel ? app.wheel.angle : (app._wheelAngle || 0);
  for (let i = 0; i < 8; i++) {
    const a0 = -Math.PI / 2 + (i * Math.PI) / 4 + off;
    const a1 = a0 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a0, a1);
    ctx.closePath();
    ctx.fillStyle = i % 2 ? '#EDF3FF' : '#FFF6DE';
    ctx.fill();
    ctx.strokeStyle = C.blueSoft;
    ctx.lineWidth = 1.3;
    ctx.stroke();

    const am = (a0 + a1) / 2;
    const pr = WHEEL_PRIZES[i];
    ctx.save();
    ctx.translate(cx + Math.cos(am) * 44, cy + Math.sin(am) * 44);
    ctx.rotate(am + Math.PI / 2);
    if (pr.coins) iconCoin(ctx, 0, -5, 7);
    else if (pr.gems) iconGem(ctx, 0, -5, 7);
    else drawCardIcon(ctx, 'star', 0, -5, 13, C.purple);
    txt(ctx, pr.coins ? String(pr.coins) : (pr.gems ? String(pr.gems) : 'CARD'), 0, 10, 8, C.ink, 'center', '700');
    ctx.restore();
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(cx, cy, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = C.blue;
  ctx.lineWidth = 2;
  ctx.stroke();
  txt(ctx, 'SPIN', cx, cy, 8, C.blue, 'center', '700');

  ctx.fillStyle = C.red;
  ctx.beginPath();
  ctx.moveTo(cx, cy - r + 4);
  ctx.lineTo(cx - 7, cy - r - 9);
  ctx.lineTo(cx + 7, cy - r - 9);
  ctx.closePath();
  ctx.fill();

  const spinDisabled = !!app.wheel;
  costButton(ctx, ui, 'shop:spin', 104, 368 + sy, 152, 27, {
    currency: freeSpin ? 'coin' : 'gem',
    cost: 100,
    label: spinDisabled ? 'SPINNING...' : (freeSpin ? 'FREE SPIN' : null),
    disabled: spinDisabled,
    size: 12
  });

  // --- Card pack offer ---
  ctx.fillStyle = '#EEF4FF';
  roundRectPath(ctx, 14, 404 + sy, W - 28, 54, 8);
  ctx.fill();
  drawCardIcon(ctx, 'star', 40, 431 + sy, 26, C.purple);
  txt(ctx, 'Special Card Pack', 62, 422 + sy, 12, C.ink, 'left', '700');
  txt(ctx, 'Upgrade a random owned card', 62, 440 + sy, 10, C.pencilDark, 'left', '600');
  costButton(ctx, ui, 'shop:pack', W - 96, 417 + sy, 80, 28, { cost: 500, size: 12 });

  // --- Achievement ---
  const achDone = !!s.gemAch;
  ctx.fillStyle = '#F5EEFF';
  roundRectPath(ctx, 14, 468 + sy, W - 28, 54, 8);
  ctx.fill();
  iconGem(ctx, 40, 495 + sy, 10);
  txt(ctx, 'Warrior Achievement', 62, 486 + sy, 12, C.ink, 'left', '700');
  txt(ctx, 'Win 3 battles (' + Math.min(3, s.stats.wins) + '/3)', 62, 504 + sy, 10, C.pencilDark, 'left', '600');
  const achReady = !achDone && s.stats.wins >= 3;
  blueButton(ctx, ui, 'shop:ach',
    achDone || !achReady ? W - 96 : W - 104,
    481 + sy,
    achDone || !achReady ? 80 : 88,
    28,
    achDone ? 'CLAIMED' : (achReady ? 'CLAIM +25' : Math.min(3, s.stats.wins) + '/3 WINS'), {
      size: 10,
      disabled: !achReady,
      fill: achReady ? C.green : C.grey,
      border: achReady ? '#2A8A26' : C.pencilDark
    });

  // --- Daily tasks shortcut ---
  panel(ctx, 12, 534 + sy, W - 24, 64, C.pencilDark, 0.5, '#FFFFFF');
  txt(ctx, 'Daily Tasks', 26, 558 + sy, 13, C.ink, 'left', '700');
  const readyCount = DAILY_DEFS.filter(d => !s.dailyClaimed[d.id] && (s.daily[d.id] || 0) >= d.goal).length;
  txt(ctx, readyCount ? readyCount + ' reward(s) ready to claim!' : 'Complete missions for coins & gems',
    26, 578 + sy, 10, readyCount ? C.green : C.pencilDark, 'left', '600');
  blueButton(ctx, ui, 'shop:tasks', W - 100, 549 + sy, 80, 32, 'OPEN', { size: 12, fill: C.teal, border: C.tealDark });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}

function renderDaily(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Daily Tasks', { back: true, gems: s.gems, coins: s.coins });

  const contentH = DAILY_DEFS.length * 92 + 50;
  const sy = beginScroll(ctx, app, contentH);
  txt(ctx, 'Complete tasks to earn coins & gems', W / 2, 62 + sy, 12, C.pencilDark, 'center', '600');

  DAILY_DEFS.forEach((def, i) => {
    const y = 82 + i * 92 + sy;
    panel(ctx, 14, y, W - 28, 80, C.blue, 0.8, '#FFFFFF');
    txt(ctx, def.name, 26, y + 20, 13, C.ink, 'left', '700');
    const prog = Math.min(def.goal, s.daily[def.id] || 0);
    txt(ctx, Math.floor(prog) + '/' + def.goal, W - 26, y + 20, 12, C.blue, 'right', '700');
    progressBar(ctx, 26, y + 36, W - 52, 8, prog / def.goal, C.blue);
    iconCoin(ctx, 36, y + 60, 7);
    txt(ctx, def.reward.coins, 48, y + 60, 11, C.ink, 'left', '700');
    iconGem(ctx, 108, y + 60, 7);
    txt(ctx, def.reward.gems, 120, y + 60, 11, C.ink, 'left', '700');

    const claimed = !!s.dailyClaimed[def.id];
    const ready = prog >= def.goal && !claimed;
    blueButton(ctx, ui, 'daily:claim', W - 106, y + 46, 80, 26, claimed ? 'DONE' : 'CLAIM', {
      size: 11, data: def.id, disabled: !ready,
      fill: ready ? C.green : C.grey, border: ready ? '#2A8A26' : C.pencilDark
    });
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}

  Object.assign(__exports, { renderShop, renderDaily });
},
"src/screens/mobs.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W, ERAS, UNITS, BASE_UPGRADES, STARTER_MOBS, UNIT_BY_ID, CARD_MAX } = __require("src/core/data.js");
  const { clamp } = __require("src/core/math.js");
  const { upgradeCost, evolveCost, difficultyMult, saveGame, fmt } = __require("src/core/save.js");
  const { roundRectPath, sketchRoundRect, txt, line, poly } = __require("src/render/primitives.js");
  const { iconCoin, drawCardIcon, drawNavIcon } = __require("src/render/icons.js");
  const { drawStickman } = __require("src/render/stickman.js");
  const { panel, drawHeader, blueButton, costButton } = __require("src/render/widgets.js");
  const { beginScroll, endScroll, drawScreenFooter } = __require("src/screens/common.js");
/* Mobs screen with Base | Mobs | Evolution sub-tabs. */









const TABS = [
  { id: 'base', label: 'Base' },
  { id: 'mobs', label: 'Mobs' },
  { id: 'evolution', label: 'Evolution' }
];

function renderMobs(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Mobs', { back: true, gems: s.gems, coins: s.coins });

  // Fixed sub-tab strip (never scrolls under header)
  const y = 48, h = 30, seg = (W - 24) / 3;
  ui.pushLayer('chrome');
  ctx.fillStyle = C.tealDark;
  ctx.fillRect(12, y, W - 24, h);
  TABS.forEach((t, i) => {
    const tx = 12 + i * seg;
    const active = app.subTab === t.id;
    if (active) {
      ctx.fillStyle = C.tealLight;
      ctx.fillRect(tx, y, seg, h);
    }
    txt(ctx, t.label, tx + seg / 2, y + h / 2 + 0.5, 13, '#FFFFFF', 'center', active ? '700' : '600');
    ui.region('mobs:tab', tx, y, seg, h, t.id);
  });
  ui.popLayer();

  const scrollTop = y + h + 4;
  if (app.subTab === 'base') {
    const sy = beginScroll(ctx, app, BASE_UPGRADES.length * 74 + 60, scrollTop);
    drawBaseTab(ctx, app, sy);
    endScroll(ctx, app);
  } else if (app.subTab === 'mobs') {
    const rows = Math.ceil(UNITS.length / 3);
    const contentH = 108 + (rows - 1) * 142 + 134 + 16;
    const sy = beginScroll(ctx, app, contentH, scrollTop);
    drawMobsTab(ctx, app, sy);
    endScroll(ctx, app);
  } else {
    const sy = beginScroll(ctx, app, 380, scrollTop);
    drawEvolutionTab(ctx, app, sy);
    endScroll(ctx, app);
  }

  drawScreenFooter(ctx, app);
}

function drawBaseTab(ctx, app, sy) {
  const { ui, save: s } = app;
  const spLvl = s.base.spawnLvl || 0;
  txt(ctx, 'Spawn units lvl ' + spLvl + '/' + 30, 20, 100 + sy, 12, C.blue, 'left', '700');
  txt(ctx, 'Coins x' + (1 + (s.base.coinBoost || 0) * 0.1).toFixed(1), W - 20, 100 + sy, 12, C.goldDark, 'right', '700');

  BASE_UPGRADES.forEach((u, i) => {
    const y = 114 + i * 74 + sy;
    panel(ctx, 12, y, W - 24, 66, C.pencilDark, 0.5, '#FFFFFF');
    drawCardIcon(ctx, u.icon, 38, y + 33, 30, C.blue);
    txt(ctx, u.name, 62, y + 17, 12, C.ink, 'left', '700');
    txt(ctx, u.desc, 62, y + 34, 9, C.pencilDark, 'left', '600');
    txt(ctx, 'LV ' + (s.base[u.id] || 0) + '/' + u.max, 62, y + 52, 10, C.blue, 'left', '700');

    const lvl = s.base[u.id] || 0;
    const maxed = lvl >= u.max;
    const cost = upgradeCost(u.id, s);
    costButton(ctx, ui, 'base:buy', W - 94, y + 19, 82, 28, {
      cost, maxed, data: u.id, affordable: s.coins >= cost
    });
  });
}

function drawLockIcon(ctx, cx, cy, s, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(cx, cy - s * 0.25, s * 0.38, Math.PI, 0);
  ctx.stroke();
  ctx.fillStyle = color;
  roundRectPath(ctx, cx - s * 0.55, cy - s * 0.25, s * 1.1, s * 0.9, 2);
  ctx.fill();
}

function drawMobsTab(ctx, app, sy) {
  const { ui, save: s } = app;
  txt(ctx, 'Tap a warrior to equip (max 3) or unlock', W / 2, 96 + sy, 11, C.pencilDark, 'center', '600');

  // Uniform card grid: every label and status pill sits strictly INSIDE its own card border.
  UNITS.forEach((u, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 11 + col * 115, y = 108 + row * 142 + sy;
    const cw = 108, ch = 134;
    const eraLocked = u.era > s.era;
    const owned = s.mobs.includes(u.id);
    const inDeck = s.deck.includes(u.id);

    ctx.fillStyle = eraLocked ? '#EDF1F6' : '#FFFFFF';
    roundRectPath(ctx, x, y, cw, ch, 8);
    ctx.fill();
    sketchRoundRect(ctx, x, y, cw, ch, 8,
      inDeck ? C.blue : (eraLocked ? C.pencil : C.pencilDark),
      inDeck ? 2.4 : 1.5, null, 1000 + i, 0.4);

    txt(ctx, u.name, x + cw / 2, y + 15, 10, eraLocked ? C.pencilDark : C.ink, 'center', '700');

    // Preview stickman clipped cleanly inside its card body
    ctx.save();
    roundRectPath(ctx, x + 4, y + 23, cw - 8, 76, 5);
    ctx.clip();
    drawStickman(ctx, x + cw / 2 - 2, y + 93, {
      color: eraLocked ? '#B4BFCE' : (inDeck ? C.blue : '#6E7E96'),
      facing: 1,
      size: Math.min(1.05, 0.68 + u.size * 0.16),
      weapon: u.weapon,
      shield: !eraLocked && (u.shield || u.weapon === 'sword'),
      accent: eraLocked ? null : u.accent,
      accentTail: !eraLocked && u.accentTail,
      flying: !!u.flying,
      action: eraLocked ? 'idle' : 'attack',
      attacking: !eraLocked,
      attackT: 0.42,
      moveBlend: 0,
      stride: 0,
      time: app.time,
      seed: i + 1
    });
    ctx.restore();

    // Bottom status pill (purely visual; single card hit region below handles taps)
    const px = x + 10, pw = cw - 20, py = y + 104, ph = 22;
    if (eraLocked) {
      ctx.fillStyle = '#E2E8F0';
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      drawLockIcon(ctx, x + cw / 2 - 17, py + 11, 9, C.pencilDark);
      txt(ctx, 'Era ' + (u.era + 1), x + cw / 2 - 5, py + 11.5, 10, C.pencilDark, 'left', '700');
    } else if (inDeck) {
      ctx.fillStyle = C.blue;
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      txt(ctx, 'EQUIPPED', x + cw / 2, py + 11.5, 10, '#FFFFFF', 'center', '700');
    } else if (owned) {
      ctx.fillStyle = '#EDF3FF';
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      sketchRoundRect(ctx, px, py, pw, ph, 6, C.blueSoft, 1.3, null, 1100 + i, 0.25);
      txt(ctx, 'EQUIP', x + cw / 2, py + 11.5, 10, C.blue, 'center', '700');
    } else {
      ctx.fillStyle = '#FFF7E0';
      roundRectPath(ctx, px, py, pw, ph, 6);
      ctx.fill();
      sketchRoundRect(ctx, px, py, pw, ph, 6, '#E4C26A', 1.3, null, 1150 + i, 0.25);
      const label = fmt(u.unlock);
      const tw = label.length * 6.5;
      iconCoin(ctx, x + cw / 2 - (tw + 15) / 2 + 5, py + 11, 6.5);
      txt(ctx, label, x + cw / 2 - (tw + 15) / 2 + 14, py + 11.5, 11, C.goldDark, 'left', '700');
    }

    ui.region('mobs:unit', x, y, cw, ch, u.id);
  });
}

function drawEvolutionTab(ctx, app, sy) {
  const { ui, save: s } = app;
  const era = ERAS[clamp(s.era, 0, 4)];
  const next = ERAS[clamp(s.era + 1, 0, 4)];
  const maxed = s.era >= 4;

  const cy = 108 + sy;
  txt(ctx, era.title, W / 2, cy, 24, C.ink, 'center', '700');
  txt(ctx, 'Difficulty x ' + difficultyMult(s) + (maxed ? ' (Max Era)' : ''), W / 2, cy + 28, 13, C.pencilDark, 'center', '600');

  // Visual unit -> DNA -> next era unit showcase
  const yFig = cy + 116;
  const eraUnits = UNITS.filter(u => u.era === s.era);
  const nextUnits = UNITS.filter(u => u.era <= Math.min(4, s.era + 1));
  const curU = eraUnits[0] || UNITS[0];
  const nxtU = maxed ? curU : (nextUnits.filter(u => u.era === s.era + 1)[0] || curU);

  drawStickman(ctx, 64, yFig, {
    color: C.blue, size: 1.2, facing: 1, weapon: curU.weapon, action: 'attack', attacking: true, attackT: 0.42, time: app.time, seed: 21, accent: curU.accent
  });
  drawNavIcon(ctx, 'mobs', 180, yFig - 44, 34, C.blue);
  for (const ax of [106, 202]) {
    line(ctx, ax, yFig - 44, ax + 32, yFig - 44, C.blue, 2.2, ax, 0.2);
    poly(ctx, [[ax + 26, yFig - 49], [ax + 33, yFig - 44], [ax + 26, yFig - 39]], C.blue, 2, ax + 1, 0);
  }
  drawStickman(ctx, 296, yFig, {
    color: maxed ? C.blue : (ERAS[Math.min(4, s.era + 1)].enemyColor || C.blue), size: 1.2, facing: -1,
    weapon: nxtU.weapon, flying: !!nxtU.flying, action: 'attack', attacking: true, attackT: 0.42, time: app.time, seed: 22
  });
  txt(ctx, era.name, 64, yFig + 20, 11, C.ink, 'center', '600');
  txt(ctx, maxed ? era.name : next.name, 296, yFig + 20, 11, C.ink, 'center', '600');
  txt(ctx, 'Unlock stronger era warriors and multiply power!', W / 2, yFig + 58, 11, C.ink, 'center', '600');
  txt(ctx, 'Coins, base upgrades and cards reset to the new era.', W / 2, yFig + 76, 10, C.pencilDark, 'center', '600');

  if (maxed) {
    blueButton(ctx, ui, 'evo:max', 88, yFig + 104, 184, 44, 'MAX EVOLUTION', { size: 15, disabled: true, fill: C.purple, border: C.purpleDark });
    txt(ctx, 'Endless difficulty: x' + difficultyMult(s), W / 2, yFig + 168, 11, C.pencilDark, 'center', '600');
  } else {
    const cost = evolveCost(s);
    costButton(ctx, ui, 'evo:go', 88, yFig + 104, 184, 44, { cost, size: 17, affordable: s.coins >= cost });
  }
}

/*
 * Evolution progression: grants current/next era warriors, resets era-local
 * economy and restarts the stage ladder for the new era. Deck is always valid.
 */
function performEvolution(app) {
  const s = app.save;
  const cost = evolveCost(s);
  app.modal = null;
  if (s.era >= ERAS.length - 1) return false;
  if (s.coins < cost) {
    app.toast('Need ' + cost + ' coins');
    if (app.sfx) app.sfx.error();
    return false;
  }

  s.coins -= cost;
  s.era = Math.min(4, s.era + 1);
  s.evolution += 1;
  s.stage = s.era * 6 + 1;
  s.base = {};

  // Grant the new era's warriors directly (sorted by unlock cost), topped up to 4 owned,
  // and put the 3 strongest/current-era choices into the active battle deck.
  const byPriority = UNITS.filter(u => u.era <= s.era)
    .slice()
    .sort((a, b) => (b.era - a.era) || (a.unlock - b.unlock));
  const picked = [];
  const pushUnique = id => { if (id && !picked.includes(id)) picked.push(id); };
  byPriority.forEach(u => pushUnique(u.id));
  STARTER_MOBS.forEach(pushUnique);

  s.deck = picked.slice(0, 3);
  s.mobs = [...new Set([...picked.slice(0, 4), ...STARTER_MOBS])];

  s.cards = { health: { owned: true, level: 1 }, damage: { owned: true, level: 1 } };
  s.slots = ['health', 'damage', null, null];
  s.slotUnlocks = 2;
  saveGame(s, app.storage);
  app.startBattle(s.stage);
  if (app.sfx) app.sfx.upgrade();
  app.toast('Evolved to ' + ERAS[s.era].name + '!');
  return true;
}

  Object.assign(__exports, { renderMobs, performEvolution });
},
"src/screens/cards.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W, CARD_DEFS, CARD_BY_ID, CARD_MAX, SLOT_UNLOCK_COSTS } = __require("src/core/data.js");
  const { roundRectPath, sketchRoundRect, txt, line } = __require("src/render/primitives.js");
  const { iconGem, drawCardIcon } = __require("src/render/icons.js");
  const { panel, drawHeader, blueButton, costButton, gemUpgradeButton } = __require("src/render/widgets.js");
  const { beginScroll, endScroll, drawScreenFooter } = __require("src/screens/common.js");
/* Stat cards collection, equip slots and upgrades screen. */






const CARD_UNLOCK_COST = 50;

function renderCards(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Cards', { back: true, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 692);

  // --- Four equipment slots ---
  for (let i = 0; i < 4; i++) {
    const x = 18 + i * 86, y = 52 + sy, size = 70;
    const unlocked = i < s.slotUnlocks;

    if (!unlocked) {
      const canUnlockNow = i === s.slotUnlocks; // sequential unlock only
      const cost = SLOT_UNLOCK_COSTS[i];
      ctx.fillStyle = '#F7F3E6';
      roundRectPath(ctx, x, y, size, size, 7);
      ctx.fill();
      txt(ctx, 'SLOT ' + (i + 1), x + size / 2, y + 18, 9, '#B09055', 'center', '700');
      drawCardIcon(ctx, 'up', x + size / 2, y + 34, 18, canUnlockNow ? '#D9B87A' : C.grey);
      iconGem(ctx, x + 22, y + 55, 6.5);
      txt(ctx, String(cost), x + 31, y + 55, 11, canUnlockNow ? C.red : C.grey, 'left', '700');
      if (canUnlockNow) ui.region('cards:slotUnlock', x, y, size, size, i);
      continue;
    }

    const cid = s.slots[i];
    ctx.fillStyle = cid ? '#FFFFFF' : '#F7F9FC';
    roundRectPath(ctx, x, y, size, size, 7);
    ctx.fill();

    if (!cid) {
      sketchRoundRect(ctx, x, y, size, size, 7, C.blueSoft, 1.6, null, 1200 + i, 0.4);
      txt(ctx, 'EMPTY', x + size / 2, y + size / 2, 10, C.blueSoft, 'center', '700');
      continue;
    }

    const def = CARD_BY_ID[cid];
    sketchRoundRect(ctx, x, y, size, size, 7, C.blue, 2.2, null, 1200 + i, 0.4);
    drawCardIcon(ctx, def.icon, x + size / 2, y + 34, 36, def.color);
    txt(ctx, 'Lv ' + (s.cards[cid] ? s.cards[cid].level : 1), x + size / 2, y + 61, 9, C.blue, 'center', '700');

    // Remove X badge (non-overlapping region in the corner)
    ctx.fillStyle = '#E8F0FF';
    ctx.beginPath();
    ctx.arc(x + size - 4, y + 6, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = C.blue;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    line(ctx, x + size - 8, y + 2, x + size, y + 10, C.blue, 1.8, 1211, 0);
    line(ctx, x + size, y + 2, x + size - 8, y + 10, C.blue, 1.8, 1212, 0);

    ui.region('cards:remove', x + size - 22, y, 24, 22, i);
    ui.region('cards:select', x, y + 22, size - 16, size - 22, cid);
  }

  // --- Detail panel for selected card ---
  const def = CARD_BY_ID[app.selectedCard] || CARD_DEFS[0];
  const inst = s.cards[def.id] || { owned: false, level: 1 };
  const py = 136 + sy;
  panel(ctx, 12, py, W - 24, 104, C.blue, 0.85, '#FFFFFF');
  txt(ctx, def.name, 24, py + 22, 16, C.blue, 'left', '700');
  txt(ctx, 'Level ' + inst.level + (inst.level >= CARD_MAX ? ' / MAX' : ' / ' + CARD_MAX), W - 24, py + 22, 11, C.ink, 'right', '700');
  txt(ctx, def.format(inst.level * def.perLevel), 24, py + 46, 12, C.ink, 'left', '600');

  if (!inst.owned) {
    txt(ctx, 'Unlock this card to equip its bonus in battle.', 24, py + 68, 10, C.pencilDark, 'left', '600');
    costButton(ctx, ui, 'cards:unlock', W - 110, py + 62, 92, 32, { currency: 'gem', cost: CARD_UNLOCK_COST, data: def.id, size: 12 });
  } else if (inst.level >= CARD_MAX) {
    txt(ctx, 'Maximum level reached', 24, py + 68, 10, C.green, 'left', '700');
    blueButton(ctx, ui, 'cards:maxBadge', W - 110, py + 62, 92, 32, 'MAX LEVEL', { size: 11, disabled: true, fill: C.grey, border: C.pencilDark });
  } else {
    const nextVal = (inst.level + 1) * def.perLevel;
    txt(ctx, 'Next: ' + def.format(nextVal), 24, py + 68, 10, C.green, 'left', '700');
    const upCost = inst.level * 20;
    gemUpgradeButton(ctx, ui, 'cards:upgrade', W - 110, py + 62, 94, 32, upCost, false);
  }

  // --- Card grid ---
  CARD_DEFS.forEach((c, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 18 + col * 112, y = 256 + row * 152 + sy;
    const cw = 96, ch = 88;
    const ci = s.cards[c.id] || { owned: false, level: 1 };
    const equipped = s.slots.indexOf(c.id) >= 0 && s.slots.indexOf(c.id) < s.slotUnlocks;
    const selected = app.selectedCard === c.id;

    ctx.fillStyle = ci.owned ? '#FFFFFF' : '#EFF2F6';
    roundRectPath(ctx, x, y, cw, ch, 7);
    ctx.fill();
    if (ci.owned) {
      sketchRoundRect(ctx, x, y, cw, ch, 7, selected ? C.blueDark : C.blue, selected ? 3 : 1.8, null, 1240 + i, 0.4);
      drawCardIcon(ctx, c.icon, x + cw / 2, y + 36, 42, c.color);
      txt(ctx, c.name, x + cw / 2, y + 74, c.name.length > 10 ? 7 : 8, C.ink, 'center', '700');
      txt(ctx, 'Lv ' + ci.level, x + 12, y + 12, 9, C.blue, 'left', '700');
    } else {
      drawCardIcon(ctx, c.icon, x + cw / 2, y + 40, 38, C.grey);
      txt(ctx, c.name, x + cw / 2, y + 76, c.name.length > 10 ? 7 : 8, C.grey, 'center', '700');
    }

    if (equipped) {
      // Equipped check badge
      ctx.fillStyle = C.blue;
      ctx.beginPath();
      ctx.arc(x + cw - 10, y + 10, 8, 0, Math.PI * 2);
      ctx.fill();
      line(ctx, x + cw - 14, y + 10, x + cw - 11, y + 13, '#FFFFFF', 2, 1251, 0);
      line(ctx, x + cw - 11, y + 13, x + cw - 6, y + 6, '#FFFFFF', 2, 1252, 0);

      blueButton(ctx, ui, 'cards:unequip', x + 8, y + 96, 80, 26, 'Equipped', {
        size: 11, data: c.id, fill: C.blueSoft, border: C.blue
      });
    } else if (ci.owned) {
      blueButton(ctx, ui, 'cards:equip', x + 8, y + 96, 80, 26, 'Equip', { size: 12, data: c.id });
    } else {
      costButton(ctx, ui, 'cards:unlock', x + 8, y + 96, 80, 26, {
        currency: 'gem', cost: CARD_UNLOCK_COST, data: c.id, size: 12
      });
    }
    // Tapping the card art itself selects it (owned) or unlocks it (unowned)
    if (ci.owned) ui.region('cards:select', x, y, cw, ch, c.id);
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}

  Object.assign(__exports, { renderCards, CARD_UNLOCK_COST });
},
"src/screens/levels.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W } = __require("src/core/data.js");
  const { eraForStage } = __require("src/core/save.js");
  const { roundRectPath, sketchRoundRect, txt } = __require("src/render/primitives.js");
  const { drawHeader, blueButton } = __require("src/render/widgets.js");
  const { beginScroll, endScroll, drawScreenFooter } = __require("src/screens/common.js");
/* Level select screen (stages 1..30). */






const MAX_LEVEL_STAGE = 30;

function renderLevels(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Levels', { back: true, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 40 + MAX_LEVEL_STAGE * 54 + 20);
  const maxStage = Math.min(MAX_LEVEL_STAGE, s.stage);

  for (let st = 1; st <= MAX_LEVEL_STAGE; st++) {
    const era = eraForStage(st);
    const y = 50 + (st - 1) * 54 + sy;
    const unlocked = st <= maxStage;
    const boss = st % 5 === 0;
    const current = st === app.selectedStage;

    ctx.fillStyle = current ? '#E6EEFF' : '#FFFFFF';
    roundRectPath(ctx, 12, y, W - 24, 46, 6);
    ctx.fill();
    sketchRoundRect(ctx, 12, y, W - 24, 46, 6, unlocked ? (current ? C.blue : C.pencilDark) : C.grey, 1.5, null, 1300 + st, 0.3);

    txt(ctx, 'Stage ' + st, 26, y + 16, 13, unlocked ? C.ink : C.grey, 'left', '700');
    txt(ctx, era.name + (boss ? '  •  BOSS' : ''), 26, y + 34, 10, boss ? C.red : C.pencilDark, 'left', '600');

    if (unlocked) {
      blueButton(ctx, ui, 'levels:play', W - 92, y + 9, 70, 28, 'PLAY', { size: 11, data: st });
    } else {
      txt(ctx, 'LOCKED', W - 34, y + 23, 10, C.grey, 'right', '700');
    }
  }

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}

  Object.assign(__exports, { renderLevels, MAX_LEVEL_STAGE });
},
"src/screens/settings.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W } = __require("src/core/data.js");
  const { fmt, difficultyMult } = __require("src/core/save.js");
  const { txt } = __require("src/render/primitives.js");
  const { panel, drawHeader, blueButton } = __require("src/render/widgets.js");
  const { beginScroll, endScroll, drawScreenFooter } = __require("src/screens/common.js");
/* Settings, lifetime statistics and confirmed progress reset. */






const SETTINGS_OPTS = [
  { key: 'sfx', label: 'Sound Effects' },
  { key: 'music', label: 'Background Music' },
  { key: 'shake', label: 'Screen Shake' },
  { key: 'tutorial', label: 'Battle Hints' },
  { key: 'reducedMotion', label: 'Reduce Effects Motion' }
];

function renderSettings(ctx, app) {
  const { ui, save: s } = app;
  drawHeader(ctx, ui, 'Settings', { back: true, gems: s.gems, coins: s.coins });

  const sy = beginScroll(ctx, app, 686);

  SETTINGS_OPTS.forEach((o, i) => {
    const y = 58 + i * 52 + sy;
    panel(ctx, 14, y, W - 28, 44, C.pencilDark, 0.5, '#FFFFFF');
    txt(ctx, o.label, 26, y + 22, 12, C.ink, 'left', '700');
    const on = !!s.settings[o.key];
    blueButton(ctx, ui, 'settings:toggle', W - 86, y + 8, 62, 28, on ? 'ON' : 'OFF', {
      size: 12, data: o.key, fill: on ? C.green : C.grey, border: on ? '#2A8A26' : C.pencilDark
    });
  });

  const y = 330 + sy;
  panel(ctx, 14, y, W - 28, 168, C.blue, 0.8, '#FFFFFF');
  txt(ctx, 'Your Progress', 26, y + 22, 14, C.blue, 'left', '700');
  const rows = [
    ['Coins Collected', fmt(s.stats.coinsCollected)],
    ['Battles Won', String(s.stats.wins)],
    ['Enemies Defeated', fmt(s.stats.kills)],
    ['Best Stage', String(s.stats.bestStage)],
    ['Evolution Level', s.evolution + ' (x' + difficultyMult(s) + ')']
  ];
  rows.forEach((r, i) => {
    txt(ctx, r[0], 26, y + 48 + i * 24, 11, C.pencilDark, 'left', '600');
    txt(ctx, r[1], W - 26, y + 48 + i * 24, 11, C.ink, 'right', '700');
  });

  const hy = 510 + sy;
  panel(ctx, 14, hy, W - 28, 106, C.blue, 0.8, '#FFFFFF');
  txt(ctx, 'How to Play', 26, hy + 20, 14, C.blue, 'left', '700');
  txt(ctx, 'Drag the battlefield to look around. Tap warrior', 26, hy + 44, 11, C.ink, 'left', '600');
  txt(ctx, 'cards below the field to spend Meat and summon.', 26, hy + 63, 11, C.ink, 'left', '600');
  txt(ctx, 'Charge SUPER for powers. Destroy the enemy base!', 26, hy + 82, 11, C.ink, 'left', '600');

  blueButton(ctx, ui, 'settings:reset', 88, 634 + sy, 184, 34, 'RESET PROGRESS', {
    size: 12, fill: C.red, border: '#A82B1E'
  });

  endScroll(ctx, app);
  drawScreenFooter(ctx, app);
}

  Object.assign(__exports, { renderSettings, SETTINGS_OPTS });
},
"src/screens/overlays.js": function(__exports, __require) {
  'use strict';
  const { COLORS: C, W } = __require("src/core/data.js");
  const { fmt } = __require("src/core/save.js");
  const { roundRectPath, txt } = __require("src/render/primitives.js");
  const { iconCoin, iconGem } = __require("src/render/icons.js");
  const { panel, blueButton } = __require("src/render/widgets.js");
/* Result overlay, modal dialog and toast notifications.
   Result and modal regions live in the 'modal' layer so taps can NEVER fall
   through to buttons on the battlefield or menus underneath. */






function renderResultOverlay(ctx, app) {
  const r = app.result;
  const { ui } = app;
  ui.pushLayer('modal');

  ctx.fillStyle = 'rgba(12,40,48,0.55)';
  ctx.fillRect(0, 0, W, app.layout.h);
  ui.region('overlay:block', 0, 0, W, app.layout.h); // swallow taps on dimmed backdrop

  const y = Math.round((app.layout.h - 326) * 0.46);
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, 24, y, W - 48, 326, 12);
  ctx.fill();
  panel(ctx, 24, y, W - 48, 326, C.blue, 0.9);

  txt(ctx, r.win ? 'VICTORY!' : 'DEFEAT', W / 2, y + 42, 28, r.win ? C.blue : C.red, 'center', '700');
  txt(ctx, 'Stage ' + r.stage, W / 2, y + 74, 13, C.pencilDark, 'center', '600');

  iconCoin(ctx, 118, y + 126, 15);
  txt(ctx, '+' + fmt(r.reward), 142, y + 126, 20, C.goldDark, 'left', '700');
  if (r.gems > 0) {
    iconGem(ctx, 140, y + 160, 12);
    txt(ctx, '+' + r.gems, 158, y + 160, 16, C.purple, 'left', '700');
  }

  const dblLabel = r.doubled ? 'REWARD DOUBLED!' : (r.spinning ? 'SPINNING...' : 'DOUBLE REWARD');
  blueButton(ctx, ui, 'result:double', 64, y + 188, W - 128, 40, dblLabel, {
    size: 14, disabled: r.doubled || r.spinning,
    fill: r.doubled ? C.green : C.purple, border: r.doubled ? '#2A8A26' : C.purpleDark
  });

  blueButton(ctx, ui, 'result:next', 64, y + 242, W - 128, 36, r.win ? 'NEXT STAGE' : 'RETRY', {
    size: 14, fill: C.equipBlue, border: C.blueDark
  });
  blueButton(ctx, ui, 'result:menu', 64, y + 286, W - 128, 30, 'MENU', {
    size: 12, fill: C.teal, border: C.tealDark
  });

  ui.popLayer();
}

function renderModalOverlay(ctx, app) {
  const m = app.modal;
  if (!m) return;
  const { ui } = app;
  ui.pushLayer('modal');

  ctx.fillStyle = 'rgba(10,30,40,0.6)';
  ctx.fillRect(0, 0, W, app.layout.h);
  ui.region('overlay:block', 0, 0, W, app.layout.h); // swallow backdrop taps (modal also blocks result screen)

  const my = Math.round((app.layout.h - 210) * 0.5);
  ctx.fillStyle = '#FFFFFF';
  roundRectPath(ctx, 28, my, W - 56, 210, 12);
  ctx.fill();
  panel(ctx, 28, my, W - 56, 210, C.blue, 0.9);

  txt(ctx, m.title, W / 2, my + 36, 20, C.blue, 'center', '700');
  const lines = String(m.text).split('\n');
  lines.forEach((ln, i) => txt(ctx, ln, W / 2, my + 76 + i * 22, 11, C.ink, 'center', '600'));

  const count = m.buttons.length;
  const bw = Math.min(134, (W - 84 - (count - 1) * 8) / count);
  const totalW = count * bw + (count - 1) * 8;
  const startX = (W - totalW) / 2;

  m.buttons.forEach((btn, i) => {
    const bx = startX + i * (bw + 8);
    blueButton(ctx, ui, 'modal:btn', bx, my + 160, bw, 34, btn.label, {
      size: 12, data: i, fill: i === 0 ? C.grey : C.equipBlue, border: i === 0 ? C.pencilDark : C.blueDark
    });
  });

  ui.popLayer();
}

function renderToast(ctx, app) {
  const t = app.toastMsg;
  if (!t || t.life <= 0) return;
  const alpha = Math.min(1, t.life * 2.5);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#253544';
  roundRectPath(ctx, 24, app.layout.h - 152, W - 48, 32, 10);
  ctx.fill();
  txt(ctx, t.text, W / 2, app.layout.h - 136, 11, '#FFFFFF', 'center', '700');
  ctx.restore();
}

  Object.assign(__exports, { renderResultOverlay, renderModalOverlay, renderToast });
},
"src/screens/actions.js": function(__exports, __require) {
  'use strict';
  const { WHEEL_PRIZES, CARD_MAX, CARD_BY_ID, UNIT_BY_ID, BASE_UPGRADE_BY_ID, SLOT_UNLOCK_COSTS, WORLD_W, DAILY_DEFS, ERAS } = __require("src/core/data.js");
  const { saveGame, clearSave, defaultSave, todayKey, dayStart, upgradeCost, evolveCost, difficultyMult } = __require("src/core/save.js");
  const { SFX, syncMusic } = __require("src/engine/audio.js");
  const { performEvolution } = __require("src/screens/mobs.js");
  const { CARD_UNLOCK_COST } = __require("src/screens/cards.js");
/* Central action table: maps semantic region IDs to game operations.
   Built once (zero per-frame closures). `r.data` carries parameters such as
   unit IDs, slot indices or tab names. */






function addCurrency(s, coins, gems) {
  if (coins) {
    s.coins += coins;
    s.stats.coinsCollected += coins;
  }
  if (gems) s.gems += gems;
}

function claimDailyGift(app) {
  const s = app.save;
  if (s.dailyGiftDay === todayKey()) return false;
  let streak = s.dailyGiftStreak || 0;
  if (s.dailyGiftDay) {
    const gapDays = Math.round((dayStart(todayKey()) - dayStart(s.dailyGiftDay)) / 86400000);
    if (gapDays > 1) streak = 0; // skipped a calendar day -> streak resets
  }
  streak++;
  s.dailyGiftStreak = streak;
  s.dailyGiftDay = todayKey();
  const coins = 120 + streak * 40, gems = streak % 2 === 0 ? 15 : 5;
  addCurrency(s, coins, gems);
  saveGame(s, app.storage);
  SFX.coin();
  SFX.gem();
  app.toast('+' + coins + ' coins, +' + gems + ' gems!');
  return true;
}

function grantWheelPrize(app, prizeIndex) {
  const pr = WHEEL_PRIZES[prizeIndex];
  if (!pr) return;
  const s = app.save;
  if (pr.coins) addCurrency(s, pr.coins, 0);
  if (pr.gems) s.gems += pr.gems;
  if (pr.card) {
    const upgradable = Object.keys(s.cards).filter(k => {
      const c = s.cards[k];
      return c && c.owned && c.level < CARD_MAX;
    });
    if (upgradable.length) {
      const key = upgradable[Math.floor(Math.random() * upgradable.length)];
      s.cards[key].level = Math.min(CARD_MAX, s.cards[key].level + 1);
    } else {
      s.gems += 20; // compensate maxed cards with gems instead of exceeding cap
    }
  }
}

function startWheelSpin(app) {
  const s = app.save;
  if (app.wheel) return false;
  const freeSpin = s.wheelDay !== todayKey();
  if (!freeSpin && s.gems < 100) {
    app.toast('Need 100 gems');
    SFX.error();
    return false;
  }
  if (!freeSpin) s.gems -= 100;

  const prizeIndex = Math.floor(Math.random() * 8);
  // Grant & persist atomically BEFORE animation so closing mid-spin never loses/duplicates rewards.
  grantWheelPrize(app, prizeIndex);
  s.wheelDay = todayKey();
  saveGame(s, app.storage);

  const turns = Math.PI * 2 * 5;
  const currentMod = app._wheelAngle ? (app._wheelAngle % (Math.PI * 2)) : 0;
  const target = turns - (prizeIndex + 0.5) * (Math.PI / 4) - currentMod;
  app.wheel = { angle: currentMod, start: currentMod, target: currentMod + target, t: 0, dur: 2.6, prize: prizeIndex };
  SFX.click();
  return true;
}

function buyBaseUpgrade(app, key) {
  const s = app.save;
  const def = BASE_UPGRADE_BY_ID[key];
  if (!def) return;
  const lvl = s.base[key] || 0;
  if (lvl >= def.max) return;
  const cost = upgradeCost(key, s);
  if (s.coins < cost) {
    app.toast('Not enough coins');
    SFX.error();
    return;
  }
  s.coins -= cost;
  s.base[key] = lvl + 1;
  saveGame(s, app.storage);
  SFX.upgrade();
  app.toast(def.name + ' Lv.' + (lvl + 1));
}

function tapMobUnit(app, id) {
  const s = app.save;
  const u = UNIT_BY_ID[id];
  if (!u) return;
  if (u.era > s.era) {
    app.toast('Evolve to ' + ERAS[u.era].name + ' (Era ' + (u.era + 1) + ') to unlock ' + u.name);
    SFX.click();
    return;
  }
  const owned = s.mobs.includes(id);

  if (!owned) {
    if (s.coins < u.unlock) {
      app.toast('Need ' + u.unlock + ' coins');
      SFX.error();
      return;
    }
    s.coins -= u.unlock;
    s.mobs.push(id);
    if (s.deck.length < 3 && !s.deck.includes(id)) s.deck.push(id);
    saveGame(s, app.storage);
    SFX.upgrade();
    app.toast(u.name + ' unlocked!');
    return;
  }

  const idx = s.deck.indexOf(id);
  if (idx >= 0) {
    if (s.deck.length <= 1) {
      app.toast('Keep at least 1 warrior');
      SFX.error();
      return;
    }
    s.deck.splice(idx, 1);
  } else {
    if (s.deck.length >= 3) s.deck.shift();
    s.deck.push(id);
  }
  saveGame(s, app.storage);
  SFX.click();
}

function unlockCard(app, id) {
  const s = app.save;
  const def = CARD_BY_ID[id];
  if (!def || (s.cards[id] && s.cards[id].owned)) return;
  if (s.gems < CARD_UNLOCK_COST) {
    app.toast('Need ' + CARD_UNLOCK_COST + ' gems');
    SFX.error();
    return;
  }
  s.gems -= CARD_UNLOCK_COST;
  s.cards[id] = { owned: true, level: 1 };
  app.selectedCard = id;
  saveGame(s, app.storage);
  SFX.gem();
  app.toast(def.name + ' card unlocked!');
}

function equipCard(app, id) {
  const s = app.save;
  const inst = s.cards[id];
  if (!inst || !inst.owned) return;
  if (s.slots.indexOf(id) >= 0) return; // already equipped
  // Search ONLY unlocked slots so cards can never sit in locked slots.
  let free = -1;
  for (let i = 0; i < s.slotUnlocks; i++) {
    if (!s.slots[i]) { free = i; break; }
  }
  if (free < 0) {
    app.toast('All card slots are full');
    SFX.error();
    return;
  }
  s.slots[free] = id;
  app.selectedCard = id;
  saveGame(s, app.storage);
  SFX.click();
}

function unequipCardFromSlot(app, slotIndex) {
  const s = app.save;
  if (slotIndex >= 0 && slotIndex < s.slotUnlocks && s.slots[slotIndex]) {
    s.slots[slotIndex] = null;
    saveGame(s, app.storage);
    SFX.click();
  }
}

function createActions(app) {
  return {
    // Global navigation chrome
    'nav:back': () => {
      const scr = app.screen;
      if (scr === 'daily') app.switchScreen('shop');
      else if (scr === 'settings') {
        const dest = app.prevScreen && app.prevScreen !== 'settings' ? app.prevScreen : 'battle';
        app.switchScreen(dest);
      } else if (scr === 'mobs' || scr === 'cards' || scr === 'levels') app.switchScreen('battle');
      else if (scr === 'battle') { app.subTab = 'base'; app.switchScreen('mobs'); }
      SFX.click();
    },
    'nav:settings': () => { if (app.screen !== 'settings') app.switchScreen('settings'); },
    'nav:shop': () => app.switchScreen('shop'),
    'nav:mobs': () => { app.subTab = 'mobs'; app.switchScreen('mobs'); },
    'nav:battle': () => app.switchScreen('battle'),
    'nav:cards': () => app.switchScreen('cards'),
    'nav:evolution': () => { app.subTab = 'evolution'; app.switchScreen('mobs'); },

    // Battle HUD
    'hud:summon': r => {
      if (app.battle) {
        app.battle.spawnPlayer(r.data);
        app.battle.selectedCard = r.data;
      }
    },
    'hud:menu': () => {
      app.subTab = 'base';
      app.switchScreen('mobs');
    },
    'hud:levels': () => app.switchScreen('levels'),
    'hud:stage': () => app.switchScreen('levels'),
    'hud:super': () => {
      const sim = app.battle;
      if (!sim || sim.ended) return;
      if (sim.energy >= 100) { sim.superOpen = true; SFX.click(); }
      else { app.toast('Super ability charging: ' + Math.floor(sim.energy) + '%'); SFX.click(); }
    },
    'hud:minimap': (r, p) => {
      if (!app.battle || !r.data) return;
      const frac = Math.max(0, Math.min(1, (p.x - r.data.mx) / r.data.mw));
      app.battle.focusCameraOn(frac * WORLD_W);
      SFX.click();
    },

    // Superpower wheel overlay
    'power:cast': r => {
      if (app.battle) app.battle.usePower(r.data);
    },
    'power:close': () => {
      if (app.battle) { app.battle.superOpen = false; SFX.click(); }
    },

    // Shop & daily
    'shop:gift': () => claimDailyGift(app),
    'shop:spin': () => startWheelSpin(app),
    'shop:tasks': () => app.switchScreen('daily'),
    'shop:pack': () => {
      const s = app.save;
      if (s.coins < 500) { app.toast('Need 500 coins'); SFX.error(); return; }
      const owned = Object.keys(s.cards).filter(k => s.cards[k] && s.cards[k].owned && s.cards[k].level < CARD_MAX);
      s.coins -= 500;
      if (owned.length) {
        const k = owned[Math.floor(Math.random() * owned.length)];
        s.cards[k].level++;
        app.toast(CARD_BY_ID[k].name + ' upgraded to Lv.' + s.cards[k].level + '!');
      } else {
        s.gems += 20;
        app.toast('All cards maxed! +20 gems');
      }
      saveGame(s, app.storage);
      SFX.upgrade();
    },
    'shop:ach': () => {
      const s = app.save;
      if (s.gemAch) return;
      if (s.stats.wins < 3) { app.toast('Win 3 battles to claim'); SFX.error(); return; }
      s.gemAch = true;
      s.gems += 25;
      saveGame(s, app.storage);
      SFX.gem();
      app.toast('+25 gems!');
    },
    'daily:claim': r => {
      const s = app.save;
      const defId = r.data;
      const def = DAILY_DEFS.find(d => d.id === defId);
      if (!def || s.dailyClaimed[defId]) return;
      if ((s.daily[defId] || 0) < def.goal) { SFX.error(); return; }
      s.dailyClaimed[defId] = true;
      addCurrency(s, def.reward.coins, def.reward.gems);
      saveGame(s, app.storage);
      SFX.coin();
      SFX.gem();
      app.toast('Reward claimed!');
    },

    // Mobs / base / evolution
    'mobs:tab': r => { app.subTab = r.data; app.scrollY = 0; app.scrollVel = 0; SFX.click(); },
    'base:buy': r => buyBaseUpgrade(app, r.data),
    'mobs:unit': r => tapMobUnit(app, r.data),
    'evo:go': () => {
      const s = app.save;
      if (s.era >= 4) return;
      const cost = evolveCost(s);
      const diffNext = difficultyMult({ evolution: s.evolution + 1 }).toFixed(2);
      app.openModal('EVOLVE?',
        'Evolve to ' + ERAS[s.era + 1].name + '?\nAllied & enemy power -> x' + diffNext + '\nCoins, base upgrades & cards reset.', [
          { label: 'CANCEL', fn: null },
          { label: 'EVOLVE', fn: () => performEvolution(app) }
        ]);
    },

    // Cards
    'cards:slotUnlock': r => {
      const s = app.save;
      const i = r.data;
      if (i !== s.slotUnlocks || i < 2 || i > 3) return;
      const cost = SLOT_UNLOCK_COSTS[i];
      if (s.gems < cost) { app.toast('Need ' + cost + ' gems'); SFX.error(); return; }
      s.gems -= cost;
      s.slotUnlocks = i + 1;
      saveGame(s, app.storage);
      SFX.gem();
      app.toast('Card slot unlocked!');
    },
    'cards:remove': r => unequipCardFromSlot(app, r.data),
    'cards:select': r => { app.selectedCard = r.data; SFX.click(); },
    'cards:upgrade': () => {
      const s = app.save;
      const def = CARD_BY_ID[app.selectedCard];
      if (!def) return;
      const inst = s.cards[def.id];
      if (!inst || !inst.owned || inst.level >= CARD_MAX) return;
      const cost = inst.level * 20;
      if (s.gems < cost) { app.toast('Need ' + cost + ' gems'); SFX.error(); return; }
      s.gems -= cost;
      inst.level++;
      saveGame(s, app.storage);
      SFX.upgrade();
      app.toast(def.name + ' Lv.' + inst.level);
    },
    'cards:equip': r => equipCard(app, r.data),
    'cards:unequip': r => {
      const s = app.save;
      const idx = s.slots.indexOf(r.data);
      if (idx >= 0) unequipCardFromSlot(app, idx);
    },
    'cards:unlock': r => unlockCard(app, r.data),

    // Levels (never allow launching locked stages even if invoked programmatically)
    'levels:play': r => {
      if (Number(r.data) >= 1 && Number(r.data) <= Math.min(30, app.save.stage)) app.startBattle(r.data);
    },

    // Settings
    'settings:toggle': r => {
      const s = app.save;
      const key = r.data;
      s.settings[key] = !s.settings[key];
      if (app.battle && key === 'shake') app.battle.shakeEnabled = s.settings.shake;
      saveGame(s, app.storage);
      SFX.click();
      syncMusic();
    },
    'settings:reset': () => {
      app.openModal('RESET PROGRESS?', 'This will permanently erase your local save data and start over.', [
        { label: 'CANCEL', fn: null },
        {
          label: 'RESET',
          fn: () => {
            clearSave(app.storage);
            app.save = defaultSave();
            saveGame(app.save, app.storage);
            app.startBattle(1);
            app.toast('Progress reset');
          }
        }
      ]);
    },

    // Result & modal buttons
    'overlay:block': () => {}, // backdrop tap absorber (never falls through to gameplay)
    'result:double': () => {
      const r = app.result;
      if (!r || r.doubled || r.spinning) return;
      r.spinning = true;
      r.spin = 0;
      SFX.wheel();
    },
    'result:next': () => {
      const r = app.result;
      if (!r) return;
      app.startBattle(r.win ? r.stage + 1 : r.stage);
    },
    'result:menu': () => {
      app.result = null;
      app.subTab = 'base';
      app.switchScreen('mobs');
    },
    'modal:btn': r => {
      const m = app.modal;
      if (!m) return;
      const btn = m.buttons[r.data];
      if (!btn) return;
      app.modal = null;
      if (typeof btn.fn === 'function') btn.fn();
    }
  };
}


  Object.assign(__exports, { claimDailyGift, grantWheelPrize, startWheelSpin, createActions });
},
"src/app.js": function(__exports, __require) {
  'use strict';
  const { W, WHEEL_PRIZES, WORLD_W, ERAS } = __require("src/core/data.js");
  const { clamp, lerp, easeOutCubic } = __require("src/core/math.js");
  const { loadSave, saveGame, bumpDaily, defaultSave } = __require("src/core/save.js");
  const { BattleSim } = __require("src/battle/sim.js");
  const { renderBattle } = __require("src/battle/render.js");
  const { battleLayout } = __require("src/battle/hud.js");
  const { UIContext } = __require("src/engine/ui.js");
  const { createViewport } = __require("src/engine/viewport.js");
  const { getPaper } = __require("src/render/background.js");
  const { SFX, configureAudio, unlockAudio, suspendAudio, syncMusic } = __require("src/engine/audio.js");
  const { renderShop, renderDaily } = __require("src/screens/shop.js");
  const { renderMobs } = __require("src/screens/mobs.js");
  const { renderCards } = __require("src/screens/cards.js");
  const { renderLevels } = __require("src/screens/levels.js");
  const { renderSettings } = __require("src/screens/settings.js");
  const { renderResultOverlay, renderModalOverlay, renderToast } = __require("src/screens/overlays.js");
  const { createActions } = __require("src/screens/actions.js");
  const { SCROLL_SCREENS } = __require("src/screens/common.js");
/* Application controller: owns save data, screen routing, battle instance,
   overlays, pointer/keyboard input, fixed-step loop with render interpolation. */



















const STEP = 1 / 60;

function safeLocalStorage() {
  try { return globalThis.localStorage || null; } catch (e) { return null; }
}

class App {
  constructor(canvas, stage, opts = {}) {
    this.canvas = canvas;
    this.storage = opts.storage || safeLocalStorage();
    this.save = loadSave(this.storage || undefined);
    this.sfx = SFX;
    this.ui = new UIContext();
    this.actions = createActions(this);

    configureAudio(() => this.save.settings, () => this.save.era);

    this.screen = 'battle';
    this.prevScreen = 'battle';
    this.subTab = 'base';
    this.selectedCard = 'health';
    this.selectedStage = this.save.stage;
    this.scrollY = 0;
    this.maxScroll = 0;
    this.scrollVel = 0;
    this.modal = null;
    this.toastMsg = null;
    this.wheel = null;
    this._wheelAngle = 0;
    this.result = null;
    this.battle = null;
    this.time = 0;
    this.saveTimer = 0;
    this.ptr = null;

    this.viewport = createViewport(canvas, stage);
    this.layout = this.computeLayout();
    this.viewport.onResize(() => this.syncLayout());

    this.attachInput();
    this.attachLifecycle();
    this.startBattle(this.save.stage);

    this.running = false;
    this._acc = 0;
    this._lastNow = performance.now();
  }

  computeLayout() {
    const w = this.viewport.w, h = this.viewport.h;
    return Object.assign({ w, h }, battleLayout(h));
  }

  syncLayout() {
    this.layout = this.computeLayout();
    if (this.battle) {
      this.battle.setGroundY(this.layout.groundY);
      this.battle.viewW = this.layout.w;
      this.battle.cam.x = clamp(this.battle.cam.x, 0, Math.max(0, WORLD_W - this.layout.w));
      this.battle.cam.px = this.battle.cam.x;
    }
  }

  battleHooks() {
    return {
      sound: name => { const fn = SFX[name]; if (typeof fn === 'function') fn(); },
      toast: msg => this.toast(msg),
      daily: (key, n) => bumpDaily(this.save, key, n),
      stat: (key, n) => {
        if (key === 'powersUsed') this.save.powersUsed = (this.save.powersUsed || 0) + n;
        else if (Object.prototype.hasOwnProperty.call(this.save.stats, key)) this.save.stats[key] += n;
      },
      finish: r => this.onBattleFinish(r)
    };
  }

  startBattle(stage) {
    const st = Math.max(1, Math.floor(stage || this.save.stage || 1));
    this.battle = new BattleSim({
      save: this.save,
      stage: st,
      groundY: this.layout.groundY,
      viewW: this.layout.w,
      seed: ((Math.random() * 4294967295) >>> 0) || 1,
      hooks: this.battleHooks()
    });
    this.battle.shakeEnabled = this.save.settings.shake !== false;
    this.result = null;
    this.modal = null;
    this.wheel = null;
    this.scrollY = 0;
    this.scrollVel = 0;
    this.selectedStage = st;
    this.prevScreen = 'battle';
    this.screen = 'battle';
  }

  switchScreen(name) {
    if (this.screen === name) return;
    this.prevScreen = this.screen;
    this.screen = name;
    this.scrollY = 0;
    this.scrollVel = 0;
    this.modal = null;
    this.ptr = null;
    this.ui.pressedRegion = null;

    if (name === 'battle') {
      if (!this.battle || this.battle.ended) {
        this.result = null;
        this.startBattle(this.save.stage);
        return;
      }
      this.battle.refreshBonuses(this.save);
      this.battle.superOpen = false;
    }
    this.sfx.click();
  }

  onBattleFinish(r) {
    if (this._grantedResult === r) return; // idempotent reward application
    this._grantedResult = r;
    const s = this.save;
    s.coins += r.reward;
    s.gems += r.gems;
    s.stats.coinsCollected += r.reward;
    s.stats.battles++;
    bumpDaily(s, 'coins', r.reward);
    if (r.win) {
      s.stats.wins++;
      s.stats.bestStage = Math.max(s.stats.bestStage, r.stage);
      bumpDaily(s, 'win', 1);
      if (r.stage >= s.stage) s.stage = r.stage + 1;
    }
    saveGame(s, this.storage || undefined);
    this.result = r;
  }

  toast(text) {
    this.toastMsg = { text: String(text), life: 2.1 };
  }

  openModal(title, text, buttons) {
    this.modal = { title, text, buttons: buttons || [] };
    this.ui.pressedRegion = null;
  }

  dispatch(region, point) {
    const fn = this.actions[region.id];
    if (fn) fn(region, point);
  }

  update(dt) {
    this.time += dt;
    if (this.toastMsg) {
      this.toastMsg.life -= dt;
      if (this.toastMsg.life <= 0) this.toastMsg = null;
    }

    // Scroll momentum after flick release
    if (!this.ptr && Math.abs(this.scrollVel) > 0.12 && SCROLL_SCREENS.has(this.screen) && !this.modal) {
      this.scrollY = clamp(this.scrollY + this.scrollVel, 0, this.maxScroll);
      this.scrollVel *= 0.90;
      if (this.scrollY <= 0 || this.scrollY >= this.maxScroll) this.scrollVel = 0;
    }

    // Real-time battle (paused on menus, result screen, modals; sim also pauses while super wheel is open)
    if (this.screen === 'battle' && this.battle && !this.result && !this.modal) {
      this.battle.step(dt);
    }

    // Periodic autosave
    this.saveTimer += dt;
    if (this.saveTimer >= 5) {
      this.saveTimer = 0;
      saveGame(this.save, this.storage || undefined);
    }

    // Lucky wheel animation (prize already granted & persisted at spin start)
    if (this.wheel) {
      const w = this.wheel;
      w.t += dt;
      const p = Math.min(1, w.t / w.dur);
      w.angle = lerp(w.start, w.target, easeOutCubic(p));
      this._wheelAngle = w.angle;
      if (Math.random() < dt * 13) SFX.wheel();
      if (p >= 1) {
        const pr = WHEEL_PRIZES[w.prize];
        this._wheelAngle = w.angle % (Math.PI * 2);
        this.wheel = null;
        saveGame(this.save, this.storage || undefined);
        SFX.coin();
        SFX.gem();
        if (pr) this.toast('Won: ' + pr.label + '!');
      }
    }

    // Reward doubling spinner on result screen
    if (this.result && this.result.spinning) {
      const r = this.result;
      r.spin += dt;
      if (r.spin >= 1.2) {
        r.spinning = false;
        if (!r.doubled) {
          r.doubled = true;
          this.save.coins += r.reward;
          this.save.stats.coinsCollected += r.reward;
          bumpDaily(this.save, 'coins', r.reward);
          saveGame(this.save, this.storage || undefined);
          SFX.win();
          this.toast('+' + r.reward + ' bonus coins!');
        }
      }
    }
  }

  render(alpha) {
    const { ctx } = this.viewport;
    const { w, h } = this.layout;
    this.ui.beginFrame();
    ctx.drawImage(getPaper(w, h), 0, 0, w, h);

    switch (this.screen) {
      case 'battle': renderBattle(ctx, this.ui, this, alpha); break;
      case 'shop': renderShop(ctx, this); break;
      case 'daily': renderDaily(ctx, this); break;
      case 'mobs': renderMobs(ctx, this); break;
      case 'cards': renderCards(ctx, this); break;
      case 'levels': renderLevels(ctx, this); break;
      case 'settings': renderSettings(ctx, this); break;
      default: renderBattle(ctx, this.ui, this, alpha);
    }

    if (this.result && this.screen === 'battle') renderResultOverlay(ctx, this);
    if (this.modal) renderModalOverlay(ctx, this);
    renderToast(ctx, this);
  }

  /* Fixed 60Hz simulation with interpolated rendering: smooth on 60/90/120Hz displays. */
  loop(now) {
    if (!this.running) return;
    const frame = Math.max(0, Math.min(0.1, (now - this._lastNow) / 1000));
    this._lastNow = now;
    this._acc += frame;

    let steps = 0;
    while (this._acc >= STEP && steps < 5) {
      this.update(STEP);
      this._acc -= STEP;
      steps++;
    }
    if (steps === 5) this._acc = 0; // drop backlog after long stalls

    const alpha = clamp(this._acc / STEP, 0, 1);
    this.render(alpha);
    this._raf = requestAnimationFrame(t => this.loop(t));
  }

  start() {
    if (this.running) return;
    this.running = true;
    this._lastNow = performance.now();
    this._acc = 0;
    this._raf = requestAnimationFrame(t => this.loop(t));
  }

  stop() {
    this.running = false;
    if (this._raf) cancelAnimationFrame(this._raf);
  }

  attachLifecycle() {
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.stop();
        saveGame(this.save, this.storage || undefined);
        suspendAudio();
      } else {
        unlockAudio();
        this.start();
      }
    });
    window.addEventListener('pagehide', () => saveGame(this.save, this.storage || undefined));
  }

  attachInput() {
    const canvas = this.canvas;

    canvas.addEventListener('pointerdown', e => {
      e.preventDefault();
      unlockAudio();
      try { canvas.setPointerCapture(e.pointerId); } catch (err) {}

      const p = this.viewport.toLocal(e.clientX, e.clientY);
      const hit = this.ui.hitTest(p.x, p.y);
      this.ui.pressedRegion = hit;

      let mode = null;
      if (this.screen === 'battle' && this.battle && !this.modal && !this.result && !this.battle.superOpen) {
        // Open battlefield area between top chrome strip and bottom dock -> camera pan gesture
        if (p.y > this.layout.headerH + 36 && p.y < this.layout.dockY) mode = 'pan';
      } else if (SCROLL_SCREENS.has(this.screen) && !this.modal) {
        mode = 'scroll';
      }
      this.ptr = { id: e.pointerId, x: p.x, y: p.y, sx: p.x, sy: p.y, moved: false, mode };
      this.scrollVel = 0;
    });

    canvas.addEventListener('pointermove', e => {
      if (!this.ptr || this.ptr.id !== e.pointerId) return;
      const p = this.viewport.toLocal(e.clientX, e.clientY);
      const dx = p.x - this.ptr.x, dy = p.y - this.ptr.y;

      if (!this.ptr.moved) {
        const dist = Math.hypot(p.x - this.ptr.sx, p.y - this.ptr.sy);
        if (this.ptr.mode === 'pan' && dist > 7) this.ptr.moved = true;
        else if (this.ptr.mode === 'scroll' && Math.abs(p.y - this.ptr.sy) > 9) this.ptr.moved = true;
        if (this.ptr.moved) this.ui.pressedRegion = null;
      }

      if (this.ptr.moved) {
        if (this.ptr.mode === 'pan' && this.battle) {
          this.battle.panCamera(dx);
        } else if (this.ptr.mode === 'scroll') {
          this.scrollY = clamp(this.scrollY - dy, 0, this.maxScroll);
          this.scrollVel = lerp(this.scrollVel, -dy, 0.65);
        }
      }
      this.ptr.x = p.x;
      this.ptr.y = p.y;
    });

    const finishPointer = (e, cancelled) => {
      if (!this.ptr || this.ptr.id !== e.pointerId) return;
      const ptr = this.ptr;
      this.ptr = null;
      this.ui.pressedRegion = null;
      if (cancelled || ptr.moved) return;

      const p = this.viewport.toLocal(e.clientX, e.clientY);
      const region = this.ui.hitTest(p.x, p.y);
      if (!region) return;
      try { if (navigator.vibrate) navigator.vibrate(7); } catch (err) {}
      this.dispatch(region, p);
    };

    canvas.addEventListener('pointerup', e => finishPointer(e, false));
    canvas.addEventListener('pointercancel', e => finishPointer(e, true));

    window.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        if (this.modal) {
          const idx = 0;
          const r = this.ui.find(rg => rg.id === 'modal:btn' && rg.data === idx);
          if (r) this.dispatch(r.region, r);
          else this.modal = null;
          return;
        }
        if (this.battle && this.battle.superOpen) { this.battle.superOpen = false; return; }
      }
      if (this.screen !== 'battle' || !this.battle || this.result || this.modal) return;
      const sim = this.battle;
      if (e.key === '1') sim.spawnPlayer(0);
      else if (e.key === '2') sim.spawnPlayer(1);
      else if (e.key === '3') sim.spawnPlayer(2);
      else if ((e.key === 'q' || e.key === 'Q' || e.key === ' ') && !sim.superOpen) {
        if (sim.energy >= 100) { sim.superOpen = true; e.preventDefault(); }
      } else if (e.key === 'ArrowLeft') sim.panCamera(55);
      else if (e.key === 'ArrowRight') sim.panCamera(-55);
    });
  }
}

  Object.assign(__exports, { App });
},
"src/main.js": function(__exports, __require) {
  'use strict';
  const { App } = __require("src/app.js");
  const DATA = __require("src/core/data.js");
  const SAVE = __require("src/core/save.js");
  const { BattleSim } = __require("src/battle/sim.js");
  const { solveIK, damp, clamp, lerp } = __require("src/core/math.js");
/* Browser entry point: mounts the App and exposes a single documented namespace `window.EOD`
   for debugging and automated tests (no scattered globals). */






const VERSION = '2.2.0';

function boot() {
  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  if (!canvas) throw new Error('#game canvas missing from document');

  const app = new App(canvas, stage || document.body);
  app.start();

  const api = {
    VERSION,
    app,
    data: DATA,
    saveApi: SAVE,
    BattleSim,
    math: { solveIK, damp, clamp, lerp },
    createApp: (c, s, opts) => new App(c || canvas, s || stage || document.body, opts)
  };

  window.EOD = api;
  return api;
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

  Object.assign(__exports, {  });
}
};
var __cache = {};
function __require(id) {
  if (__cache[id]) return __cache[id].exports;
  var fn = __modules[id];
  if (!fn) throw new Error('Missing bundled module: ' + id);
  var exportsObj = {};
  __cache[id] = { exports: exportsObj };
  fn(exportsObj, __require);
  return exportsObj;
}
__require("src/main.js");
})();
