/* Immediate-mode UI interaction context with pooled hit regions, explicit layers,
   clip rectangles (scrolled-off buttons never receive taps) and zero per-frame closures. */

/* Input isolation planes (NOT z-index):
   - 'screen' and 'chrome' belong to the SAME base interactive plane (page content + header/nav chrome).
   - 'overlay' (superpower wheel) and 'modal' (result/dialogs) isolate input to themselves.
   Within an active plane, hit testing scans in reverse draw order so later-drawn UI wins overlaps. */
const LAYER_PLANE = Object.freeze({ screen: 0, chrome: 0, overlay: 1, modal: 2 });
const NO_CLIP = [-1e9, -1e9, 1e9, 1e9];

export class UIContext {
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
    // Circular regions carry no rectangle (w=h=0), so they are only rejected by
    // the clip when their own centre lies outside the clipped band.
    if (circle) {
      const c = circle;
      if (top && (c.cx < top.x0 || c.cx > top.x1 || c.cy < top.y0 || c.cy > top.y1)) return null;
    } else if (top && (x + w <= top.x0 || x >= top.x1 || y + h <= top.y0 || y >= top.y1)) {
      return null;
    } else if (top && (x < top.x0 || x + w > top.x1 || y < top.y0 || y + h > top.y1)) {
      // Region straddles the clip boundary: it would be drawn partially under a
      // chrome bar (nav / header) where a real tap must not reach it.
      return null;
    }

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
        const tau = Math.PI * 2;
        const span = (((c.a1 - c.a0) % tau) + tau) % tau;
        const am = c.a0 + span * 0.5;
        // Aim at the middle of the annulus (between the inner hub and the rim)
        // so the returned point is unmistakably inside the sector wedge.
        const rr = c.r0 ? (c.r0 + c.r) * 0.5 : c.r * 0.6;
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
