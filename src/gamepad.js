/** A controller: the standard layout, by its Xbox names. (`names` has what is written on the one in hand.) */
export const PAD = Object.freeze({ a: 0, b: 1, x: 2, y: 3, lb: 4, rb: 5, lt: 6, rt: 7, view: 8, menu: 9, up: 12, down: 13, left: 14, right: 15 });
const DEAD = 0.18, XBOX = { a: 'A', b: 'B', x: 'X', y: 'Y', lb: 'LB', rb: 'RB', rt: 'RT', view: 'View', menu: 'Menu' }, SONY = { a: 'Cross', b: 'Circle', x: 'Square', y: 'Triangle', lb: 'L1', rb: 'R1', rt: 'R2', view: 'Create', menu: 'Options' };

/** A stick with a round dead zone, eased from its edge, and finer near the middle. */
export function stickVector(x = 0, y = 0) {
  x = Number.isFinite(x) ? x : 0; y = Number.isFinite(y) ? y : 0;
  const l = Math.hypot(x, y);
  if (l <= DEAD) return [0, 0];
  const k = ((Math.min(1, l) - DEAD) / (1 - DEAD)) ** 1.4;
  return [x / l * k, y / l * k];
}

export function createGamepad(read = () => globalThis.navigator?.getGamepads?.()) {
  let held = null, blocked = 0, was = 0;
  const live = (p) => p.buttons.some((b) => b.pressed) || Math.hypot(p.axes[0] ?? 0, p.axes[1] ?? 0) > 0.5;
  const pick = () => {
    let all;
    try { all = Array.from(read() ?? []).filter((p) => p?.connected); } catch { return null; }
    // One in the standard layout before one that is not, and one that is being used before one that lies there.
    return all.find((p) => live(p) && p.mapping === 'standard') ?? all.find((p) => p.index === held?.index && p.id === held?.id) ?? all.find((p) => p.mapping === 'standard') ?? all[0] ?? null;
  };
  const me = {
    get connected() { return Boolean(held); },
    get names() { return /054c|playstation|dualshock|dualsense/i.test(held?.id ?? '') ? SONY : XBOX; },
    /** What it is doing: null without one. `pressed(i)` is true once a press; what was down while `on` was false has to be let go first. */
    poll(on = true) {
      const p = pick();
      if (!p) { held = null; blocked = was = 0; return null; }
      if (p.index !== held?.index || p.id !== held?.id) { blocked = ~0; was = 0; }
      held = { index: p.index, id: p.id };
      let mask = 0;
      for (let i = 0; i <= PAD.right; i++) { const b = p.buttons[i]; if (b?.pressed || b?.value > 0.5) mask |= 1 << i; }
      blocked = on ? blocked & mask : mask;
      const edges = mask & ~was & ~blocked;
      was = mask;
      if (!on) return null;
      const down = (i) => Boolean(mask & (1 << i));
      let [x, y] = stickVector(p.axes[0], p.axes[1]);
      const [x2, y2] = stickVector(p.axes[2], p.axes[3]);
      const aim = p.mapping === 'standard' ? { x: x2, y: y2 } : { x: 0, y: 0 };
      const dx = down(PAD.right) - down(PAD.left), dy = down(PAD.down) - down(PAD.up);
      if (dx || dy) { x = dx; y = dy; }
      return { x, y, aim, fast: down(PAD.lb), any: edges !== 0, active: edges !== 0 || Math.hypot(x, y) + Math.hypot(aim.x, aim.y) > 0.05, pressed: (...i) => i.some((n) => Boolean(edges & (1 << n))) };
    },
    /** Shakes it, `strong` and `weak` 0 to 1, for `ms`. */
    rumble(strong, weak, ms) {
      if (!held) return;
      try { const a = navigator.getGamepads()[held.index]?.vibrationActuator; a?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, weak) })?.catch?.(() => {}); } catch { /* It has no motors. */ }
    },
  };
  return me;
}
