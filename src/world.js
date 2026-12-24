/** The set: the stage and its lights, the sky, the rock, the satellite, the captain, the ball and what flies about them. */
import * as GFX from 'madness-engine/gfx';
import { createStage } from 'madness-engine/stage';
import { createAsteroid, fbm, rockGeometry } from './asteroid.js';
import { createComet } from './ball.js';
import { createCaptain } from './captain.js';
import { createFilm } from './film.js';
import { createBlasts, createRibbon, createSparks } from './fx.js';
import { createPlanet } from './planets.js';
import { createTarget } from './things.js';
import { HOME, SECTORS } from './sectors.js';
import { createSatellite } from './satellite.js';
import { createSky } from './sky.js';
import { seeded } from './util.js';

/** What shiny things see: the sector's own gas, and its sun. */
function paintRoom(sector) {
  const c = document.createElement('canvas'), ctx = c.getContext('2d'), { deep, gas, sun } = sector.sky;
  c.width = 256; c.height = 128;
  ctx.fillStyle = deep; ctx.fillRect(0, 0, 256, 128);
  const blob = (x, y, r, color, a) => { for (const dx of [-256, 0, 256]) { const g = ctx.createRadialGradient(x + dx, y, 0, x + dx, y, r); g.addColorStop(0, color); g.addColorStop(1, 'transparent'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 128); } };
  blob(60, 40, 80, gas[1], 0.9); blob(170, 60, 90, gas[0], 1); blob(215, 30, 46, gas[2], 0.8); blob(120, 100, 60, gas[2], 0.25);
  const [x, y, z] = sun.way, l = Math.hypot(x, y, z), u = (Math.atan2(z, x) / 6.2832 + 0.5) * 256, v = (0.5 - Math.asin(y / l) / Math.PI) * 128;
  blob(u, v, 26, sun.color, 0.9); blob(u, v, 9, '#ffffff', 1); blob((u + 110) % 256, 26, 20, '#cfe0ff', 0.7);
  return c;
}

export async function createWorld(host, onStep, { sky: width = 4096 } = {}) {
  const breath = () => new Promise((done) => setTimeout(done, 0));
  onStep(0.05); await breath();
  const stage = await createStage(host, { preference: 'webgl', backdrop: '#000000', label: 'space-slam', shadowSize: 2048, pixelRatio: 2, depth: { far: 20000 }, lights: { hemisphere: { intensity: 0.75 }, key: { intensity: 4.3 }, fill: { intensity: 1.3, offset: [3, 3, 8] } } });
  const { scene, key, fill, hemi } = stage;
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 90 });
  key.shadow.camera.updateProjectionMatrix();
  const sky = createSky(stage, { width });
  onStep(0.15); await breath();
  const rock = createAsteroid();
  onStep(0.3); await breath();
  const satellite = createSatellite(), captain = await createCaptain();
  onStep(0.65); await breath();
  captain.group.rotation.y = Math.PI;
  scene.add(rock.group, satellite.group, captain.group);
  const sparks = createSparks(), blasts = createBlasts(scene), comet = createComet(scene, sparks);
  scene.add(sparks.mesh);
  const bat = createRibbon(26, 'void main() { float t = vUv.x; float edge = smoothstep(.15, 1., vUv.y); float n = .6 + .4 * noise(vec3(vUv.y * 14., t * 5., time * 4.)); gl_FragColor = lit(mix(colorB, colorA, edge * (1. - t)) * edge * edge * pow(1. - t, 1.6) * n * power); }');
  scene.add(bat.mesh);

  // One light goes with whatever burns nearest him.
  const blaze = new GFX.PointLight(new GFX.Color('#ffffff'), 0, 26, 1.4);
  scene.add(blaze);

  // Small rocks out where the ball flies, to be burst on the way.
  const popRock = new GFX.InstancedMesh(rockGeometry(7, (x, y, z) => { const l = 0.6 + fbm(x * 1.8, y * 1.8, z * 1.8 + 3, 4) * 0.85, t = 0.4 + l * 0.35; return [x * l, y * l * 0.8, z * l, [0.42 * t, 0.36 * t, 0.35 * t]]; }), new GFX.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.95 }), 160), rocks = [];
  scene.add(popRock);

  const planetLight = { way: new GFX.Vector3(0, 1, 0), color: new GFX.Color('#fff') };
  const homeLight = { way: new GFX.Vector3(-0.75, 0.42, -0.5).normalize(), color: planetLight.color };
  const home = createPlanet(HOME, homeLight);
  scene.add(home.group);
  const film = createFilm(stage);

  const world = {
    GFX, stage, sky, rock, satellite, captain, sparks, blasts, comet, bat, blaze, rocks, film, planets: [], home,
    enter(index) {
      const s = SECTORS[index], random = seeded(100 + index);
      sky.set(s.sky);
      stage.setRoom(paintRoom(s));
      stage.keyFrom.set(...s.sky.sun.way).normalize();
      stage.keyFrom.y = Math.max(stage.keyFrom.y, 0.45);
      stage.keyFrom.normalize();
      key.color.set(s.light.key); fill.color.set(s.light.fill); hemi.color.set(s.light.sky); hemi.groundColor.set(s.light.ground);
      planetLight.color.set(s.light.color);
      film.uniforms.tint.value.set(s.light.tint); film.uniforms.sunTint.value.set(s.sky.sun.color);
      for (const p of world.planets) p.dispose();
      world.planets = s.planets.map((spec, i) => { // Each is lit from over his left shoulder, whichever way he has to turn to see it: no dark side is any use to him.
        const [x, , z] = spec.at, l = Math.hypot(x, z), way = new GFX.Vector3(-x / l + z / l * 0.95, 0.75, -z / l - x / l * 0.95).normalize();
        const p = createTarget({ seed: index * 7 + i * 3 + 1, ...spec }, { way, color: planetLight.color }); scene.add(p.group); return p; });
      rocks.length = 0;
      popRock.count = 0;
      for (let i = 0; i < 150; i++) {
        const d = 60 + random() ** 1.4 * 620, a = random() * Math.PI * 2, up = 0.08 + random() * 0.42, r = 0.7 + random() ** 2 * (1.1 + d * 0.008);
        const p = new GFX.Vector3(Math.sin(a) * Math.cos(up) * d, Math.sin(up) * d, -Math.cos(a) * Math.cos(up) * d);
        if (world.planets.some((o) => o.position.distanceTo(p) < o.radius * 1.3 + r)) continue;
        rocks.push({ p, r, a: random() * 6, w: (random() - 0.5) * 0.7, live: true });
        popRock.add(p.x, p.y, p.z, 0, r);
      }
      popRock.update();
      blasts.clear(); sparks.clear();
    },
    pop(rock0) { rock0.live = false; },
    /** The light and its shadow, about where he stands. */
    light(around) {
      key.target.position.set(0, 0.8, 0); key.position.copy(key.target.position).addScaledVector(stage.keyFrom, 40);
      key.target.updateMatrixWorld();
      fill.position.set(Math.cos(around) * 3 - Math.sin(around) * 8, 3, Math.sin(around) * 3 + Math.cos(around) * 8); fill.target.position.set(0, 1, 0); fill.target.updateMatrixWorld();
    },
    update(dt, time) {
      sky.update(dt); rock.update(dt, time); satellite.update(dt); home.update(dt);
      for (const p of world.planets) p.update(dt);
      rocks.forEach((r, i) => { r.a += r.w * dt; popRock.setInstance(i, r.p.x, r.p.y, r.p.z, r.a, r.live ? r.r : 0); });
      popRock.instancePlace.needsUpdate = popRock.instanceLook.needsUpdate = true;
    },
  };
  world.enter(0);
  onStep(0.85); await breath();
  return world;
}
