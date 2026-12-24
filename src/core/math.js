/* Pure math helpers shared by simulation and rendering. Zero DOM dependencies. */

export function clamp(v, lo, hi) {
  return v < lo ? lo : (v > hi ? hi : v);
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

/* Frame-rate independent exponential smoothing. Higher `rate` converges faster. */
export function damp(current, target, rate, dt) {
  return current + (target - current) * (1 - Math.exp(-rate * dt));
}

export function easeOutCubic(t) {
  t = clamp(t, 0, 1);
  return 1 - Math.pow(1 - t, 3);
}

export function easeInCubic(t) {
  t = clamp(t, 0, 1);
  return t * t * t;
}

export function smoothstep(t) {
  t = clamp(t, 0, 1);
  return t * t * (3 - 2 * t);
}

/* Remove items failing `keep` in place (no new array allocation per tick). */
export function compact(list, keep) {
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
export function solveIK(ax, ay, bx, by, l1, l2, bend = 1) {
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
