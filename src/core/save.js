/* Persistent save schema, whitelist sanitisation, economy formulas and daily tasks.
   Pure functions: storage is injected so Node tests run without browser globals. */
import {
  SAVE_KEY, CARD_MAX, STARTER_MOBS, ERAS, UNIT_BY_ID, CARD_DEFS, CARD_BY_ID,
  BASE_UPGRADES, BASE_UPGRADE_BY_ID, BASE_KEYS, DAILY_DEFS
} from './data.js';
import { clamp } from './math.js';

export function todayKey(now = new Date()) {
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return now.getFullYear() + '-' + m + '-' + day;
}

export function defaultSave() {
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
    settings: { sfx: true, music: false, shake: true, tutorial: true, reducedMotion: false, theme: 'light' },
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

export function loadSave(storage = defaultStorage()) {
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
      if (parsed.settings.theme === 'dark' || parsed.settings.theme === 'light') s.settings.theme = parsed.settings.theme;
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

export function saveGame(s, storage = defaultStorage()) {
  try { storage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) { /* quota/private mode */ }
}

export function clearSave(storage = defaultStorage()) {
  try { storage.removeItem(SAVE_KEY); } catch (e) {}
}

export function ensureDaily(s) {
  if (s.dailyDate !== todayKey()) {
    s.dailyDate = todayKey();
    s.daily = { win: 0, spawn: 0, kill: 0, power: 0, coins: 0 };
    s.dailyClaimed = {};
  }
}

export function bumpDaily(s, key, amount) {
  ensureDaily(s);
  s.daily[key] = (s.daily[key] || 0) + amount;
}

export function fmt(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return String(n == null ? '' : n);
  const v = Math.floor(n);
  if (v >= 1000000) return (v / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
  if (v >= 100000) return Math.floor(v / 1000) + 'K';
  if (v >= 10000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  return String(v);
}

export function upgradeCost(key, s) {
  const def = BASE_UPGRADE_BY_ID[key];
  if (!def) return 1e9;
  const lvl = s && s.base ? (s.base[key] || 0) : 0;
  return Math.round(def.base * Math.pow(def.scale, lvl));
}

export function eraForStage(stage) {
  let era = ERAS[0];
  for (const e of ERAS) if (stage >= e.fromStage) era = e;
  return era;
}

export function difficultyMult(s) {
  const evo = s ? (Number(s.evolution) || 0) : 0;
  return Math.round(Math.pow(1.73, evo) * 100) / 100;
}

export function evolveCost(s) {
  const evo = s ? (Number(s.evolution) || 0) : 0;
  return Math.round(1400 * Math.pow(1.73, evo));
}

export function computeCardBonuses(s) {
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

export function dayStart(key) {
  const p = String(key || '').split('-').map(Number);
  return new Date(p[0] || 1970, (p[1] || 1) - 1, p[2] || 1);
}
