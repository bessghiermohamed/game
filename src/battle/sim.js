/* Deterministic real-time lane battle simulation.
   Pure ES module: zero DOM/canvas access, save object is never mutated.
   Side effects (sound, toast, daily counters, stats, rewards) go through injected hooks. */
import { W, WORLD_W, LEFT_BASE_X, RIGHT_BASE_X, UNIT_BY_ID, ENEMY_BY_NAME, WAVE_POOLS } from '../core/data.js';
import { clamp, lerp, damp, compact } from '../core/math.js';
import { computeCardBonuses, difficultyMult, eraForStage } from '../core/save.js';
import { makeUnit, damageUnit, damageBase, chargeEnergy, addFloater, addParticles, addRing } from './combat.js';
import { updateArmies, spawnEnemy } from './ai.js';
import { castPower } from './powers.js';

const NOOP = () => {};

export class BattleSim {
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

export function createBattle(opts) {
  return new BattleSim(opts);
}
