/** The mouse, a finger, the keys or a gamepad: where he aims, when he swings, what is flown or turned, and which way the ball is leaned on. */
import { PAD, createGamepad } from './gamepad.js';
import { clamp } from './util.js';

export function createInput(host) {
  const at = { x: 0, y: 0 }, pulled = { x: 0, y: 0 }, keys = new Set();
  let kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', aimed = false, down = false, from = { x: 0, y: 0 }, strayed = 0, lean = { x: 0, y: 0 }, right = { x: 0, y: 0 }, fast = false, moved = false, again = 0, way = '', sense = 1, invert = false, shaken = 0, jolted = 0;
  const pad = createGamepad();
  const on = { press: () => {}, tap: () => {}, pause: () => {}, mode: () => {}, bat: () => {}, locker: () => {}, /** Whether a menu is up, which then has the keys and the pad. */ inMenu: () => false, move: () => {}, choose: () => {}, back: () => {}, turn: () => {}, start: () => {}, device: () => {} };
  const use = (now) => { if (kind !== now) { kind = now; on.device(now); } };
  const place = (e) => { const r = host.getBoundingClientRect(); at.x = e.clientX - r.left; at.y = e.clientY - r.top; };
  host.addEventListener('pointermove', (e) => {
    const { x, y } = at;
    place(e);
    if (kind === 'pad' && !e.movementX && !e.movementY) return;
    use(e.pointerType === 'touch' ? 'touch' : 'mouse');
    aimed = moved = true;
    if (down) { pulled.x += at.x - x; pulled.y += at.y - y; strayed = Math.max(strayed, Math.hypot(at.x - from.x, at.y - from.y)); }
  });
  host.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, .card, .menu, .title:not(.off)')) return;
    place(e);
    use(e.pointerType === 'touch' ? 'touch' : 'mouse');
    aimed = down = moved = true; strayed = 0; from = { ...at };
    host.setPointerCapture?.(e.pointerId);
    on.press('pointer');
  });
  host.addEventListener('pointerup', () => { if (down && strayed < 12) on.tap(); down = false; });
  host.addEventListener('pointercancel', () => { down = false; });
  host.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (kind === 'pad') use('mouse');
    if (e.code === 'Escape' || (e.code === 'KeyP' && !e.repeat)) { if (!on.back()) on.pause(); return; }
    if (e.code === 'KeyL' && !e.repeat) { on.locker(); return; }
    if (on.inMenu()) {
      const to = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.code];
      if (to && !(to[0] && e.target.type === 'range')) { e.preventDefault(); on.move(...to); }
      return;
    }
    if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return;
    if (e.code === 'KeyM' && !e.repeat) { on.mode(); return; }
    if (e.code === 'KeyB' && !e.repeat) { on.bat(); return; }
    if (['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) { on.press('key'); on.tap(); }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); down = false; });
  const held = (...names) => (names.some((n) => keys.has(n)) ? 1 : 0);
  const arrows = () => ({ x: held('ArrowRight') - held('ArrowLeft'), y: held('ArrowUp') - held('ArrowDown') }), wasd = () => ({ x: held('KeyD') - held('KeyA'), y: held('KeyW') - held('KeyS') });
  const either = (p, q) => (p.x || p.y ? p : q);
  /** The arrows, WASD or the left stick, -1 to 1 each way. */
  const stick = () => either(either(arrows(), wasd()), { x: lean.x, y: -lean.y });
  return {
    on, pad, touch: () => kind === 'touch', device: () => kind,
    set(options) { sense = options.sense; invert = options.invert; },
    /** What the satellite is flown by, or he is turned by: the stick, at the speed that was asked for. */
    stick(flying, aiming) { const { x, y } = aiming ? either(wasd(), { x: lean.x, y: -lean.y }) : stick(); return { x: x * sense, y: y * sense * (flying && invert ? -1 : 1) }; },
    /** Where the mouse or the finger is, if it has moved since last asked; null if not. */
    pointed() { if (!moved || !aimed) return null; moved = false; return at; },
    /** How the bat's ring is pushed about, -1 to 1 each way: by the right stick and, `all` else being free, by the left and WASD; and by the arrows, unless they are `flying`. */
    nudge(all, flying) { const v = either({ x: right.x, y: -right.y }, all ? stick() : flying ? { x: 0, y: 0 } : arrows()), k = fast || keys.has('ShiftLeft') || keys.has('ShiftRight') ? 2 : 1; return { x: v.x * k, y: v.y * k }; },
    /** How far it has been dragged since last asked, in pixels. */
    drag(flying) { const d = { x: pulled.x * sense, y: pulled.y * sense * (flying && invert ? -1 : 1) }; pulled.x = pulled.y = 0; return d; },
    /** How the ball in flight is leaned on, -1 to 1 each way: as `stick`, or by a drag of the finger, or where the mouse is. */
    steer() {
      let { x, y } = stick();
      if (!x && !y && kind === 'touch' && down) { x = clamp((at.x - from.x) / 80, -1, 1); y = clamp((from.y - at.y) / 80, -1, 1); }
      else if (!x && !y && kind === 'mouse' && aimed) { const w = host.clientWidth, h = host.clientHeight, dead = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.25) / 0.75; x = clamp(dead((at.x / w - 0.5) * 2.4), -1, 1); y = clamp(dead((0.5 - at.y / h) * 2.4), -1, 1); }
      return { x, y };
    },
    /** A pad has to be asked, once a frame. */
    poll(ms) {
      const p = pad.poll(document.hasFocus());
      lean = { x: 0, y: 0 }; right = lean; fast = false;
      if (!p) return;
      if (p.active) use('pad');
      if (on.inMenu()) {
        const big = Math.abs(p.x) > Math.abs(p.y) ? [Math.sign(p.x), 0] : [0, Math.sign(p.y)], go = Math.hypot(p.x, p.y) > 0.45 ? big.join() : '';
        again -= ms;
        if (go && (go !== way || again <= 0)) { again = go !== way ? 360 : 110; on.move(...big); }
        way = go;
        if (p.pressed(PAD.a)) on.choose();
        else if (p.pressed(PAD.b)) on.back(); else if (p.pressed(PAD.menu)) on.start(); else if (p.pressed(PAD.y)) on.locker();
        else if (p.pressed(PAD.lb)) on.turn(-1); else if (p.pressed(PAD.rb)) on.turn(1);
        return;
      }
      lean = { x: p.x, y: p.y }; right = p.aim; fast = p.fast; way = '';
      if (p.pressed(PAD.menu)) on.pause(); else if (p.pressed(PAD.y)) on.locker(); else if (p.pressed(PAD.view)) on.mode();
      else if (p.pressed(PAD.lb)) on.bat(-1); else if (p.pressed(PAD.rb)) on.bat(1);
      else if (p.pressed(PAD.a, PAD.x, PAD.rt)) { on.press('pad'); on.tap(); }
    },
    /** A jolt in the hands, if that is what they are on. */
    jolt(v, now) { if (kind !== 'pad' || (v <= shaken * Math.exp((jolted - now) / 140) + 0.05)) return; shaken = v; jolted = now; pad.rumble(v * 0.9, v * 0.6, 90 + v * 220); },
  };
}
