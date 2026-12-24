/** Three skies to hit into, and what hangs in them. A planet is put by how far off it is, how far round (degrees, right of center) and how high. */
const RAD = Math.PI / 180;
const at = (d, around, up) => [Math.sin(around * RAD) * Math.cos(up * RAD) * d, Math.sin(up * RAD) * d, -Math.cos(around * RAD) * Math.cos(up * RAD) * d];

export const PITCHES = Object.freeze({
  heater: { name: 'Heater', time: 1.25, hot: 0.35 },
  drifter: { name: 'Drifter', time: 1.95, hot: 0.2 },
  orbiter: { name: 'Orbiter', time: 1.5, hot: 0.4 },
  drop: { name: 'Gravity Drop', time: 1.55, hot: 0.3 },
  comet: { name: 'Comet', time: 0.92, hot: 0.75 },
  warp: { name: 'Warp', time: 1.5, hot: 0.4 },
});

export const SECTORS = Object.freeze([
  {
    name: 'The Shallows',
    sky: { deep: '#04081a', gas: ['#123a78', '#1d8fae', '#e8743b'], seed: 3.1, thick: 0.95, sun: { way: [-0.6, 0.34, -0.72], color: '#ffd9a8', size: 0.035 } },
    light: { color: '#fff0dc', key: '#ffe2bd', fill: '#7fb2ff', sky: '#5d86c8', ground: '#3b2a2a', tint: '#f4f7ff' },
    pitches: ['drifter', 'heater', 'heater', 'orbiter', 'heater', 'drop', 'comet'],
    planets: [
      { name: 'Pebble', kind: 'rock', at: at(150, -14, 11), r: 13, colors: ['#4c4640', '#a89a8a', '#d9cbb8'], air: '#8899aa', tough: 0.35, points: 1500, scale: 1.5 },
      { name: 'New Cooper', kind: 'terra', at: at(340, 12, 13), r: 42, colors: ['#0c3f7a', '#3f7a35', '#a58a52'], air: '#5fb4ff', tough: 0.78, points: 5000 },
      { name: 'Old Umpire', kind: 'gas', at: at(760, -52, 17), r: 118, colors: ['#8a5a3c', '#e0b98a', '#f6e6c8'], air: '#ffcf9a', tough: 1.25, points: 12000, rings: true, scale: 1.2 },
      { name: 'Frostline', kind: 'ice', at: at(230, 58, 36), r: 17, colors: ['#6fa6c4', '#e2f3fb', '#1f5f9c'], air: '#a8e2ff', tough: 0.55, points: 3000 },
      { name: 'Backstop', kind: 'gas', at: at(560, 112, 27), r: 74, colors: ['#1f4f8a', '#6fb7e0', '#e8f6ff'], air: '#9fd8ff', tough: 1.05, points: 9000, scale: 1.5 },
      { name: 'Dugout', kind: 'lava', at: at(300, -118, 13), r: 27, colors: ['#140e10', '#40281f', '#71503f'], air: '#ff6a30', tough: 0.7, points: 4200 },
      { name: 'Chalk', kind: 'ice', at: at(260, -170, 52), r: 19, colors: ['#8fb0c4', '#f0f8fb', '#3f7fae'], air: '#cfeeff', tough: 0.5, points: 2800 },
      { name: 'Rosin', kind: 'rock', at: at(430, 150, 31), r: 24, colors: ['#5a2f22', '#b8694a', '#e3b190'], air: '#ff9a70', tough: 0.62, points: 3500, scale: 1.8 },
      { name: 'Station 42', kind: 'station', at: at(210, -34, 24), r: 16, tough: 0.45, points: 3500, verb: 'wrecked' },
      { name: 'The Scoreboard', kind: 'board', at: at(480, 32, 12), r: 46, tough: 0.5, points: 7500, verb: 'cleared' },
      { name: 'Warning Track', kind: 'terra', at: at(1900, -90, 12), r: 210, colors: ['#5a1f3a', '#c0803a', '#f0d090'], air: '#ffb088', tough: 0.95, points: 16000 },
      { name: 'Way Back', kind: 'gas', at: at(3000, 82, 22), r: 330, colors: ['#26406a', '#7fa0d8', '#f4f0ff'], air: '#a8c8ff', tough: 1.05, points: 24000, rings: true },
      { name: 'Cooperstown Galaxy', kind: 'galaxy', at: at(7200, -8, 50), r: 900, colors: ['#5f8cff', '#b07aff', '#ffe6c0'], tough: 1.7, points: 60000, verb: 'lit up' },
      { name: 'Rosin Bag', kind: 'comet', at: at(900, 178, 40), way: [3, -0.8, 1], r: 26, colors: ['#8ab4c8', '#eefaff', '#5a90b0'], air: '#8fe0ff', tough: 0.6, points: 9000 },
    ],
  },
  {
    name: 'Ember Reach',
    sky: { deep: '#10040a', gas: ['#5c1230', '#c23a2a', '#ffb347'], seed: 17.4, thick: 1.05, sun: { way: [0.62, 0.4, -0.66], color: '#ff9a5a', size: 0.05 } },
    light: { color: '#ffd9b8', key: '#ffc18a', fill: '#6f8fe0', sky: '#b0607a', ground: '#2a1a2e', tint: '#fff3ea' },
    pitches: ['heater', 'orbiter', 'warp', 'drop', 'comet', 'drifter', 'warp'],
    planets: [
      { name: 'Cinder', kind: 'lava', at: at(260, -12, 12), r: 28, colors: ['#120c0d', '#3d2622', '#66403a'], air: '#ff5a26', tough: 0.7, points: 4500 },
      { name: 'Rally', kind: 'gas', at: at(820, 50, 16), r: 140, colors: ['#4a1f4f', '#c0586a', '#ffc58f'], air: '#ff9ab0', tough: 1.35, points: 14000, rings: true, scale: 1.3 },
      { name: 'Slag', kind: 'rock', at: at(160, 22, 9), r: 11, colors: ['#33262a', '#7d5a52', '#c99a80'], air: '#aa7766', tough: 0.35, points: 1500, scale: 1.4 },
      { name: 'Greenmonster', kind: 'terra', at: at(420, -75, 24), r: 46, colors: ['#0e5a4c', '#1f7a3a', '#c7d27a'], air: '#7dffb8', tough: 0.85, points: 6000 },
      { name: 'Hot Corner', kind: 'gas', at: at(600, 118, 17), r: 86, colors: ['#6a1a1a', '#e0713a', '#ffe0a0'], air: '#ffb070', tough: 1.1, points: 10000, scale: 1.5 },
      { name: 'Ash', kind: 'rock', at: at(210, -125, 8), r: 15, colors: ['#2a2426', '#6a5f5c', '#b0a49a'], air: '#998888', tough: 0.42, points: 2000, scale: 1.7 },
      { name: 'Sno Cone', kind: 'ice', at: at(330, -165, 33), r: 26, colors: ['#8a6fb0', '#f3e6fb', '#ff7aa8'], air: '#e6b8ff', tough: 0.62, points: 4000 },
      { name: 'Clinker', kind: 'lava', at: at(520, 165, 38), r: 34, colors: ['#1a1418', '#46343a', '#8a6a60'], air: '#ff7a3a', tough: 0.8, points: 5500, scale: 2 },
      { name: 'Upper Deck', kind: 'station', at: at(330, 95, 30), r: 24, tough: 0.5, points: 4500, verb: 'wrecked' },
      { name: 'Metronome, a pulsar', kind: 'pulsar', at: at(1500, -45, 30), r: 44, colors: ['#5a8cff', '#bfe0ff', '#ffffff'], air: '#7fb8ff', tough: 0.98, points: 20000 },
      { name: 'The Catcher, a black hole', kind: 'hole', at: at(2400, -150, 24), r: 190, colors: ['#ff5a1a', '#ff9a3a', '#fff0d0'], tough: 0.3, points: 15000 },
      { name: 'Outer Limit', kind: 'ice', at: at(3300, 100, 14), r: 300, colors: ['#6a4a8a', '#e8d8f8', '#ff9ac0'], air: '#e0b8ff', tough: 1.05, points: 26000 },
      { name: 'The Bleachers Galaxy', kind: 'galaxy', at: at(8000, 18, 52), r: 1000, colors: ['#ff6a8a', '#ffb060', '#fff0d0'], tough: 1.7, points: 65000, verb: 'lit up' },
      { name: 'Chin Music', kind: 'comet', at: at(1100, 135, 34), way: [-2, 0.6, 2.4], r: 30, colors: ['#8ab4c8', '#eefaff', '#5a90b0'], air: '#a0ffd0', tough: 0.6, points: 10000 },
    ],
  },
  {
    name: 'Last Light',
    sky: { deep: '#05060f', gas: ['#143a4a', '#1fa08a', '#e64a8c'], seed: 41.7, thick: 1.1, sun: { way: [-0.8, 0.2, 0.55], color: '#cfe4ff', size: 0.02 } },
    light: { color: '#ffd0b0', key: '#ffb489', fill: '#67d8e8', sky: '#3f8a9a', ground: '#38202c', tint: '#f2fbff' },
    pitches: ['orbiter', 'comet', 'warp', 'heater', 'drop', 'comet', 'warp'],
    planets: [
      { name: 'Bullpen, the red giant', kind: 'star', at: at(1150, 0, 17), r: 230, colors: ['#8a1204', '#ff5a14', '#ffd27a'], air: '#ff5a1c', tough: 1.75, points: 40000, scale: 1.4, spin: 0.01 },
      { name: 'Foul Pole', kind: 'ice', at: at(300, 38, 12), r: 28, colors: ['#4f7f9c', '#cfeaf4', '#e64a8c'], air: '#9fe8ff', tough: 0.65, points: 4500 },
      { name: 'Knuckle', kind: 'rock', at: at(170, -32, 9), r: 13, colors: ['#3a3d4a', '#8b90a5', '#d5d8e6'], air: '#99aacc', tough: 0.4, points: 2000, scale: 1.6 },
      { name: 'Seventh Inning', kind: 'gas', at: at(640, 95, 18), r: 92, colors: ['#0f4a5c', '#48b0a8', '#e9f5d8'], air: '#8ff5e8', tough: 1.15, points: 11000, rings: true, scale: 1.4 },
      { name: 'Shag', kind: 'terra', at: at(360, 150, 25), r: 40, colors: ['#3a1a6a', '#2a8a7a', '#e0b0d8'], air: '#c79aff', tough: 0.8, points: 5500 },
      { name: 'Tarp', kind: 'gas', at: at(700, -105, 34), r: 100, colors: ['#3a2a5c', '#a070c0', '#ffd8e8'], air: '#e0a8ff', tough: 1.2, points: 12000, rings: true, scale: 1.3 },
      { name: 'Hearth', kind: 'lava', at: at(380, -160, 44), r: 25, colors: ['#140b12', '#3a2030', '#7a3a50'], air: '#ff4a6a', tough: 0.7, points: 5000 },
      { name: 'Nosebleeds', kind: 'station', at: at(420, -62, 52), r: 30, tough: 0.5, points: 5500, verb: 'wrecked' },
      { name: 'Last Scoreboard', kind: 'board', at: at(620, 62, 9), r: 56, tough: 0.5, points: 9000, verb: 'cleared' },
      { name: 'The Closer, a black hole', kind: 'hole', at: at(3000, 125, 32), r: 260, colors: ['#3a6aff', '#7fd8ff', '#ffffff'], tough: 0.3, points: 22000 },
      { name: 'Rain Delay, a pulsar', kind: 'pulsar', at: at(1800, -135, 38), r: 50, colors: ['#ff4a8a', '#ffb8d8', '#ffffff'], air: '#ff7ab8', tough: 1, points: 24000 },
      { name: 'Extra Innings', kind: 'terra', at: at(4200, 176, 15), r: 420, colors: ['#0e3a6a', '#2a7a5a', '#e0c080'], air: '#7fd0ff', tough: 1.08, points: 34000 },
      { name: 'Farthest Galaxy', kind: 'galaxy', at: at(9500, -78, 62), r: 1300, colors: ['#4af0d0', '#6a8cff', '#ffffff'], tough: 1.75, points: 90000, verb: 'lit up' },
    ],
  },
]);

/** The world behind him on the title. It is not there to be hit. */
export const HOME = Object.freeze({ name: 'Home', kind: 'terra', at: [420, 60, 900], r: 330, colors: ['#0a3a78', '#4a7a3a', '#b59a62'], air: '#5aaeff', tough: 9, points: 0, seed: 5, scale: 1.7, spin: 0.006 });

/** The pitches of a sector, `count` of them: its own seven, over and over, and never the same one twice running. */
export function pitchList(sector, count) {
  const own = SECTORS[sector].pitches, out = [];
  for (let i = 0; i < count; i++) { let p = own[(i + Math.floor(i / own.length)) % own.length]; if (i >= own.length && p === out[i - 1]) p = own.find((o) => o !== p); out.push(p); }
  return out;
}
