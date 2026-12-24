/* DPR-aware responsive canvas sizing: logical width is fixed (360), logical height
   adapts to the device's aspect ratio (clamped) so modern tall Android phones fill
   the entire display without letterbox bands. */
import { W, MIN_H, MAX_H } from '../core/data.js';
import { clamp } from '../core/math.js';
import { setRenderScale } from '../render/background.js';

export function createViewport(canvas, stage) {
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
