/**
 * Bakes the engine's spaceman (madness-engine/people/spaceman) into one small file the game can pose cheaply: his
 * meshes at rest with their weights, the pictures on them, and every pose the game uses as bone matrices, solved here
 * with the engine's own hands-on-the-bat solver. Run by scripts/bake.mjs in a browser, since he is painted on canvases.
 */
import * as GFX from 'madness-engine/gfx';
import { createSpaceman } from 'madness-engine/people/spaceman';
import { plant } from 'madness-engine/people/human/martial';
import { createBaseballBat } from 'madness-engine/weapons';
import { SUITS } from '../src/suits.js';

const HEAD = /^(helmet|visor|bill|ear flap|hair|body)/, SKIP = /padding|Brows and lashes edges/;
const PROPS = ['roughness', 'metalness', 'clearcoat', 'clearcoatRoughness', 'sheen', 'sheenRoughness', 'emissiveIntensity', 'opacity', 'alphaTest', 'bumpScale', 'subsurface', 'specularIntensity', 'iridescence', 'transparent', 'depthWrite', 'side', 'polygonOffset', 'polygonOffsetFactor', 'polygonOffsetUnits'];
const COLORS = ['color', 'emissive', 'sheenColor', 'subsurfaceColor'], MAPS = ['map', 'normalMap', 'ormMap', 'bumpMap'];

/** The spine's side-bend and the knees' crouch for a swing at `level`, 0 (at the letters) to 1 (at the knees). */
function bend(k, level) {
  const b = -0.25 + 1.25 * level, knee = 0.6 * Math.max(0, (level - 0.4) / 0.6);
  k.turn('spine', 0, 0, b);
  if (knee) for (const S of ['L', 'R']) { k.turn(`thigh${S}`, -knee, 0, 0); k.turn(`shin${S}`, knee * 2, 0, 0); k.turn(`foot${S}`, -knee, 0, 0); }
  if (knee) plant(k);
}

async function bake() {
  const man = await createSpaceman(GFX, { team: 'Captains', number: 42 });
  const chunks = [], header = { meshes: [], materials: [], images: [], clips: {}, rig: null };
  let size = 0;
  const store = (array) => { const bytes = new Uint8Array(array.buffer, array.byteOffset, array.byteLength), at = size; chunks.push([at, bytes]); size += (bytes.length + 3) & ~3; return [at, array.length]; };

  const images = new Map();
  async function picture(texture, kind) {
    if (!texture) return null;
    if (images.has(texture)) return images.get(texture);
    const { image } = texture, w = Math.min(kind === 'eye' ? 512 : 1024, image.width), h = Math.round(w * image.height / image.width);
    let source = image;
    if (image.data) { source = document.createElement('canvas'); source.width = image.width; source.height = image.height; source.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(image.data), image.width, image.height), 0, 0); }
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    c.getContext('2d').drawImage(source, 0, 0, w, h);
    const blob = await new Promise((r) => c.toBlob(r, 'image/webp', 0.9)), index = header.images.length;
    header.images.push({ bytes: store(new Uint8Array(await blob.arrayBuffer())), srgb: texture.colorSpace === GFX.SRGBColorSpace, flipY: texture.flipY, repeat: texture.wrapS === GFX.RepeatWrapping });
    images.set(texture, index);
    return index;
  }
  const materials = new Map();
  async function material(m) {
    if (materials.has(m)) return materials.get(m);
    const out = { name: m.name };
    for (const k of PROPS) if (m[k] !== undefined) out[k] = m[k];
    for (const k of COLORS) if (m[k]?.isColor) out[k] = [m[k].r, m[k].g, m[k].b];
    for (const k of MAPS) if (m[k]) out[k] = await picture(m[k], m.name.startsWith('Iris') ? 'eye' : '');
    if (m.normalScale) out.normalScale = m.normalScale.x === undefined ? m.normalScale : [m.normalScale.x, m.normalScale.y];
    materials.set(m, header.materials.length);
    header.materials.push(out);
    return header.materials.length - 1;
  }

  // Everything made of the same thing, and moved the same way, is one mesh.
  man.pose({ clip: 'idle', time: 0 });
  const bins = new Map(), body = man.group.children[0];
  const all = [];
  man.group.traverse((o) => { if (o.isMesh) all.push(o); });
  for (const o of all) {
    const surface = o.userData.surface ?? o.parent.userData?.surface;
    if (!surface || !o.visible || !(o.parent.visible ?? true) || SKIP.test(o.name)) continue;
    // What one bone alone carries is hung on it whole, and never skinned.
    const only = surface.skinIndex[0], alone = surface.skinWeight.every((w, i) => (i % 4 ? w === 0 : surface.skinIndex[i] === only));
    const head = HEAD.test(o.name) ? 'head' : alone ? man.skeleton.names[only] : null, key = `${head}|${await material(o.material)}`;
    if (!bins.has(key)) bins.set(key, { head, material: await material(o.material), name: o.name, cast: o.castShadow, parts: [] });
    bins.get(key).parts.push({ surface, uv: o.geometry.attributes.uv?.array });
  }
  for (const { head, material: m, name, cast, parts } of bins.values()) {
    const n = parts.reduce((s, p) => s + p.surface.position.length / 3, 0), P = new Int16Array(3 * n), N = new Int8Array(3 * n), UV = new Float32Array(2 * n), I = new Uint8Array(4 * n), W = new Uint8Array(4 * n), idx = [];
    let v = 0;
    for (const { surface: s, uv } of parts) {
      const c = s.position.length / 3;
      for (let i = 0; i < 3 * c; i++) { P[3 * v + i] = Math.round(s.position[i] * 15000); N[3 * v + i] = Math.round(s.normal[i] * 127); }
      if (uv) UV.set(uv, 2 * v);
      I.set(s.skinIndex, 4 * v);
      for (let i = 0; i < 4 * c; i++) W[4 * v + i] = Math.round(s.skinWeight[i] * 255);
      for (const i of s.index) idx.push(i + v);
      v += c;
    }
    let lo = Infinity, hi = -Infinity;
    for (const u of UV) { lo = Math.min(lo, u); hi = Math.max(hi, u); }
    const Q = Uint16Array.from(UV, (u) => Math.round((u - lo) / (hi - lo || 1) * 65535));
    header.meshes.push({ name, bone: head, material: m, cast, p: store(P), n: store(N), uv: store(Q), range: [lo, hi], idx: store(n > 65535 ? Uint32Array.from(idx) : Uint16Array.from(idx)), wide: n > 65535, ...(head ? {} : { bones: store(I), weights: store(W) }) });
  }

  // The poses.
  const bat = createBaseballBat(GFX);
  man.hold(bat);
  const k = man.skeleton;
  header.rig = k.names.map((name, i) => [name, k.parents[i] < 0 ? null : k.names[k.parents[i]], k.pivots[i]]);
  header.body = { y: body.position.y, scale: [body.scale.x, body.scale.y, body.scale.z] };
  header.sweet = bat.sweetSpot; header.batLength = bat.dimensions?.length ?? null;
  const track = (name, count, state, more = {}) => {
    const M = new Float32Array(count * k.names.length * 12), B = new Float32Array(count * 16);
    for (let i = 0; i < count; i++) {
      man.pose(state(i / (more.loop ? count : count - 1)));
      man.group.updateMatrixWorld(true);
      M.set(k.matrices, i * k.names.length * 12);
      B.set(bat.group.matrixWorld.elements, i * 16);
    }
    header.clips[name] = { count, bones: store(M), bat: store(B), ...more };
  };
  for (const [i, level] of [0, 0.5, 1].entries()) {
    const after = (s) => bend(s, level);
    track(`stance${i}`, 48, (t) => ({ clip: 'stance', stance: 'batter', time: t * Math.PI * 2 / 3.1 * 2, after }), { loop: true, seconds: Math.PI * 2 / 3.1 * 2 });
    track(`swing${i}`, 161, (t) => ({ clip: 'attack', attack: 'swing', t, after }));
  }
  track('idle', 60, (t) => ({ clip: 'idle', time: t * man.duration('idle') }), { loop: true, seconds: man.duration('idle') });
  track('win', 60, (t) => ({ clip: 'win', t }), { seconds: man.duration('win') });

  const json = new TextEncoder().encode(JSON.stringify(header)), start = (8 + json.length + 3) & ~3, out = new Uint8Array(start + size);
  new DataView(out.buffer).setUint32(0, 0x534c414d, true);
  new DataView(out.buffer).setUint32(4, json.length, true);
  out.set(json, 8);
  for (const [at, bytes] of chunks) out.set(bytes, start + at);
  const zipped = new Uint8Array(await new Response(new Blob([out]).stream().pipeThrough(new CompressionStream('gzip'))).arrayBuffer());
  return { header, zipped, raw: out.length, meshes: header.meshes.map((m) => [m.name, m.bone, m.p[1] / 3]), images: header.images.map((i) => i.bytes[1]) };
}

/** What each of SUITS changes: by material, its colors, and the pictures that are not as they were. */
async function dress(header) {
  const worn = async (suit) => {
    const man = await createSpaceman(GFX, { team: suit.team, number: 42, ...(suit.colors && { colors: suit.colors }) }), list = [];
    man.pose({ clip: 'idle', time: 0 });
    man.group.traverse((o) => { if (o.isMesh && (o.userData.surface ?? o.parent.userData?.surface) && o.visible && (o.parent.visible ?? true) && !SKIP.test(o.name) && !list.includes(o.material)) list.push(o.material); });
    const out = [];
    for (const m of list) {
      const look = { name: m.name }, image = m.map?.image;
      for (const k of ['color', 'emissive', 'sheenColor']) if (m[k]?.isColor) look[k] = [m[k].r, m[k].g, m[k].b].map((v) => +v.toFixed(4));
      if (image?.getContext && /^(striped|print|decal)/.test(m.name)) {
        const w = Math.min(1024, image.width), c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * image.height / image.width);
        c.getContext('2d').drawImage(image, 0, 0, w, c.height);
        look.map = c.toDataURL('image/webp', 0.9).split(',')[1];
      }
      out.push(look);
    }
    return out;
  };
  const kind = (n) => n.replace(/#.*/, ''), base = await worn(SUITS[0]), suits = {};
  if (base.map((m) => m.name).join() !== header.materials.map((m) => m.name).join()) throw new Error('the suit is not made as it was baked');
  for (const suit of SUITS.slice(1)) {
    const looks = await worn(suit);
    if (looks.map((m) => kind(m.name)).join() !== base.map((m) => kind(m.name)).join()) throw new Error(`${suit.id} is made otherwise`);
    suits[suit.id] = {};
    looks.forEach((m, i) => { const d = {}; for (const k of ['color', 'emissive', 'sheenColor', 'map']) if (m[k] && String(m[k]) !== String(base[i][k])) d[k] = m[k]; if (Object.keys(d).length) suits[suit.id][i] = d; });
    console.log(suit.id, Object.keys(suits[suit.id]).length);
  }
  return suits;
}

try {
  const { zipped, header, ...info } = await bake();
  let text = '';
  for (let i = 0; i < zipped.length; i += 32768) text += String.fromCharCode(...zipped.subarray(i, i + 32768));
  window.baked = { data: btoa(text), info, suits: await dress(header) };
} catch (error) { window.failed = error.stack; }
