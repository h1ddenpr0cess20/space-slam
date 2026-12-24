/** What he can swing: the strongest metals there are, each with its own way about it. (What opens them is in progress.js.) */
export const BATS = Object.freeze([
  { id: 'maraging', name: 'Maraging steel', about: 'The strongest steel made. Good at everything.', window: 1, power: 0, nova: 1, ring: 1, shows: ['#f4f8fc', '#8f99a6'] },
  { id: 'titanium', name: 'Titanium', about: 'Light and quick. Easiest to time, a little less power.', window: 1.35, power: -0.07, nova: 1, ring: 1.35, shows: ['#d8d0c6', '#4f9be0'] },
  { id: 'inconel', name: 'Inconel', about: 'Superalloy that likes it hot. Fills Nova much faster.', window: 1, power: 0.02, nova: 1.7, ring: 0.9, shows: ['#f0c090', '#935a30'] },
  { id: 'tungsten', name: 'Tungsten', about: 'Brutally heavy. Hits hardest, forgives least.', window: 0.72, power: 0.3, nova: 1, ring: 0.62, shows: ['#8d95a4', '#343840'] },
  { id: 'reactor', name: 'Nuclear', about: 'Runs on something green. Far too much power.', window: 1.1, power: 0.75, nova: 1.25, ring: 0.45, fire: 'nuclear', shows: ['#7dff3a', '#23282a'] },
].map(Object.freeze));
