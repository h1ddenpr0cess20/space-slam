import assert from 'node:assert/strict';
import { test } from 'node:test';

import { LEVEL_ORDER, LOCKER, SAVE_KEY, SLOTS, STATS, STAYS, better, createSave, describe, fresh, isOpen, itemOf, levelOpen, medalFor, medalsAt, mend } from '../src/progress.js';
import { SUITS } from '../src/suits.js';
import art from '../src/captain-suits.js';

const memory = (start = {}) => { const m = new Map(Object.entries(start)); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };

test('every slot starts with something, and all the rest can be earned', () => {
  const data = fresh();
  for (const slot of Object.keys(SLOTS)) {
    const items = LOCKER[slot];
    assert.equal(new Set(items.map((o) => o.id)).size, items.length, slot);
    assert.ok(isOpen(data, slot, itemOf(slot, data.loadout[slot])), slot);
    for (const o of items) { assert.ok(o.req.stat in STATS, o.id); assert.ok(o.name && o.shows.length >= 2 && describe(o.req), o.id); assert.equal(isOpen({ ...data, stats: { ...data.stats, [o.req.stat]: o.req.value } }, slot, o), true); }
    assert.ok(items.some((o) => !isOpen(data, slot, o)), slot);
  }
  for (const s of SUITS) if (s.id !== 'captains') assert.ok(art[s.id], `${s.id} has been drawn`);
});

test('medals open the levels, one after another', () => {
  assert.deepEqual(LEVEL_ORDER.map((l) => levelOpen({}, l)), [true, false, false, false]);
  assert.deepEqual(LEVEL_ORDER.map((l) => levelOpen({ rookie: 'bronze' }, l)), [true, true, false, false]);
  for (const l of LEVEL_ORDER) for (const stay of STAYS) {
    const m = medalsAt(l, stay);
    assert.ok(m.bronze < m.silver && m.silver < m.gold);
    assert.deepEqual([m.bronze - 1, m.bronze, m.silver, m.gold].map((s) => medalFor(s, l, stay)), [null, 'bronze', 'silver', 'gold']);
  }
  assert.equal(better('gold', 'bronze'), 'gold'); assert.equal(better(undefined, 'bronze'), 'bronze');
});

test('what is earned is kept, and news is news once', () => {
  const store = memory(), save = createSave(store);
  assert.deepEqual(save.news(), []);
  save.count('perfects', 15); save.count('longest', 5e6); save.count('longest', 100);
  assert.deepEqual(save.news(), ['bat:inconel']);
  save.data.loadout.bat = 'inconel'; save.looked('bat');
  const again = createSave(store);
  assert.deepEqual(again.news(), []);
  assert.equal(again.data.loadout.bat, 'inconel'); assert.equal(again.data.stats.longest, 5e6);
  again.data.settings.stay = 25; again.reset();
  assert.equal(again.data.stats.perfects, 0); assert.equal(again.data.loadout.bat, 'maraging'); assert.equal(again.data.settings.stay, 25);
});

test('a save that makes no sense is mended, and one of the first version brought along', () => {
  for (const raw of [null, 7, [], { stats: 3, settings: 'x', loadout: [], medals: { rookie: 'tin' }, granted: {} }]) assert.deepEqual(mend(raw), fresh());
  const d = mend({ loadout: { suit: 'gold', bat: 'titanium' }, level: 'cosmic', settings: { stay: 9000, music: 4, zone: false } });
  assert.equal(d.loadout.suit, 'captains'); assert.equal(d.loadout.bat, 'titanium'); assert.equal(d.level, 'rookie');
  assert.equal(d.settings.stay, 15); assert.equal(d.settings.music, 1); assert.equal(d.settings.zone, false);
  assert.deepEqual(createSave(memory({ [SAVE_KEY]: '{oh no' })).data, fresh());
  const old = createSave(memory({ 'space-slam.best.broken': '14', 'space-slam.best.bat': 'reactor' })).data;
  assert.equal(old.loadout.bat, 'reactor'); assert.equal(old.stats.broken, 14);
});
