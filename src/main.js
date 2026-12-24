import { createGame } from './game.js';
import { createInput } from './input.js';
import { createMenu } from './menu.js';
import { createSave } from './progress.js';
import { createSound } from './sfx.js';
import { createUI } from './ui.js';

const $ = (id) => document.getElementById(id);

const ui = createUI();

async function boot() {
  const save = createSave();
  const { createWorld } = await import('./world.js');
  const world = await createWorld($('view'), ui.loading, { sky: save.data.settings.quality === 'fast' ? 2048 : 4096 }), { stage } = world, sound = createSound(), input = createInput(ui.root);
  const settle = () => { const o = save.data.settings; sound.levels(o); input.set(o); };
  const game = createGame({ world, ui, sound, input, save });
  const menu = createMenu({ save, pad: input.pad, on: {
    sound: () => sound.ui(), phase: () => game.S.phase, look: game.show, wear: game.wear,
    level: (id) => { save.data.level = id; save.save(); levels(); },
    setting: (k, v) => { save.data.settings[k] = v; save.save(); settle(); if (k === 'quality') finest(); },
    reset: () => { save.reset(); game.dress(); levels(); menu.badge(); },
  } });
  const levels = () => ui.levels(save.data, (id) => { sound.ui(); save.data.level = id; save.save(); levels(); [...$('levels').children].find((b) => b.getAttribute('aria-pressed') === 'true')?.focus({ preventScroll: true }); });
  ui.news = menu.badge;
  settle(); game.dress(); levels(); game.title();

  // The picture is drawn as finely as the machine keeps up with.
  const most = () => Math.min(devicePixelRatio || 1, 2);
  let ratio = most(), slow = 0, quick = 0, last = 0;
  const finest = () => { ratio = save.data.settings.quality === 'fast' ? Math.min(0.75, most()) : most(); slow = quick = 0; stage.renderer.setPixelRatio(ratio); };
  if (save.data.settings.quality === 'fast') finest();
  const pace = (ms) => {
    if (save.data.settings.quality !== 'auto') return;
    slow = ms > 24 ? slow + 1 : Math.max(0, slow - 1); quick = ms < 14 ? quick + 1 : 0;
    if (slow > 24 && ratio > 0.6) { ratio = Math.max(0.6, ratio * 0.82); slow = 0; stage.renderer.setPixelRatio(ratio); }
    else if (quick > 420 && ratio < most()) { ratio = Math.min(most(), ratio * 1.12); quick = 0; stage.renderer.setPixelRatio(ratio); }
  };
  const draw = (dt) => { game.step(dt); world.film.render(dt); };
  const loop = (now) => { const ms = last ? now - last : 16; last = now; if (ms < 250 && !document.hidden) pace(ms); input.poll(Math.min(100, ms)); draw(Math.min(0.05, ms / 1000)); };
  draw(0.016);
  ui.ready();
  stage.renderer.setAnimationLoop(loop);

  const begin = (mode) => { sound.start(); sound.ui(); game.begin(mode); if (sound.waiting && input.device() === 'pad') ui.toast('Click the game once for sound', 'Browsers ask for it'); };
  Object.assign(input.on, {
    press: game.press, tap: game.tap, mode: game.swapMode, bat: game.nextBat,
    pause: () => game.pause(!game.S.paused),
    locker: () => { if (menu.open) { if (menu.tab === 'locker') menu.close(); else menu.show('locker'); return; } game.pause(true); if (menu.scope()) { sound.ui(); menu.show('locker'); } },
    inMenu: () => Boolean(menu.scope()), move: menu.move, choose: menu.press, turn: (by) => { if (menu.open) menu.turn(by); },
    /** Out of whatever is up; false if there is nothing to come out of. */
    back: () => { if (menu.open) { sound.ui(); menu.close(); return true; } if (game.S.paused) { game.pause(false); return true; } if (game.S.phase === 'over') { game.title(); levels(); return true; } return game.S.phase === 'title'; },
    start: () => { if (menu.open) menu.close(); else if (game.S.paused) game.pause(false); else if (game.S.phase === 'over') begin(); else if (!$('start').disabled) begin('remote'); },
    device: (kind) => { ui.root.classList.toggle('pad', kind === 'pad'); game.advise(); },
  });
  // A click or a key is what lets a browser be heard, whatever started the game.
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, () => { if (sound.waiting && !game.S.paused) sound.start(); });
  addEventListener('gamepadconnected', () => { ui.toast('Controller connected', 'Press any button'); menu.draw(); });
  addEventListener('gamepaddisconnected', () => { ui.toast('Controller disconnected'); if (input.device() === 'pad') game.pause(true); menu.draw(); });
  for (const [id, mode] of [['start', 'remote'], ['auto', 'auto']]) $(id).addEventListener('click', () => begin(mode));
  for (const b of $('mode').children) b.addEventListener('click', () => { sound.ui(); game.setMode(b.value); b.blur(); });
  $('again').addEventListener('click', () => begin());
  $('home').addEventListener('click', () => { sound.ui(); game.title(); levels(); });
  $('pause').addEventListener('click', () => game.pause(true));
  $('resume').addEventListener('click', () => game.pause(false));
  $('quit').addEventListener('click', () => { game.pause(false); game.title(); levels(); });
  $('mute').addEventListener('click', () => { const yes = !sound.muted; sound.mute(yes); $('mute').setAttribute('aria-pressed', String(yes)); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.pause(true); });
  globalThis.slam = { game, world, draw, save, menu, input, hold: () => stage.renderer.setAnimationLoop(null) };
}
// (After the first words are up.)
requestAnimationFrame(() => setTimeout(() => boot().catch((error) => { console.error(error); ui.failed('This needs WebGL 2, and the browser didn’t give it. Try another browser, or turn hardware acceleration on.'); }), 0));
