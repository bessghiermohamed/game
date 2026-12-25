/* Application controller: owns save data, screen routing, battle instance,
   overlays, pointer/keyboard input, fixed-step loop with render interpolation. */
import { W, WHEEL_PRIZES, WORLD_W, ERAS } from './core/data.js';
import { clamp, lerp, easeOutCubic } from './core/math.js';
import {
  loadSave, saveGame, bumpDaily, defaultSave
} from './core/save.js';
import { BattleSim } from './battle/sim.js';
import { renderBattle } from './battle/render.js';
import { battleLayout } from './battle/hud.js';
import { UIContext } from './engine/ui.js';
import { createViewport } from './engine/viewport.js';
import { getPaper } from './render/background.js';
import {
  SFX, configureAudio, unlockAudio, suspendAudio, syncMusic
} from './engine/audio.js';
import { renderShop, renderDaily } from './screens/shop.js';
import { renderMobs } from './screens/mobs.js';
import { renderCards } from './screens/cards.js';
import { renderLevels } from './screens/levels.js';
import { renderSettings } from './screens/settings.js';
import { renderResultOverlay, renderModalOverlay, renderToast } from './screens/overlays.js';
import { createActions } from './screens/actions.js';
import { SCROLL_SCREENS } from './screens/common.js';
import { setTheme } from './core/theme.js';

const STEP = 1 / 60;

function safeLocalStorage() {
  try { return globalThis.localStorage || null; } catch (e) { return null; }
}

export class App {
  constructor(canvas, stage, opts = {}) {
    this.canvas = canvas;
    this.storage = opts.storage || safeLocalStorage();
    this.save = loadSave(this.storage || undefined);
    setTheme(this.save.settings.theme);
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
