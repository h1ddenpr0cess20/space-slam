/** What he can swing: the strongest metals there are, each with its own way about it, and one that has to be earned. */
export const BATS = Object.freeze([
  { id: 'maraging', name: 'Maraging steel', about: 'The strongest steel made. Good at everything.', window: 1, power: 0, nova: 1, ring: 1 },
  { id: 'titanium', name: 'Titanium', about: 'Light and quick. Easiest to time, a little less power.', window: 1.35, power: -0.07, nova: 1, ring: 1.35 },
  { id: 'inconel', name: 'Inconel', about: 'Superalloy that likes it hot. Fills Nova much faster.', window: 1, power: 0.02, nova: 1.7, ring: 0.9 },
  { id: 'tungsten', name: 'Tungsten', about: 'Brutally heavy. Hits hardest, forgives least.', window: 0.72, power: 0.3, nova: 1, ring: 0.62 },
  { id: 'reactor', name: 'Nuclear', about: 'Runs on something green. Far too much power.', window: 1.1, power: 0.75, nova: 1.25, ring: 0.45, unlock: 12, fire: 'nuclear' },
].map(Object.freeze));
/** How many things have to be broken, over all his games, before a bat is his. */
export const unlocked = (bat, broken) => broken >= (bat.unlock ?? 0);
export const batOf = (id, broken) => { const b = BATS.find((o) => o.id === id); return b && unlocked(b, broken) ? b : BATS[0]; };
