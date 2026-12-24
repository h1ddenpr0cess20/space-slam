export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** How far to go toward something this frame, so that it is `rate` a second whatever the frame rate. */
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt);
export const pick = (list, random = Math.random) => list[Math.floor(random() * list.length) % list.length];
export const spread = (a, b, random = Math.random) => a + (b - a) * random();

/** A repeatable random number source (mulberry32). */
export function seeded(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
