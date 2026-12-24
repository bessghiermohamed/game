/* Balance tables, constants and lookup maps. All tables are deeply frozen.
   Pure data module — safe to import in Node or browser. */

export const W = 360;
export const MIN_H = 600;
export const MAX_H = 820;
export const HEADER_H = 44;
export const DOCK_H = 128;

export const WORLD_W = 1280;
export const LEFT_BASE_X = 80;
export const RIGHT_BASE_X = WORLD_W - 80;

export const SAVE_KEY = 'evolve_or_die_save_v1';
export const CARD_MAX = 20;
export const STARTER_MOBS = Object.freeze(['janitor', 'scrapper', 'caveman']);

export const COLORS = Object.freeze({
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

export const ERAS = [
  { id: 0, name: 'Stone age', fromStage: 1, bg: 'volcano', enemyColor: '#43B03C', title: 'Stone age' },
  { id: 1, name: 'Wild tribe', fromStage: 7, bg: 'jungle', enemyColor: '#8F44C8', title: 'Wild tribe' },
  { id: 2, name: 'Castle era', fromStage: 13, bg: 'castle', enemyColor: '#47A94A', title: 'Castle era' },
  { id: 3, name: 'Technological era', fromStage: 19, bg: 'city', enemyColor: '#5C8CD8', title: 'Humans' },
  { id: 4, name: 'AI era', fromStage: 25, bg: 'ai', enemyColor: '#2E5BDF', title: 'Humans' }
];

/* Player warriors. cost = meat cost in battle, unlock = coin cost in Mobs.
   Speeds are in world pixels/second (world lane is 1280px wide). */
export const UNITS = [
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
export const ENEMY_TYPES = [
  { name: 'Grunt', hp: 34, dmg: 7, range: 34, speed: 50, cd: 1.05, weapon: 'club', size: 1, reward: 7 },
  { name: 'Spearman', hp: 42, dmg: 10, range: 68, speed: 46, cd: 1.15, weapon: 'bow', size: 1, reward: 10 },
  { name: 'Brute', hp: 105, dmg: 18, range: 38, speed: 38, cd: 1.25, weapon: 'axe', size: 1.2, reward: 18 },
  { name: 'Ranger', hp: 48, dmg: 14, range: 165, speed: 46, cd: 1.2, weapon: 'bow', size: 1, reward: 14 },
  { name: 'Soldier', hp: 80, dmg: 20, range: 175, speed: 48, cd: 0.9, weapon: 'rifle', size: 1.02, reward: 22 },
  { name: 'Mech', hp: 210, dmg: 34, range: 145, speed: 36, cd: 1.35, weapon: 'laser', size: 1.28, reward: 42 },
  { name: 'Boss', hp: 800, dmg: 46, range: 50, speed: 30, cd: 1.4, weapon: 'titan', size: 1.85, boss: true, reward: 220 }
];

/* Wave composition pools per era. */
export const WAVE_POOLS = [
  ['Grunt', 'Grunt', 'Spearman', 'Brute'],
  ['Grunt', 'Spearman', 'Brute', 'Ranger', 'Brute'],
  ['Spearman', 'Brute', 'Ranger', 'Brute', 'Mech'],
  ['Soldier', 'Soldier', 'Ranger', 'Mech', 'Brute'],
  ['Mech', 'Soldier', 'Mech', 'Ranger', 'Mech']
];

export const CARD_DEFS = [
  { id: 'health', name: 'HEALTH', format: v => 'Allied Health +' + v + '%', short: v => '+' + v + '% HP', perLevel: 3, stat: 'healthMul', color: '#3A72E8', icon: 'hand' },
  { id: 'damage', name: 'DAMAGE', format: v => 'Allied Damage +' + v + '%', short: v => '+' + v + '% DMG', perLevel: 4, stat: 'damageMul', color: '#E94532', icon: 'sword' },
  { id: 'speed', name: 'ATTACK SPEED', format: v => 'Attack Speed +' + v + '%', short: v => '+' + v + '% SPD', perLevel: 3, stat: 'speedMul', color: '#F6BE2C', icon: 'clock' },
  { id: 'meat', name: 'MEAT', format: v => 'Meat Regen +' + v + '%', short: v => '+' + v + '% MEAT', perLevel: 5, stat: 'meatMul', color: '#E94532', icon: 'meat' },
  { id: 'coins', name: 'COINS', format: v => 'Coins Collected +' + v + '%', short: v => '+' + v + '% COIN', perLevel: 6, stat: 'coinMul', color: '#F6BE2C', icon: 'coin' },
  { id: 'crit', name: 'CRIT', format: v => 'Critical Chance +' + v + '%', short: v => '+' + v + '% CRIT', perLevel: 3, stat: 'crit', color: '#A83CE8', icon: 'star' },
  { id: 'armor', name: 'ARMOR', format: v => 'Damage Reduction +' + v + '%', short: v => '+' + v + '% ARM', perLevel: 2, stat: 'armor', color: '#42B23B', icon: 'cross' },
  { id: 'power', name: 'SUPER POWER', format: v => 'Super Charge +' + v + '%', short: v => '+' + v + '% SUP', perLevel: 6, stat: 'superMul', color: '#2E5BDF', icon: 'burst' }
];

export const BASE_UPGRADES = [
  { id: 'spawnLvl', name: 'Spawn units lvl', desc: 'Unit Health & Damage +12% / lvl', base: 120, scale: 1.36, max: 30, icon: 'up' },
  { id: 'meatCap', name: 'Meat capacity', desc: 'Max Meat +2 / lvl', base: 160, scale: 1.38, max: 20, icon: 'meat' },
  { id: 'meatRegen', name: 'Meat generation', desc: 'Meat Regen +8% / lvl', base: 180, scale: 1.38, max: 20, icon: 'clock' },
  { id: 'coinBoost', name: 'Coin multiplier', desc: 'Battle Coins +10% / lvl', base: 220, scale: 1.42, max: 20, icon: 'coin' },
  { id: 'baseHp', name: 'Base health', desc: 'Your Base HP +15% / lvl', base: 240, scale: 1.4, max: 25, icon: 'base' },
  { id: 'armyCap', name: 'Army limit', desc: 'Max alive units +3 / lvl', base: 260, scale: 1.44, max: 18, icon: 'army' },
  { id: 'superCharge', name: 'Super ability', desc: 'Super Charge +8% / lvl', base: 300, scale: 1.45, max: 20, icon: 'burst' }
];

export const POWERS = [
  { id: 'meteor', name: 'METEOR', desc: 'Rain fire on the enemy army', unlockStage: 1, icon: 'meteor', color: '#E94532' },
  { id: 'rage', name: 'RAGE', desc: 'Allies +55% damage for 8s', unlockStage: 1, icon: 'rage', color: '#E94532' },
  { id: 'heal', name: 'HEAL', desc: 'Restore ally & base health', unlockStage: 1, icon: 'heal', color: '#42B23B' },
  { id: 'clone', name: 'CLONE', desc: 'Clone your strongest warrior', unlockStage: 1, icon: 'dna', color: '#2E5BDF' },
  { id: 'freeze', name: 'FREEZE', desc: 'Freeze all enemies for 4s', unlockStage: 4, icon: 'freeze', color: '#4CA9E8' },
  { id: 'bolt', name: 'LIGHTNING', desc: 'Chain lightning across foes', unlockStage: 8, icon: 'bolt', color: '#A83CE8' },
  { id: 'barrage', name: 'SHOCKWAVE', desc: 'Knock back and crush enemies', unlockStage: 12, icon: 'wave', color: '#F6BE2C' },
  { id: 'airstrike', name: 'AIRSTRIKE', desc: 'Bombard the enemy lines', unlockStage: 16, icon: 'plane', color: '#2E5BDF' }
];

export const DAILY_DEFS = [
  { id: 'win', name: 'Win 1 battle', goal: 1, reward: { coins: 250, gems: 5 } },
  { id: 'spawn', name: 'Spawn 15 units', goal: 15, reward: { coins: 300, gems: 5 } },
  { id: 'kill', name: 'Defeat 40 enemies', goal: 40, reward: { coins: 400, gems: 8 } },
  { id: 'power', name: 'Use 2 superpowers', goal: 2, reward: { coins: 350, gems: 8 } },
  { id: 'coins', name: 'Collect 1000 coins', goal: 1000, reward: { coins: 500, gems: 10 } }
];

export const WHEEL_PRIZES = [
  { label: '250 Coins', coins: 250 },
  { label: '10 Gems', gems: 10 },
  { label: '500 Coins', coins: 500 },
  { label: '5 Gems', gems: 5 },
  { label: 'Card Upgrade', card: 1 },
  { label: '1000 Coins', coins: 1000 },
  { label: '25 Gems', gems: 25 },
  { label: '400 Coins', coins: 400 }
];

export const BASE_KEYS = BASE_UPGRADES.map(u => u.id);
export const SLOT_UNLOCK_COSTS = [0, 0, 500, 1000];

function indexBy(list, key) {
  const map = Object.create(null);
  for (const item of list) map[item[key]] = item;
  return map;
}

export const UNIT_BY_ID = indexBy(UNITS, 'id');
export const ENEMY_BY_NAME = indexBy(ENEMY_TYPES, 'name');
export const CARD_BY_ID = indexBy(CARD_DEFS, 'id');
export const BASE_UPGRADE_BY_ID = indexBy(BASE_UPGRADES, 'id');
export const POWER_BY_ID = indexBy(POWERS, 'id');

[ERAS, UNITS, ENEMY_TYPES, CARD_DEFS, BASE_UPGRADES, POWERS, DAILY_DEFS, WHEEL_PRIZES, WAVE_POOLS, BASE_KEYS, SLOT_UNLOCK_COSTS].forEach(list => {
  list.forEach(item => {
    if (item && typeof item === 'object') {
      if (item.reward) Object.freeze(item.reward);
      Object.freeze(item);
    }
  });
  Object.freeze(list);
});
