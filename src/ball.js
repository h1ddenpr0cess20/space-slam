/**
 * The ball, and the comet it turns into: a white-hot head in a shell of flame, a broad tail of dust that bends the way
 * it came, a straight blue tail of ions, and sparks shed all along. `heat` is how much of a comet it is: a pitch has a
 * little, a perfect hit all of it.
 */
import * as GFX from 'madness-engine/gfx';
import { createBaseball } from 'madness-engine/props/baseball';
import { createRibbon } from './fx.js';
import { NOISE, OUT } from './glsl.js';
import { clamp, damp, lerp } from './util.js';

/** What it burns like, by how it was hit. */
export const FIRES = Object.freeze({
  pitch: { head: '#bfe9ff', flame: '#4fb8ff', tail: '#2f6bd8', ion: '#8fd0ff' },
  weak: { head: '#ffe2b0', flame: '#c98a4a', tail: '#6e4a38', ion: '#6f88a8' },
  good: { head: '#ffe9c0', flame: '#ff9a35', tail: '#d8451c', ion: '#59b4ff' },
  perfect: { head: '#f2ffff', flame: '#5fe3ff', tail: '#ff7a2c', ion: '#49a0ff' },
  nuclear: { head: '#f4ffe0', flame: '#7dff3a', tail: '#1fae4a', ion: '#d2ff4a' },
  nova: { head: '#ffffff', flame: '#ffd24a', tail: '#ff3d8b', ion: '#a97bff' },
});

export function createComet(scene, sparks) {
  const group = new GFX.Group(), balls = new Map(), color = () => ({ value: new GFX.Color('#fff') });
  let model = null, skin = null;
  /** Another of the engine's baseballs. */
  function cover(palette) {
    if (!balls.has(palette)) balls.set(palette, createBaseball(GFX, { palette, label: 'Slam', signature: false }).group);
    const next = balls.get(palette);
    if (palette === 'chrome') next.traverse((o) => { if (o.name === 'leather covers') Object.assign(o.material, { metalness: 1, roughness: 0.2, clearcoat: 1, sheen: 0 }); });
    if (model) { next.quaternion.copy(model.quaternion); next.scale.copy(model.scale); group.remove(model); }
    group.add(model = next);
  }
  cover('official');
  const fire = { time: { value: 0 }, heat: { value: 0 }, head: color(), flame: color(), tail: color() };
  // The flame: a teardrop round the ball, blown back along +z.
  const profile = Array.from({ length: 26 }, (_, i) => { const t = i / 25; return { x: Math.max(0.0001, Math.sin(Math.min(1, t * 4.2) * Math.PI / 2) * (1 - t) ** 0.85 * 1.5), y: t * 9 - 1.35 }; });
  const shell = new GFX.Mesh(new GFX.LatheGeometry(profile, 40), new GFX.ShaderMaterial({
    uniforms: fire, transparent: true, blending: GFX.AdditiveBlending, depthWrite: false, side: GFX.DoubleSide,
    glsl: {
      vertex: `varying vec3 vP; varying float vRim; uniform float time, heat; ${NOISE} void main() { vP = position; vec3 p = position; float t = clamp((p.y + 1.35) / 9., 0., 1.); p.xz *= 1. + (noise(vec3(p.x * 1.4, p.y * .9 - time * 9., p.z * 1.4)) - .5) * 1.3 * t; p.y = p.y < 0. ? p.y : p.y * (.35 + heat); vec4 w = modelMatrix * vec4(p, 1.); vec3 n = normalize(mat3(modelMatrix) * normal), e = normalize(cameraPosition - w.xyz); vRim = abs(dot(n, e)); gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragment: `varying vec3 vP; varying float vRim; uniform float time, heat; uniform vec3 head, flame, tail; ${NOISE}${OUT} void main() { float t = clamp((vP.y + 1.35) / 9., 0., 1.); float n = fbm(vec3(vP.x * 1.7, vP.y * .75 - time * 8., vP.z * 1.7), 5); float a = smoothstep(.28 + t * .42, .75, n + .28 * (1. - t)) * (1. - t) * (1. - t); vec3 c = mix(mix(head, flame, smoothstep(0., .22, t)), tail, smoothstep(.2, .7, t)); gl_FragColor = lit(c * a * (.35 + vRim * .55) * heat); }`,
    },
  }));
  shell.frustumCulled = false;
  shell.renderOrder = 7;
  const aim = new GFX.Group();
  shell.rotation.x = Math.PI / 2;
  aim.add(shell);
  group.add(aim);
  // The glow of the head: a quad that always faces you.
  const halo = new GFX.Mesh(new GFX.PlaneGeometry(2, 2), new GFX.ShaderMaterial({
    uniforms: fire, transparent: true, blending: GFX.AdditiveBlending, depthWrite: false,
    glsl: {
      vertex: 'varying vec2 vUv; uniform float heat; void main() { vUv = uv * 2. - 1.; float s = length(modelMatrix[0].xyz); vec4 m = viewMatrix * modelMatrix * vec4(0., 0., 0., 1.); m.xy += position.xy * s; m.z += s * .08; gl_Position = projectionMatrix * m; }',
      fragment: `varying vec2 vUv; uniform float time, heat; uniform vec3 head, flame; ${NOISE}${OUT} void main() { float r = length(vUv), a = atan(vUv.y, vUv.x); float ray = pow(noise(vec3(cos(a) * 4., sin(a) * 4., time * 3.)), 2.); vec3 c = head * exp(-r * r * 160.) * 1.1 + flame * (exp(-r * 8.) * .5 + ray * exp(-r * 5.) * .3) + head * smoothstep(.018, 0., abs(vUv.y)) * exp(-abs(vUv.x) * 4.5) * .55; gl_FragColor = lit(c * heat * smoothstep(1., .7, r)); }`,
    },
  }));
  halo.frustumCulled = false;
  halo.renderOrder = 8;
  group.add(halo);
  scene.add(group);
  const dust = createRibbon(72, 'void main() { float t = vUv.x, y = abs(vUv.y * 2. - 1.); float n = fbm(vec3(t * 16. - time * 2.2, vUv.y * 3.2, time * .5), 5); float body = smoothstep(1., .1, y + (n - .5) * .9) * smoothstep(.16 + t * .4, .8, n + .3 * (1. - t)); float core = exp(-y * y * (26. + t * 60.)) * (1. - t); vec3 c = mix(colorA, colorB, smoothstep(.0, .55, t)); gl_FragColor = lit((c * body * .62 + mix(colorA, vec3(1.), .4) * core * .55) * pow(1. - t, 1.4) * power); }');
  const ion = createRibbon(48, 'void main() { float t = vUv.x, y = abs(vUv.y * 2. - 1.); float s = .55 + .45 * noise(vec3(t * 30. - time * 14., vUv.y * 9., 1.)); gl_FragColor = lit(mix(colorA, colorB, t) * exp(-y * y * 9.) * s * pow(1. - t, 1.8) * power * .5); }');
  scene.add(dust.mesh, ion.mesh);

  const trail = [], way = new GFX.Vector3(0, 0, 1), back = new GFX.Vector3(), v = new GFX.Vector3(), p = new GFX.Vector3(), Z = new GFX.Vector3(0, 0, 1), spin = new GFX.Quaternion(), axis = new GFX.Vector3(1, 0.3, 0.1).normalize();
  let shed = 0, name = 'pitch';
  const me = {
    group, position: group.position, velocity: new GFX.Vector3(), heat: 0, wantHeat: 0, size: 1, wantSize: 1, spin: 30, fire: FIRES.pitch,
    ignite(kind) { name = kind; const f = me.fire = (skin && (kind === 'good' || kind === 'perfect') ? skin : FIRES[kind]); fire.head.value.set(f.head); fire.flame.value.set(f.flame); fire.tail.value.set(f.tail); dust.uniforms.colorA.value.set(f.flame); dust.uniforms.colorB.value.set(f.tail); ion.uniforms.colorA.value.set(f.ion); ion.uniforms.colorB.value.set(f.ion); },
    get kind() { return name; },
    cover,
    /** What it burns like when it is well hit, in place of FIRES' own; null for those. */
    burn(fire) { skin = fire; },
    /** Starts its tail over from where it is. */
    cut() { trail.length = 0; dust.clear(); ion.clear(); },
    hide() { group.visible = false; me.cut(); },
    show() { group.visible = true; },
    update(dt, camera) {
      fire.time.value += dt;
      dust.uniforms.time.value += dt; ion.uniforms.time.value += dt;
      if (!group.visible) return;
      me.heat = lerp(me.heat, me.wantHeat, damp(9, dt));
      me.size = lerp(me.size, me.wantSize, damp(5, dt));
      const speed = me.velocity.length(), r = 0.0366 * me.size;
      if (speed > 0.01) { way.copy(me.velocity).normalize(); back.copy(way).multiplyScalar(-1); aim.quaternion.setFromUnitVectors(Z, back); }
      model.scale.set(me.size, me.size, me.size);
      model.quaternion.multiplyQuaternions(spin.setFromAxisAngle(axis, me.spin * dt), model.quaternion);
      const s = r * 1.15;
      aim.scale.set(s, s, s);
      shell.visible = me.heat > 0.03;
      const h = r * (5 + me.heat * 11);
      halo.scale.set(h, h, h);
      fire.heat.value = me.heat;
      // The tail is laid where it goes, a point every so far.
      const step = Math.max(0.05, Math.min(6, speed * 0.016));
      if (!trail.length || trail[0].distanceTo(group.position) > step) { trail.unshift(new GFX.Vector3().copy(group.position)); if (trail.length > 70) trail.pop(); }
      const line = [group.position, ...trail];
      dust.uniforms.power.value = clamp(me.heat * 1.1, 0, 1.2);
      ion.uniforms.power.value = clamp(me.heat * 1.2, 0, 1.2);
      dust.along(line, (t) => r * (1.1 + t * (4 + me.heat * 11)), camera);
      const last = trail[Math.min(trail.length - 1, 40)];
      if (last) { const long = group.position.distanceTo(last) * 1.5; ion.along([group.position, ...[1, 2, 3, 4].map((k) => p.clone().copy(back).multiplyScalar(long * k / 4).add(group.position))], (t) => r * (0.7 + t * 2.4), camera); }
      shed += dt * (20 + me.heat * 130) * Math.min(1, speed / 10);
      while (shed > 1) {
        shed--;
        v.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(speed * 0.1 + 1).addScaledVector(way, speed * 0.25);
        p.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(r * 1.6).add(group.position).addScaledVector(way, -Math.random() * speed * dt);
        sparks.add({ p, v, life: 0.35 + Math.random() * 0.9 * me.heat, size: r * (0.12 + Math.random() * 0.3), color: Math.random() < 0.5 ? me.fire.flame : Math.random() < 0.6 ? me.fire.tail : me.fire.head, drag: 1.5, stretch: 0.012, power: 0.8 });
      }
    },
  };
  me.ignite('pitch');
  return me;
}
