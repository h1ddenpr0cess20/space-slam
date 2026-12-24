import assert from 'node:assert/strict';
import { test } from 'node:test';

import { PAD, createGamepad, stickVector } from '../src/gamepad.js';

const pad = (o = {}) => ({ connected: true, mapping: 'standard', index: 0, id: 'Xbox', axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, value: 0 })), ...o });
const press = (p, i, on = true) => { p.buttons[i] = { pressed: on, value: Number(on) }; };

test('a stick at rest is at rest, and goes no further than its rim', () => {
  assert.deepEqual(stickVector(0.1, -0.1), [0, 0]); assert.deepEqual(stickVector(NaN, undefined), [0, 0]);
  assert.ok(Math.abs(Math.hypot(...stickVector(1, 1)) - 1) < 1e-9);
  assert.ok(stickVector(0.5, 0)[0] < 0.5, 'finer near the middle');
});

test('a press counts once, and one held from before does not count', () => {
  const p = pad(), g = createGamepad(() => [null, p]);
  press(p, PAD.a); assert.equal(g.poll().pressed(PAD.a), false, 'the press that woke it');
  press(p, PAD.a, false); g.poll(); press(p, PAD.a);
  assert.equal(g.poll().pressed(PAD.a), true); assert.equal(g.poll().pressed(PAD.a), false);
  press(p, PAD.a, false); g.poll(); press(p, PAD.a); assert.equal(g.poll(false), null);
  assert.equal(g.poll().pressed(PAD.a), false, 'held since the window was elsewhere');
});

test('the one in use is the one listened to, by its own names', () => {
  const a = pad(), b = pad({ index: 1, id: 'DualSense (Vendor: 054c)' }), g = createGamepad(() => [a, b]);
  g.poll(); assert.equal(g.names.a, 'A');
  b.axes = [0, -1, 0, 0]; assert.equal(g.poll().y, -1); assert.equal(g.names.a, 'Cross');
  a.connected = b.connected = false; assert.equal(g.poll(), null); assert.equal(g.connected, false);
});
