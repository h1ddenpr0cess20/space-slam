/** What a swing is worth. Kept apart from everything drawn, so that it can be tested by itself. */
import { clamp, lerp } from './util.js';

/** How far off, in seconds either way, each kind of contact can be. */
export const WINDOWS = Object.freeze({ perfect: 0.032, good: 0.075, weak: 0.13 });
/** How far he can be turned from the pitch, in radians, and still make each kind of contact. */
export const FACING = Object.freeze({ perfect: 0.24, good: 0.45, weak: 0.8 });
/** The strike zone, in meters: half its width, its foot and its top. */
export const ZONE = Object.freeze({ half: 0.29, low: 0.58, high: 1.3 });
/** How far outside the zone the bat can be aimed. */
export const REACH = Object.freeze({ x: 0.44, low: 0.48, high: 1.4 });
/** How far from the ball, in meters, the middle of the bat can be and still make each kind of contact. */
export const AIM = Object.freeze({ perfect: 0.075, good: 0.15, weak: 0.25 });
/** How far off a swing is, aimed at (x, y) with the ball at `ball`, once a level's `help` has drawn it some of the way there. */
export const offBy = (aim, ball, help = 0) => Math.hypot(aim.x - ball.x, aim.y - ball.y) * (1 - help);
export const KM = 1000;
/** An angle, brought to within half a turn of nothing. */
export const wrap = (a) => a - Math.PI * 2 * Math.round(a / (Math.PI * 2));

/**
 * What comes of a swing that is `late` seconds late (early is negative), aimed `off` meters from the ball, by a batter
 * `turned` radians away from who is throwing: with `bat` (bats.js):
 * null for a miss, or { kind, energy, yaw }.
 */
export function contact(late, off = 0, { combo = 0, nova = false, turned = 0, bat = null } = {}) {
  const e = Math.abs(late) / (bat?.window ?? 1), away = Math.abs(turned);
  if (e > WINDOWS.weak || away > FACING.weak || off > AIM.weak) return null;
  let kind = e <= WINDOWS.perfect ? 'perfect' : e <= WINDOWS.good ? 'good' : 'weak';
  if (off > AIM.good || away > FACING.good) kind = 'weak'; else if ((off > AIM.perfect || away > FACING.perfect) && kind === 'perfect') kind = 'good';
  const part = kind === 'perfect' ? 1 - e / WINDOWS.perfect : kind === 'good' ? 1 - clamp((e - WINDOWS.perfect) / (WINDOWS.good - WINDOWS.perfect)) : 1 - clamp(e / WINDOWS.weak);
  const [low, high] = { perfect: [0.95, 1.12], good: [0.58, 0.8], weak: [0.18, 0.34] }[kind];
  return { kind, energy: lerp(low, high, part) + (kind === 'weak' ? 0 : Math.min(combo, 6) * 0.04) + (nova ? 0.8 : 0) + (kind === 'weak' ? 0 : bat?.power ?? 0), yaw: (late / WINDOWS.weak) * 0.3 };
}

/** How far a ball with this much in it goes before it burns out. */
export const rangeOf = (energy) => 120 + 4600 * Math.max(0, energy - 0.12) ** 2.2;
export const multiplier = (combo) => Math.min(5, 1 + Math.floor(combo / 2));
export const NOVA = Object.freeze({ perfect: 0.34, good: 0.2, weak: 0.06, shatter: 0.12 });
/** What distance alone is worth. */
export const deep = (gone) => 3 * gone ** 0.75;
/** What he is called for it, in a game of `stay` pitches a sector. */
export function rank(score, stay = 7) { const s = score * 7 / stay; return s >= 1000000 ? 'Galactic MVP' : s >= 600000 ? 'Hall of Famer' : s >= 300000 ? 'All-Star' : s >= 100000 ? 'Slugger' : 'Rookie'; }
