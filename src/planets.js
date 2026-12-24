/**
 * The planets, and how they break. Each is a ball drawn by one shader, `kind` by kind, whose rock, seas, bands and lava
 * are worked out from noise; and beside it, unseen till it is wanted, the same ball already in pieces: crust with a
 * molten underside, each piece flying and tumbling on its own in the vertex shader. Being drawn by the same noise at the
 * same places, the pieces carry the very map of the planet they were.
 */
import * as GFX from 'madness-engine/gfx';
import { NOISE, OUT } from './glsl.js';
import { clamp, seeded } from './util.js';

export const KINDS = Object.freeze({ rock: 0, terra: 1, gas: 2, lava: 3, ice: 4, star: 5 });

const SURFACE = `
uniform vec3 colorA, colorB, colorC, air, toSun, sunTint, hit; uniform float kind, seed, time, crack, heat, scale;
${NOISE}${OUT}
float pitted(vec3 q) {
  float pits = 0.;
  for (int k = 0; k < 4; k++) { vec3 g = q * (1.3 + float(k) * 1.9) + float(k) * 7.; vec3 i = floor(g), f = fract(g) - .5 - (hash33(i) - .5) * .36; float d = length(f) / (.1 + .14 * hash13(i)); pits += ((min(d * d, 1.) - 1.) * .42 + exp(-(d - 1.05) * (d - 1.05) * 26.) * .24) * smoothstep(1.7, 1.2, d) / (1. + float(k) * .9); }
  return pits;
}
float landAt(vec3 q) { return fbm(q * 1.1 + fbm(q * 1.3 + 3., 4) * .9, 8); }
/** How high the ground stands at q: what is lit as relief. */
float height(vec3 q) {
  if (kind < .5) return fbm(q * 1.5, 8) + pitted(q) * .32;
  if (kind < 1.5) return max(landAt(q), .52);
  if (kind < 3.5) return fbm(q * 1.7, 7) - pow(smoothstep(.17, .0, cells(q * 1.5 + fbm(q * 2., 4) * 1.1)), 1.7) * .15;
  return fbm(q * 1.4, 7) + smoothstep(.09, 0., cells(q * 1.3 + fbm(q * 2.3, 5) * .9)) * .06;
}
vec3 surface(vec3 p, vec3 n, vec3 eye, float depth, out float lit) {
  vec3 q = p * scale + seed; float h = 0., glow = 0., gloss = 0., rough = 1.; vec3 c = vec3(0.), own = vec3(0.);
  if (kind < .5) {
    h = fbm(q * 1.5, 8) + pitted(q) * .32; c = mix(colorA, colorB, smoothstep(.3, .75, h)); c = mix(c, colorC, smoothstep(.62, .82, fbm(q * 3.4 + 4., 5)));
  } else if (kind < 1.5) {
    float land = landAt(q); h = max(land, .52); float shore = smoothstep(.515, .53, land);
    c = mix(colorA * (.55 + .9 * smoothstep(.3, .52, land)), mix(colorB, colorC, smoothstep(.56, .7, land)), shore); gloss = 1. - shore;
    c = mix(c, vec3(.92, .95, 1.), smoothstep(.72, .84, abs(p.y) + (land - .5) * .6)); 
    float lights = smoothstep(.62, .8, noise(q * 9.)) * smoothstep(.45, .8, noise(q * 26.)) * shore; own += vec3(1., .68, .34) * lights * 1.4 * (1. - smoothstep(-.12, .12, dot(n, toSun)));
    float mist = fbm(q * 1.7 + vec3(time * .012, 0., 0.) + fbm(q * 2.4 + 9., 5) * 1.1, 8), cloud = smoothstep(.51, .74, mist + (fbm(q * 11. + 4., 4) - .5) * .09); c = mix(c, vec3(.62, .68, .78) + vec3(.38, .32, .22) * smoothstep(.52, .8, mist + (fbm(q * 7., 4) - .5) * .3), cloud * .9); rough = 1. - cloud; gloss *= 1. - cloud; own *= 1. - cloud * .8; h = mix(h, .56 + cloud * .06, cloud);
  } else if (kind < 2.5) {
    float lat = p.y * 3.1 + (fbm(vec3(q.x * 1.2, q.y * 5., q.z * 1.2), 5) - .5) * .75; vec3 swirl = vec3(q.x, q.y * 4.5, q.z) + fbm(q * 2.6 + vec3(time * .02, 0., 0.), 5) * 1.5;
    float b = noise(vec3(lat * 3.2 + seed, 1., 1.)) * .65 + fbm(swirl * 1.5, 6) * .55; c = mix(colorA, colorB, smoothstep(.36, .62, b)); c = mix(c, colorC, smoothstep(.62, .84, b));
    vec3 e = (p - normalize(vec3(.55, -.3, .75))) * vec3(1., 2., 1.); float eye0 = length(e); c = mix(c, colorC * 1.15, smoothstep(.3, .12, eye0) * (.6 + .4 * sin(eye0 * 60. + b * 9.))); h = .5;
  } else if (kind < 3.5) {
    h = fbm(q * 1.7, 6); float veins = cells(q * 1.5 + fbm(q * 2., 4) * 1.1), small = cells(q * 3.7 + 5.); c = mix(colorA, colorB, smoothstep(.35, .7, h));
    glow = pow(smoothstep(.17, .0, veins), 1.7) + .55 * pow(smoothstep(.12, 0., small), 2.) * smoothstep(.45, .65, h); glow *= .75 + .4 * noise(q * 3. + time * .35); h -= glow * .2;
  } else if (kind < 4.5) {
    h = fbm(q * 1.4, 6); float veins = cells(q * 1.3 + fbm(q * 2.3, 5) * .9); c = mix(colorA, colorB, smoothstep(.3, .72, h)); c = mix(c, colorC, smoothstep(.09, .01, veins) * .85); gloss = .75; h += smoothstep(.09, 0., veins) * .06;
  } else {
    float g = fbm(q * 3. + fbm(q * 2. + time * .09, 5) * 2.2 - time * .05, 6), spots = smoothstep(.62, .75, fbm(q * 1.4 + 3., 4)); own = mix(colorA, colorB, smoothstep(.28, .62, g)); own = mix(own, colorC, smoothstep(.58, .82, g)) * (1.25 - spots * .75);
    own *= .72 + .5 * pow(max(dot(n, eye), 0.), .6); lit = 1.; c = vec3(0.);
  }
  // The ground's relief.
  float px = length(fwidth(q)), strong = (kind < .5 ? .11 : .085) * rough * smoothstep(.25, .02, px); vec3 bump = n;
  if (strong > .001 && !(kind > 1.5 && kind < 2.5) && kind < 4.5) {
    // Measured along two ways over the ground, and turned with it. (From one pixel to the next, it would come out in blocks.)
    float e = clamp(px * .7, .0025, .05); vec3 t1 = normalize(cross(p, abs(p.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), t2 = cross(p, t1); float h0 = height(q);
    vec3 slope = (t1 * (height(q + t1 * e) - h0) + t2 * (height(q + t2 * e) - h0)) / e * scale;
    bump = normalize(n - vTurn * slope / length(vTurn[0]) * strong);
  }
  float sun = dot(bump, toSun), day = smoothstep(-.06, .5, sun) * smoothstep(-.2, .1, dot(n, toSun));
  vec3 out0 = c * (sunTint * day * 1.25 + air * .035 + .008);
  out0 += sunTint * gloss * pow(max(dot(reflect(-toSun, bump), eye), 0.), 46.) * day * .9;
  float rim = pow(1. - max(dot(n, eye), 0.), 3.2);
  out0 += air * rim * (smoothstep(-.35, .6, dot(n, toSun)) * 1.15 + .04) * (kind < .5 ? .25 : 1.);
  out0 += own + vec3(1.9, .52, .1) * glow * (1. + .3 * sin(time + h * 20.));
  // Cracks, out from where the ball went in.
  if (crack > 0. || heat > 0.) {
    float d = acos(clamp(dot(p, hit), -1., 1.)), reach = crack * 3.3, net = min(cells(q * 1.25 + 2.), cells(q * 2.9 + 8.) * 1.7);
    float line = smoothstep(.13 * (.35 + crack), 0., net) * smoothstep(reach, reach - .5, d);
    out0 *= 1. - .6 * smoothstep(.5, .0, d) * min(1., crack * 6.);
    out0 += (vec3(1.7, .5, .08) * line + vec3(1.5, .8, .35) * smoothstep(.16, 0., d) * min(1., crack * 5.)) * (1. + heat);
  }
  return out0;
}`;

const WHOLE = { vertex: `varying vec3 vP, vN, vAt; varying mat3 vTurn; void main() { vP = position; vTurn = mat3(modelMatrix); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragment: `varying vec3 vP, vN, vAt; varying mat3 vTurn; uniform float size; ${SURFACE} void main() { float lit; vec3 eye = normalize(cameraPosition - vAt); gl_FragColor = shown(surface(normalize(vP), normalize(vN), eye, 0., lit), 1.); }` };

// A piece's middle rides in `color`; `uv` is how deep the point is under the crust, and the piece's own luck.
const PIECES = { vertex: `varying vec3 vP, vN, vAt; varying mat3 vTurn; varying float vDeep, vLuck; uniform float burst; uniform vec3 hit; uniform float size;
  mat3 about(vec3 a, float t) { float c = cos(t), s = sin(t), k = 1. - c; return mat3(c + a.x * a.x * k, a.y * a.x * k + a.z * s, a.z * a.x * k - a.y * s, a.x * a.y * k - a.z * s, c + a.y * a.y * k, a.z * a.y * k + a.x * s, a.x * a.z * k + a.y * s, a.y * a.z * k - a.x * s, c + a.z * a.z * k); }
  void main() {
    vP = position; vDeep = uv.x; vLuck = uv.y; vec3 mid = color, way = normalize(mid);
    float near = .5 + .5 * dot(way, hit), pace = mix(.35, 1.5, vLuck * vLuck) * (.55 + near * .9), far = (1. - exp(-burst * 1.15)) * 1.25 + burst * .3;
    mat3 turn = about(normalize(way.yzx + vec3(vLuck, .3, -.4)), burst * (vLuck * 5. - 1.2) * .8);
    vec3 p = turn * (position - mid) * (1. - smoothstep(5., 9., burst)) + mid + (way * .9 + hit * -.35 * near + (vec3(fract(vLuck * 7.3), fract(vLuck * 13.7), fract(vLuck * 29.1)) - .5) * .8) * far * pace;
    vec4 w = modelMatrix * vec4(p, 1.); vAt = w.xyz; vTurn = mat3(modelMatrix) * turn; vN = normalize(mat3(modelMatrix) * (turn * normal)); gl_Position = projectionMatrix * viewMatrix * w;
  }`,
  fragment: `varying vec3 vP, vN, vAt; varying mat3 vTurn; varying float vDeep, vLuck; uniform float size, burst; ${SURFACE}
  void main() {
    float lit; vec3 n = normalize(vN), eye = normalize(cameraPosition - vAt); vec3 c;
    if (vDeep < .001) { c = surface(normalize(vP), n, eye, 0., lit); }
    else { float r = fbm(vP * 7. + seed, 5), cool = exp(-burst * .42); vec3 rock = mix(colorA, colorB, r) * .45 * (max(dot(n, toSun), 0.) * sunTint + .04); float melt = smoothstep(.25 + .5 * (1. - cool), 1., r * .7 + vDeep * .85); c = rock + mix(vec3(.95, .13, .015), vec3(1.7, .85, .22), melt * melt) * melt * (.2 + 1.05 * cool); }
    gl_FragColor = shown(c, 1.);
  }` };

const HALO = { vertex: 'varying vec3 vN, vAt; void main() { vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragment: `varying vec3 vN, vAt; uniform vec3 air, toSun; uniform float strength, star; ${OUT}
  void main() { vec3 eye = normalize(cameraPosition - vAt); float k = max(-dot(normalize(vN), eye), 0.); float a = pow(k, 2.6) * (star > .5 ? 2.6 : smoothstep(-.55, .7, dot(-eye * .35 + normalize(vN), toSun)) * 1.7 + .03); gl_FragColor = lit(air * a * strength * 1.1); }` };
const RINGS = { vertex: 'varying vec3 vP, vAt; void main() { vP = position; vec4 w = modelMatrix * vec4(position, 1.); vAt = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
  fragment: `varying vec3 vP, vAt; uniform vec3 colorB, colorC, toSun, middle; uniform float size, seed, fade; ${NOISE}${OUT}
  void main() { float r = length(vP.xy), k = (r - 1.35) / 1.05; if (k < 0. || k > 1.) discard; float b = noise(vec3(k * 34. + seed, 2., 2.)) * .6 + noise(vec3(k * 110., 5., 1.)) * .4; float a = smoothstep(0., .06, k) * smoothstep(1., .85, k) * smoothstep(.22, .6, b) * (1. - .85 * smoothstep(.03, .0, abs(k - .62)));
    vec3 rel = vAt - middle; float along = dot(rel, toSun); float shade = along < 0. ? smoothstep(size * .96, size * 1.04, length(rel - toSun * along)) : 1.; gl_FragColor = shown(mix(colorB, colorC, b) * (.08 + shade) * 1.1, a * fade * .9); }` };

/** The ball in pieces: every triangle belongs to the nearest of `count` scattered middles, and goes in to a molten point. */
function shatteredGeometry(count, seed, detail) {
  const random = seeded(seed), mids = [];
  for (let i = 0; i < count; i++) { const y = 1 - (i + 0.5) / count * 2, a = i * 2.39996 + random() * 0.7, r = Math.sqrt(1 - y * y), v = new GFX.Vector3(Math.cos(a) * r + (random() - 0.5) * 0.35, y + (random() - 0.5) * 0.35, Math.sin(a) * r + (random() - 0.5) * 0.35).normalize(); mids.push(Object.assign(v, { luck: random(), deep: 0.3 + random() * 0.45 })); }
  const src = new GFX.IcosahedronGeometry(1, detail), P = src.attributes.position.array, tri = [], pos = [], nor = [], uv = [], col = [];
  const owner = [], edges = new Map(), key = (i) => `${Math.round(P[i] * 4000)},${Math.round(P[i + 1] * 4000)},${Math.round(P[i + 2] * 4000)}`;
  for (let t = 0; t < P.length; t += 9) {
    const c = [0, 1, 2].map((a) => (P[t + a] + P[t + 3 + a] + P[t + 6 + a]) / 3);
    let best = 0, near = -2;
    mids.forEach((m, i) => { const d = m.x * c[0] + m.y * c[1] + m.z * c[2]; if (d > near) { near = d; best = i; } });
    owner.push(best);
    tri.push(t);
    for (let e = 0; e < 3; e++) { const a = key(t + e * 3), b = key(t + ((e + 1) % 3) * 3), k = a < b ? `${a}|${b}` : `${b}|${a}`; if (!edges.has(k)) edges.set(k, []); edges.get(k).push([best, t + e * 3, t + ((e + 1) % 3) * 3]); }
  }
  // Where pieces meet, the corners are moved onto the line between them, so that the break is clean and not in steps.
  const meets = new Map();
  tri.forEach((t, i) => { for (let v = 0; v < 9; v += 3) { const k = key(t + v); if (!meets.has(k)) meets.set(k, new Set()); meets.get(k).add(owner[i]); } });
  const moved = new Map();
  for (let i = 0; i < P.length; i += 3) {
    const k = key(i), pieces = [...meets.get(k)];
    if (pieces.length < 2) continue;
    if (!moved.has(k)) {
      const v = new GFX.Vector3(P[i], P[i + 1], P[i + 2]), d = new GFX.Vector3();
      for (let n = 0; n < 6; n++) for (let j = 1; j < pieces.length; j++) { d.copy(mids[pieces[0]]).sub(mids[pieces[j]]); v.addScaledVector(d, -v.dot(d) / d.lengthSq()).normalize(); }
      moved.set(k, v);
    }
  }
  const places = Array.from({ length: P.length / 3 }, (_, i) => moved.get(key(i * 3)));
  places.forEach((v, i) => { if (v) { P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z; } });
  const point = (p, n, deep, m) => { pos.push(...p); nor.push(...n); uv.push(deep, m.luck); const s = 1 - m.deep / 2; col.push(m.x * s, m.y * s, m.z * s); };
  const at = (i, s = 1) => [P[i] * s, P[i + 1] * s, P[i + 2] * s];
  tri.forEach((t, i) => { const m = mids[owner[i]]; for (let v = 0; v < 9; v += 3) point(at(t + v), at(t + v), 0, m); });
  // The sides, wherever two pieces meet, down to each one's own depth, and in to its point.
  for (const sides of edges.values()) {
    if (sides.length < 2 || sides[0][0] === sides[1][0]) continue;
    for (const [o, a, b] of sides) {
      const m = mids[o], in0 = 1 - m.deep * 0.72, A = at(a), B = at(b), C = at(a, in0).map((v, k) => v * 0.7 + [m.x, m.y, m.z][k] * 0.3 * in0), D = at(b, in0).map((v, k) => v * 0.7 + [m.x, m.y, m.z][k] * 0.3 * in0), tip = [m.x, m.y, m.z].map((v) => v * (1 - m.deep));
      for (const [f, deeps] of [[[A, C, B], [0.02, 0.72, 0.02]], [[B, C, D], [0.02, 0.72, 0.72]], [[C, tip, D], [0.72, 1, 0.72]]]) {
        const u = f[1].map((v, k) => v - f[0][k]), w = f[2].map((v, k) => v - f[0][k]), n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1;
        f.forEach((p, k) => point(p, n.map((v) => v / l), deeps[k], m));
      }
    }
  }
  const g = new GFX.BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(name, new GFX.BufferAttribute(new Float32Array(data), size));
  g.boundingSphere = new GFX.Sphere(new GFX.Vector3(), 12);
  return g;
}

let ball = null, broken = null;
const spinAxis = new GFX.Vector3(0.12, 1, 0.05).normalize();

/** @param {object} spec { name, kind, at: [x, y, z], r, colors: [a, b, c], air, seed, scale, tough, points, rings, spin } */
export function createPlanet(spec, light) {
  ball ??= new GFX.SphereGeometry(1, 128, 80);
  broken ??= [shatteredGeometry(70, 5, 22), shatteredGeometry(46, 11, 22)];
  const group = new GFX.Group(), turning = new GFX.Group(), color = (c) => ({ value: new GFX.Color(c) });
  group.position.set(...spec.at);
  group.scale.set(spec.r, spec.r, spec.r);
  group.add(turning);
  const uniforms = {
    colorA: color(spec.colors[0]), colorB: color(spec.colors[1]), colorC: color(spec.colors[2]), air: color(spec.air), toSun: { value: light.way }, sunTint: { value: light.color }, hit: { value: new GFX.Vector3(0, 0, 1) },
    kind: { value: KINDS[spec.kind] }, seed: { value: spec.seed }, scale: { value: spec.scale ?? 1.6 }, size: { value: spec.r }, time: { value: 0 }, crack: { value: 0 }, heat: { value: 0 }, burst: { value: 0 },
  };
  const whole = new GFX.Mesh(ball, new GFX.ShaderMaterial({ uniforms, glsl: WHOLE }));
  const pieces = new GFX.Mesh(broken[spec.seed % 2 | 0], new GFX.ShaderMaterial({ uniforms, glsl: PIECES, vertexColors: true, side: GFX.DoubleSide }));
  pieces.visible = false;
  pieces.frustumCulled = false;
  turning.add(whole, pieces);
  const halo = new GFX.Mesh(ball, new GFX.ShaderMaterial({ uniforms: { air: uniforms.air, toSun: uniforms.toSun, strength: { value: spec.kind === 'rock' ? 0.25 : 1 }, star: { value: spec.kind === 'star' ? 1 : 0 } }, glsl: HALO, side: GFX.BackSide, transparent: true, blending: GFX.AdditiveBlending, depthWrite: false }));
  const puff = spec.kind === 'star' ? 1.5 : 1.16;
  halo.scale.set(puff, puff, puff);
  group.add(halo);
  let rings = null;
  if (spec.rings) {
    const g = new GFX.PlaneGeometry(4.9, 4.9, 1, 1);
    rings = new GFX.Mesh(g, new GFX.ShaderMaterial({ uniforms: { colorB: uniforms.colorB, colorC: uniforms.colorC, toSun: uniforms.toSun, middle: { value: group.position }, size: uniforms.size, seed: uniforms.seed, fade: { value: 1 } }, glsl: RINGS, transparent: true, side: GFX.DoubleSide, depthWrite: false }));
    rings.rotation.set(-1.25, 0.28, 0);
    group.add(rings);
  }
  let turn = spec.seed;
  const q = new GFX.Quaternion();
  const me = {
    spec, group, position: group.position, radius: spec.r, damage: 0, alive: true, uniforms, burst: 0, cracking: 0,
    get tough() { return Math.max(0.05, spec.tough - me.damage); },
    /** The ball goes in along `way`: where, in the planet's own frame. */
    struck(point) {
      const p = new GFX.Vector3().copy(point).sub(group.position).normalize();
      uniforms.hit.value.copy(p.applyQuaternion(q.copy(turning.quaternion).invert()));
    },
    /** It holds, and is the worse for it. */
    wound(much) { me.damage += much; me.cracking = clamp(me.damage / spec.tough, 0.12, 0.85) * 0.6; uniforms.heat.value = 1; },
    /** The cracks run right round it, over `fraction` of the way. */
    split(fraction) { uniforms.crack.value = Math.max(uniforms.crack.value, fraction); uniforms.heat.value = fraction * 1.5; },
    shatter() { me.alive = false; whole.visible = false; pieces.visible = true; me.burst = 0.0001; uniforms.heat.value = 1; },
    update(dt) {
      uniforms.time.value += dt;
      if (me.alive) {
        turn += dt * (spec.spin ?? 0.02);
        uniforms.crack.value += (Math.max(uniforms.crack.value, me.cracking) - uniforms.crack.value) * Math.min(1, dt * 4);
        uniforms.heat.value *= Math.exp(-dt * 0.8);
      } else {
        me.burst += dt;
        uniforms.burst.value = me.burst;
        uniforms.crack.value = Math.max(0, 0.45 - me.burst * 0.45);
        halo.material.uniforms.strength.value = Math.max(0, 1 - me.burst * 1.5);
        if (rings) { rings.material.uniforms.fade.value = Math.max(0, 1 - me.burst * 0.22); const s = 1 + me.burst * 0.55; rings.scale.set(s, s, s); }
        if (me.burst > 26) group.visible = false;
      }
      turning.quaternion.setFromAxisAngle(spinAxis, turn);
    },
    dispose() { group.parent?.remove(group); for (const m of [whole, pieces, halo, rings]) m?.material.dispose(); },
  };
  me.update(0);
  return me;
}
