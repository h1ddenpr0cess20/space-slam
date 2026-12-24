/** Sparks, dust and gas (one mesh of quads turned to the camera), ribbons that trail what moves, and the blast a planet goes in. */
import * as GFX from 'madness-engine/gfx';
import { NOISE, OUT } from './glsl.js';

const GLOW = { transparent: true, blending: GFX.AdditiveBlending, depthWrite: false, side: GFX.DoubleSide };
const hue = new GFX.Color();

export function createSparks(room = 2600) {
  const P = new Float32Array(room * 12), N = new Float32Array(room * 12), C = new Float32Array(room * 12), U = new Float32Array(room * 8), index = new Uint32Array(room * 6), list = [];
  for (let i = 0; i < room; i++) { U.set([-1, -1, 1, -1, 1, 1, -1, 1], i * 8); index.set([0, 1, 2, 0, 2, 3].map((k) => i * 4 + k), i * 6); }
  const geometry = new GFX.BufferGeometry(), at = (name, a, n) => { const b = new GFX.BufferAttribute(a, n); geometry.setAttribute(name, b); return b; };
  const position = at('position', P, 3), normal = at('normal', N, 3), color = at('color', C, 3);
  at('uv', U, 2);
  geometry.setIndex(new GFX.BufferAttribute(index, 1));
  const mesh = new GFX.Mesh(geometry, new GFX.ShaderMaterial({ ...GLOW, vertexColors: true, uniforms: {}, glsl: {
    vertex: 'varying vec2 vUv; varying vec3 vC, vK; void main() { vUv = uv; vC = color; vK = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }',
    // vK: how bright, which kind (0 a spark, 1 gas), and its luck.
    fragment: `varying vec2 vUv; varying vec3 vC, vK; ${NOISE}${OUT} void main() { float r = length(vUv); if (r > 1.) discard; float a = pow(1. - r, 1.6) + .7 * smoothstep(.32, .0, r); if (vK.y > .5) { float n = fbm(vec3(vUv * 1.6 + vK.z * 40., vK.z * 9.), 4); a = smoothstep(1., .15, r) * smoothstep(.34, .72, n + .16 * (1. - r)); } gl_FragColor = lit(vC * a * vK.x); }` } }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 6;
  const right = new GFX.Vector3(), up = new GFX.Vector3(), ahead = new GFX.Vector3(), d = new GFX.Vector3(), s = new GFX.Vector3();
  return {
    mesh, list,
    /** One spark: { p, v, life, size, color, grow, drag, gas, stretch, power }. */
    add(o) { if (list.length >= room) list.splice(0, 40); hue.set(o.color); list.push({ x: o.p.x, y: o.p.y, z: o.p.z, vx: o.v?.x ?? 0, vy: o.v?.y ?? 0, vz: o.v?.z ?? 0, age: 0, life: o.life, size: o.size, grow: o.grow ?? 0, drag: o.drag ?? 0, gas: o.gas ? 1 : 0, stretch: o.stretch ?? 0, power: o.power ?? 1, r: hue.r, g: hue.g, b: hue.b, luck: Math.random() }); },
    /** `n` of them out of one place. */
    burst(p, n, { speed = 10, way = null, cone = 1, colors = ['#fff'], size = 0.1, life = 1, ahead = 0, ...rest }) {
      for (let i = 0; i < n; i++) {
        d.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize().multiplyScalar(cone);
        if (way) d.add(way);
        d.normalize().multiplyScalar(speed * (0.15 + Math.random() ** 1.7));
        const p0 = ahead ? new GFX.Vector3().copy(p).addScaledVector(d, Math.random() * ahead) : p;
        this.add({ p: p0, v: d, life: life * (0.4 + Math.random() * 0.8), size: size * (0.4 + Math.random()), color: colors[Math.floor(Math.random() * colors.length)], ...rest });
      }
    },
    clear() { list.length = 0; },
    update(dt, camera) {
      const m = camera.matrixWorld.elements;
      right.set(m[0], m[1], m[2]); up.set(m[4], m[5], m[6]); ahead.set(m[8], m[9], m[10]);
      let n = 0;
      for (let i = 0; i < list.length; i++) {
        const o = list[i];
        o.age += dt;
        if (o.age >= o.life) continue;
        const slow = Math.exp(-o.drag * dt), t = o.age / o.life, size = o.size * (1 + o.grow * t), shine = o.power * (1 - t) ** 1.3 * Math.min(1, o.age * 30 + 0.2);
        o.vx *= slow; o.vy *= slow; o.vz *= slow;
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
        let ax = right.x * size, ay = right.y * size, az = right.z * size, bx = up.x * size, by = up.y * size, bz = up.z * size;
        if (o.stretch) {
          d.set(o.vx, o.vy, o.vz);
          const fast = d.length() * o.stretch;
          if (fast > 1e-4) { d.normalize(); s.crossVectors(d, ahead).normalize(); ax = s.x * size; ay = s.y * size; az = s.z * size; const long = size + fast; bx = d.x * long; by = d.y * long; bz = d.z * long; }
        }
        const k = n * 12;
        P[k] = o.x - ax - bx; P[k + 1] = o.y - ay - by; P[k + 2] = o.z - az - bz; P[k + 3] = o.x + ax - bx; P[k + 4] = o.y + ay - by; P[k + 5] = o.z + az - bz;
        P[k + 6] = o.x + ax + bx; P[k + 7] = o.y + ay + by; P[k + 8] = o.z + az + bz; P[k + 9] = o.x - ax + bx; P[k + 10] = o.y - ay + by; P[k + 11] = o.z - az + bz;
        for (let c = 0; c < 12; c += 3) { N[k + c] = shine; N[k + c + 1] = o.gas; N[k + c + 2] = o.luck; C[k + c] = o.r; C[k + c + 1] = o.g; C[k + c + 2] = o.b; }
        list[n++] = o;
      }
      list.length = n;
      geometry.setDrawRange(0, n * 6);
      mesh.visible = n > 0;
      position.needsUpdate = normal.needsUpdate = color.needsUpdate = true;
    },
  };
}

/** A strip of light through the last `count` places something has been. */
export function createRibbon(count, fragment, uniforms = {}) {
  const P = new Float32Array(count * 6), U = new Float32Array(count * 4), index = [], pairs = [];
  for (let i = 0; i < count; i++) { U.set([i / (count - 1), 0, i / (count - 1), 1], i * 4); if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1); }
  const geometry = new GFX.BufferGeometry(), position = new GFX.BufferAttribute(P, 3);
  geometry.setAttribute('position', position);
  geometry.setAttribute('normal', new GFX.BufferAttribute(new Float32Array(count * 6), 3));
  geometry.setAttribute('uv', new GFX.BufferAttribute(U, 2));
  geometry.setIndex(new GFX.BufferAttribute(new Uint16Array(index), 1));
  const material = new GFX.ShaderMaterial({ ...GLOW, uniforms: { time: { value: 0 }, power: { value: 1 }, colorA: { value: new GFX.Color('#fff') }, colorB: { value: new GFX.Color('#fff') }, ...uniforms }, glsl: { vertex: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }', fragment: `varying vec2 vUv; uniform float time, power; uniform vec3 colorA, colorB; ${NOISE}${OUT}${fragment}` } });
  const mesh = new GFX.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  mesh.visible = false;
  const side = new GFX.Vector3(), way = new GFX.Vector3(), eye = new GFX.Vector3();
  return {
    mesh, uniforms: material.uniforms, pairs, count,
    clear() { pairs.length = 0; mesh.visible = false; },
    /** The strip between two points that move (a bat's barrel and its handle): newest first. */
    push(a, b) { pairs.unshift([a.x, a.y, a.z, b.x, b.y, b.z]); if (pairs.length > count) pairs.pop(); },
    showPairs() { mesh.visible = pairs.length > 1; for (let i = 0; i < count; i++) P.set(pairs[Math.min(i, pairs.length - 1)] ?? [0, 0, 0, 0, 0, 0], i * 6); position.needsUpdate = true; },
    /** The strip along `points` (newest first), `wide(t)` across, turned to the camera. */
    along(points, wide, camera) {
      mesh.visible = points.length > 2;
      for (let i = 0; i < count; i++) {
        const f = i / (count - 1) * (points.length - 1), j = Math.min(points.length - 2, Math.floor(f)), u = f - j, a = points[Math.max(0, j)], b = points[Math.max(0, j + 1)];
        if (!a || !b) return;
        const x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, z = a.z + (b.z - a.z) * u;
        way.set(a.x - b.x, a.y - b.y, a.z - b.z);
        eye.set(camera.position.x - x, camera.position.y - y, camera.position.z - z);
        side.crossVectors(way, eye);
        const l = side.length(), w = l > 1e-6 ? wide(i / (count - 1)) / l : 0;
        P.set([x - side.x * w, y - side.y * w, z - side.z * w, x + side.x * w, y + side.y * w, z + side.z * w], i * 6);
      }
      position.needsUpdate = true;
    },
  };
}

const BLAST = `varying vec2 vUv; uniform float age, seed, big; uniform vec3 colorA, colorB; ${NOISE}${OUT}
void main() {
  vec2 p = vUv * 2. - 1.; float r = length(p), a = atan(p.y, p.x); vec3 c = vec3(0.);
  float flash = exp(-age * 7.), rays = pow(noise(vec3(cos(a) * 5., sin(a) * 5., seed)), 3.) + .6 * pow(noise(vec3(cos(a) * 16., sin(a) * 16., seed + 4.)), 4.);
  c += (vec3(1., .96, .88) * exp(-r * r * 150.) * 1.6 + colorA * exp(-r * 8.) * .75 + colorA * rays * exp(-r * 4.) * 1.5 * smoothstep(.0, .06, age)) * flash;
  float line = smoothstep(.02, 0., abs(p.y)) * exp(-abs(p.x) * 2.6); c += colorA * line * flash * .8;
  // The gas thrown out, thinning as it goes.
  float out0 = (1. - exp(-age * .85)) * .82, n = fbm(vec3(p / max(out0, .05) * 1.5, seed + age * .22), 6), fil = ridged(vec3(p / max(out0, .05) * 2.3, seed + 3. + age * .15), 5);
  float body = smoothstep(out0 * 1.12, out0 * .45, r + (n - .5) * .24 * (out0 + .1)) * smoothstep(out0 * -.1, out0 * .75, r), fade = exp(-age * .62) * smoothstep(.02, .3, age);
  c += (mix(colorB, colorA, smoothstep(.4, .7, n)) * body * smoothstep(.3, .75, n) * .5 + vec3(1., .5, .16) * body * pow(fil, 2.6) * 1.5 * exp(-age * .7)) * fade;
  // The front, running ahead of it.
  float front = (1. - exp(-age * 1.5)) * 1.02, w = .012 + age * .012; float ring = exp(-pow((r - front) / w, 2.)); c += mix(colorA, vec3(1.), .5) * ring * exp(-age * 1.9) * .8 * (.6 + .6 * n);
  c *= smoothstep(1., .82, r);
  gl_FragColor = lit(c * big * .8);
}`;
const RING = `varying vec2 vUv; uniform float age, seed; uniform vec3 colorA, colorB; ${NOISE}${OUT}
void main() { vec2 p = vUv * 2. - 1.; float r = length(p), at = (1. - exp(-age * .9)) * .95, n = fbm(vec3(p * 5., seed + age * .2), 5), a = atan(p.y, p.x);
  float k = (r - at) / (.02 + age * .02), band = r < at ? exp(k * .45) : exp(-k * k * 2.); vec3 c = mix(colorB, mix(colorA, vec3(1.), .55), smoothstep(.2, 1., band)) * band * (.35 + n * 1.5) * exp(-age * .75) * .6; c *= .75 + .25 * sin(a * 40. + n * 20.);
  gl_FragColor = lit(c * smoothstep(1., .9, r) * smoothstep(0., .1, age)); }`;

export function createBlasts(scene, room = 4) {
  const plane = new GFX.PlaneGeometry(2, 2), vertex = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }';
  const make = (fragment) => { const m = new GFX.Mesh(plane, new GFX.ShaderMaterial({ ...GLOW, depthTest: true, uniforms: { age: { value: 0 }, seed: { value: 0 }, big: { value: 1 }, colorA: { value: new GFX.Color() }, colorB: { value: new GFX.Color() } }, glsl: { vertex, fragment } })); m.visible = false; m.frustumCulled = false; m.renderOrder = 4; scene.add(m); return m; };
  const pool = Array.from({ length: room }, () => ({ face: make(BLAST), ring: make(RING), live: false }));
  let next = 0;
  const towards = new GFX.Vector3();
  return {
    /** A blast `r` across the middle, in two colors; `ring` for a planet's. */
    add(p, r, a, b, { ring = false, power = 1, life = 9, rate = 1, tilt = null } = {}) {
      const o = pool[next++ % room];
      Object.assign(o, { live: true, age: 0, life, rate, r });
      for (const m of [o.face, o.ring]) { const u = m.material.uniforms; m.position.copy(p); u.colorA.value.set(a); u.colorB.value.set(b); u.seed.value = Math.random() * 50; u.big.value = power; }
      o.face.visible = true;
      o.ring.visible = ring;
      const s = r * 6;
      o.face.scale.set(s, s, s); o.ring.scale.set(s * 1.5, s * 1.5, s * 1.5);
      if (tilt) o.ring.quaternion.copy(tilt); else o.ring.rotation.set(-1.25 + Math.random() * 0.3, 0.35, 0);
      return o;
    },
    clear() { for (const o of pool) { o.live = false; o.face.visible = o.ring.visible = false; } },
    update(dt, camera) {
      for (const o of pool) {
        if (!o.live) continue;
        o.age += dt * o.rate;
        o.face.material.uniforms.age.value = o.ring.material.uniforms.age.value = o.age;
        o.face.quaternion.copy(camera.quaternion);
        // Off its middle toward the eye, so that what blew up is not left standing in front of it.
        towards.subVectors(camera.position, o.ring.position).normalize();
        o.face.position.copy(o.ring.position).addScaledVector(towards, o.ring.visible ? 0 : o.r * 0.6);
        if (o.age > o.life) { o.live = false; o.face.visible = o.ring.visible = false; }
      }
    },
  };
}
