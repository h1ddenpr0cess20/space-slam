/** The suits he can wear, as the engine's spaceman is colored. The first is the one he is baked in; the rest are baked as changes to it. */
export const SUITS = Object.freeze([
  { id: 'captains', name: 'Captains', team: 'Captains', shows: ['#f3eee4', '#d97757', '#2a2624'] },
  { id: 'road', name: 'Road grays', team: 'Captains', colors: { Suit: '#a9adb3', Pinstripes: '#8a8f97', Panels: '#1f3557', Numbers: '#1f3557', Trim: '#f1efe9', Helmet: '#1f3557', Pack: '#a9adb3', Gloves: '#a9adb3', Palms: '#1f3557', Boots: '#1f3557', Crest: '#1f3557', Glow: '#9fd0ff', Metal: '#d5d9df' }, shows: ['#a9adb3', '#1f3557', '#f1efe9'] },
  { id: 'nebulas', name: 'Nebulas', team: 'Nebulas', shows: ['#e9e4f5', '#5b2fb0', '#8ff0ff'] },
  { id: 'pulsars', name: 'Pulsars', team: 'Pulsars', shows: ['#dfe9ef', '#0b5a78', '#5fffe0'] },
  { id: 'redgiant', name: 'Red Giants', team: 'Captains', colors: { Suit: '#a3171c', Pinstripes: '#e8b04a', Panels: '#3a0a0e', Numbers: '#ffd27a', Trim: '#2a0608', Helmet: '#a3171c', Pack: '#3a0a0e', Gloves: '#3a0a0e', Palms: '#e8b04a', Boots: '#3a0a0e', Crest: '#ffd27a', Glow: '#ff7a3a' }, shows: ['#a3171c', '#ffd27a', '#3a0a0e'] },
  { id: 'eclipse', name: 'Eclipse', team: 'Eclipse', shows: ['#1d1f26', '#e2b34e', '#ffd978'] },
  { id: 'hazmat', name: 'Hazmat', team: 'Captains', colors: { Suit: '#e6d21f', Pinstripes: '#23261c', Panels: '#23261c', Numbers: '#23261c', Trim: '#f4f1d8', Helmet: '#e6d21f', Pack: '#23261c', Gloves: '#23261c', Palms: '#7dff3a', Boots: '#23261c', Crest: '#23261c', Glow: '#7dff3a', Metal: '#8d9488' }, shows: ['#e6d21f', '#23261c', '#7dff3a'] },
  { id: 'gold', name: 'Gold Glove', team: 'Captains', colors: { Suit: '#c9952f', Pinstripes: '#f7dc8e', Panels: '#fff3cf', Numbers: '#fffaf0', Trim: '#5a3a08', Helmet: '#d9a53a', Pack: '#d9a53a', Gloves: '#fff3cf', Palms: '#c9952f', Boots: '#fff3cf', Crest: '#fffaf0', Glow: '#fff0b0', Joints: '#5a3a08', Metal: '#fff0c0' }, shows: ['#c9952f', '#fff3cf', '#5a3a08'] },
].map(Object.freeze));
