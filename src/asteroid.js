/** The rock he bats from: a flattened lump with a level top, craters and boulders, and a batter's box of light let into it. */
import * as GFX from 'madness-engine/gfx';
import { clamp, seeded, smooth } from './util.js';

const fract = (v) => v - Math.floor(v);
const hash = (x, y, z) => { let a = fract(x * 0.1031), b = fract(y * 0.1031), c = fract(z * 0.1031); const d = a * (c + 31.32) + b * (b + 31.32) + c * (a + 31.32); a += d; b += d; c += d; return fract((a + b) * c); };
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z), e = (t) => t * t * (3 - 2 * t), u = e(x - X), v = e(y - Y), w = e(z - Z), m = (a, b, t) => a + (b - a) * t;
  return m(m(m(hash(X, Y, Z), hash(X + 1, Y, Z), u), m(hash(X, Y + 1, Z), hash(X + 1, Y + 1, Z), u), v), m(m(hash(X, Y, Z + 1), hash(X + 1, Y, Z + 1), u), m(hash(X, Y + 1, Z + 1), hash(X + 1, Y + 1, Z + 1), u), v), w);
}
const fbm = (x, y, z, n) => { let s = 0, a = 0.5; for (let i = 0; i < n; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.3; y = y * 2.03 + 5.1; z = z * 2.03 + 7.7; a *= 0.5; } return s; };

/** A tiling picture of regolith: grit, pebbles and small craters, as light and dark. */
function regolith(size, seed) {
  const c = document.createElement('canvas'), random = seeded(seed), ctx = c.getContext('2d');
  c.width = c.height = size;
  ctx.fillStyle = '#8c8c8c';
  ctx.fillRect(0, 0, size, size);
  const spot = (x, y, r, draw) => { for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) if (x + dx > -r && x + dx < size + r && y + dy > -r && y + dy < size + r) draw(x + dx, y + dy); };
  for (let i = 0; i < 900; i++) { const r = 8 + random() * 70, l = random() < 0.5 ? 0 : 255; spot(random() * size, random() * size, r, (x, y) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${l},${l},${l},.07)`); g.addColorStop(1, `rgba(${l},${l},${l},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); }); }
  for (let i = 0; i < 90; i++) {
    const r = 2 + random() ** 5 * 50;
    spot(random() * size, random() * size, r * 1.5, (x, y) => {
      const g = ctx.createRadialGradient(x, y, 0, x, y, r * 1.45);
      g.addColorStop(0, 'rgba(20,20,20,.34)'); g.addColorStop(0.5, 'rgba(40,40,40,.26)'); g.addColorStop(0.68, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 1.45, 0, 7); ctx.fill();
    });
  }
  const px = ctx.getImageData(0, 0, size, size), d = px.data;
  for (let i = 0; i < d.length; i += 4) { const v = (random() - 0.5) * 46; d[i] += v; d[i + 1] += v; d[i + 2] += v; }
  ctx.putImageData(px, 0, 0);
  return c;
}

function rockGeometry(detail, shape) {
  const g = new GFX.IcosahedronGeometry(1, detail), P = g.attributes.position, uv = g.attributes.uv, colors = new Float32Array(P.count * 3);
  for (let i = 0; i < P.count; i++) {
    const [x, y, z, shade] = shape(P.getX(i), P.getY(i), P.getZ(i));
    P.setXYZ(i, x, y, z);
    colors.set(shade, i * 3);
  }
  g.setAttribute('color', new GFX.BufferAttribute(colors, 3));
  // Icosahedron faces share no corners: give the ones in the same place one normal between them.
  g.computeVertexNormals();
  const N = g.attributes.normal, sums = new Map(), key = (i) => `${Math.round(P.getX(i) * 500)},${Math.round(P.getY(i) * 500)},${Math.round(P.getZ(i) * 500)}`;
  for (let i = 0; i < P.count; i++) { const k = key(i), s = sums.get(k) ?? [0, 0, 0]; s[0] += N.getX(i); s[1] += N.getY(i); s[2] += N.getZ(i); sums.set(k, s); }
  for (let i = 0; i < P.count; i++) { const s = sums.get(key(i)), l = Math.hypot(...s) || 1; N.setXYZ(i, s[0] / l, s[1] / l, s[2] / l); }
  // Every face is papered from the side it most looks at.
  for (let i = 0; i < P.count; i += 3) {
    let nx = 0, ny = 0, nz = 0;
    for (let k = i; k < i + 3; k++) { nx += Math.abs(N.getX(k)); ny += Math.abs(N.getY(k)); nz += Math.abs(N.getZ(k)); }
    for (let k = i; k < i + 3; k++) { const x = P.getX(k) / 3.4, y = P.getY(k) / 3.4, z = P.getZ(k) / 3.4; if (ny * 1.3 > nx && ny * 1.3 > nz) uv.setXY(k, x, z); else if (nx > nz) uv.setXY(k, z, y); else uv.setXY(k, x, y); }
  }
  g.computeBoundingSphere();
  return g;
}

export function createAsteroid() {
  const group = new GFX.Group(), random = seeded(7), canvas = regolith(1024, 3), map = new GFX.CanvasTexture(canvas), bump = new GFX.CanvasTexture(canvas);
  map.colorSpace = GFX.SRGBColorSpace;
  for (const t of [map, bump]) { t.wrapS = t.wrapT = GFX.RepeatWrapping; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = GFX.LinearMipmapLinearFilter; }
  const material = new GFX.MeshStandardMaterial({ color: '#ffffff', map, bumpMap: bump, bumpScale: 4, vertexColors: true, roughness: 0.96, metalness: 0 });
  const pits = Array.from({ length: 14 }, () => { const a = random() * 6.283, r = 4.4 + random() * 7; return [Math.cos(a) * r, Math.sin(a) * r, 0.6 + random() * 1.8]; });

  const rock = new GFX.Mesh(rockGeometry(58, (x, y, z) => {
    const lump = 0.72 + fbm(x * 1.6 + 3, y * 1.6, z * 1.6, 5) * 0.62, flat = Math.hypot(x, z);
    let X = x * 14.5 * lump, Z = z * 12.5 * lump, Y;
    const r = Math.hypot(X, Z);
    if (y > 0) {
      Y = smooth(0, 0.55, y) * 2.6 - 2.6;
      Y += (fbm(X * 0.35, 4, Z * 0.35, 5) - 0.5) * 2.4 * smooth(2.6, 9, r) + (fbm(X * 1.6, 9, Z * 1.6, 3) - 0.5) * 0.16 * smooth(2.3, 3.6, r);
      for (const [a, b, w] of pits) { const d = Math.hypot(X - a, Z - b) / w; if (d < 1.5) Y += (d < 1 ? (d * d - 1) * 0.3 * w : 0) + Math.exp(-((d - 1) ** 2) * 22) * 0.13 * w; }
    } else {
      Y = -2.6 + y * 11.5 * lump * (0.72 + 0.5 * fbm(x * 3, y * 3 + 9, z * 3, 4)) * (1 - flat * 0.2);
      X *= 1 + (fbm(x * 4, y * 4, z * 4 + 20, 4) - 0.5) * 0.5; Z *= 1 + (fbm(x * 4 + 30, y * 4, z * 4, 4) - 0.5) * 0.5;
    }
    const t = 0.55 + fbm(X * 0.5 + 40, Y * 0.5, Z * 0.5, 4) * 0.75, deep = clamp(1 + Y * 0.02, 0.5, 1);
    return [X, Y, Z, [0.52 * t * deep, 0.44 * t * deep, 0.4 * t * deep]];
  }), material);
  rock.receiveShadow = true;
  rock.castShadow = true;
  group.add(rock);

  // Boulders round the edge, and rocks adrift about it.
  const stone = rockGeometry(9, (x, y, z) => { const l = 0.62 + fbm(x * 1.7 + 8, y * 1.7, z * 1.7, 4) * 0.8, t = 0.35 + 0.35 * l; return [x * l, y * l * 0.8, z * l, [0.95 * t, 0.82 * t, 0.76 * t]]; });
  const boulders = new GFX.InstancedMesh(stone, material, 80), adrift = new GFX.InstancedMesh(stone, material, 60);
  for (let i = 0; i < 74; i++) { const a = random() * 6.283, r = 5.6 + random() * 6.8, s = 0.05 + random() ** 4 * (r > 7.5 ? 1.0 : 0.25); boulders.add(Math.cos(a) * r, -0.02 - s * 0.2 - smooth(8, 12, r) * 0.7, Math.sin(a) * r, random() * 6, s); }
  boulders.castShadow = boulders.receiveShadow = true;
  boulders.update();
  const loose = Array.from({ length: 46 }, () => { const a = random() * 6.283, r = 15 + random() * 26; return { x: Math.cos(a) * r, y: -9 + random() * 17, z: Math.sin(a) * r, s: 0.12 + random() ** 3 * 1.7, a: random() * 6, w: (random() - 0.5) * 0.4 }; }).filter((l) => l.y < -4 || Math.hypot(l.x, l.z) > 36);
  for (const l of loose) adrift.add(l.x, l.y, l.z, l.a, l.s);
  adrift.update();
  group.add(boulders, adrift);

  // Home plate, and the lines of the box, in light.
  const lines = new GFX.MeshStandardMaterial({ name: 'lines', color: '#08222c', emissive: new GFX.Color('#59dcff'), emissiveIntensity: 1.6, roughness: 0.4 }), white = new GFX.MeshStandardMaterial({ color: '#f4f2ea', roughness: 0.5 }), steel = new GFX.MeshStandardMaterial({ color: '#23262d', roughness: 0.68, metalness: 0.7 });
  const box = new GFX.Group();
  group.add(box);
  const bar = (x, z, w, d, mat = lines, y = 0.012, h = 0.024) => { const m = new GFX.Mesh(new GFX.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.receiveShadow = true; box.add(m); return m; };
  for (const side of [-1, 1]) { const x = side * 0.92; for (const [dx, dz, w, d] of [[0, -1.05, 1.2, 0.035], [0, 0.85, 1.2, 0.035], [-0.6, -0.1, 0.035, 1.93], [0.6, -0.1, 0.035, 1.93]]) bar(x + dx, dz, w, d); }
  const five = (s, drop = 0) => { const p = new GFX.Shape(); p.moveTo(-0.216 * s, 0.216 * s); p.lineTo(0.216 * s, 0.216 * s); p.lineTo(0.216 * s, 0); p.lineTo(0, -0.216 * s - drop); p.lineTo(-0.216 * s, 0); p.lineTo(-0.216 * s, 0.216 * s); return p; };
  for (const [s, y, mat, h] of [[1.34, 0.0, steel, 0.022], [1.2, 0.012, lines, 0.018], [1, 0.02, white, 0.02]]) { const m = new GFX.Mesh(new GFX.ExtrudeGeometry(five(s), { depth: h, bevelEnabled: false }), mat); m.rotation.x = -Math.PI / 2; m.position.set(0, y, 0.08); m.receiveShadow = true; box.add(m); }
  // It all turns, on a steel plate, to face whoever is throwing.
  const table = new GFX.Mesh(new GFX.CylinderGeometry(2.05, 2.05, 0.06, 72), steel), edge = new GFX.Mesh(new GFX.TorusGeometry(2.05, 0.022, 8, 96), lines);
  table.position.y = -0.026; table.receiveShadow = true;
  edge.rotation.x = Math.PI / 2; edge.position.y = 0.004;
  box.add(table, edge);
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, m = bar(Math.sin(a) * 1.93, -Math.cos(a) * 1.93, i % 6 ? 0.02 : 0.05, i % 6 ? 0.1 : 0.17, i % 6 ? white : lines, 0.004, 0.012); m.rotation.y = -a; }

  // The strike zone in nine, and the ring that says where the bat will go. Both stand where he meets the ball, over the
  // plate, and are drawn over whatever is behind them.
  const thin = (color, opacity) => new GFX.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, depthTest: false });
  const zone = new GFX.Group(), wire = thin('#ffffff', 0.8), faint = thin('#dff2ff', 0.38), sheet = thin('#0a1430', 0.2);
  const reticle = new GFX.Group(), hoop = thin('#39d0ff', 1), halo = thin('#04101c', 0.55);
  let flashed = 0;
  zone.visible = reticle.visible = false;
  box.add(zone, reticle);
  /** Lays the zone out: half its width, its foot and its top, and where along the pitch it stands. */
  function layZone({ half, low, high, z }) {
    const add = (geometry, mat, x, y, order) => { const m = new GFX.Mesh(geometry, mat); m.position.set(x, y, 0); m.renderOrder = order; zone.add(m); }, line = (x, y, w, h, mat) => add(new GFX.PlaneGeometry(w, h), mat, x, y, 21), tall = high - low, mid = (high + low) / 2;
    zone.position.z = z;
    add(new GFX.PlaneGeometry(half * 2, tall), sheet, 0, mid, 20);
    for (const k of [-1, 1]) { line(k * half, mid, 0.008, tall + 0.008, wire); line(0, mid + k * tall / 2, half * 2, 0.008, wire); line(k * half / 3, mid, 0.005, tall, faint); line(0, mid + k * tall / 6, half * 2, 0.005, faint); }
  }
  /** The ring, `size` across its middle. */
  function layRing(size) {
    for (const [r, w, mat, order] of [[size, 0.011, halo, 22], [size, 0.006, hoop, 23]]) { const m = new GFX.Mesh(new GFX.TorusGeometry(r, w, 8, 56), mat); m.renderOrder = order; reticle.add(m); }
    const dot = new GFX.Mesh(new GFX.CircleGeometry(0.012, 20), hoop); dot.renderOrder = 23; reticle.add(dot);
  }
  /** Colors the ring for a moment: how the swing came out. */
  reticle.flash = (color) => { hoop.color.set(color); flashed = 0.6; };

  return {
    group, lines, box, zone, layZone, reticle, layRing,
    update(dt, time) {
      if (flashed > 0 && (flashed -= dt) <= 0) hoop.color.set('#39d0ff');
      loose.forEach((l, i) => { l.a += l.w * dt; adrift.setInstance(i, l.x, l.y + Math.sin(time * 0.3 + i) * 0.3, l.z, l.a, l.s); });
      adrift.instancePlace.needsUpdate = true;
    },
  };
}
export { rockGeometry, fbm };
