/** The ball machine: a satellite in gold foil, with solar wings, a dish, and between two spinning wheels a barrel that looks at the plate. */
import * as GFX from 'madness-engine/gfx';
import { NOISE, OUT } from './glsl.js';
import { damp, seeded } from './util.js';

/** The force field's shape: half its width, height and depth. It clears the wings. */
const FIELD = [8.7, 3.3, 3.6];
const SHIELD = {
  vertex: 'varying vec3 vP; varying float vRim; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vec3 n = normalize(mat3(modelMatrix) * (normal / vec3(FIELD_SIZE * FIELD_SIZE))); vRim = 1. - abs(dot(n, normalize(cameraPosition - w.xyz))); gl_Position = projectionMatrix * viewMatrix * w; }'.replaceAll('FIELD_SIZE', `vec3(${FIELD.map((v) => v.toFixed(2))})`),
  // Hexagons laid over it from the front; brighter at its edge, where it is struck, and round the hole it opens to throw through.
  fragment: `varying vec3 vP; varying float vRim; uniform float time, open, age; uniform vec3 hit, colorA, colorB; ${NOISE}${OUT}
  float hexes(vec2 p) { vec2 s = vec2(1., 1.7320508), a = mod(p, s) - s * .5, b = mod(p - s * .5, s) - s * .5; vec2 g = dot(a, a) < dot(b, b) ? a : b; g = abs(g); return .5 - max(dot(g, s * .5), g.x); }
  void main() {
    vec3 q = vP * vec3(${FIELD.map((v) => v.toFixed(2))}); float edge = hexes(q.xy * 1.25), net = smoothstep(.07, .0, edge), flow = fbm(vec3(q.xy * .45, time * .35), 4), sweep = pow(.5 + .5 * sin(q.x * .55 - time * 1.3 + flow * 5.), 8.);
    float rim = pow(vRim, 2.6), a = rim * (.28 + .5 * flow) + net * (.035 + .3 * rim + .22 * sweep);
    float d = length((vP - hit) * vec3(${FIELD.map((v) => v.toFixed(2))})), wave = exp(-pow((d - age * 9.) / .7, 2.)) * exp(-age * 1.5), burn = exp(-d * .8) * exp(-age * 2.6);
    a += (wave * (.35 + net * 1.6) + burn * (.6 + net)) * step(0., age);
    float gap = length(q.xy) / max(.01, open * 1.5); if (vP.z > 0. && open > .02) { a *= smoothstep(.85, 1.1, gap); a += exp(-pow((gap - 1.05) / .09, 2.)) * .8 * open; }
    gl_FragColor = lit(mix(colorA, colorB, clamp(wave + burn + net * .25, 0., 1.)) * a);
  }`,
};

function foil() {
  const c = document.createElement('canvas'), ctx = c.getContext('2d'), random = seeded(21);
  c.width = c.height = 512;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 700; i++) { const x = random() * 512, y = random() * 512, r = 14 + random() * 60, a = random() * 6.3, l = random() < 0.5 ? 0 : 255; ctx.fillStyle = `rgba(${l},${l},${l},.13)`; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); ctx.lineTo(x + Math.cos(a + 0.9) * r, y + Math.sin(a + 0.9) * r); ctx.fill(); }
  const t = new GFX.CanvasTexture(c);
  t.wrapS = t.wrapT = GFX.RepeatWrapping;
  return t;
}
function cellsPicture() {
  const c = document.createElement('canvas'), ctx = c.getContext('2d');
  c.width = 512; c.height = 256;
  ctx.fillStyle = '#c8ccd6'; ctx.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 12; x++) for (let y = 0; y < 6; y++) { const g = ctx.createLinearGradient(x * 42.6, y * 42.6, x * 42.6 + 42, y * 42.6 + 42); g.addColorStop(0, '#142a6e'); g.addColorStop(0.5, '#2b56b8'); g.addColorStop(1, '#0d1c50'); ctx.fillStyle = g; ctx.fillRect(x * 42.66 + 2, y * 42.66 + 2, 38.6, 38.6); ctx.fillStyle = 'rgba(200,215,255,.35)'; for (const k of [10, 20, 30]) ctx.fillRect(x * 42.66 + 2 + k, y * 42.66 + 2, 0.8, 38.6); }
  const t = new GFX.CanvasTexture(c);
  t.colorSpace = GFX.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** How far off it keeps. */
export const RANGE = 26;

export function createSatellite() {
  const group = new GFX.Group(), body = new GFX.Group(), bump = foil();
  group.add(body);
  const std = (o) => new GFX.MeshStandardMaterial(o), gold = std({ color: '#f2b03c', metalness: 1, roughness: 0.32, bumpMap: bump, bumpScale: 7 }), steel = std({ color: '#aeb4c0', metalness: 0.95, roughness: 0.3 }), dark = std({ color: '#1a1c22', metalness: 0.6, roughness: 0.5 }), white = std({ color: '#f1efe8', roughness: 0.55 }), rust = std({ color: '#d97757', roughness: 0.5, metalness: 0.1 }), rubber = std({ color: '#101114', roughness: 0.85 });
  const cells = std({ color: '#ffffff', map: cellsPicture(), metalness: 0.55, roughness: 0.28, side: GFX.DoubleSide });
  const heat = std({ color: '#150a05', emissive: new GFX.Color('#ff9a4a'), emissiveIntensity: 0.4 }), blue = std({ color: '#05141a', emissive: new GFX.Color('#59dcff'), emissiveIntensity: 2 }), red = std({ color: '#200', emissive: new GFX.Color('#ff3a2a'), emissiveIntensity: 2 });
  const add = (geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, parent = body) => { const m = new GFX.Mesh(geometry, material); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); parent.add(m); return m; };
  const Q = Math.PI / 2;
  // The bus, its frame and its radiators. It looks down +z, at the plate.
  add(new GFX.BoxGeometry(1.9, 1.7, 2.2), gold, 0, 0, -0.9);
  for (const x of [-0.96, 0.96]) for (const y of [-0.86, 0.86]) add(new GFX.BoxGeometry(0.09, 0.09, 2.3), steel, x, y, -0.9);
  for (const z of [-2.02, 0.22]) { for (const y of [-0.86, 0.86]) add(new GFX.BoxGeometry(2.0, 0.09, 0.09), steel, 0, y, z); for (const x of [-0.96, 0.96]) add(new GFX.BoxGeometry(0.09, 1.8, 0.09), steel, x, 0, z); }
  add(new GFX.CylinderGeometry(0.66, 0.78, 0.4, 32), white, 0, 0, 0.35, Q);
  add(new GFX.TorusGeometry(0.7, 0.05, 12, 40), rust, 0, 0, 0.56);
  add(new GFX.BoxGeometry(1.5, 0.05, 1.7), white, 0, 0.9, -0.9);
  add(new GFX.BoxGeometry(1.5, 0.02, 0.18), rust, 0, 0.93, -0.35);
  // The barrel, with its coils, and the mouth that lights before it throws.
  const barrel = new GFX.Group();
  body.add(barrel);
  add(new GFX.CylinderGeometry(0.17, 0.2, 1.5, 28, 1, true), Object.assign(dark, { side: GFX.DoubleSide }), 0, 0, 1.15, Q, 0, 0, barrel);
  for (let i = 0; i < 5; i++) add(new GFX.TorusGeometry(0.215, 0.032, 10, 32), i % 2 ? steel : rust, 0, 0, 0.75 + i * 0.22, 0, 0, 0, barrel);
  const mouth = add(new GFX.TorusGeometry(0.18, 0.035, 12, 40), heat, 0, 0, 1.92, 0, 0, 0, barrel);
  add(new GFX.CircleGeometry(0.165, 28), heat, 0, 0, 1.3, 0, 0, 0, barrel);
  // A wheel over it and one under, turning against each other.
  const wheels = [1, -1].map((s) => {
    const w = new GFX.Group();
    w.position.set(0, s * 0.62, 0.95);
    body.add(w);
    add(new GFX.TorusGeometry(0.34, 0.1, 16, 40), rubber, 0, 0, 0, 0, Q, 0, w);
    add(new GFX.CylinderGeometry(0.27, 0.27, 0.1, 28), steel, 0, 0, 0, 0, 0, Q, w);
    for (let i = 0; i < 5; i++) add(new GFX.BoxGeometry(0.13, 0.05, 0.42), rust, 0, 0, 0, i * Math.PI / 5, 0, 0, w);
    for (const x of [-0.2, 0.2]) add(new GFX.BoxGeometry(0.05, 0.1, 1.1), steel, x, s * 0.62, 0.45);
    return w;
  });
  // The wings, on a yoke each.
  const wings = [-1, 1].map((s) => {
    const w = new GFX.Group();
    w.position.set(s * 0.95, 0, -0.9);
    body.add(w);
    add(new GFX.CylinderGeometry(0.05, 0.05, 1.0, 12), steel, s * 0.45, 0, 0, 0, 0, Q, w);
    for (let i = 0; i < 3; i++) { add(new GFX.BoxGeometry(2.16, 1.7, 0.035), steel, s * (2.0 + i * 2.24), 0, 0, 0, 0, 0, w); for (const z of [-0.022, 0.022]) add(new GFX.PlaneGeometry(2.08, 1.62), cells, s * (2.0 + i * 2.24), 0, z, 0, z < 0 ? Math.PI : 0, 0, w); }
    add(new GFX.SphereGeometry(0.06, 12, 8), s < 0 ? red : blue, s * 7.7, 0.9, 0, 0, 0, 0, w);
    w.rotation.x = -0.5;
    return w;
  });
  // The dish, on a mast.
  add(new GFX.CylinderGeometry(0.035, 0.035, 0.9, 10), steel, 0.5, 1.3, -1.4);
  const dish = new GFX.Group();
  dish.position.set(0.5, 1.85, -1.4);
  body.add(dish);
  add(new GFX.LatheGeometry(Array.from({ length: 12 }, (_, i) => { const r = i / 11 * 0.75; return { x: r, y: r * r * 0.5 }; }), 40), Object.assign(white, { side: GFX.DoubleSide }), 0, 0, 0, 1.0, 0, 0, dish);
  add(new GFX.CylinderGeometry(0.012, 0.012, 0.5, 8), steel, 0, 0.13, 0.21, 1.0, 0, 0, dish);
  add(new GFX.SphereGeometry(0.05, 12, 8), rust, 0, 0.27, 0.42, 0, 0, 0, dish);
  add(new GFX.CylinderGeometry(0.01, 0.01, 1.4, 6), steel, -0.7, 1.5, -1.7);
  const lamp = add(new GFX.SphereGeometry(0.05, 12, 8), red, -0.7, 2.2, -1.7);
  for (const x of [-0.55, 0.55]) add(new GFX.SphereGeometry(0.11, 20, 12), blue, x, 0.45, 0.22);

  // Its force field.
  const shield = { time: { value: 0 }, open: { value: 0 }, age: { value: 99 }, hit: { value: new GFX.Vector3(0, 0, 1) }, colorA: { value: new GFX.Color('#2f9dff') }, colorB: { value: new GFX.Color('#c8f4ff') } };
  const field = add(new GFX.SphereGeometry(1, 72, 40), new GFX.ShaderMaterial({ uniforms: shield, glsl: SHIELD, transparent: true, blending: GFX.AdditiveBlending, depthWrite: false, side: GFX.DoubleSide }), 0, 0, -0.4);
  field.scale.set(...FIELD);
  field.renderOrder = 3;
  const inside = new GFX.Matrix4();

  let tinted = '#c8f4ff', was = 0, lean = 0, recoil = 0, time = 0, charge = 0;
  const home = new GFX.Vector3(), tip = new GFX.Vector3();
  const me = {
    group, home,
    /** Where it is about the plate: how far round, and how high, in radians. */
    around: 0, up: 0.1, heatColor: heat.emissive,
    /** How ready it is to throw, 0 to 1. */
    charge: 0,
    fire() { recoil = 1; me.charge = 0; charge = 1.6; },
    /** The color of its field. */
    tint([a, b]) { tinted = b; shield.colorA.value.set(a); shield.colorB.value.set(b); },
    /** Something has gone into its field, near `point`: it flares there, and the wave runs round it. */
    strike(point, color) {
      field.updateWorldMatrix(true, false);
      shield.hit.value.copy(point).applyMatrix4(inside.copy(field.matrixWorld).invert()).normalize();
      shield.age.value = 0;
      shield.colorB.value.set(color);
    },
    /** Where the ball comes out. */
    muzzle() { mouth.updateWorldMatrix(true, false); return tip.setFromMatrixPosition(mouth.matrixWorld); },
    update(dt) {
      time += dt;
      shield.time.value += dt; shield.age.value += dt; if (shield.age.value > 4) shield.colorB.value.set(tinted);
      // It opens as the throw winds up, and closes behind the ball.
      shield.open.value += (Math.min(1, me.charge * 1.4 + (recoil > 0.15 ? 1 : 0)) - shield.open.value) * damp(7, dt);
      recoil *= Math.exp(-dt * 7);
      charge += (me.charge - charge) * damp(6, dt);
      const turn = dt > 0 ? (me.around - was) / dt : 0, far = RANGE + recoil * 0.9;
      was = me.around;
      lean += (Math.max(-0.7, Math.min(0.7, -turn * 0.55)) - lean) * damp(5, dt);
      home.set(Math.sin(me.around) * Math.cos(me.up) * far, 1 + Math.sin(me.up) * far, -Math.cos(me.around) * Math.cos(me.up) * far);
      group.position.copy(home);
      group.position.y += Math.sin(time * 0.43) * 0.12;
      group.rotation.set(me.up - recoil * 0.12, -me.around, lean + Math.sin(time * 0.37) * 0.04, 'YXZ');
      barrel.position.z = -recoil * 0.4;
      wheels.forEach((w, i) => { w.rotation.x += dt * (i ? -1 : 1) * (4 + charge * 34); });
      wings.forEach((w, i) => { w.rotation.x = -0.5 + Math.sin(time * 0.11 + i) * 0.12; });
      dish.rotation.y = Math.sin(time * 0.2) * 0.7;
      heat.emissiveIntensity = 0.3 + charge * charge * 5 + recoil * 5;
      lamp.visible = time % 1.2 < 0.6;
    },
  };
  return me;
}
