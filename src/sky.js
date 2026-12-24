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

const NEBULA = `varying vec2 vUv; uniform vec3 deep, gasA, gasB, gasC; uniform float seed, thick;
${NOISE}${OUT}
void main() {
  float lon = (vUv.x - .5) * 6.2831853, lat = (vUv.y - .5) * 3.14159265;
  vec3 d = vec3(sin(lon) * cos(lat), sin(lat), -cos(lon) * cos(lat)), p = d * 1.7 + seed;
  vec3 w = vec3(fbm(p, 5), fbm(p + 5.2, 5), fbm(p + 9.7, 5));
  float gas = fbm(p * 1.3 + w * 2.6, 7), wisp = ridged(p * 1.8 + w * 1.9, 6), dust = fbm(p * 2.6 + w * 3.2 + 20., 6);
  float band = exp(-pow(dot(d, normalize(vec3(.42, .82, .34))) * 2.1 + (w.x - .5) * 1.1, 2.));
  float body = smoothstep(.36, .78, gas) * (.35 + band) * thick;
  vec3 c = deep * (.6 + .8 * band);
  c += gasA * body * 1.05;
  c += gasB * pow(smoothstep(.42, .95, wisp * (.55 + gas)), 1.6) * (.25 + band) * 1.25 * thick;
  c += gasC * pow(smoothstep(.5, .86, gas * (.62 + .6 * w.y)), 3.) * band * 2.6 * thick;
  c *= mix(1., .2, smoothstep(.5, .74, dust) * band);
  c += vec3(.55, .6, .8) * band * .035;
  gl_FragColor = shown(c, 1.);
}`;

const SKY = `varying vec3 vWay; uniform sampler2D nebula; uniform vec3 sun, sunColor, warp; uniform float time, jump, sunSize;
${NOISE}${OUT}
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 stars(vec3 d, float n, float rare, float size, float bright) {
  vec3 p = d * n, i = floor(p), h = hash33(i + n);
  if (h.x > rare) return vec3(0.);
  vec3 at = normalize(i + .25 + .5 * hash33(i + 7.7)); float r = length(cross(d, at)) * n;
  float b = pow(h.y, 5.) + .1, tw = 1. + .35 * sin(time * (1.5 + h.z * 4.) + h.y * 60.);
  return mix(vec3(1., .72, .5), vec3(.62, .78, 1.), h.z) * b * tw * bright * exp(-r * r * size);
}
void main() {
  vec3 d = normalize(vWay);
  vec2 uv = vec2(atan(d.x, -d.z) / 6.2831853 + .5, asin(clamp(d.y, -1., 1.)) / 3.14159265 + .5);
  vec3 c = lin(textureLod(nebula, uv, 0.).rgb);
  // In a jump the stars are drawn out along the way there is to go.
  vec3 s = d; float along = dot(d, warp);
  if (jump > .001) { vec3 side = normalize(d - warp * along); float turn = atan(side.x, side.y + side.z * .01); float a = floor(turn * 90.), k = hash13(vec3(a, 3., 1.)); float z = fract(k * 9. + time * (1.4 + k)); float run = smoothstep(.0, .5, fract(acos(clamp(along, -1., 1.)) * (1.2 + k) - z)); c += mix(vec3(.5,.7,1.), vec3(1.,.8,.6), k) * pow(run, 5.) * step(.45, hash13(vec3(a, 9., 2.))) * jump * (1. - .7 * abs(along)); c *= 1. + jump; }
  c += (stars(s, 42., .5, 170., 1.6) + stars(s, 95., .42, 60., .8) + stars(s, 190., .4, 26., .42)) * (1. - jump);
  float m = max(dot(d, sun), 0.), off = acos(min(m, 1.)) / sunSize;
  c += sunColor * (smoothstep(1.06, .94, off) * 3. + .5 * exp(-off * .9) + .16 * exp(-off * .18) + .05 * pow(m, 6.));
  gl_FragColor = shown(c, 1.);
}`;

export function createSky(stage) {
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
  const paint = plate(NEBULA, { deep: { value: new GFX.Color() }, gasA: { value: new GFX.Color() }, gasB: { value: new GFX.Color() }, gasC: { value: new GFX.Color() }, seed: { value: 0 }, thick: { value: 1 } });

  return {
    uniforms,
    /** Paints a sector's sky: { deep, gas: [three colors], seed, thick, sun: { way, color, size } }. */
    set(look) {
      const { renderer } = stage, w = renderer._width, h = renderer._height, ratio = renderer.getPixelRatio();
      paint.uniforms.deep.value.set(look.deep);
      ['gasA', 'gasB', 'gasC'].forEach((k, i) => paint.uniforms[k].value.set(look.gas[i]));
      paint.uniforms.seed.value = look.seed;
      paint.uniforms.thick.value = look.thick ?? 1;
      renderer.setPixelRatio(1);
      renderer.setSize(2048, 1024, false);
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
