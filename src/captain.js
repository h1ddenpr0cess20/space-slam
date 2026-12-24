/**
 * Captain Claude in his spacesuit, from the baked file (tools/bake.js): what one bone carries hangs from it, the suit is
 * skinned, and he is posed by blending between the frames of the baked tracks. The bat goes where his hands had it.
 */
import * as GFX from 'madness-engine/gfx';
import { Skeleton, skinDual } from 'madness-engine/models/rig';
import { createMetalBat } from 'madness-engine/weapons';
import { clamp, lerp } from './util.js';

async function unpack() {
  const { default: text } = await import('./captain-data.js');
  const zipped = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  const buffer = await new Response(new Blob([zipped]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const length = new DataView(buffer).getUint32(4, true), header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 8, length))), start = (8 + length + 3) & ~3;
  return { header, view: (Type, [at, count]) => new Type(buffer, start + at, count) };
}

function picture(bitmap, { srgb, repeat }) {
  const t = new GFX.Texture(bitmap);
  t.flipY = false;
  if (srgb) t.colorSpace = GFX.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = GFX.RepeatWrapping;
  t.generateMipmaps = true;
  t.minFilter = GFX.LinearMipmapLinearFilter;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Where the swing is in its track: the coil done, the bat square to the pitch, the swing spent. */
export const CLIP = Object.freeze({ loaded: 0.3, contact: 0.396, through: 0.62 });
/** How long the swing takes from the click to the ball, and from there to its end. */
export const SWING = Object.freeze({ contact: 0.12, through: 0.3, follow: 1.0 });

export async function createCaptain() {
  const { header, view } = await unpack();
  const textures = await Promise.all(header.images.map(async (i) => {
    const bitmap = await createImageBitmap(new Blob([view(Uint8Array, i.bytes)], { type: 'image/webp' }), { imageOrientation: i.flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    return picture(bitmap, i);
  }));
  const materials = header.materials.map(({ name, color, emissive, sheenColor, subsurfaceColor, map, normalMap, ormMap, bumpMap, normalScale, ...rest }) => {
    const m = new GFX.MeshPhysicalMaterial({ name, ...rest });
    for (const [k, v] of Object.entries({ color, emissive, sheenColor, subsurfaceColor })) if (v) m[k] = new GFX.Color().setRGB(...v);
    for (const [k, v] of Object.entries({ map, normalMap, ormMap, bumpMap })) if (v !== undefined && v !== null) m[k] = textures[v];
    if (typeof normalScale === 'number') m.normalScale = normalScale;
    return m;
  });

  const skeleton = new Skeleton(header.rig), group = new GFX.Group(), body = new GFX.Group(), hung = new Map(), soft = [];
  group.name = 'Captain Claude';
  body.position.y = header.body.y;
  body.scale.set(...header.body.scale);
  group.add(body);
  for (const m of header.meshes) {
    const P = Float32Array.from(view(Int16Array, m.p), (v) => v / 15000), N = Float32Array.from(view(Int8Array, m.n), (v) => v / 127), [lo, hi] = m.range;
    const geometry = new GFX.BufferGeometry(), position = new GFX.BufferAttribute(m.bone ? P : P.slice(), 3), normal = new GFX.BufferAttribute(m.bone ? N : N.slice(), 3);
    geometry.setAttribute('position', position);
    geometry.setAttribute('normal', normal);
    geometry.setAttribute('uv', new GFX.BufferAttribute(Float32Array.from(view(Uint16Array, m.uv), (v) => lo + v / 65535 * (hi - lo)), 2));
    geometry.setIndex(new GFX.BufferAttribute(view(m.wide ? Uint32Array : Uint16Array, m.idx).slice(), 1));
    geometry.boundingSphere = new GFX.Sphere(new GFX.Vector3(0, 1, 0), 3);
    const mesh = new GFX.Mesh(geometry, materials[m.material]);
    mesh.name = m.name;
    mesh.castShadow = m.cast;
    mesh.receiveShadow = true;
    if (m.bone) {
      if (!hung.has(m.bone)) { const g = new GFX.Group(); g.matrixAutoUpdate = false; hung.set(m.bone, g); body.add(g); }
      hung.get(m.bone).add(mesh);
    } else {
      soft.push({ rest: { position: P, normal: N, skinIndex: view(Uint8Array, m.bones), skinWeight: Float32Array.from(view(Uint8Array, m.weights), (v) => v / 255) }, position, normal });
      body.add(mesh);
    }
  }
  // As he was baked, so that he can be put back in it.
  const plain = materials.map((m) => ({ color: m.color.clone(), emissive: m.emissive.clone(), sheenColor: m.sheenColor?.clone(), map: m.map })), printed = new Map();
  let suit = 'captains';
  /** Puts him in another of SUITS. */
  async function wear(id) {
    suit = id;
    const looks = id === 'captains' ? {} : (await import('./captain-suits.js')).default[id] ?? {};
    const maps = await Promise.all(Object.entries(looks).filter(([, l]) => l.map).map(async ([i, l]) => {
      const key = `${id}|${i}`;
      if (!printed.has(key)) {
        const from = plain[i].map, info = header.images[header.materials[i].map], blob = new Blob([Uint8Array.from(atob(l.map), (c) => c.charCodeAt(0))], { type: 'image/webp' });
        printed.set(key, picture(await createImageBitmap(blob, { imageOrientation: info.flipY ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }), { srgb: true, repeat: from.wrapS === GFX.RepeatWrapping }));
      }
      return [i, printed.get(key)];
    }));
    // (Another may have been picked while this one was on its way.)
    if (suit !== id) return;
    materials.forEach((m, i) => { const was = plain[i], l = looks[i] ?? {}; for (const k of ['color', 'emissive', 'sheenColor']) if (was[k]) { m[k].copy(was[k]); if (l[k]) m[k].setRGB(...l[k]); } m.map = was.map; });
    for (const [i, map] of maps) materials[i].map = map;
  }
  const glow = materials.filter((m) => m.name.startsWith('glow'));

  let bat = null;
  const made = new Map();

  const W = header.rig.length * 12, clips = Object.fromEntries(Object.entries(header.clips).map(([name, c]) => [name, { ...c, bones: view(Float32Array, c.bones), bat: view(Float32Array, c.bat) }]));
  const M = new Float32Array(W), B = new Float32Array(16), M2 = new Float32Array(W), B2 = new Float32Array(16), M0 = new Float32Array(W), B0 = new Float32Array(16);
  /** Frame `t` (0 to 1) of a track, into (M, B), mixed over what is there by `mix`. */
  function sample(name, t, m, b, mix = 1) {
    const c = clips[name], last = c.loop ? c.count : c.count - 1, f = (c.loop ? ((t % 1) + 1) % 1 : clamp(t)) * last, i = Math.min(Math.floor(f), c.count - 1), j = c.loop ? (i + 1) % c.count : Math.min(i + 1, c.count - 1), u = f - i;
    for (let a = 0, p = i * W, q = j * W; a < W; a++) { const v = c.bones[p + a] + (c.bones[q + a] - c.bones[p + a]) * u; m[a] = mix === 1 ? v : m[a] + (v - m[a]) * mix; }
    for (let a = 0, p = i * 16, q = j * 16; a < 16; a++) { const v = c.bat[p + a] + (c.bat[q + a] - c.bat[p + a]) * u; b[a] = mix === 1 ? v : b[a] + (v - b[a]) * mix; }
  }
  /** One of the three-height tracks at `level`, 0 (a high pitch) to 1 (a low one). */
  function leveled(kind, t, level, m, b) {
    const f = clamp(level) * 2, i = Math.min(1, Math.floor(f));
    sample(`${kind}${i}`, t, m, b);
    if (f - i > 0.001) sample(`${kind}${i + 1}`, t, m, b, f - i);
  }
  function show() {
    skeleton.matrices.set(M);
    skeleton.version++;
    for (const s of soft) { skinDual(s.rest, skeleton, s.position.array, s.normal.array); s.position.needsUpdate = s.normal.needsUpdate = true; }
    for (const [bone, g] of hung) {
      const o = skeleton.index.get(bone) * 12;
      g.matrix.set(M[o], M[o + 1], M[o + 2], M[o + 3], M[o + 4], M[o + 5], M[o + 6], M[o + 7], M[o + 8], M[o + 9], M[o + 10], M[o + 11], 0, 0, 0, 1);
      g.matrixWorldNeedsUpdate = true;
    }
    for (let i = 0; i < 16; i++) bat.group.matrix.elements[i] = B[i];
    bat.group.matrixWorldNeedsUpdate = true;
  }

  /** Where the bat's sweet spot is in his own frame at contact, for a swing at `level`. */
  const sweetY = header.sweet?.y ?? header.sweet?.[1] ?? header.sweet ?? 0.69;
  function sweetAt(level, t = CLIP.contact) {
    leveled('swing', t, level, M2, B2);
    return [B2[4] * sweetY + B2[12], B2[5] * sweetY + B2[13], B2[6] * sweetY + B2[14]];
  }
  const high = sweetAt(0), low = sweetAt(1);

  const me = {
    group, sweetAt, wear,
    get bat() { return bat; },
    /** Puts another bat in his hands: one of the engine's alloys. */
    take(alloy) {
      if (bat) bat.group.visible = false;
      if (!made.has(alloy)) { const b = createMetalBat(GFX, { alloy, label: 'Slammer' }); b.group.matrixAutoUpdate = false; group.add(b.group); made.set(alloy, b); }
      bat = made.get(alloy);
      bat.group.visible = true;
      show();
    },
    /** The heights he can square up, in his own frame. */
    reach: { high: high[1], low: low[1] },
    state: 'idle', level: 0.5, t: 0, clock: 0, speed: 1, onDone: null,
    levelFor: (y) => clamp((high[1] - y) / (high[1] - low[1])),
    /** Changes what he is doing, easing out of what he was. */
    play(state, { ease = 0.3 } = {}) {
      if (me.state === state && state !== 'swing') return;
      M0.set(M); B0.set(B);
      me.state = state; me.clock = 0; me.ease = ease; me.fade = 0;
    },
    glow(power, color) { for (const m of glow) { m.emissiveIntensity = 1.4 + power * 2; if (color) m.emissive.copy(color); } },
    /** The swing's track time, `tau` seconds after the click. */
    swingAt(tau) {
      if (tau <= SWING.contact) return lerp(CLIP.loaded, CLIP.contact, clamp(tau / SWING.contact) ** 1.7);
      if (tau <= SWING.through) return lerp(CLIP.contact, CLIP.through, 1 - (1 - (tau - SWING.contact) / (SWING.through - SWING.contact)) ** 1.8);
      return lerp(CLIP.through, 1, clamp((tau - SWING.through) / SWING.follow) ** 1.4);
    },
    update(dt) {
      me.clock += dt;
      const { state, clock } = me;
      if (state === 'stance') leveled('stance', clock / clips.stance1.seconds, me.level, M, B);
      else if (state === 'load') leveled('swing', CLIP.loaded * clamp(clock / 0.45), me.level, M, B);
      else if (state === 'swing') {
        leveled('swing', me.swingAt(clock), me.level, M, B);
        if (clock > SWING.through + SWING.follow) me.play('stance');
      } else if (state === 'win') sample('win', clamp(clock / 2.4), M, B);
      else sample('idle', clock / clips.idle.seconds, M, B);
      if (me.fade < 1) {
        me.fade = Math.min(1, me.fade + dt / Math.max(0.001, me.ease));
        const k = me.fade * me.fade * (3 - 2 * me.fade);
        for (let i = 0; i < W; i++) M[i] = M0[i] + (M[i] - M0[i]) * k;
        for (let i = 0; i < 16; i++) B[i] = B0[i] + (B[i] - B0[i]) * k;
      }
      show();
    },
    ease: 0.3, fade: 1,
  };
  sample('idle', 0, M, B);
  me.take('maraging');
  return me;
}
