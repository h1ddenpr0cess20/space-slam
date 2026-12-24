import assert from 'node:assert/strict';
import { test } from 'node:test';

import { BATS } from '../src/bats.js';
import { AIM, FACING, ZONE, offBy, WINDOWS, contact, multiplier, rangeOf, rank, wrap } from '../src/rules.js';
import { SECTORS, pitchList } from '../src/sectors.js';

const bat = (id) => BATS.find((b) => b.id === id);

test('contact goes by how well it was timed', () => {
  assert.equal(contact(0).kind, 'perfect');
  assert.equal(contact(WINDOWS.good - 0.01).kind, 'good');
  assert.equal(contact(-(WINDOWS.weak - 0.01)).kind, 'weak');
  assert.equal(contact(WINDOWS.weak + 0.01), null);
  assert.ok(contact(-0.05).yaw < 0 && contact(0.05).yaw > 0, 'early pulls it left, late pushes it right');
  assert.ok(contact(0).energy > contact(0.03).energy && contact(0.034).energy > contact(0.07).energy);
});

test('aim and facing hold it back', () => {
  assert.equal(contact(0, AIM.perfect + 0.01).kind, 'good');
  assert.equal(contact(0, AIM.good + 0.01).kind, 'weak');
  assert.equal(contact(0, AIM.weak + 0.01), null, 'timed right, but swung where the ball is not');
  assert.equal(contact(0, 0, { turned: FACING.perfect + 0.05 }).kind, 'good');
  assert.equal(contact(0, 0, { turned: -(FACING.good + 0.05) }).kind, 'weak');
  assert.equal(contact(0, 0, { turned: 2 }), null);
});

test('a level helps the aim part of the way, and the hardest not at all', () => {
  const ball = { x: 0.1, y: ZONE.low }, aim = { x: 0.1, y: ZONE.low + 0.2 };
  assert.ok(Math.abs(offBy(aim, ball) - 0.2) < 1e-9 && Math.abs(offBy(aim, ball, 0.5) - 0.1) < 1e-9);
  const middle = { x: 0, y: (ZONE.low + ZONE.high) / 2 }, corner = { x: 0.24, y: ZONE.high - 0.06 };
  assert.equal(contact(0, offBy(middle, corner)), null, 'never aiming will not do');
});

test('every bat has its own way about it', () => {
  const steel = contact(0, 0, { bat: bat('maraging') }).energy;
  assert.ok(contact(0, 0, { bat: bat('titanium') }).energy < steel && contact(0, 0, { bat: bat('tungsten') }).energy > steel);
  assert.equal(contact(0.04, 0, { bat: bat('titanium') }).kind, 'perfect');
  assert.equal(contact(0.03, 0, { bat: bat('tungsten') }).kind, 'good');
  assert.ok(contact(0, 0, { bat: bat('reactor') }).energy > contact(0, 0, { bat: bat('tungsten') }).energy);
});

test('a sector goes on for as many pitches as are asked for, of its own kinds', () => {
  for (const [i, s] of SECTORS.entries()) for (const n of [10, 15, 25]) {
    const list = pitchList(i, n);
    assert.equal(list.length, n);
    assert.ok(list.every((k) => s.pitches.includes(k)), s.name);
  }
});

test('there is something to hit all the way round, and all of it can be reached and broken', () => {
  const best = contact(0, 0, { nova: true }).energy;
  for (const s of SECTORS) {
    const quarters = new Set();
    for (const p of s.planets) {
      const [x, y, z] = p.at, far = Math.hypot(x, y, z);
      quarters.add(Math.floor((Math.atan2(x, -z) + Math.PI) / (Math.PI / 2)) % 4);
      assert.ok(y > 0, `${p.name} is over the horizon`);
      assert.ok(best >= p.tough, `${p.name} can be broken`);
      assert.ok(rangeOf(best) > far, `${p.name} can be reached`);
    }
    assert.equal(quarters.size, 4, s.name);
    assert.ok(s.planets.some((p) => Math.hypot(...p.at) > 3000), `${s.name} has something very far off`);
  }
});

test('the rest of the sums', () => {
  assert.ok(Math.abs(wrap(Math.PI * 2 + 0.1) - 0.1) < 1e-9 && Math.abs(wrap(-6) - (Math.PI * 2 - 6)) < 1e-9);
  assert.deepEqual([0, 1, 2, 5, 40].map(multiplier), [1, 1, 2, 3, 5]);
  assert.ok(rangeOf(0.3) < rangeOf(1) && rangeOf(1) < rangeOf(1.9));
  assert.equal(rank(0), 'Rookie');
  assert.equal(rank(1e6), 'Galactic MVP');
  assert.notEqual(rank(1e6, 25), 'Galactic MVP', 'a longer game asks for more');
});
