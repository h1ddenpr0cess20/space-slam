/** The mouse, a finger, the keys or a gamepad: where he aims, when he swings, what is flown or turned, and which way the ball is leaned on. */
import { clamp } from './util.js';

export function createInput(host) {
  const at = { x: 0, y: 0 }, pulled = { x: 0, y: 0 }, keys = new Set();
  let kind = matchMedia('(pointer: coarse)').matches ? 'touch' : 'mouse', aimed = false, down = false, from = { x: 0, y: 0 }, strayed = 0, padWas = false;
  const on = { press: () => {}, tap: () => {}, pause: () => {}, mode: () => {}, bat: () => {} };
  const place = (e) => { const r = host.getBoundingClientRect(); at.x = e.clientX - r.left; at.y = e.clientY - r.top; };
  host.addEventListener('pointermove', (e) => {
    const { x, y } = at;
    place(e);
    kind = e.pointerType === 'touch' ? 'touch' : 'mouse';
    aimed = true;
    if (down) { pulled.x += at.x - x; pulled.y += at.y - y; strayed = Math.max(strayed, Math.hypot(at.x - from.x, at.y - from.y)); }
  });
  host.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button, .card, .title:not(.off)')) return;
    place(e);
    kind = e.pointerType === 'touch' ? 'touch' : 'mouse';
    aimed = down = true; strayed = 0; from = { ...at };
    host.setPointerCapture?.(e.pointerId);
    on.press('pointer');
  });
  host.addEventListener('pointerup', () => { if (down && strayed < 12) on.tap(); down = false; });
  host.addEventListener('pointercancel', () => { down = false; });
  host.addEventListener('contextmenu', (e) => e.preventDefault());
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('button') && (e.code === 'Space' || e.code === 'Enter')) return;
    if (e.code === 'Escape' || e.code === 'KeyP') { on.pause(); return; }
    if (e.code === 'KeyM' && !e.repeat) { on.mode(); return; }
    if (e.code === 'KeyB' && !e.repeat) { on.bat(); return; }
    if (['Space', 'Enter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (!e.repeat && (e.code === 'Space' || e.code === 'Enter')) { on.press('key'); on.tap(); }
    keys.add(e.code);
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); down = false; });
  const pad = () => [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected);
  /** The arrows, WASD or a stick, -1 to 1 each way. */
  function stick() {
    const held = (...names) => (names.some((n) => keys.has(n)) ? 1 : 0), p = pad();
    let x = held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'), y = held('ArrowUp', 'KeyW') - held('ArrowDown', 'KeyS');
    if (p) { if (Math.abs(p.axes[0]) > 0.2) x = p.axes[0]; if (Math.abs(p.axes[1]) > 0.2) y = -p.axes[1]; }
    return { x, y };
  }
  return {
    on, stick, touch: () => kind === 'touch',
    /** Where a mouse is pointing (a finger covers it, so there is nothing to show). */
    pointer: () => (kind === 'mouse' && aimed ? at : null),
    /** Where a swing was aimed; null from the keys or a pad, which are always on the ball. */
    aimAt: (how) => (how === 'pointer' && aimed ? { ...at } : null),
    /** How far it has been dragged since last asked, in pixels. */
    drag() { const d = { ...pulled }; pulled.x = pulled.y = 0; return d; },
    /** How the ball in flight is leaned on, -1 to 1 each way: as `stick`, or by a drag of the finger, or where the mouse is. */
    steer() {
      let { x, y } = stick();
      if (!x && !y && kind === 'touch' && down) { x = clamp((at.x - from.x) / 80, -1, 1); y = clamp((from.y - at.y) / 80, -1, 1); }
      else if (!x && !y && kind === 'mouse' && aimed) { const w = host.clientWidth, h = host.clientHeight, dead = (v) => Math.sign(v) * Math.max(0, Math.abs(v) - 0.25) / 0.75; x = clamp(dead((at.x / w - 0.5) * 2.4), -1, 1); y = clamp(dead((0.5 - at.y / h) * 2.4), -1, 1); }
      return { x, y };
    },
    /** A pad has to be asked. */
    poll() { const p = pad(), now = Boolean(p?.buttons.slice(0, 4).some((b) => b.pressed)); if (now && !padWas) { on.press('pad'); on.tap(); } padWas = now; },
  };
}
