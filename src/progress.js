/**
 * What he has earned and how he is turned out, kept from one game to the next. Everything in the locker opens as the
 * lifetime numbers grow; the levels past Rookie each open with a medal at the one before.
 */
import { SETTINGS, pickSettings, saveSlot } from 'madness-engine/storage';
import { BATS } from './bats.js';
import { SUITS } from './suits.js';

export const SAVE_KEY = 'space-slam.save';

/** The lifetime numbers, and what they are called. */
export const STATS = Object.freeze({ hits: 'Hits', perfects: 'Perfect hits', broken: 'Things shattered', rocks: 'Rocks burst', novas: 'Nova hits', games: 'Games finished', golds: 'Gold medals', longest: 'Longest ball, km' });

const at = (stat, value) => ({ stat, value }), free = at('hits', 0);
const some = (n, one, many = `${one}s`) => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;
/** What an item asks for, in words. */
export function describe({ stat, value }) {
  if (!value) return 'Yours from the start';
  switch (stat) {
    case 'hits': return `Hit ${some(value, 'ball')}`;
    case 'perfects': return `Make ${some(value, 'perfect hit')}`;
    case 'broken': return `Shatter ${some(value, 'thing')}`;
    case 'rocks': return `Burst ${some(value, 'rock')} in flight`;
    case 'novas': return `Land ${some(value, 'Nova hit')}`;
    case 'games': return `Finish ${some(value, 'game')}`;
    case 'golds': return `Win ${some(value, 'gold medal')}`;
    case 'longest': return `Hit one ${value / 1e6} million km`;
    default: return `${stat} ${value}`;
  }
}

const EARNED = { inconel: at('perfects', 15), tungsten: at('broken', 15), reactor: at('broken', 50), nebulas: at('hits', 80), pulsars: at('rocks', 25), redgiant: at('broken', 30), eclipse: at('games', 5), hazmat: at('novas', 25), gold: at('golds', 3) };
const earned = (list) => list.map((o) => Object.freeze({ ...o, req: EARNED[o.id] ?? free }));

/** The locker: each slot's choices, and what opens each. */
export const LOCKER = Object.freeze({
  bat: earned(BATS),
  suit: earned(SUITS),
  // What a well hit ball burns like. (The Nuclear bat and a Nova hit have fires of their own.)
  fire: [
    { id: 'classic', name: 'Comet', shows: ['#5fe3ff', '#ff7a2c'], req: free },
    { id: 'ember', name: 'Ember', shows: ['#ffb347', '#d8261c'], fire: { head: '#fff0c8', flame: '#ff8a2a', tail: '#d8261c', ion: '#ffd24a' }, req: at('hits', 25) },
    { id: 'plasma', name: 'Plasma', shows: ['#ff5fd2', '#6a4aff'], fire: { head: '#ffe8ff', flame: '#ff5fd2', tail: '#6a4aff', ion: '#ff9af0' }, req: at('novas', 10) },
    { id: 'solar', name: 'Solar flare', shows: ['#fff3a0', '#ffb400'], fire: { head: '#fffbe0', flame: '#ffe14a', tail: '#ff9a00', ion: '#fff3a0' }, req: at('broken', 24) },
    { id: 'aurora', name: 'Aurora', shows: ['#4dffc3', '#5a7bff'], fire: { head: '#e8fff6', flame: '#4dffc3', tail: '#3f5bff', ion: '#a8ff6a' }, req: at('perfects', 60) },
    { id: 'ghost', name: 'Ghost', shows: ['#ffffff', '#8aa0c8'], fire: { head: '#ffffff', flame: '#dfe9ff', tail: '#6f86b8', ion: '#ffffff' }, req: at('longest', 15e6) },
  ],
  ball: [
    { id: 'official', name: 'Official', shows: ['#f3efe4', '#c41e2a'], req: free },
    { id: 'college', name: 'College', shows: ['#f5f3ec', '#1a1a1a'], req: free },
    { id: 'vintage', name: 'Vintage', shows: ['#e7dcc1', '#1d2f6b'], req: at('hits', 150) },
    { id: 'optic', name: 'Optic', shows: ['#e4f24a', '#121212'], req: at('rocks', 12) },
    { id: 'twotone', name: 'Two-Tone', shows: ['#f3efe4', '#c41e2a'], req: at('games', 2) },
    { id: 'allstar', name: 'All-Star', shows: ['#c41e2a', '#1f3f9e'], req: at('perfects', 40) },
    { id: 'midnight', name: 'Midnight', shows: ['#22252c', '#39d0ff'], req: at('broken', 20) },
    { id: 'chrome', name: 'Chrome', shows: ['#b9bec7', '#ff2d95'], req: at('golds', 1) },
  ],
  field: [
    { id: 'ion', name: 'Ion blue', shows: ['#2f9dff', '#c8f4ff'], req: free },
    { id: 'amber', name: 'Amber', shows: ['#ff9a2a', '#fff0c0'], req: at('games', 1) },
    { id: 'rose', name: 'Rose', shows: ['#ff3d8b', '#ffd8ec'], req: at('perfects', 90) },
    { id: 'toxic', name: 'Toxic', shows: ['#4dff1e', '#eaffc0'], req: at('broken', 40) },
    { id: 'royal', name: 'Royal', shows: ['#8a5bff', '#e8dcff'], req: at('golds', 2) },
  ],
});
export const SLOTS = Object.freeze({ bat: 'Bat', suit: 'Suit', fire: 'Comet', ball: 'Ball', field: 'Force field' });

/** How the satellite throws: `pace` is how long a pitch takes, against Rookie's, and `help` how much of the way to the ball a swing is drawn. */
export const LEVELS = Object.freeze({
  rookie: { name: 'Rookie', pace: 1, help: 0.2, wait: 1, asks: 1 },
  pro: { name: 'Pro', pace: 0.86, help: 0.12, wait: 0.9, asks: 0.95 },
  allstar: { name: 'All-Star', pace: 0.74, help: 0.06, wait: 0.8, asks: 0.9 },
  cosmic: { name: 'Cosmic', pace: 0.63, help: 0, wait: 0.7, asks: 0.85 },
});
export const LEVEL_ORDER = Object.freeze(Object.keys(LEVELS));
/** How many pitches he can ask to have in each sector. */
export const STAYS = Object.freeze([10, 15, 25]);
/** What each medal takes, at a level, in games of `stay` pitches a sector. */
export function medalsAt(level, stay) { const k = LEVELS[level].asks * stay / 7, round = (v) => Math.round(v * k / 10000) * 10000; return { bronze: round(100000), silver: round(260000), gold: round(560000) }; }
export function medalFor(score, level, stay) { const m = medalsAt(level, stay); return score >= m.gold ? 'gold' : score >= m.silver ? 'silver' : score >= m.bronze ? 'bronze' : null; }
const WORTH = { bronze: 1, silver: 2, gold: 3 };
export const better = (a, b) => ((WORTH[a] ?? 0) >= (WORTH[b] ?? 0) ? a : b);
export const levelOpen = (medals, level) => { const i = LEVEL_ORDER.indexOf(level); return i === 0 || Boolean(medals[LEVEL_ORDER[i - 1]]); };

const calm = () => globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
const OPTIONS = () => ({ ...SETTINGS, flashing: !calm(), shake: calm() ? 0.15 : 1, rush: !calm(), slowmo: true, zone: true, rumble: true, sense: 1, invert: false, quality: 'auto', stay: 15 });
export const fresh = () => ({
  v: 1, stats: Object.fromEntries(Object.keys(STATS).map((k) => [k, 0])), medals: {}, best: {}, level: 'rookie',
  loadout: { bat: 'maraging', suit: 'captains', fire: 'classic', ball: 'official', field: 'ion' }, settings: OPTIONS(), seen: [], granted: [],
});

export const isOpen = (data, slot, item) => (data.stats[item.req.stat] ?? 0) >= item.req.value || data.granted.includes(`${slot}:${item.id}`);
export function progressOf(stats, { req }) { const have = Math.min(req.value, stats[req.stat] ?? 0); return { have, need: req.value, part: req.value ? have / req.value : 1 }; }
export const itemOf = (slot, id) => LOCKER[slot].find((o) => o.id === id);
/** Everything he has had to earn, and has, as `slot:id`. */
export const openItems = (data) => Object.entries(LOCKER).flatMap(([slot, items]) => items.filter((o) => o.req.value && isOpen(data, slot, o)).map((o) => `${slot}:${o.id}`));

/** Mends what was saved: anything missing, or not of its kind, is put back as it starts. */
export function mend(raw) {
  const out = fresh(), is = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {}), words = (a) => (Array.isArray(a) ? a.filter((s) => typeof s === 'string') : []);
  raw = is(raw);
  for (const k of Object.keys(out.stats)) if (Number.isFinite(raw.stats?.[k]) && raw.stats[k] >= 0) out.stats[k] = raw.stats[k];
  for (const [k, v] of Object.entries(is(raw.medals))) if (LEVELS[k] && WORTH[v]) out.medals[k] = v;
  for (const [k, v] of Object.entries(is(raw.best))) if (Number.isFinite(v)) out.best[k] = v;
  out.granted = words(raw.granted); out.seen = words(raw.seen);
  if (LEVELS[raw.level] && levelOpen(out.medals, raw.level)) out.level = raw.level;
  Object.assign(out.settings, pickSettings(raw.settings, out.settings));
  const s = out.settings;
  for (const k of ['music', 'sfx', 'shake']) s[k] = Math.min(1, Math.max(0, s[k]));
  s.sense = Math.min(2, Math.max(0.4, s.sense));
  if (!STAYS.includes(s.stay)) s.stay = 15;
  if (!['auto', 'sharp', 'fast'].includes(s.quality)) s.quality = 'auto';
  for (const slot of Object.keys(LOCKER)) { const o = itemOf(slot, raw.loadout?.[slot]); if (o && isOpen(out, slot, o)) out.loadout[slot] = o.id; }
  return out;
}

/** What the first version kept, each thing under a key of its own. What it had given him, he keeps. */
function before(store) {
  const get = (k) => { try { return store?.getItem(`space-slam.best.${k}`); } catch { return null; } }, broken = Number(get('broken')) || 0, bat = get('bat');
  if (!broken && !bat) return null;
  const granted = broken >= 12 ? ['bat:reactor'] : [];
  if (BATS.some((b) => b.id === bat) && bat !== 'reactor') granted.push(`bat:${bat}`);
  return { stats: { broken }, granted, loadout: { bat } };
}

/** The save. With nowhere to keep it (a private window), it all plays the same, and lasts as long as the page. */
export function createSave(store = (() => { try { return globalThis.localStorage; } catch { return undefined; } })()) {
  const slot = saveSlot(SAVE_KEY, store);
  const save = {
    data: mend(slot.read() ?? before(store)),
    save() { slot.write(save.data); },
    /** Adds to a lifetime number, or, for `longest`, raises it. */
    count(stat, by = 1) { const s = save.data.stats; s[stat] = stat === 'longest' ? Math.max(s.longest, Math.round(by)) : s[stat] + by; save.save(); },
    reset() { const { settings } = save.data; save.data = fresh(); save.data.settings = settings; save.save(); },
    /** What has been opened since he last looked. */
    news: () => openItems(save.data).filter((k) => !save.data.seen.includes(k)),
    looked(slotName) { const d = save.data; d.seen = [...new Set([...d.seen, ...openItems(d).filter((k) => k.startsWith(`${slotName}:`))])]; save.save(); },
  };
  return save;
}
