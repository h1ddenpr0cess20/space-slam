/**
 * The game: pitches, swings, flights and what they break, and the camera that covers it all. Everything moves in
 * `step(dt)`, on two clocks: `wall`, the player's, and the story's, which slows down when something is worth seeing.
 */
import { SWING } from './captain.js';
import { BATS } from './bats.js';
import { AIM, FACING, KM, REACH, ZONE, offBy, NOVA, contact, deep, multiplier, rangeOf, rank, wrap } from './rules.js';
import { LEVELS, LOCKER, SLOTS, better, isOpen, itemOf, medalFor, openItems } from './progress.js';
import { PITCHES, SECTORS, pitchList } from './sectors.js';
import { clamp, damp, lerp, smooth, spread } from './util.js';

const EXPLOSIONS = { rock: ['#ffc48a', '#b0563a'], terra: ['#8fd8ff', '#ff7a3a'], gas: ['#ffdca0', '#e0587a'], lava: ['#ffb14a', '#e02a12'], ice: ['#d8f8ff', '#4a9cff'], star: ['#ffe9b0', '#ff3a1a'], station: ['#ffc070', '#5fc8ff'], board: ['#ffd24a', '#ff6a3a'], pulsar: ['#ffffff', '#6aa8ff'], comet: ['#d8ffff', '#4ad0ff'], galaxy: ['#ffe8ff', '#7a6aff'], hole: ['#ffc070', '#6a4aff'] };
/** How far over the satellite a ball goes out. */
const LOFT = 0.12;

export function createGame({ world, ui, sound, input, save }) {
  const { GFX, stage, captain, satellite, comet, sparks, blasts, sky, film, blaze, bat, rock } = world, { camera } = stage, V = (x = 0, y = 0, z = 0) => new GFX.Vector3(x, y, z);
  const S = { phase: 'title', t: 0, wall: 0, time: 0, scale: 1, sector: 0, pitch: 0, score: 0, combo: 0, nova: 0, best: 0, stats: null, shot: 'title', shotT: 0, trauma: 0, flash: 0, ink: 0, paused: false, mode: 'remote', face: 0, view: 0, tilt: 0, called: false, bat: BATS[0], level: LEVELS.rookie, stay: 15, pitches: [], look: null };
  /** The player's options, as they are now. */
  const opt = () => save.data.settings;
  const cross = V(), muzzle = V(), spot = V(), at0 = V(), eye = V(), look = V(), wantEye = V(), wantLook = V(), a = V(), b = V(), c = V(), dir = V(), side = V(), UP = V(0, 1, 0);
  /** Where the bat will go, in his own frame: across, and up. */
  const aim = { x: 0, y: (ZONE.low + ZONE.high) / 2 }, PLANE = -0.5;
  const push = { x: 0, y: 0 }, lens = { fov: 40, roll: 0 };
  let ball = null, flight = null, hit = null, swung = null, stand = V(-0.85, 0, 0), standTo = V(-0.85, 0, 0), levelTo = 0.5, jumping = null, roam = null, lock = null, quiet = false, told = new Set(openItems(save.data));

  const go = (phase) => { S.phase = phase; S.t = 0; };
  const cut = (shot) => { S.shot = shot; S.shotT = 0; S.cut = true; };
  const shake = (v) => { S.trauma = Math.min(1.2, Math.max(S.trauma, v * opt().shake)); if (opt().rumble && v > 0.15 && !quiet) input.jolt(v, S.wall * 1000); };
  const screen = (p, out = a) => { out.copy(p).project(camera); return out.z > 1 ? null : { x: (out.x + 1) / 2 * stage.renderer._width, y: (1 - out.y) / 2 * stage.renderer._height }; };
  /** From his own frame, in which the pitch comes down -z, to the world's; and the way out along the pitch. */
  const out = (v, around = S.face) => v.applyAxisAngle(UP, -around);
  const line = (v, around, up) => v.set(Math.sin(around) * Math.cos(up), Math.sin(up), -Math.cos(around) * Math.cos(up));
  const add = (points) => { const v = Math.round(points * multiplier(S.combo) / 10) * 10; S.score += v; ui.score(S.score); return v; };

  /** Adds to a lifetime number, and says so if it has opened something. */
  function count(stat, by) {
    save.count(stat, by);
    for (const key of openItems(save.data)) {
      if (told.has(key)) continue;
      told.add(key); S.fresh.push(key);
      const [slot, id] = key.split(':');
      ui.toast(`Unlocked: ${itemOf(slot, id).name}`, SLOTS[slot]);
      sound.unlock(); ui.news();
    }
  }
  /** What to press, on whatever is being played with. */
  const words = (touch, mouse, pad) => ({ touch, mouse, pad })[input.device()];

  // ------------------------------------------------------------------ a pitch
  function ready() {
    if (S.pitch >= S.pitches.length || !world.planets.some((p) => p.alive)) { leave(); return; }
    go('ready');
    cut('plate');
    ui.cine(false); ui.broke(); ui.far(null); ui.ring(null);
    comet.hide(); bat.clear();
    captain.play('stance', { ease: 0.5 });
    const kind = PITCHES[S.pitches[S.pitch]];
    spot.set(spread(-0.24, 0.24), spread(ZONE.low + 0.06, ZONE.high - 0.06), PLANE); out(cross.copy(spot));
    ball = { kind, seconds: kind.time * (1 - S.sector * 0.06) * S.level.pace, u: 0, wind: Math.random() < 0.5 ? -1 : 1, t: 0 };
    swung = null; hit = null; flight = null;
    ui.balls(S.pitch + 1, S.pitches.length);
    satellite.charge = 0;
    S.called = false;
    input.drag();
    if (S.mode === 'auto') {
      // Off round the sky by itself, further every time, and it does not wait for him.
      const n = Math.min(S.pitch, 9) + S.sector * 7, way = Math.random() < 0.5 ? -1 : 1;
      roam = { from: satellite.around, up0: satellite.up, to: satellite.around + way * spread(0.5, Math.min(3, 0.9 + n * 0.2)), up1: spread(0.08, Math.min(1, 0.35 + n * 0.05)), wait: (3.6 - S.sector * 0.5) * S.level.wait };
    }
    sound.drive(0.55 + S.sector * 0.12);
    if (S.nova >= 1) sound.nova();
    advise();
  }
  /** The line of advice under the picture. */
  function advise() {
    const early = S.sector === 0 && S.pitch < 3, last = S.pitch === S.pitches.length - 1 && S.sector + 1 < SECTORS.length, { a: throws } = input.pad.names;
    if (S.phase === 'pitch') { ui.hint(S.pitch < 2 && S.sector === 0 ? words('Tap the ball\'s ring in the zone as it closes', 'Put your ring on the ball\'s, and click as it closes', `Move your ring onto the ball's with the stick. ${throws} as it closes.`) : ''); return; }
    if (S.phase !== 'ready') return;
    if (S.nova >= 1) ui.hint('Nova ready: this one can break anything');
    else if (last) ui.hint('Last pitch here. The next sector is after this one.');
    else if (!early) ui.hint('');
    else if (S.mode === 'auto') ui.hint(words('Drag to turn and face the satellite', 'Turn to face the satellite: A and D, or drag', 'Turn to face the satellite: left stick'));
    else ui.hint(words('Drag to fly the satellite. Tap to throw.', 'Fly the satellite with WASD or drag. Click or Space to throw.', `Fly the satellite with the left stick. ${throws} to throw.`));
  }
  function throwIt() {
    go('pitch');
    satellite.group.updateMatrixWorld(true);
    muzzle.copy(satellite.muzzle());
    satellite.fire();
    sound.fire(1.4 / ball.seconds);
    advise();
    a.copy(muzzle).multiplyScalar(-1).normalize();
    const back = V().copy(a);
    ui.pitch(ball.kind.name);
    comet.ignite('pitch'); comet.cut(); comet.show();
    comet.wantSize = comet.size = 1.7; comet.heat = comet.wantHeat = ball.kind.hot; comet.spin = 34;
    along(0, comet.position);
    sparks.burst(muzzle, 46, { speed: 9, way: back, cone: 0.8, colors: ['#ffb060', '#ffe0a0', '#6fdcff'], size: 0.05, life: 0.6, drag: 3, stretch: 0.03 });
    sparks.burst(muzzle, 8, { speed: 2.5, way: back, colors: ['#6a90c0', '#c08a60'], size: 0.4, life: 0.9, gas: true, grow: 2, power: 0.14, ahead: 0.1 });
  }
  /** Where the pitch is, `u` of the way in (1 is over the plate). */
  function along(u, to) {
    const p = at0.set(0, 0, 0);
    const bow = Math.sin(clamp(u) * Math.PI), w = ball.wind;
    if (ball.kind === PITCHES.orbiter) { const turn = u * 13; p.x += Math.cos(turn) * bow * 0.85 * w; p.y += Math.sin(turn) * bow * 0.7; }
    else if (ball.kind === PITCHES.drop) p.y += bow * 2.5 + Math.sin(clamp(u) * Math.PI * 2) * -0.5;
    else if (ball.kind === PITCHES.warp) { if (u < 0.6) p.x += w * 2.4 * smooth(0, 0.3, u); }
    else if (ball.kind === PITCHES.heater) p.x += bow * 0.35 * w;
    else if (ball.kind === PITCHES.drifter) p.y += Math.sin(u * 9) * bow * 0.25;
    out(p, satellite.around);
    return to.lerpVectors(muzzle, cross, u).add(p);
  }
  /** How far he is from facing whoever is throwing. */
  const turned = () => wrap(satellite.around - S.face);
  /** Has him stand, and hold the bat, to meet a ball at `p`. */
  function cover(p) {
    let low = 0, high = 1;
    for (let i = 0; i < 12; i++) { const m = (low + high) / 2; if (captain.sweetAt(m)[1] > p.y) low = m; else high = m; }
    levelTo = (low + high) / 2;
    const [sx, , sz] = captain.sweetAt(levelTo);
    standTo.set(p.x + sx, 0, PLANE + sz);
  }
  const keep = () => { aim.x = clamp(aim.x, -REACH.x, REACH.x); aim.y = clamp(aim.y, REACH.low, REACH.high); };
  /** Puts the ring under the mouse, or the finger. */
  function point() {
    const p = input.pointed();
    if (!p) return;
    a.set(p.x / stage.renderer._width * 2 - 1, 1 - p.y / stage.renderer._height * 2, 0.5).unproject(camera).sub(camera.position);
    out(a, -S.face); out(b.copy(camera.position), -S.face);
    const k = (PLANE - b.z) / a.z;
    if (k > 0) { aim.x = b.x + a.x * k; aim.y = b.y + a.y * k; keep(); }
  }
  function swing(at) {
    if (S.phase !== 'pitch' || swung) return;
    if (at === 'pointer') point();
    const off = offBy(aim, spot, S.level.help);
    const late = ball.t + SWING.contact - ball.seconds;
    swung = { at: 0, from: ball.u, result: contact(late, off, { combo: S.combo, nova: S.nova >= 1, turned: turned(), bat: S.bat }), late, off };
    cover(swung.result ? spot : aim);
    rock.reticle.flash({ perfect: '#ffd264', good: '#7cff8a', weak: '#ff9a4a' }[swung.result?.kind] ?? '#ff5a5a');
    captain.play('swing', { ease: 0.06 });
    bat.clear();
    sound.swing();
  }
  /** Pixels to a meter, where `p` is. */
  function perMeter(p) { const d = b.copy(p).sub(camera.position).length(); return stage.renderer._height / (2 * d * Math.tan(camera.fov * Math.PI / 360)); }

  function connect() {
    const { kind, energy, yaw } = swung.result, nova = S.nova >= 1, name = kind === 'weak' ? 'weak' : S.bat.fire ?? (nova ? 'nova' : kind);
    comet.position.copy(cross);
    S.combo++;
    S.nova = nova ? 0 : Math.min(1, S.nova + NOVA[kind] * S.bat.nova);
    S.stats.hits++; count('hits'); if (kind === 'perfect') { S.stats.perfect++; count('perfects'); } if (nova) count('novas');
    ui.mult(multiplier(S.combo)); ui.nova(S.nova); ui.ring(null); ui.hint('');
    ui.call(nova ? 'Nova!' : kind === 'perfect' ? 'Perfect!' : kind === 'good' ? (Math.abs(swung.late) < 0.045 ? 'Good' : swung.late < 0 ? 'Good, early' : 'Good, late') : swung.late < 0 ? 'Too early' : 'Too late', nova ? 'nova' : kind);
    sound.crack(name, S.bat.ring, S.bat.fire === 'nuclear');
    ui.cine(true);
    comet.ignite(name === 'weak' ? 'weak' : name);
    const f = comet.fire, great = kind === 'perfect' || nova || (S.bat.fire && kind !== 'weak');
    sparks.burst(cross, great ? 190 : kind === 'good' ? 90 : 30, { speed: great ? 17 : 10, way: out(V(0, 0.15, -1)), cone: 1.3, colors: [f.head, f.flame, f.tail, f.ion], size: 0.016, life: 0.9, drag: 2.4, stretch: 0.012, power: 1, ahead: 0.03 });
    sparks.burst(cross, great ? 9 : 4, { speed: 2.6, colors: [f.flame, f.tail], size: 0.24, life: 0.8, gas: true, grow: 2.5, power: 0.16, ahead: 0.1 });
    if (kind !== 'weak') blasts.add(cross, great ? 0.3 : 0.17, f.flame, f.tail, { power: great ? 1 : 0.7, rate: great ? 1.1 : 1.6, life: 3 });
    shake(great ? 0.9 : kind === 'good' ? 0.5 : 0.2);
    S.flash = !opt().flashing ? 0 : great ? 0.45 : 0.15;
    S.ink = great && opt().flashing ? 1 : 0;
    film.uniforms.shockP.value = great ? 1 : 0.35; film.uniforms.shockR.value = 0.02;
    // Off it goes: as it was timed, a little up, and then as it is steered.
    // Perfect goes where he faces, just over the satellite; early or late, to one side of it.
    line(dir, S.face + yaw * (kind === 'perfect' ? 0.15 : 1), satellite.up + LOFT + (kind === 'weak' ? 0.16 : 0));
    flight = { kind: name, energy, dir: V().copy(dir), speed: 34, gone: 0, range: rangeOf(energy), t: 0, broke: 0, popped: 0, target: null, passed: new Set() };
    if (kind !== 'weak') choose();
    go('impact');
    cut('impact');
  }
  /** What lies nearest a line out from `from` along `way`: what the ball will lean toward. */
  function nearest(from, way, reach, energy, skip) {
    let top = null, most = -0.3;
    for (const p of world.planets) {
      if (!p.alive || skip?.has(p)) continue;
      a.copy(p.position).sub(from);
      const far = a.length();
      if (far - p.radius > reach) continue;
      const off = Math.max(0, Math.acos(clamp(a.normalize().dot(way), -1, 1)) - Math.asin(Math.min(1, p.radius / far)));
      const worth = -off + (energy >= p.tough ? 0.03 : 0) - far * 2e-6;
      if (off < 0.27 && worth > most) { most = worth; top = p; }
    }
    return top;
  }
  function choose() { flight.target = nearest(comet.position, flight.dir, flight.range - flight.gone, flight.energy, flight.passed); }

  function miss() {
    S.combo = 0; S.stats.misses++;
    ui.mult(1); ui.ring(null); ui.hint('');
    ui.call(swung ? (Math.abs(turned()) > FACING.weak ? 'Wrong way!' : swung.off > AIM.weak ? (Math.abs(aim.y - spot.y) > Math.abs(aim.x - spot.x) ? (aim.y > spot.y ? 'Swung over it' : 'Swung under it') : aim.x > spot.x ? 'Too far outside' : 'Too far inside') : swung.late < 0 ? 'Way early' : 'Way late') : 'Watched it', 'miss');
    sound.whiff();
    go('missed');
  }

  // ------------------------------------------------------------------ a flight
  function fly(dt, wall) {
    const f = flight;
    f.t += dt;
    const top = (105 + 105 * Math.min(1.6, f.energy) + f.t * 40 + f.t * f.t * f.t * 14) * (f.kind === 'weak' ? 0.4 : 1);
    f.speed = lerp(f.speed, top, damp(0.95, dt));
    // Steering, and the pull of what it is making for.
    const s = input.steer();
    side.crossVectors(f.dir, UP).normalize(); b.crossVectors(side, f.dir).normalize();
    if (f.kind !== 'weak') f.dir.addScaledVector(side, s.x * 0.62 * dt).addScaledVector(b, s.y * 0.5 * dt).normalize();
    if (Math.abs(s.x) + Math.abs(s.y) > 0.35 && f.kind !== 'weak') choose();
    if (f.target?.alive) {
      a.copy(f.target.position).sub(comet.position);
      const far = a.length(), cos = a.normalize().dot(f.dir);
      if (cos < 0.2) { f.passed.add(f.target); f.target = null; choose(); }
      else f.dir.lerp(a, damp(0.55 + 260 / (far + 60), dt)).normalize();
    }
    const go0 = f.speed * dt;
    comet.velocity.copy(f.dir).multiplyScalar(f.speed);
    comet.position.addScaledVector(f.dir, go0);
    f.gone += go0;
    // Out past the satellite, through the edge of its field.
    if (!f.grazed && comet.position.length() > 24) { f.grazed = true; satellite.strike(comet.position, comet.fire.flame); sound.zap(); shake(0.35); sparks.burst(comet.position, 40, { speed: 14, colors: ['#8fd8ff', '#ffffff', comet.fire.flame], size: 0.06, life: 0.7, drag: 2, stretch: 0.03, ahead: 0.05 }); }
    comet.wantHeat = (f.kind === 'weak' ? 0.35 : f.kind === 'good' ? 0.75 : f.kind === 'nuclear' ? 1.25 : 1.05) * (1 - smooth(f.range * 0.86, f.range, f.gone));
    comet.wantSize = Math.min(2 + f.gone * 0.16, f.kind === 'weak' ? 6 : 10 + f.energy * 3);
    if (S.phase === 'flight') ui.far(f.gone * KM);
    // Dust going by, so that it is seen to be fast.
    for (let n = 0; n < 5; n++) if (Math.random() < wall * 40) { a.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(56).addScaledVector(f.dir, 60 + Math.random() * 60).add(comet.position); sparks.add({ p: a, v: b.copy(f.dir).multiplyScalar(-6), life: 1.1, size: 0.09, color: '#a8c8ff', power: 0.7, stretch: 0.25 }); }
    for (const r of world.rocks) if (r.live && r.p.distanceTo(comet.position) < r.r + 4 + go0) {
      r.live = false; f.popped++; S.stats.rocks++; count('rocks');
      add(100); sound.pop(); shake(0.3);
      blasts.add(r.p, r.r * 1.4, comet.fire.flame, comet.fire.tail, { life: 1.6, rate: 2, power: 0.8 });
      sparks.burst(r.p, 26, { speed: 40, colors: ['#d8b090', comet.fire.flame], size: 0.14, life: 0.8, stretch: 0.02, drag: 1, ahead: 0.05 });
    }
    for (const p of world.planets) {
      if (!p.alive) continue;
      a.copy(p.position).sub(comet.position);
      const near = a.dot(f.dir), gap = a.length() - p.radius, off = Math.sqrt(Math.max(0, a.lengthSq() - near * near));
      if (off < p.radius * 1.02 && near > 0 && gap < (S.phase === 'smash' ? go0 : p.radius * 1.35 + f.speed * 0.05 + go0)) {
        if (S.phase !== 'smash') { f.prey = p; go('smash'); f.stage = 'closing'; framing(p); cut('wide'); ui.far(null); break; }
        else if (p === f.prey && f.stage === 'closing') strike(p);
      }
    }
    if (S.phase === 'flight' && f.gone > f.range) { finish(f.broke ? null : 'burnout'); }
  }
  /** Where the big picture of a planet is taken from. */
  function framing(p) {
    side.crossVectors(flight.dir, UP).normalize();
    const s = p.position.x > 0 ? -1 : 1, tall = Math.max(1, 1.35 / camera.aspect);
    hit = { planet: p, eye: V().copy(p.position).addScaledVector(flight.dir, -p.radius * 3.0 * tall).addScaledVector(side, s * p.radius * 2.1 * tall).addScaledVector(UP, p.radius * 0.75), side: V().copy(side).multiplyScalar(s), at: V(), t: 0 };
  }
  function strike(p) {
    const f = flight;
    a.copy(p.position).sub(comet.position);
    const near = a.dot(f.dir), off = a.lengthSq() - near * near;
    comet.position.addScaledVector(f.dir, near - Math.sqrt(Math.max(0, p.radius * p.radius - off)));
    hit.at.copy(comet.position);
    p.struck(hit.at);
    if (p.swallow) {
      // Nothing comes back out of this one, but it pays, and it leaves the bat charged.
      f.stage = 'broken'; f.st = 0; f.energy = 0; f.passed.add(p); f.broke++;
      S.stats.far = Math.max(S.stats.far, f.gone); count('longest', f.gone * KM);
      p.swallow(); comet.hide();
      S.nova = 1; ui.nova(1); sound.boom(1); sound.nova(); shake(0.7);
      film.uniforms.middle.value.set(0.5, 0.5); film.uniforms.shockP.value = 1; film.uniforms.shockR.value = 0.03;
      ui.broke(`Swallowed by ${p.spec.name.split(',')[0]}`, `+${ui.number(add(p.spec.points + deep(f.gone)))}, and Nova is ready`);
      return;
    }
    S.stats.far = Math.max(S.stats.far, f.gone); count('longest', f.gone * KM);
    const [one, two] = EXPLOSIONS[p.spec.kind];
    side.copy(hit.at).sub(p.position).normalize();
    sparks.burst(hit.at, 120, { speed: p.radius * 1.5, way: side, cone: 0.9, colors: [one, two, '#ffffff'], size: p.radius * 0.011, life: 1.6, drag: 1.2, stretch: 0.02, power: 1, ahead: 0.1 });
    if (f.energy >= p.tough) {
      f.stage = 'cracking'; f.st = 0;
      blasts.add(hit.at, p.radius * 0.2, '#fff0c8', one, { rate: 1.1, life: 2.4 });
      sound.crumble(); shake(0.6);
      S.flash = opt().flashing ? 0.35 : 0;
      comet.group.visible = false;
    } else {
      f.stage = 'held'; f.st = 0;
      const was = p.tough;
      p.wound(f.energy * 0.62);
      blasts.add(hit.at, p.radius * 0.42, one, two, { rate: 1, life: 3 });
      sparks.burst(hit.at, 16, { speed: p.radius * 0.5, way: side, colors: [one, two], size: p.radius * 0.2, life: 2, gas: true, grow: 2, power: 0.14 });
      sound.thud(); sound.boom(0.45); shake(0.55);
      comet.hide();
      const got = add(p.spec.points * 0.2 * Math.min(1, f.energy / was) + deep(f.gone));
      ui.broke(`${p.spec.name} holds`, `Cracked, +${ui.number(got)}`);
    }
  }
  function breakUp(p) {
    const f = flight, [one, two] = f.kind === 'nuclear' ? ['#c8ff7a', '#1fae4a'] : EXPLOSIONS[p.spec.kind], star = p.spec.kind === 'star' || p.spec.kind === 'pulsar';
    p.shatter();
    f.stage = 'broken'; f.st = 0;
    f.broke++; S.stats.planets++;
    count('broken');
    f.energy -= p.tough;
    f.passed.add(p); f.target = null;
    S.nova = Math.min(1, S.nova + NOVA.shatter); ui.nova(S.nova);
    S.flash = !opt().flashing ? 0.08 : star ? 1 : 0.7; shake(1.2);
    const at = screen(p.position); film.uniforms.middle.value.set(at ? at.x / stage.renderer._width : 0.5, at ? 1 - at.y / stage.renderer._height : 0.5);
    film.uniforms.shockP.value = 1; film.uniforms.shockR.value = 0.05;
    blasts.add(p.position, p.radius * (star ? 1.8 : p.spec.kind === 'galaxy' ? 0.14 : ['board', 'station'].includes(p.spec.kind) ? 0.6 : 1.35), one, two, { ring: !['board', 'station'].includes(p.spec.kind), rate: star ? 0.6 : 0.85, life: 8, power: p.spec.kind === 'galaxy' ? 0.6 : 1.05 });
    sparks.burst(p.position, 380, { speed: p.radius * 2.6, colors: [one, two, '#ffffff', p.spec.colors?.[2] ?? one], size: p.radius * 0.008, life: 3.4, drag: 0.6, stretch: 0.016, power: 1, ahead: 0.3 });
    if (p.spec.kind !== 'galaxy') sparks.burst(p.position, 26, { speed: p.radius * 1.1, colors: [one, two], size: p.radius * 0.4, life: 3, drag: 0.6, gas: true, grow: 1.6, power: 0.1, ahead: 0.7 });
    sound.boom(star ? 1.8 : 1.15); sound.points(p.spec.points > 8000);
    const got = add(p.spec.points * f.broke + deep(f.gone));
    ui.broke(star ? 'Supernova' : `${p.spec.name.split(',')[0]} ${p.spec.verb ?? 'shattered'}`, `+${ui.number(got)}${f.broke > 1 ? `, ${f.broke} in one swing` : ''}`);
  }
  function smash(dt) {
    const f = flight, p = f.prey;
    if (f.stage === 'closing') { fly(dt, 0); if (S.t > 3 && f.stage === 'closing') { flight.passed.add(p); go('flight'); cut('chase'); } return; }
    f.st += dt;
    if (f.stage === 'cracking') { p.split(clamp(f.st / 0.5) ** 1.4); shake(0.35 + f.st * 0.5); if (f.st > 0.52) breakUp(p); return; }
    if (f.stage === 'held') { if (f.st > 1.7) finish(); return; }
    // It is through, and may have something left for another.
    if (f.energy > 0.3 && f.st > 1.25 && !f.on) {
      f.on = true;
      choose();
      if (flight.target) { comet.position.copy(p.position).addScaledVector(f.dir, p.radius * 1.2); f.range = Math.max(f.range, f.gone + rangeOf(f.energy)); comet.cut(); comet.show(); go('flight'); cut('chase'); ui.broke(); f.on = false; sound.fly(1.6); return; }
    }
    if (f.st > 2.5) finish('watch');
  }
  function finish(how) {
    const f = flight;
    if (how === 'burnout') {
      const got = add(deep(f.gone));
      S.stats.far = Math.max(S.stats.far, f.gone); count('longest', f.gone * KM);
      ui.broke(`${ui.number(f.gone * KM)} km`, `Deep space, +${ui.number(got)}`);
      blasts.add(comet.position, 5, comet.fire.flame, comet.fire.ion, { life: 2, rate: 1.4, power: 0.8 });
      comet.hide(); go('fizzled'); return;
    }
    if (how === 'watch') { ui.broke(); comet.hide(); go('watch'); cut('watch'); captain.play('win', { ease: 0.2 }); return; }
    next();
  }
  function next() { S.pitch++; ready(); }

  // ------------------------------------------------------------------ between sectors
  function leave() {
    ui.broke(); ui.far(null); ui.hint(''); ui.ring(null); comet.hide();
    const left = S.pitches.length - S.pitch;
    if (!world.planets.some((p) => p.alive)) { const got = add(8000 + left * 1200); ui.broke('Sector cleared', `+${ui.number(got)}`); }
    if (S.sector + 1 >= SECTORS.length) { over(); return; }
    jumping = { to: S.sector + 1, done: false };
    go('jump'); cut('jump');
    ui.cine(true); sound.jump();
    captain.play('idle', { ease: 0.6 });
  }
  function over() {
    go('over'); cut('title'); S.face = S.view = 0; satellite.around = 0; satellite.up = 0.14;
    captain.play('win', { ease: 0.4 });
    sound.drive(0.45);
    const s = S.stats, d = save.data, medal = medalFor(S.score, S.played, S.stay), first = !d.medals[S.played] && medal, now = `${S.played}.${S.mode}`, record = S.score > (d.best[now] ?? 0);
    if (record) d.best[now] = S.score;
    if (medal) d.medals[S.played] = better(d.medals[S.played], medal);
    count('games'); if (medal === 'gold') count('golds');
    save.save();
    ui.cine(true);
    ui.card({ rank: rank(S.score, S.stay), score: S.score, best: record, medal, level: S.played, stay: S.stay, opened: first ? S.played : null, fresh: S.fresh.map((k) => k.split(':')), stats: [['Things shattered', s.planets], ['Perfect hits', s.perfect], ['Hits', `${s.hits} of ${s.hits + s.misses}`], ['Longest ball', `${ui.number(s.far * KM)} km`], ['Rocks burst', s.rocks]] });
  }
  /** Puts something from the locker on him, or in his hands, or round the satellite. */
  function put(slot, id) {
    const o = itemOf(slot, id);
    if (slot === 'bat') { S.bat = o; captain.take(id); }
    else if (slot === 'suit') captain.wear(id);
    else if (slot === 'ball') comet.cover(id);
    else if (slot === 'field') satellite.tint(o.shows);
    else { comet.burn(o.fire ?? null); if (S.look) comet.ignite('perfect'); }
  }
  function wear(slot, id) {
    if (!isOpen(save.data, slot, itemOf(slot, id))) return;
    save.data.loadout[slot] = id; save.save(); put(slot, id);
  }
  /** Turns the title's camera on what a shelf of the locker holds; null is back to him. */
  function show(slot) {
    if (!['title', 'over'].includes(S.phase)) slot = null;
    if (slot === S.look) return;
    S.look = slot;
    comet.hide(); captain.play(S.phase === 'over' ? 'win' : 'idle', { ease: 0.5 });
    satellite.around = slot === 'field' ? -0.58 : 0; satellite.up = 0.14;
    if (slot === 'ball' || slot === 'fire') { comet.ignite('perfect'); comet.heat = comet.wantHeat = slot === 'fire' ? 0.8 : 0; comet.size = comet.wantSize = slot === 'fire' ? 2.4 : 6; comet.spin = slot === 'fire' ? 20 : 0.9; }
    S.cut = true; S.shotT = 0;
  }
  function begin(mode = S.mode) {
    setMode(mode);
    S.played = save.data.level; S.level = LEVELS[S.played]; S.stay = opt().stay; S.pitches = pitchList(0, S.stay); S.fresh = []; show(null);
    satellite.around = 0; satellite.up = 0.14; S.face = 0; S.view = 0;
    Object.assign(S, { sector: 0, pitch: 0, score: 0, combo: 0, nova: 0, stats: { hits: 0, misses: 0, perfect: 0, planets: 0, far: 0, rocks: 0 } });
    world.enter(0);
    ui.title(false); ui.closeCard(); ui.score(0); ui.mult(1); ui.nova(0); ui.sector(SECTORS[0].name); ui.balls(1, S.stay);
    go('intro'); cut('intro');
    captain.play('stance', { ease: 0.7 });
    sound.drive(0.55);
  }
  /** Who flies the satellite: 'remote', the player, who then calls for the pitch; or 'auto', itself. */
  function setMode(mode) { S.mode = mode; ui.mode(mode); if (S.phase === 'ready') ready(); }
  function title() { show(null); S.face = S.view = 0; satellite.around = 0; satellite.up = 0.14; for (const p of world.planets) ui.tag(p, null); go('title'); cut('title'); comet.hide(); bat.clear(); ui.ring(null); ui.broke(); ui.far(null); ui.hint(''); ui.cine(false); ui.closeCard(); ui.title(true); captain.play('idle', { ease: 0.5 }); sound.drive(0.35); }

  // ------------------------------------------------------------------ the camera
  /** The locker's own pictures. What is shown stands to the right of the shelves, or, on an upright screen, above them. */
  function lookAt(t) {
    const up = camera.aspect < 0.8, W = stage.renderer._width, open = up ? 0 : Math.min(620, W) / W, high = Math.tan(21 * Math.PI / 180), wide = high * camera.aspect;
    // What it is, how far it reaches across and up, and which way round it is seen from.
    const [half, rise, u] = { bat: [0.4, 0.62, -0.35 + Math.sin(t * 0.4) * 0.4], suit: [0.62, 1.12, t * 0.45], ball: [0.3, 0.3, -0.2 + Math.sin(t * 0.35) * 0.3], fire: [2.3, 1.3, 0.3], field: [9.6, 5, satellite.around + Math.PI] }[S.look];
    if (S.look === 'bat') a.set(0, 0.44, 0).applyMatrix4(captain.bat.group.matrixWorld); else if (S.look === 'field') a.copy(satellite.home); else a.set(stand.x, { suit: 0.98, ball: 1.35, fire: 1.1 }[S.look], S.look === 'ball' ? -1.2 : 0);
    const far = Math.max(half / ((1 - open) * wide), rise / (high * (up ? 0.42 : 1))) * 1.12;
    wantEye.set(a.x + Math.sin(u) * far, a.y + (S.look === 'field' ? -2 : 0.08), a.z - Math.cos(u) * far);
    side.set(-Math.cos(u), 0, -Math.sin(u));
    wantLook.copy(a).addScaledVector(side, -open * wide * far).addScaledVector(UP, up ? -0.58 * high * far : 0);
  }

  // ------------------------------------------------------------------ what each shot is
  function shoot(wall, dt) {
    S.shotT += wall;
    const t = S.shotT, tall = clamp(1.3 / camera.aspect, 1, 2.2);
    let fov = 42, roll = 0, quick = 6;
    switch (S.shot) {
      case 'title': {
        if (S.look) { lookAt(t); fov = 42; quick = 5; break; }
        // From out in front and low, and slowly round him, with home behind.
        const u = Math.sin(t * 0.1 + 0.4) * 0.42 - 0.35, far = 3.5 * (tall > 1 ? 1.28 : 1);
        wantEye.set(stand.x + Math.sin(u) * far, 0.72 + Math.sin(t * 0.13) * 0.18, -Math.cos(u) * far);
        // He stands to the right of what is written (or, on an upright screen, above it).
        side.set(-Math.cos(u), 0, -Math.sin(u));
        wantLook.set(stand.x, tall > 1.15 ? 0.45 : 1.12, 0).addScaledVector(side, tall > 1.15 ? 0 : -0.92);
        fov = 42; quick = 2; break;
      }
      case 'intro': {
        const k = smooth(0, 2.6, t);
        wantEye.set(lerp(7, 0.55, k), lerp(5.5, 1.72, k), lerp(-13, 3.35, k)); wantLook.set(lerp(0, 0.05, k), lerp(1, 1.75, k), lerp(0, -12, k * k)); fov = lerp(56, 47, k); quick = 30; break;
      }
      case 'plate': {
        const near = S.phase === 'pitch' ? clamp(ball.u) : 0, high = Math.max(0, S.tilt - 0.14), up = 0.02 + high * 0.52;
        wantEye.set((tall > 1.2 ? -0.05 : 0.5) + Math.sin(S.time * 0.4) * 0.03, 1.68 - Math.sin(high) * 0.85 + Math.sin(S.time * 0.53) * 0.02, (tall > 1.2 ? 5.4 : 4.0) - near * 0.3);
        wantLook.set(wantEye.x - (tall > 1.2 ? 0.1 : 0.5), wantEye.y + Math.sin(up) * 16, wantEye.z - Math.cos(up) * 16); fov = (tall > 1.2 ? 58 : 48) + Math.sin(high) * (tall > 1.2 ? 32 : 42); quick = 5; break;
      }
      case 'impact': {
        const k = clamp(S.t / 0.05);
        wantEye.set(spot.x + 1.55 - k * 0.2, spot.y - 0.28, spot.z - 1.75 + k * 0.3); wantLook.set(spot.x - 0.22, spot.y + 0.13, spot.z + 0.1); fov = 44 - k * 6; roll = -0.09; quick = 40; break;
      }
      case 'whip': wantEye.set(1.5, 0.75, 3.3); out(wantLook.copy(comet.position), -S.view); fov = 52; quick = 24; break;
      case 'chase': {
        const f = flight, d = 7.2 + Math.min(5, f.speed * 0.016);
        side.crossVectors(f.dir, UP).normalize();
        wantEye.copy(comet.position).addScaledVector(f.dir, -d).addScaledVector(UP, 2.1).addScaledVector(side, Math.sin(f.t * 0.9) * 1.1);
        wantLook.copy(comet.position).addScaledVector(f.dir, 26).addScaledVector(UP, 1.2);
        fov = lerp(50, opt().rush ? 84 : 62, smooth(40, 330, f.speed)); roll = clamp(-input.steer().x * 0.16, -0.2, 0.2); quick = 30; break;
      }
      case 'wide': {
        const p = hit.planet, r = p.radius, k = smooth(0, 5, t);
        wantEye.copy(hit.eye).addScaledVector(hit.side, k * r * 0.5).addScaledVector(flight.dir, (flight.stage === 'cracking' ? 0.25 : 0) * r - k * r * 0.35);
        wantLook.copy(p.position); if (flight.stage === 'closing') wantLook.lerp(comet.position, 0.22);
        fov = flight.stage === 'cracking' ? 40 : 46; roll = 0.05; quick = 3.5; break;
      }
      case 'watch': {
        out(a.copy(hit?.planet.position ?? muzzle), -S.view).sub(stand).normalize();
        wantEye.copy(stand).addScaledVector(a, -3.1 - t * 0.12); wantEye.y = 0.5 + t * 0.05; b.crossVectors(a, UP).normalize(); wantEye.addScaledVector(b, 0.75);
        wantLook.copy(stand).addScaledVector(a, 30); wantLook.y = wantEye.y + (wantLook.y - wantEye.y) * 0.62 + 1.2; fov = (46 + a.y * 34) * (tall > 1.2 ? 1.15 : 1); quick = 8; break;
      }
      case 'jump': wantEye.set(0.6, 1.5, 4.4 - t * 0.5); wantLook.set(0, 2.1, -12); fov = 50 + (!opt().rush ? 0 : smooth(0.6, 1.9, t) * 45 * (1 - smooth(2.2, 2.9, t))); quick = 8; break;
      default:
    }
    if (S.cut) { eye.copy(wantEye); look.copy(wantLook); lens.fov = fov; lens.roll = roll; S.cut = false; }
    else { const k = damp(quick, wall); eye.lerp(wantEye, k); look.lerp(wantLook, k); lens.fov = lerp(lens.fov, fov, damp(Math.min(quick, 7), wall)); lens.roll = lerp(lens.roll, roll, damp(4, wall)); }
    S.trauma *= Math.exp(-wall * 2.6);
    const s = S.trauma * S.trauma, n = S.wall * 31, far = look.distanceTo(eye);
    // What is shot about the plate is framed in his frame, and turns with him.
    const about = ['chase', 'wide'].includes(S.shot) ? 0 : S.view;
    out(camera.position.copy(eye), about);
    out(a.copy(look), about);
    a.x += Math.sin(n * 1.1) * s * far * 0.022; a.y += Math.sin(n * 1.37 + 2) * s * far * 0.022;
    camera.up.set(0, 1, 0);
    camera.lookAt(a);
    const twist = lens.roll + Math.sin(n * 0.9) * s * 0.02;
    if (twist) { camera.up.set(Math.sin(twist), Math.cos(twist), 0); b.copy(a).sub(camera.position).normalize(); c.crossVectors(b, UP).normalize(); camera.up.copy(UP).multiplyScalar(Math.cos(twist)).addScaledVector(c, Math.sin(twist)); camera.lookAt(a); }
    camera.aspect = stage.renderer._width / stage.renderer._height;
    camera.fov = lens.fov;
    camera.near = S.shot === 'wide' ? Math.max(0.5, hit.planet.radius * 0.03) : S.shot === 'chase' ? 0.4 : S.shot === 'plate' ? 0.3 : 0.12;
    camera.far = 30000;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    return dt;
  }
  function finishFrame(wall, dt) {
    const u = film.uniforms, chase = S.shot === 'chase';
    S.flash *= Math.exp(-wall * 5.5);
    S.ink = Math.max(0, S.ink - wall * 9);
    u.flash.value = clamp(S.flash); u.ink.value = S.ink > 0.35 ? 1 : 0;
    if (chase) { sky.uniforms.warp.value.copy(flight.dir); sky.uniforms.jump.value = !opt().rush ? 0 : smooth(480, 2200, flight.speed) * 0.55; } else if (S.phase !== 'jump') sky.uniforms.jump.value = 0;
    const fast = chase ? smooth(80, 330, flight.speed) : S.phase === 'jump' ? sky.uniforms.jump.value : 0;
    u.rush.value = !opt().rush ? 0 : lerp(u.rush.value, fast * 0.75 + (S.phase === 'impact' && flight.kind !== 'weak' ? 0.35 : 0), damp(6, wall));
    u.fringe.value = 0.014 + S.trauma * 0.016 + u.rush.value * 0.02;
    if (chase || S.shot === 'jump') u.middle.value.set(0.5, 0.5);
    else if (S.shot === 'impact') { const p = screen(cross); if (p) u.middle.value.set(p.x / stage.renderer._width, 1 - p.y / stage.renderer._height); }
    u.shockR.value += wall * (0.5 + u.shockR.value) * 0.9; u.shockP.value *= Math.exp(-wall * 2.6);
    u.bars.value = lerp(u.bars.value, ['impact', 'whip', 'wide', 'watch', 'jump', 'intro', 'chase'].includes(S.shot) && camera.aspect > 1 ? 1 : 0, damp(5, wall));
    // The sun, if it is in the picture and nothing stands before it.
    a.copy(sky.uniforms.sun.value).multiplyScalar(12000).add(camera.position);
    const on = screen(a, b); let open = 0;
    if (on) {
      const x = on.x / stage.renderer._width, y = 1 - on.y / stage.renderer._height;
      u.sunAt.value.set(x, y);
      open = smooth(-0.12, 0.03, Math.min(x, 1 - x, y, 1 - y));
      for (const p of [...world.planets, world.home]) { if (!p.alive) continue; c.copy(p.position).sub(camera.position); const near = c.dot(sky.uniforms.sun.value); if (near > 0 && Math.sqrt(Math.max(0, c.lengthSq() - near * near)) < p.radius) open = 0; }
    }
    u.sunny.value = lerp(u.sunny.value, open, damp(10, wall));
    // The light of what burns, on him and on the rock.
    const lit = comet.group.visible && comet.position.length() < 40 ? comet.heat * (S.phase === 'impact' ? 11 : 6) : 0;
    blaze.intensity = lerp(blaze.intensity, lit, damp(20, dt || wall));
    blaze.color.set(comet.fire.flame);
    if (lit) blaze.position.copy(comet.position);
    else if (S.bat.fire === 'nuclear' && captain.group.visible) { blaze.color.set('#5dff2e'); blaze.position.set(0, 0.68, 0.12).applyMatrix4(captain.bat.group.matrixWorld); blaze.intensity = 1.1 + Math.sin(S.time * 3.1) * 0.35; }
  }

  // ------------------------------------------------------------------ a frame
  function step(wall) {
    if (S.paused) return;
    S.wall += wall;
    // How fast the story runs.
    let scale = 1;
    if (S.phase === 'impact') scale = flight.kind === 'weak' ? 0.6 : S.shotT < 0.13 ? 0.015 : flight.kind === 'good' ? 0.16 : 0.085;
    else if (S.phase === 'smash') scale = flight.stage === 'closing' ? 0.55 : flight.stage === 'cracking' ? 0.6 : flight.stage === 'broken' ? lerp(0.24, 0.9, smooth(0.1, 1.2, flight.st)) : 0.8;
    else if (S.phase === 'pitch' && S.nova >= 1) scale = 0.8;
    if (!opt().slowmo) scale = Math.max(scale, 0.5);
    if (scale !== S.scale) { S.scale = scale; sound.slow(scale); }
    const dt = wall * scale;
    S.time += dt; S.t += dt;

    switch (S.phase) {
      case 'intro': if (S.t > 2.7) ready(); break;
      case 'ready': {
        const auto = S.mode === 'auto', wind = auto ? roam.wait - 0.95 : 0;
        if (auto) { const k = smooth(0, 1, S.t / (roam.wait - 0.7)); satellite.around = lerp(roam.from, roam.to, k); satellite.up = lerp(roam.up0, roam.up1, k); if (S.t > wind) S.called = true; }
        if (S.called) { S.wind = (S.wind ?? 0) + dt; satellite.charge = smooth(0, 0.8, S.wind); if (!ball.hum) { ball.hum = true; sound.charge(); } if (S.wind > 0.85) { S.wind = 0; throwIt(); } }
        else S.wind = 0;
        break;
      }
      case 'pitch': {
        ball.t += dt;
        if (swung) {
          swung.at += dt;
          if (swung.result) { ball.u = lerp(swung.from, 1, clamp(swung.at / SWING.contact)); if (swung.at >= SWING.contact) { connect(); break; } }
          else ball.u = ball.t / ball.seconds;
        } else ball.u = ball.t / ball.seconds;
        if (ball.kind === PITCHES.warp) {
          const gone = ball.u > 0.36 && ball.u < 0.62;
          if (gone && comet.group.visible) { sparks.burst(comet.position, 40, { speed: 4, colors: ['#b48aff', '#6fdcff'], size: 0.06, life: 0.5, drag: 3 }); comet.hide(); }
          if (!gone && !comet.group.visible) { along(ball.u, comet.position); comet.cut(); comet.show(); sparks.burst(comet.position, 40, { speed: 4, colors: ['#b48aff', '#6fdcff'], size: 0.06, life: 0.5, drag: 3 }); }
        }
        a.copy(comet.position);
        along(ball.u, comet.position);
        if (dt > 0) comet.velocity.copy(comet.position).sub(a).multiplyScalar(1 / dt);
        if (ball.u > 0.45 && captain.state === 'stance') captain.play('load', { ease: 0.18 });
        if (!(swung?.result) && ball.t > ball.seconds + 0.16) miss();
        break;
      }
      case 'missed':
        comet.position.addScaledVector(comet.velocity, dt);
        if (S.t > 0.35) comet.hide();
        if (captain.state === 'load') captain.play('stance', { ease: 0.5 });
        if (S.t > 1.25) next();
        break;
      case 'impact':
        comet.velocity.copy(flight.dir).multiplyScalar(26);
        comet.position.addScaledVector(comet.velocity, dt);
        comet.wantHeat = flight.kind === 'weak' ? 0.4 : 1; comet.heat = lerp(comet.heat, comet.wantHeat, damp(12, wall));
        if (S.shotT > (flight.kind === 'weak' ? 0.35 : flight.kind === 'good' ? 0.75 : 1.05)) { go('flight'); cut('whip'); sound.fly(2.6); shake(0.5); }
        break;
      case 'flight':
        if (S.shot === 'whip' && S.shotT > 0.32) cut('chase');
        fly(dt, wall);
        break;
      case 'smash': smash(dt); break;
      case 'fizzled': if (S.t > 1.5) next(); break;
      case 'watch': if (S.t > 1.9) next(); break;
      case 'jump': {
        const j = sky.uniforms.jump;
        j.value = smooth(0.2, 1.5, S.t) * (1 - smooth(2.1, 2.9, S.t));
        line(sky.uniforms.warp.value, S.view, 0.12);
        for (const p of world.planets) if (S.t < 2 && S.t > 0.7) p.group.position.addScaledVector(sky.uniforms.warp.value, -dt * 2400 * S.t);
        film.uniforms.flash.value = 0;
        if (!jumping.done && S.t > 1.95) { jumping.done = true; S.flash = opt().flashing ? 1 : 0.2; S.sector = jumping.to; S.pitch = 0; S.pitches = pitchList(S.sector, S.stay); world.enter(S.sector); ui.sector(SECTORS[S.sector].name); ui.broke(SECTORS[S.sector].name, `Sector ${S.sector + 1} of ${SECTORS.length}`); shake(0.6); }
        if (S.t > 4) { j.value = 0; ready(); }
        break;
      }
      default:
    }

    // Who turns what: by remote the player flies the satellite and he keeps his eye on it; by itself, the player turns him.
    if (S.phase === 'ready' || S.phase === 'pitch' || S.phase === 'missed') {
      const flying = S.mode === 'remote', s = input.stick(flying, !flying), d = input.drag(flying), hold = S.mode === 'remote' ? S.phase === 'ready' && !S.called : S.phase !== 'missed';
      push.x = lerp(push.x, hold ? s.x : 0, damp(7, wall)); push.y = lerp(push.y, hold ? s.y : 0, damp(7, wall));
      if (S.mode === 'remote') {
        satellite.around += clamp(push.x, -2, 2) * 1.5 * wall + (hold ? d.x * 0.0052 : 0);
        satellite.up = clamp(satellite.up + push.y * 0.8 * wall - (hold ? d.y * 0.0036 : 0), 0.03, 1.28);
        S.face += wrap(satellite.around - S.face) * damp(9, wall);
        if (S.called || S.phase === 'pitch') S.face += wrap(satellite.around - S.face) * damp(20, wall);
      } else S.face += push.x * 2.5 * wall + (hold ? d.x * 0.006 : 0);
      // His ring in the zone. (What flies the satellite moves the ring instead, once it has thrown.)
      if (S.phase !== 'missed' && !swung) {
        const n = input.nudge(flying && !hold, hold && flying), v = (n.x || n.y ? 0.95 : 0) * opt().sense * wall;
        point();
        aim.x += n.x * v; aim.y += n.y * v; keep(); cover(aim);
      }
      S.view += wrap(S.face - S.view) * damp(S.mode === 'remote' ? 7 : 12, wall);
      S.tilt = lerp(S.tilt, satellite.up, damp(5, wall));
      if (Math.abs(push.x) + Math.abs(push.y) > 0.3 && S.mode === 'remote' && Math.random() < wall * 50) sparks.add({ p: a.copy(satellite.home), v: line(b, satellite.around - Math.sign(push.x) * 1.5, 0).multiplyScalar(5).addScaledVector(UP, -push.y * 4), life: 0.5, size: 0.16, color: '#8fd8ff', drag: 2, stretch: 0.05 });
    }
    out(cross.copy(spot));
    world.rock.box.rotation.y = -S.face;
    world.light(S.view);
    world.home.group.visible = S.phase === 'title' || S.phase === 'over';

    // Him. (Too far off to be seen, he is let be.)
    stand.lerp(standTo, damp(5, dt)); captain.level = lerp(captain.level, levelTo, damp(5, dt));
    if (S.phase === 'pitch' || S.phase === 'impact') { const k = S.phase === 'impact' ? 1 : damp(swung ? 40 : 14, dt); stand.lerp(standTo, k); captain.level = lerp(captain.level, levelTo, k); }
    out(captain.group.position.copy(stand)); captain.group.rotation.y = Math.PI - S.face;
    const near = !['chase', 'wide'].includes(S.shot);
    captain.group.visible = near;
    if (near) {
      captain.update(dt);
      captain.bat.setPower?.(S.phase === 'impact' ? 2 : 0.55 + Math.sin(S.time * 3.1) * 0.25 + (S.phase === 'pitch' ? 0.5 : 0));
      captain.glow(S.nova >= 1 ? 1.4 + Math.sin(S.time * 9) * 0.5 : 0.2);
      captain.group.updateMatrixWorld(true);
      const m = captain.bat.group.matrixWorld;
      if (captain.state === 'swing' && captain.clock < 0.42) { bat.push(V(0, 0.42, 0).applyMatrix4(m), V(0, 0.84, 0).applyMatrix4(m)); }
      else if (bat.pairs.length) bat.pairs.pop();
      const f = S.phase === 'impact' ? comet.fire : null;
      const green = S.bat.fire === 'nuclear'; bat.uniforms.colorA.value.set(f ? f.head : green ? '#eaffc0' : '#dff6ff'); bat.uniforms.colorB.value.set(f ? f.flame : green ? '#4dff1e' : '#3fa8e8');
      bat.uniforms.power.value = f ? 1.1 : 0.7; bat.uniforms.time.value += dt;
      bat.showPairs();
    } else bat.mesh.visible = false;
    if (S.look === 'fire' || S.look === 'ball') {
      const u = S.time * 2.1, r = S.look === 'fire' ? 1.25 : 0;
      a.copy(comet.position);
      comet.position.set(stand.x + Math.sin(u) * r, S.look === 'fire' ? 1.15 + Math.sin(u * 0.5) * 0.35 : 1.35, (r ? 0 : -1.2) - Math.cos(u) * r);
      if (dt > 0 && comet.group.visible) comet.velocity.copy(comet.position).sub(a).multiplyScalar(r ? 1 / dt : 0);
      if (!comet.group.visible) { comet.cut(); comet.show(); }
    }
    const up = S.phase === 'ready' || S.phase === 'pitch' || (S.phase === 'missed' && S.t < 0.6);
    rock.zone.visible = up && opt().zone; rock.reticle.visible = up; rock.reticle.position.set(aim.x, aim.y, PLANE + 0.01);
    world.update(dt, S.time);
    if (S.phase === 'jump') for (const p of world.planets) p.group.visible = S.t < 1.5 || jumping.done;
    shoot(wall, dt);
    comet.update(dt, camera);
    sparks.update(dt, camera);
    blasts.update(dt, camera);
    finishFrame(wall, dt);

    // What is written.
    const batting = S.phase === 'ready' || S.phase === 'pitch';
    if (S.phase === 'pitch' && !swung) { const p = screen(cross); const s = clamp(perMeter(cross) * AIM.good / 58, 0.5, 2.2); ui.ring(p, clamp((ball.t + SWING.contact) / ball.seconds, 0, 1.3), s); }
    else ui.ring(null);
    const nova = S.nova >= 1 ? 0.8 : 0;
    lock = batting ? nearest(muzzle.lengthSq() ? V(0, 1, 0) : cross, line(dir, S.mode === 'auto' ? S.face : satellite.around, satellite.up + LOFT), rangeOf(2.2), 1.05 + S.bat.power + nova) : null;
    const placed = [], W = stage.renderer._width, H = stage.renderer._height;
    for (const p of lock ? [lock, ...world.planets.filter((o) => o !== lock)] : world.planets) {
      let at = null;
      if (batting && p.alive) {
        a.copy(p.position); a.y -= p.radius * 1.1;
        at = screen(a, c);
        // Those that would lie over one another give way to the one he is lined up on.
        if (at && (at.x < 50 || at.x > W - 50 || at.y < 6 || at.y > H - 40 || placed.some((o) => Math.abs(o.x - at.x) < 96 && Math.abs(o.y - at.y) < 44))) at = null;
        if (at) placed.push(at);
      }
      ui.tag(p, at, { near: 1.05 + S.bat.power + nova >= p.tough && rangeOf(1.05 + S.bat.power + nova) > p.position.length() - p.radius, locked: p === lock });
    }
    ui.radar(batting ? { planets: world.planets, view: S.view, face: S.face, sat: satellite.around, lock } : null);
    let astray = 0;
    if (batting && S.mode === 'auto' && Math.abs(turned()) > FACING.perfect) astray = Math.sign(turned());
    ui.turn(astray);
    ui.update(wall);
  }

  rock.layZone({ ...ZONE, z: PLANE }); rock.layRing(AIM.good * 0.72);
  S.fresh = [];
  const game = {
    S, aim, spot, step, begin, title, swing,
    get flight() { return flight; }, get ball() { return ball; }, get hit() { return hit; },
    get lock() { return lock; },
    wear, show, advise,
    /** Everything he has picked, put on again: at the start, and after the progress is erased. */
    dress() { told = new Set(openItems(save.data)); S.fresh = []; for (const slot of Object.keys(LOCKER)) put(slot, save.data.loadout[slot]); },
    /** The next, or the last, of the bats that are his. */
    nextBat(by = 1) { if (S.phase === 'pitch' || S.phase === 'impact') return; const mine = LOCKER.bat.filter((o) => isOpen(save.data, 'bat', o)), n = mine.length; wear('bat', mine[(mine.findIndex((o) => o.id === S.bat.id) + (by < 0 ? n - 1 : 1)) % n].id); if (S.phase !== 'title') ui.pitch(S.bat.name); },
    setMode, swapMode() { setMode(S.mode === 'auto' ? 'remote' : 'auto'); },
    /** A tap, or a key: by remote, the call for the pitch. */
    tap() { if (!S.paused && S.phase === 'ready' && S.mode === 'remote' && S.t > 0.35) S.called = true; },
    /** A press: a swing at a pitch, and otherwise a wish to get on with it. */
    press(at) {
      if (S.paused) return;
      if (S.phase === 'pitch') swing(at);
      else if ((['smash', 'fizzled', 'watch'].includes(S.phase) && S.shotT > 0.9) || (S.phase === 'flight' && flight.t > 1.2 && flight.skip)) game.skip();
      else if (S.phase === 'flight') { if (flight) flight.skip = true; }
    },
    /** Runs on, unseen, to the next pitch: nothing it would have broken is lost. */
    skip() {
      const n = S.pitch, was = S.sector;
      sound.hush(true); quiet = true;
      for (let i = 0; i < 900 && S.pitch === n && S.sector === was && ['smash', 'flight', 'fizzled', 'watch'].includes(S.phase); i++) step(1 / 30);
      sound.hush(false); quiet = false;
    },
    pause(on) { if (['title', 'over'].includes(S.phase)) return; S.paused = on; ui.paused(on); sound.pause(on); },
  };
  return game;
}
