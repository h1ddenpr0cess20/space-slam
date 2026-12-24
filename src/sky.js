/**
 * Everything past the last planet: a nebula, painted once a sector by the graphics card into a picture of the whole sky,
 * and over it, drawn sharp every frame, the stars, a sun and the streaks of a jump.
 */
import * as GFX from 'madness-engine/gfx';
import { NOISE, OUT } from './glsl.js';

const FLAT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
/** A picture drawn over the whole screen by `fragment`. */
export function plate(fragment, uniforms) {
  const scene = new GFX.Scene(), camera = new GFX.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const material = new GFX.ShaderMaterial({ uniforms, glsl: { vertex: FLAT, fragment }, depthTest: false, depthWrite: false });
  const mesh = new GFX.Mesh(new GFX.PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  return { scene, camera, uniforms: material.uniforms };
}

const NEBULA = `varying vec2 vUv; uniform vec3 deep, gasA, gasB, gasC, sun; uniform float seed, thick;
${NOISE}${OUT}
vec3 warped;
float gasAt(vec3 p) { return fbm(p * 1.3 + warped * 2.6, 8); }
void main() {
  float lon = (vUv.x - .5) * 6.2831853, lat = (vUv.y - .5) * 3.14159265;
  vec3 d = vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat)), p = d * 1.7 + seed;
  vec3 w = warped = vec3(fbm(p, 5), fbm(p + 5.2, 5), fbm(p + 9.7, 5));
  float gas = gasAt(p);
  // How thick it is a little way toward the sun: what stands clear of the rest is lit, and what lies behind it is in its shade.
  vec3 toSun = normalize(sun - d * dot(sun, d) + 1e-4);
  float relief = clamp((gas - gasAt(p + toSun * .055)) * 7., -1., 1.), near = pow(max(dot(d, sun), 0.), 3.);
  float wisp = ridged(p * 1.8 + w * 1.9, 8), thread = ridged(p * 4.6 + w * 3.4 + 3., 7), dust = fbm(p * 2.6 + w * 3.2 + 20., 8);
  float across = dot(d, normalize(vec3(.42, .82, .34))) + (w.x - .5) * .5, band = exp(-pow(across * 2.1, 2.));
  float body = smoothstep(.38, .8, gas) * (.3 + band) * thick, light = .62 + .62 * relief + .22 * near;
  vec3 c = deep * (.6 + .6 * band);
  c += gasA * body * light * 1.35;
  c += gasB * pow(smoothstep(.44, .95, wisp * (.55 + gas)), 1.7) * (.22 + band) * (.75 + .5 * relief) * 1.35 * thick;
  // Threads through the thick of it, and hearts where stars are being made.
  c += mix(gasB, gasC, .55) * pow(smoothstep(.5, .95, thread), 2.4) * body * .85;
  float heart = pow(smoothstep(.5, .86, gas * (.62 + .6 * w.y)), 3.) * band;
  c += (gasC * 2.3 + vec3(.5) * heart) * heart * thick * (.7 + .6 * relief);
  // Dust before it: dark lanes, with an edge of light on the side toward the sun.
  float lane = smoothstep(.5, .7, dust) * band, rim = smoothstep(.44, .52, dust) * (1. - smoothstep(.52, .6, dust)) * band;
  c *= mix(1., .13, lane); c += mix(gasC, vec3(1.), .25) * rim * max(relief, 0.) * body * .7;
  // The band's own light, of stars too small to see.
  c += mix(vec3(.62, .68, .9), vec3(1., .8, .62), exp(-across * across * 30.)) * exp(-across * across * 14.) * (.008 + .045 * pow(fbm(d * 9. + w * 2., 6), 2.)) * (1. - .85 * lane);
  // Other galaxies, a long way off.
  vec3 q = d * 13., cell = floor(q), h = hash33(cell + 11.);
  if (h.x < .1) { vec3 at = normalize(cell + .3 + .4 * hash33(cell + 4.)), a = normalize(cross(at, vec3(h.y - .5, h.z - .5, .31))), b = cross(at, a), o = d - at; float x = dot(o, a), y = dot(o, b) * (2. + h.y * 4.), r = length(vec2(x, y)) * (70. + h.z * 90.); c += mix(vec3(1., .82, .62), vec3(.6, .75, 1.), h.z) * (exp(-r * 1.5) * .3 + exp(-r * r * 5.) * .5) * (.55 + .45 * sin(atan(y, x) * 2. + r * 3.2)) * (1. - lane); }
  float grey = dot(c, vec3(.3, .5, .2)); c = max(mix(vec3(grey), c, 1.16), 0.); c /= 1. + .85 * max(c.r, max(c.g, c.b));
  c += (hash13(vec3(vUv * 4096., 1.)) - .5) * .003;
  gl_FragColor = shown(c, 1.);
}`;

const SKY = `varying vec3 vWay; uniform sampler2D nebula; uniform vec3 sun, sunColor, warp; uniform float time, jump, sunSize;
${NOISE}${OUT}
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 tone(float k) { return k < .5 ? mix(vec3(1., .58, .36), vec3(1., .93, .84), k * 2.) : mix(vec3(1., .93, .84), vec3(.56, .72, 1.), k * 2. - 1.); }
/** Stars, one to a cell of the sky cut n fine: each a point no smaller than a pixel, however far in the lens is. */
vec3 stars(vec3 d, float n, float rare, float size, float bright, float px) {
  vec3 p = d * n, i = floor(p), h = hash33(i + n);
  if (h.x > rare) return vec3(0.);
  vec3 at = normalize(i + .25 + .5 * hash33(i + 7.7)); float r = length(cross(d, at)), s = max(size, px * .75), dim = (size * size) / (s * s);
  float b = pow(h.y, 6.) * 1.3 + .07, tw = 1. + .3 * sin(time * (1.5 + h.z * 4.) + h.y * 60.);
  return tone(h.z) * b * tw * bright * dim * exp(-r * r / (s * s));
}
/** The few brightest, with the cross a lens gives them. */
vec3 beacons(vec3 d, float px) {
  vec3 p = d * 7., i = floor(p), h = hash33(i + 3.);
  if (h.x > .1) return vec3(0.);
  vec3 at = normalize(i + .3 + .4 * hash33(i + 1.7)), a = normalize(cross(at, vec3(.12, 1., .07))), b = cross(at, a); float x = abs(dot(d, a)), y = abs(dot(d, b)), r = length(vec2(x, y)), s = max(.0011, px);
  float ray = exp(-y / s * 1.1) * exp(-x * 95.) + exp(-x / s * 1.1) * exp(-y * 95.);
  return tone(h.z) * (.35 + h.y) * step(dot(d, at), 2.) * (exp(-r * r / (s * s * 2.)) * 2.6 + ray * .5 + exp(-r * 130.) * .16) * (1. + .12 * sin(time * 2. + h.y * 40.));
}
void main() {
  vec3 d = normalize(vWay);
  float px = length(fwidth(d)) * .7;
  vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
  vec3 c = lin(textureLod(nebula, uv, 0.).rgb);
  // The picture is only so fine; past that, the grain of the gas is made as it is looked at.
  float body = max(c.r, max(c.g, c.b)), grain = (noise(d * 210.) - .5) * .5 + (noise(d * 430. + 7.) - .5) * .3 * smoothstep(.004, .0015, px) + (noise(d * 900. + 3.) - .5) * .2 * smoothstep(.002, .0007, px);
  c *= 1. + grain * .55 * smoothstep(.01, .14, body);
  // In a jump the stars are drawn out along the way there is to go.
  float along = dot(d, warp);
  if (jump > .001) { vec3 side = normalize(d - warp * along); float turn = atan(side.x, side.y + side.z * .01); float a = floor(turn * 90.), k = hash13(vec3(a, 3., 1.)); float z = fract(k * 9. + time * (1.4 + k)); float run = smoothstep(.0, .5, fract(acos(clamp(along, -1., 1.)) * (1.2 + k) - z)); c += mix(vec3(.5,.7,1.), vec3(1.,.8,.6), k) * pow(run, 5.) * step(.45, hash13(vec3(a, 9., 2.))) * jump * (1. - .7 * abs(along)); c *= 1. + jump; }
  // They come in drifts, thickest along the band.
  float band = exp(-pow(dot(d, normalize(vec3(.42, .82, .34))) * 2.4, 2.)), drift = smoothstep(.25, .8, noise(d * 5. + 2.) * .6 + noise(d * 13.) * .4) * (.45 + band);
  c += (stars(d, 38., .24, .0012, 2.4, px) + stars(d, 90., .05 + .2 * drift, .0008, 1.3, px) + stars(d, 200., .02 + .22 * drift * drift, .00055, .9, px) + stars(d, 420., .3 * drift * drift, .0004, .6, px) + beacons(d, px)) * (1. - jump) * (1. - .5 * smoothstep(.1, .5, body));
  float m = max(dot(d, sun), 0.), off = acos(min(m, 1.)) / sunSize;
  c += sunColor * (smoothstep(1.06, .94, off) * 3. + .5 * exp(-off * .9) + .16 * exp(-off * .18) + .05 * pow(m, 6.));
  gl_FragColor = shown(c, 1.);
}`;

/** `width` is how wide the painted sky is, all the way round, in pixels. */
export function createSky(stage, { width = 4096 } = {}) {
  const nebula = new GFX.FrameTexture();
  const uniforms = { nebula: { value: nebula }, sun: { value: new GFX.Vector3(0, 1, 0) }, sunColor: { value: new GFX.Color('#fff') }, sunSize: { value: 0.03 }, warp: { value: new GFX.Vector3(0, 0.1, -1).normalize() }, time: { value: 0 }, jump: { value: 0 } };
  const dome = new GFX.Mesh(new GFX.SphereGeometry(1, 48, 24), new GFX.ShaderMaterial({
    uniforms, side: GFX.BackSide, depthTest: false, depthWrite: false,
    glsl: { vertex: 'varying vec3 vWay; void main() { vWay = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = vec4(p.xy, p.w * .999, p.w); }', fragment: SKY },
  }));
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  stage.scene.add(dome);
  // (The stage's own backdrop is not wanted.)
  stage.scene.traverse((o) => { if (o.material?.name === 'backdrop') o.visible = false; });
  const paint = plate(NEBULA, { deep: { value: new GFX.Color() }, gasA: { value: new GFX.Color() }, gasB: { value: new GFX.Color() }, gasC: { value: new GFX.Color() }, sun: { value: new GFX.Vector3() }, seed: { value: 0 }, thick: { value: 1 } });

  return {
    uniforms,
    /** Paints a sector's sky: { deep, gas: [three colors], seed, thick, sun: { way, color, size } }. */
    set(look) {
      const { renderer } = stage, w = renderer._width, h = renderer._height, ratio = renderer.getPixelRatio();
      paint.uniforms.deep.value.set(look.deep);
      ['gasA', 'gasB', 'gasC'].forEach((k, i) => paint.uniforms[k].value.set(look.gas[i]));
      paint.uniforms.sun.value.set(...look.sun.way).normalize();
      paint.uniforms.seed.value = look.seed;
      paint.uniforms.thick.value = look.thick ?? 1;
      renderer.setPixelRatio(1);
      renderer.setSize(width, width / 2, false);
      renderer.capture(paint.scene, paint.camera, nebula);
      renderer.setPixelRatio(ratio);
      renderer.setSize(w, h);
      uniforms.sun.value.set(...look.sun.way).normalize();
      uniforms.sunColor.value.set(look.sun.color);
      uniforms.sunSize.value = look.sun.size;
    },
    update(dt) { uniforms.time.value += dt; },
  };
}
