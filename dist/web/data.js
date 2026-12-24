/* Evolve or Die: Warrior Battle - faithful HTML5 Canvas recreation
   Data, progression definitions and persistent save system */
var G = {};

(function () {
  'use strict';

  const W = 360;
  const H = 640;
  const SAVE_KEY = 'evolve_or_die_save_v1';

  const COLORS = {
    teal: '#0F7E80',
    tealDark: '#0B6B6D',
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
  };

  const ERAS = [
    { id: 0, name: 'Stone age', fromStage: 1, bg: 'volcano', enemyColor: '#43B03C', title: 'Stone age' },
    { id: 1, name: 'Wild tribe', fromStage: 7, bg: 'jungle', enemyColor: '#8F44C8', title: 'Wild tribe' },
    { id: 2, name: 'Castle era', fromStage: 13, bg: 'castle', enemyColor: '#47A94A', title: 'Castle era' },
    { id: 3, name: 'Technological era', fromStage: 19, bg: 'city', enemyColor: '#5C8CD8', title: 'Humans' },
    { id: 4, name: 'AI era', fromStage: 25, bg: 'ai', enemyColor: '#2E5BDF', title: 'Humans' }
  ];

  // Unit / Mob definitions. cost = meat cost in battle, unlock = coin cost in Mobs
  const UNITS = [
    { id: 'janitor', name: 'Janitor', era: 0, cost: 3, unlock: 0, hp: 46, dmg: 8, range: 36, speed: 36, cd: 0.9, weapon: 'broom', size: 1, desc: 'Cheeky frontliner with a heavy broom' },
    { id: 'scrapper', name: 'Scrapper', era: 0, cost: 5, unlock: 0, hp: 70, dmg: 14, range: 38, speed: 31, cd: 1.0, weapon: 'club', size: 1.05, desc: 'Smashes enemies with a scrap club' },
    { id: 'caveman', name: 'Caveman', era: 0, cost: 7, unlock: 450, hp: 120, dmg: 21, range: 40, speed: 27, cd: 1.15, weapon: 'bone', size: 1.1, desc: 'Tough prehistoric bruiser' },
    { id: 'archer', name: 'Archer', era: 1, cost: 6, unlock: 850, hp: 48, dmg: 13, range: 165, speed: 29, cd: 1.05, weapon: 'bow', size: 0.98, desc: 'Fires arrows from behind the line' },
    { id: 'shield', name: 'Shield Knight', era: 2, cost: 9, unlock: 1800, hp: 220, dmg: 18, range: 42, speed: 24, cd: 1.0, weapon: 'sword', size: 1.15, desc: 'Armored wall with sword and shield' },
    { id: 'shaman', name: 'Shaman', era: 1, cost: 8, unlock: 3000, hp: 62, dmg: 7, heal: 20, healRange: 135, range: 120, speed: 27, cd: 1.25, weapon: 'staff', size: 1, desc: 'Heals nearby wounded warriors' },
    { id: 'viking', name: 'Viking', era: 2, cost: 11, unlock: 4800, hp: 185, dmg: 30, splash: 34, range: 44, speed: 28, cd: 1.2, weapon: 'axe', size: 1.18, desc: 'Wide sweeping axe splash damage' },
    { id: 'gunner', name: 'Gunner', era: 3, cost: 10, unlock: 7800, hp: 76, dmg: 24, range: 185, speed: 30, cd: 0.72, weapon: 'rifle', size: 1, desc: 'Rapid modern rifle fire' },
    { id: 'cart', name: 'War Cart', era: 3, cost: 14, unlock: 13000, hp: 270, dmg: 48, splash: 48, range: 140, speed: 19, cd: 1.9, weapon: 'cart', size: 1.28, desc: 'Rolling cannon, heavy splash' },
    { id: 'drone', name: 'Drone', era: 4, cost: 12, unlock: 21000, hp: 88, dmg: 32, range: 195, speed: 50, cd: 0.85, weapon: 'drone', size: 0.95, flying: true, desc: 'Flying laser scout' },
    { id: 'titan', name: 'Titan', era: 4, cost: 20, unlock: 34000, hp: 560, dmg: 82, splash: 55, range: 58, speed: 17, cd: 1.5, weapon: 'titan', size: 1.75, desc: 'Giant unstoppable war machine' },
    { id: 'aibot', name: 'AI Warrior', era: 4, cost: 17, unlock: 52000, hp: 310, dmg: 58, range: 170, speed: 35, cd: 0.9, weapon: 'laser', size: 1.12, desc: 'Precision laser soldier' }
  ];
  const UNIT_BY_ID = {};
  UNITS.forEach(u => { UNIT_BY_ID[u.id] = u; });

  const CARD_DEFS = [
    { id: 'health', name: 'HEALTH', format: v => 'Allied Health +' + v + '%', perLevel: 3, stat: 'healthMul', color: '#3A72E8', icon: 'hand' },
    { id: 'damage', name: 'DAMAGE', format: v => 'Allied Damage +' + v + '%', perLevel: 4, stat: 'damageMul', color: '#E94532', icon: 'sword' },
    { id: 'speed', name: 'ATTACK SPEED', format: v => 'Attack Speed +' + v + '%', perLevel: 3, stat: 'speedMul', color: '#F6BE2C', icon: 'clock' },
    { id: 'meat', name: 'MEAT', format: v => 'Meat Regen +' + v + '%', perLevel: 5, stat: 'meatMul', color: '#E94532', icon: 'meat' },
    { id: 'coins', name: 'COINS', format: v => 'Coins Collected +' + v + '%', perLevel: 6, stat: 'coinMul', color: '#F6BE2C', icon: 'coin' },
    { id: 'crit', name: 'CRIT', format: v => 'Critical Chance +' + v + '%', perLevel: 3, stat: 'crit', color: '#A83CE8', icon: 'star' },
    { id: 'armor', name: 'ARMOR', format: v => 'Damage Reduction +' + v + '%', perLevel: 2, stat: 'armor', color: '#42B23B', icon: 'cross' },
    { id: 'power', name: 'SUPER POWER', format: v => 'Super Charge +' + v + '%', perLevel: 6, stat: 'superMul', color: '#2E5BDF', icon: 'burst' }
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

  const CARD_BY_ID = {};
  CARD_DEFS.forEach(c => { CARD_BY_ID[c.id] = c; });
  const POWER_BY_ID = {};
  POWERS.forEach(p => { POWER_BY_ID[p.id] = p; });

  // Definition tables are shared balance data: freeze them so no game code
  // can accidentally mutate them at runtime.
  [ERAS, UNITS, CARD_DEFS, BASE_UPGRADES, POWERS, DAILY_DEFS, WHEEL_PRIZES].forEach(list => {
    list.forEach(item => Object.freeze(item));
    Object.freeze(list);
  });
  Object.freeze(COLORS);

  function todayKey() {
    const d = new Date();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function defaultSave() {
    return {
      ver: 2,
      coins: 150,
      gems: 30,
      meat: 4,
      stage: 1,
      era: 0,
      evolution: 0,
      difficulty: 1,
      base: {},
      // Starter trio must be owned: load() filters the deck to owned mobs,
      // so a deck entry that is not owned would leave the 3rd card empty.
      mobs: ['janitor', 'scrapper', 'caveman'],
      deck: ['janitor', 'scrapper', 'caveman'],
      cards: {
        health: { owned: true, level: 1, equipped: true },
        damage: { owned: true, level: 1, equipped: true }
      },
      slots: ['health', 'damage', null, null],
      slotUnlocks: 2, // slot 3 & 4 unlocked by gems
      powersUsed: 0,
      stats: { coinsCollected: 0, wins: 0, kills: 0, battles: 0, bestStage: 1 },
      dailyDate: todayKey(),
      daily: { win: 0, spawn: 0, kill: 0, power: 0, coins: 0 },
      dailyClaimed: {},
      wheelDay: '',
      dailyGiftDay: '',
      dailyGiftStreak: 0,
      settings: { sfx: true, music: false, shake: true, tutorial: true },
      lastTab: 'battle'
    };
  }

  function load() {
    let s = defaultSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        s = Object.assign(s, parsed);
        s.base = Object.assign({}, parsed.base || {});
        s.cards = Object.assign({}, parsed.cards || {});
        s.stats = Object.assign(s.stats, parsed.stats || {});
        s.settings = Object.assign(s.settings, parsed.settings || {});
        s.daily = Object.assign(s.daily, parsed.daily || {});
        s.dailyClaimed = Object.assign({}, parsed.dailyClaimed || {});
        s.mobs = Array.isArray(parsed.mobs) ? parsed.mobs : s.mobs;
        s.deck = Array.isArray(parsed.deck) ? parsed.deck : s.deck;
        s.slots = Array.isArray(parsed.slots) && parsed.slots.length === 4 ? parsed.slots : s.slots;
        s.slotUnlocks = Math.max(2, Math.min(4, s.slotUnlocks || 2));
      }
    } catch (e) { /* corrupt save -> defaults */ }
    if (s.dailyDate !== todayKey()) {
      s.dailyDate = todayKey();
      s.daily = { win: 0, spawn: 0, kill: 0, power: 0, coins: 0 };
      s.dailyClaimed = {};
    }
    // Normalise / sanitise loaded values (protects against corrupted or older saves)
    const num = (v, lo, hi, def) => {
      const n = Number(v);
      return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : def;
    };
    s.coins = num(s.coins, 0, 1e12, 150);
    s.gems = num(s.gems, 0, 1e9, 30);
    s.stage = Math.floor(num(s.stage, 1, 999, 1));
    s.era = Math.floor(num(s.era, 0, 4, 0));
    s.evolution = Math.floor(num(s.evolution, 0, 50, 0));
    s.slotUnlocks = Math.floor(num(s.slotUnlocks, 2, 4, 2));
    s.settings.sfx = s.settings.sfx !== false;
    s.settings.music = !!s.settings.music;
    s.settings.shake = s.settings.shake !== false;
    s.settings.tutorial = s.settings.tutorial !== false;
    // --- Deep sanitisation of nested collections --------------------------
    // A hand-edited / corrupted / future save must never yield NaN stats,
    // infinite bonuses, duplicate slots or a crash. Clamp everything.
    if (!s.base || typeof s.base !== 'object') s.base = {};
    BASE_UPGRADES.forEach(u => { s.base[u.id] = Math.floor(num(s.base[u.id], 0, u.max, 0)); });
    if (!s.stats || typeof s.stats !== 'object') s.stats = {};
    s.stats.coinsCollected = Math.floor(num(s.stats.coinsCollected, 0, 1e12, 0));
    s.stats.wins = Math.floor(num(s.stats.wins, 0, 1e9, 0));
    s.stats.kills = Math.floor(num(s.stats.kills, 0, 1e9, 0));
    s.stats.battles = Math.floor(num(s.stats.battles, 0, 1e9, 0));
    s.stats.bestStage = Math.floor(num(s.stats.bestStage, 1, 999, 1));
    s.powersUsed = Math.floor(num(s.powersUsed, 0, 1e9, 0));
    s.meat = num(s.meat, 0, 999, 4); // legacy field, kept clamped for compat
    s.dailyGiftStreak = Math.floor(num(s.dailyGiftStreak, 0, 9999, 0));
    if (typeof s.dailyGiftDay !== 'string') s.dailyGiftDay = '';
    if (typeof s.wheelDay !== 'string') s.wheelDay = '';
    // Cards: rebuild from known defs only, levels clamped to 1..20.
    const rawCards = (s.cards && typeof s.cards === 'object') ? s.cards : {};
    s.cards = {};
    CARD_DEFS.forEach(c => {
      const ci = rawCards[c.id];
      if (ci && typeof ci === 'object' && (ci.owned || ci.level != null)) {
        s.cards[c.id] = { owned: !!ci.owned, level: Math.floor(num(ci.level, 1, 20, 1)), equipped: !!ci.equipped };
      }
    });
    if (!s.cards.health) s.cards.health = { owned: true, level: 1, equipped: true };
    if (!s.cards.damage) s.cards.damage = { owned: true, level: 1, equipped: true };
    // Daily progress / claimed: known ids only.
    if (!s.daily || typeof s.daily !== 'object') s.daily = {};
    const rawClaimed = (s.dailyClaimed && typeof s.dailyClaimed === 'object') ? s.dailyClaimed : {};
    s.dailyClaimed = {};
    DAILY_DEFS.forEach(d => {
      s.daily[d.id] = Math.floor(num(s.daily[d.id], 0, 1e9, 0));
      if (rawClaimed[d.id]) s.dailyClaimed[d.id] = true;
    });
    // Slots: known, owned, unique, inside the unlocked range; padded to 4.
    const rawSlots = Array.isArray(s.slots) ? s.slots : [];
    const seenSlots = {};
    s.slots = [null, null, null, null];
    for (let i = 0; i < 4; i++) {
      const cid = rawSlots[i];
      if (i < s.slotUnlocks && cid && CARD_BY_ID[cid] && s.cards[cid] && s.cards[cid].owned && !seenSlots[cid]) {
        s.slots[i] = cid;
        seenSlots[cid] = true;
      }
    }
    // Mobs/deck: known ids only, de-duplicated, deck filled to 3 when possible.
    s.mobs = [...new Set((Array.isArray(s.mobs) ? s.mobs : []).filter(id => UNIT_BY_ID[id]))];
    if (!s.mobs.length) s.mobs = ['janitor', 'scrapper', 'caveman'];
    s.deck = [...new Set((Array.isArray(s.deck) ? s.deck : []).filter(id => s.mobs.indexOf(id) >= 0))].slice(0, 3);
    for (const id of s.mobs) {
      if (s.deck.length >= 3) break;
      if (s.deck.indexOf(id) < 0) s.deck.push(id);
    }
    s.ver = 2;
    return s;
  }

  function save(s) {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); } catch (e) {}
  }

  function fmt(n) {
    n = Math.floor(n || 0);
    if (n >= 1000000) return (n / 1000000).toFixed(2).replace(/\.00$/, '') + 'M';
    if (n >= 100000) return Math.floor(n / 1000) + 'K';
    if (n >= 10000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
    return String(n);
  }

  function baseCost(def, level) {
    return Math.round(def.base * Math.pow(def.scale, level));
  }

  function upgradeCost(key, save) {
    const def = BASE_UPGRADES.find(u => u.id === key);
    if (!def) return 1e9;
    const s = save || (typeof G !== 'undefined' ? G.save : null);
    const lvl = s && s.base ? (s.base[key] || 0) : 0;
    return baseCost(def, lvl);
  }

  function eraForStage(stage) {
    let e = ERAS[0];
    for (const er of ERAS) if (stage >= er.fromStage) e = er;
    return e;
  }

  function evolutionOf(save) {
    const s = save || (typeof G !== 'undefined' ? G.save : null);
    return s ? (Number(s.evolution) || 0) : 0;
  }

  function difficultyMult(save) {
    return Math.round(Math.pow(1.73, evolutionOf(save)) * 100) / 100;
  }

  function evolveCost(save) {
    return Math.round(1400 * Math.pow(1.73, evolutionOf(save)));
  }

  function cardBonuses(save) {
    const b = { healthMul: 1, damageMul: 1, speedMul: 1, meatMul: 1, coinMul: 1, crit: 0, armor: 0, superMul: 1 };
    const s = save || (typeof G !== 'undefined' ? G.save : null);
    if (!s || !s.slots || !s.cards) return b;
    for (let i = 0; i < 4; i++) {
      const cid = s.slots[i];
      if (!cid) continue;
      const def = CARD_BY_ID[cid]; // O(1) instead of an array scan per call
      const inst = s.cards[cid];
      if (!def || !inst || !inst.owned) continue;
      // Every card stat has the same shape: "+val%" (crit/armor are additive
      // fractions, the rest add to a 1.0 multiplier).
      b[def.stat] += (inst.level * def.perLevel) / 100;
    }
    return b;
  }

  window.EOD = {
    W, H, SAVE_KEY, COLORS, ERAS, UNITS, UNIT_BY_ID, CARD_DEFS, CARD_BY_ID,
    BASE_UPGRADES, POWERS, POWER_BY_ID, DAILY_DEFS, WHEEL_PRIZES,
    todayKey, defaultSave, load, save, fmt, baseCost, upgradeCost,
    eraForStage, difficultyMult, evolveCost, cardBonuses
  };
})();
