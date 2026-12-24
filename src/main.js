import { createGame } from './game.js';
import { createInput } from './input.js';
import { createSound } from './sfx.js';
import { createUI } from './ui.js';

const KEY = 'space-slam.best.', $ = (id) => document.getElementById(id);
const read = (mode) => { try { return Number(localStorage.getItem(KEY + mode)) || 0; } catch { return 0; } };
const word = (name) => { try { return localStorage.getItem(KEY + name); } catch { return null; } };
const keep = (mode, v) => { try { localStorage.setItem(KEY + mode, String(v)); } catch { /* Nowhere to keep it; it lasts as long as the page. */ } };

const ui = createUI();

async function boot() {
  const { createWorld } = await import('./world.js');
  const world = await createWorld($('view'), ui.loading), { stage } = world, sound = createSound(), input = createInput(ui.root);
  const game = createGame({ world, ui, sound, input, best: read, saveBest: keep, kept: { broken: read('broken'), bat: word('bat') }, keep });
  game.title();

  // The picture is drawn as finely as the machine keeps up with.
  let ratio = Math.min(devicePixelRatio || 1, 2), slow = 0, quick = 0, last = 0;
  const pace = (ms) => {
    slow = ms > 24 ? slow + 1 : Math.max(0, slow - 1); quick = ms < 14 ? quick + 1 : 0;
    if (slow > 24 && ratio > 0.6) { ratio = Math.max(0.6, ratio * 0.82); slow = 0; stage.renderer.setPixelRatio(ratio); }
    else if (quick > 420 && ratio < Math.min(devicePixelRatio || 1, 2)) { ratio = Math.min(devicePixelRatio || 1, 2, ratio * 1.12); quick = 0; stage.renderer.setPixelRatio(ratio); }
  };
  const draw = (dt) => { game.step(dt); world.film.render(dt); };
  const loop = (now) => { const ms = last ? now - last : 16; last = now; if (ms < 250 && !document.hidden) pace(ms); input.poll(); draw(Math.min(0.05, ms / 1000)); };
  draw(0.016);
  ui.ready();
  stage.renderer.setAnimationLoop(loop);

  input.on.press = game.press;
  input.on.tap = game.tap;
  input.on.mode = game.swapMode;
  input.on.bat = game.nextBat;
  $('rack').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { sound.ui(); game.arm(b.value); } });
  input.on.pause = () => game.pause(!game.S.paused);
  for (const [id, mode] of [['start', 'remote'], ['auto', 'auto']]) $(id).addEventListener('click', () => { sound.start(); sound.ui(); game.begin(mode); });
  for (const b of $('mode').children) b.addEventListener('click', () => { sound.ui(); game.setMode(b.value); b.blur(); });
  $('again').addEventListener('click', () => { sound.ui(); game.begin(); });
  $('pause').addEventListener('click', () => game.pause(true));
  $('resume').addEventListener('click', () => game.pause(false));
  $('quit').addEventListener('click', () => { game.pause(false); game.title(); });
  $('mute').addEventListener('click', () => { const yes = !sound.muted; sound.mute(yes); $('mute').setAttribute('aria-pressed', String(yes)); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(true); });
  globalThis.slam = { game, world, draw, hold: () => stage.renderer.setAnimationLoop(null) };
}
// (After the first words are up.)
requestAnimationFrame(() => setTimeout(() => boot().catch((error) => { console.error(error); ui.failed('This needs WebGL 2, and the browser didn’t give it. Try another browser, or turn hardware acceleration on.'); }), 0));
