/**
 * What else there is to hit out there: a station, a scoreboard adrift, a pulsar, a comet going by, a black hole and
 * galaxies a very long way off. Each answers to the same calls as a planet (planets.js), so the game treats them alike.
 */
import * as GFX from 'madness-engine/gfx';
import { NOISE, OUT } from './glsl.js';
import { createPlanet } from './planets.js';
import { seeded } from './util.js';

const std = (o) => new GFX.MeshStandardMaterial(o);
const GLOW = { transparent: true, blending: GFX.AdditiveBlending, depthWrite: false, side: GFX.DoubleSide };

/** What all of them have. */
function base(spec, group) {
  const me = {
    spec, group, position: group.position, radius: spec.r, damage: 0, alive: true, burst: 0, shakes: 0,
    get tough() { return Math.max(0.05, spec.tough - me.damage); },
    struck() {}, wound(much) { me.damage += much; me.shakes = 1; }, split(fraction) { me.shakes = fraction; },
    shatter() { me.alive = false; me.burst = 0.0001; },
    dispose() { group.parent?.remove(group); },
  };
  group.position.set(...spec.at);
  return me;
}

/** Something made of parts, which go their own ways when it is hit. */
function built(spec, parts, spin) {
  const group = new GFX.Group(), turning = new GFX.Group(), random = seeded(spec.seed + 3), axis = new GFX.Vector3(), q = new GFX.Quaternion();
  group.scale.set(spec.r, spec.r, spec.r);
  group.add(turning);
  const [x, , z] = spec.at;
  turning.rotation.y = Math.atan2(-x, -z);
  for (const p of parts) { turning.add(p); const v = new GFX.Vector3().copy(p.position); if (v.lengthSq() < 0.01) v.set(random() - 0.5, random() - 0.5, random() - 0.5); p.fling = v.normalize().multiplyScalar(0.3 + random() * 0.9).add(new GFX.Vector3((random() - 0.5) * 0.5, (random() - 0.5) * 0.5, (random() - 0.5) * 0.5 - 0.3)); p.tumble = [random() - 0.5, random() - 0.5, random() - 0.5, random() * 3]; }
  const me = base(spec, group);
  let time = 0;
  me.update = (dt) => {
    time += dt;
    me.shakes *= Math.exp(-dt * 1.5);
    turning.position.set(Math.sin(time * 71) * me.shakes * 0.02, Math.sin(time * 83) * me.shakes * 0.02, 0);
    if (me.alive) { spin(turning, dt, time); return; }
    me.burst += dt;
    for (const p of parts) { p.position.addScaledVector(p.fling, dt * Math.exp(-me.burst * 0.35)); q.setFromAxisAngle(axis.set(p.tumble[0], p.tumble[1], p.tumble[2]).normalize(), p.tumble[3] * dt); p.quaternion.multiplyQuaternions(q, p.quaternion); }
    if (me.burst > 20) group.visible = false;
  };
  return me;
}

function station(spec) {
  const white = std({ color: '#e8e6df', roughness: 0.5, metalness: 0.2 }), steel = std({ color: '#8d95a5', roughness: 0.35, metalness: 0.9 }), rust = std({ color: '#d97757', roughness: 0.55 }), cell = std({ color: '#20418f', roughness: 0.3, metalness: 0.6, side: GFX.DoubleSide }), lamp = std({ color: '#201408', emissive: new GFX.Color('#ffd48a'), emissiveIntensity: 1.6 });
  const parts = [], add = (g, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const p = new GFX.Mesh(g, m); p.position.set(x, y, z); p.rotation.set(rx, ry, rz); parts.push(p); return p; };
  const n = 14, arc = Math.PI * 2 / n;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.5) * arc, x = Math.cos(a) * 0.8, z = Math.sin(a) * 0.8;
    add(new GFX.BoxGeometry(0.15, 0.17, 0.8 * arc * 1.06), i % 7 === 0 ? rust : white, x, 0, z, 0, -a, 0);
    add(new GFX.BoxGeometry(0.02, 0.03, 0.8 * arc * 0.8), lamp, Math.cos(a) * 0.885, 0.02, Math.sin(a) * 0.885, 0, -a, 0);
    if (i % 2) add(new GFX.BoxGeometry(0.66, 0.045, 0.045), steel, Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42, 0, -a, 0);
  }
  add(new GFX.CylinderGeometry(0.17, 0.17, 0.5, 24), white); add(new GFX.CylinderGeometry(0.1, 0.17, 0.2, 24), rust, 0, 0.35); add(new GFX.CylinderGeometry(0.05, 0.05, 0.8, 12), steel, 0, 0.8); add(new GFX.CylinderGeometry(0.17, 0.08, 0.2, 24), steel, 0, -0.35); add(new GFX.TorusGeometry(0.18, 0.015, 8, 30), lamp, 0, 0.1, 0, Math.PI / 2);
  for (const s of [-1, 1]) for (const k of [0, 1]) add(new GFX.BoxGeometry(0.52, 0.01, 0.26), cell, s * 0.33, 0.72 + k * 0.32, 0, 0.5);
  add(new GFX.SphereGeometry(0.05, 12, 8), lamp, 0, 1.22);
  return built(spec, parts, (g, dt) => { g.rotation.set(0.42, g.rotation.y + dt * 0.12, 0.12); });
}

function scoreboard(spec) {
  const c = document.createElement('canvas'), x = c.getContext('2d');
  c.width = 1024; c.height = 512;
  x.fillStyle = '#0b2a22'; x.fillRect(0, 0, 1024, 512);
  x.strokeStyle = '#f6f1e6'; x.lineWidth = 12; x.strokeRect(16, 16, 992, 480);
  x.fillStyle = '#e8825c'; x.beginPath(); x.arc(790, 256, 175, 0, 7); x.fill(); x.fillStyle = '#f6f1e6'; x.beginPath(); x.arc(790, 256, 118, 0, 7); x.fill(); x.fillStyle = '#e8825c'; x.beginPath(); x.arc(790, 256, 58, 0, 7); x.fill();
  x.fillStyle = '#f6f1e6'; x.font = "italic 800 190px 'Barlow Condensed', sans-serif"; x.fillText('HIT IT', 60, 240); x.fillStyle = '#ffd24a'; x.fillText('HERE', 60, 420);
  const map = new GFX.CanvasTexture(c);
  map.colorSpace = GFX.SRGBColorSpace; map.anisotropy = 8;
  const face = new GFX.MeshBasicMaterial({ color: '#ffffff', map }), steel = std({ color: '#59616e', roughness: 0.4, metalness: 0.85 }), lamp = std({ color: '#222222', emissive: new GFX.Color('#fff2c8'), emissiveIntensity: 2.4 }), rust = std({ color: '#d97757', roughness: 0.5 });
  const parts = [], put = (g, m, px, py, pz) => { const p = new GFX.Mesh(g, m); p.position.set(px, py, pz); parts.push(p); return p; }, W = 8, H = 4;
  for (let i = 0; i < W; i++) for (let j = 0; j < H; j++) {
    const g = new GFX.PlaneGeometry(1.8 / W, 0.9 / H), uv = g.attributes.uv;
    for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + uv.getX(k)) / W, (j + uv.getY(k)) / H);
    const part = new GFX.Group(), back = new GFX.Mesh(new GFX.BoxGeometry(1.8 / W, 0.9 / H, 0.05), steel), front = new GFX.Mesh(g, face);
    front.position.z = 0.07; part.add(back, front); part.position.set((i + 0.5) / W * 1.8 - 0.9, (j + 0.5) / H * 0.9 - 0.45, 0); parts.push(part);
  }
  for (const y of [-0.5, 0.5]) put(new GFX.BoxGeometry(1.94, 0.07, 0.12), steel, 0, y, 0);
  for (const s of [-1, 1]) { put(new GFX.BoxGeometry(0.07, 1.06, 0.12), steel, s * 0.94, 0, 0); put(new GFX.CylinderGeometry(0.05, 0.08, 0.3, 16), rust, s * 0.8, -0.68, 0); }
  for (let i = 0; i < 7; i++) put(new GFX.BoxGeometry(0.13, 0.07, 0.05), lamp, -0.78 + i * 0.26, 0.6, 0.03);
  let sway = null;
  return built(spec, parts, (g, dt, t) => { sway ??= g.rotation.y; g.rotation.set(0.12 + Math.sin(t * 0.3) * 0.04, sway + Math.sin(t * 0.21) * 0.16, Math.sin(t * 0.26) * 0.06); });
}

const FACING = 'varying vec2 vUv; void main() { vUv = uv * 2. - 1.; float s = length(modelMatrix[0].xyz); vec4 m = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); m.xy += position.xy * s; gl_Position = projectionMatrix * m; }';
function billboard(spec, fragment, across, uniforms, extra = {}) {
  const group = new GFX.Group(), color = (c) => ({ value: new GFX.Color(c) }), mesh = new GFX.Mesh(new GFX.PlaneGeometry(2, 2), new GFX.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { time: { value: spec.seed }, burst: { value: 0 }, colorA: color(spec.colors[0]), colorB: color(spec.colors[1]), colorC: color(spec.colors[2]), ...uniforms }, glsl: { vertex: FACING, fragment }, ...extra }));
  group.scale.set(spec.r * across, spec.r * across, spec.r * across);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  group.add(mesh);
  const me = base(spec, group), u = mesh.material.uniforms;
  me.update = (dt) => { u.time.value += dt; if (me.burst) { me.burst += dt; u.burst.value = me.burst; if (!me.alive && me.burst > 8) group.visible = false; } };
  return me;
}

function hole(spec) {
  const me = billboard(spec, `varying vec2 vUv; uniform float time, burst; uniform vec3 colorA, colorB, colorC; ${NOISE}${OUT}
    vec3 disc(vec2 p, float squash) { p = mat2(.94, .34, -.34, .94) * p; vec2 q = vec2(p.x, p.y / squash); float r = length(q), a = atan(q.y, q.x); if (r < .3) return vec3(0.); float n = fbm(vec3(cos(a - time * .8 / r) * r * 5., sin(a - time * .8 / r) * r * 5., r * 16.), 4); float k = smoothstep(.3, .36, r) * smoothstep(.95, .4, r); return mix(colorC, colorB, smoothstep(.3, .55, r)) * mix(vec3(1.), colorA, smoothstep(.5, .9, r)) * k * (.25 + n * 1.5) * (1. - .6 * q.x / r); }
    void main() {
      float r = length(vUv), gulp = 1. + (burst > 0. ? exp(-burst * 1.2) * sin(burst * 14.) * .12 : 0.); vec2 p = vUv * gulp;
      float core = length(p); vec3 c = vec3(0.); float shade = smoothstep(.235, .215, core);
      vec3 round0 = mix(colorB, colorC, .6) * (exp(-pow((core - .25) / .014, 2.)) * 1.3 + exp(-pow((core - .3) / .05, 2.)) * .55 * (.5 + fbm(vec3(p * 9., time * .4), 3)));
      vec3 flat0 = disc(p, .16); vec2 t = mat2(.94, .34, -.34, .94) * p; float front = smoothstep(.01, -.01, t.y);
      c = round0 * (1. - shade) + flat0 * mix(1. - shade, 1., front); c *= smoothstep(1., .75, r) * (1. + (burst > 0. ? 3. * exp(-burst) : 0.));
      float a = max(max(shade, smoothstep(.42, .24, core) * .8), clamp(max(c.r, c.g) * 1.4, 0., 1.)) * smoothstep(1., .85, r); gl_FragColor = shown(c, a);
    }`, 2.6, {});
  me.swallow = () => { me.burst = 0.0001; };
  return me;
}
const galaxy = (spec) => billboard(spec, `varying vec2 vUv; uniform float time, burst; uniform vec3 colorA, colorB, colorC; ${NOISE}${OUT}
  void main() { vec2 p = mat2(.86, .5, -.5, .86) * vUv; p.y *= 2.3; p /= 1. + burst * .35; float r = length(p), a = atan(p.y, p.x) + 5.2 * log(r + .06) + time * .02; if (r > 1.) discard;
    float arm = pow(.5 + .5 * cos(a * 2.), 1.7), n = fbm(vec3(p * 7., time * .02), 5), s = pow(noise(vec3(p * 90., 1.)), 9.) * 3.; float fall = exp(-r * 3.) * smoothstep(1., .6, r);
    vec3 c = mix(colorB, colorA, smoothstep(.1, .7, r)) * arm * (.25 + n * 1.3) * fall * 1.5 + colorC * exp(-r * r * 60.) * 1.1 + colorC * exp(-r * 8.) * .4 + mix(colorA, vec3(1.), .6) * s * arm * fall; c *= 1. - .6 * smoothstep(.5, .7, fbm(vec3(p * 6. + 9., 2.), 4)) * arm;
    if (burst > 0.) { // The light runs out along the arms, and leaves them burning.
      c += (mix(colorC, colorA, r) * arm * (.4 + n) * 1.2 + colorC * .1) * exp(-pow((r - burst * .42) / .09, 2.)) * smoothstep(1., .8, r); c *= exp(-burst * .25); c /= 1. + 1.6 * max(c.r, max(c.g, c.b)); }
    gl_FragColor = lit(c); }`, 1.7, {}, { blending: GFX.AdditiveBlending });

function dressed(spec, light, dress) {
  const me = createPlanet({ ...spec, kind: spec.kind === 'pulsar' ? 'star' : 'ice' }, light), extra = dress(me), update = me.update, shatter = me.shatter;
  me.spec = spec;
  me.group.add(...extra.parts);
  me.update = (dt) => { update(dt); extra.update(dt); };
  me.shatter = () => { shatter(); for (const p of extra.parts) p.visible = false; };
  me.update(0);
  return me;
}
const BEAM = 'varying vec3 vP; varying float vRim; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vRim = abs(dot(normalize(mat3(modelMatrix) * normal), normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }';
const pulsar = (spec, light) => dressed(spec, light, () => {
  const m = new GFX.ShaderMaterial({ ...GLOW, uniforms: { colorA: { value: new GFX.Color(spec.air) } }, glsl: { vertex: BEAM, fragment: `varying vec3 vP; varying float vRim; uniform vec3 colorA; ${OUT} void main() { float t = abs(vP.y) / 9.; gl_FragColor = lit(mix(vec3(1.), colorA, smoothstep(0., .3, t)) * pow(max(0., 1. - t), 2.) * vRim * vRim * .8); }` } });
  const beams = new GFX.Group(), turn = new GFX.Group();
  for (const s of [-1, 1]) { const b = new GFX.Mesh(new GFX.CylinderGeometry(s > 0 ? 1.1 : 0.12, s > 0 ? 0.12 : 1.1, 9, 28, 1, true), m); b.position.y = 0; b.geometry.applyMatrix4?.(new GFX.Matrix4().makeTranslation(0, s * 4.5, 0)); b.frustumCulled = false; beams.add(b); }
  beams.rotation.z = 0.75; turn.add(beams);
  return { parts: [turn], update(dt) { turn.rotation.y += dt * 2.4; } };
});
const wanderer = (spec, light) => dressed(spec, light, (me) => {
  const across = new GFX.Vector3(...spec.way), from = new GFX.Vector3(...spec.at), long = 17, uniforms = { time: { value: 0 }, colorA: { value: new GFX.Color(spec.air) } };
  const tail = new GFX.Mesh(new GFX.CylinderGeometry(2.6, 0.9, long, 32, 1, true), new GFX.ShaderMaterial({ ...GLOW, uniforms, glsl: { vertex: BEAM, fragment: `varying vec3 vP; varying float vRim; uniform float time; uniform vec3 colorA; ${NOISE}${OUT} void main() { float t = vP.y / ${long}.; float n = fbm(vec3(vP.x * .9, vP.y * .3 - time * 1.4, vP.z * .9), 5); gl_FragColor = lit(mix(vec3(.9, 1., 1.), colorA, t) * pow(max(0., 1. - t), 1.6) * smoothstep(0., .05, t) * vRim * vRim * (.2 + n * 1.3)); }` } }));
  tail.geometry.applyMatrix4?.(new GFX.Matrix4().makeTranslation(0, long / 2, 0));
  tail.frustumCulled = false;
  tail.quaternion.setFromUnitVectors(new GFX.Vector3(0, 1, 0), new GFX.Vector3().copy(across).multiplyScalar(-1).normalize());
  let t = 0;
  return { parts: [tail], update(dt) { t += dt; uniforms.time.value += dt; if (me.alive) me.position.copy(from).addScaledVector(across, Math.sin(t * 0.05) * 20); } };
});

const MAKERS = { station, board: scoreboard, hole, galaxy, pulsar, comet: wanderer };
export const createTarget = (spec, light) => (MAKERS[spec.kind] ?? createPlanet)(spec, light);
