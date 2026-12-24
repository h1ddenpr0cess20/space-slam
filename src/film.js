/** The picture's finish: bloom at two widths, a lens with its faults, a grade, grain, and the lines of speed. */
import * as GFX from 'madness-engine/gfx';
import { plate } from './sky.js';

const IN = 'varying vec2 vUv; uniform sampler2D source; uniform vec2 step0;';
const BRIGHT = `${IN} void main() { vec3 c = vec3(0.); for (int x = 0; x < 2; x++) for (int y = 0; y < 2; y++) { vec3 s = texture(source, vUv + (vec2(x, y) - .5) * step0 * 2.).rgb; s = s * s; float l = max(s.r, max(s.g, s.b)); c += s * smoothstep(.34, .95, l); } gl_FragColor = vec4(sqrt(c * .25), 1.); }`;
const BLUR = `${IN} void main() { vec3 c = vec3(0.); float w = 0.; for (int i = -6; i <= 6; i++) { float k = exp(-float(i * i) / 14.); vec3 s = texture(source, vUv + step0 * float(i) * 1.35).rgb; c += s * s * k; w += k; } gl_FragColor = vec4(sqrt(c / w), 1.); }`;
const FINAL = `varying vec2 vUv; uniform sampler2D source, near, wide; uniform vec2 middle, sunAt, screen; uniform vec3 tint, sunTint; uniform float time, fringe, rush, flash, bloom, dark, ink, sunny, bars, shockR, shockP;
float rnd(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + time) * 43758.5453); }
vec3 sq(vec3 c) { return c * c; }
void main() {
  vec2 uv = vUv, d = uv - middle; float wide0 = screen.x / screen.y;
  if (shockP > .001) { vec2 q = d * vec2(wide0, 1.); float r = length(q), k = (r - shockR) / .09; uv -= normalize(q + 1e-5) * exp(-k * k) * shockP * .06 * vec2(1. / wide0, 1.); }
  vec3 c = vec3(0.); vec2 off = (uv - .5) * dot(uv - .5, uv - .5) * fringe;
  if (rush > .004) { float w = 0., j = rnd(vUv * 91.) * .8; for (int i = 0; i < 10; i++) { float t = (float(i) + j) / 10., k = 1. - t * .75; vec2 p = uv - (uv - middle) * t * rush * .22; c += vec3(sq(texture(source, p + off).rgb).r, sq(texture(source, p).rgb).g, sq(texture(source, p - off).rgb).b) * k; w += k; } c /= w; }
  else c = vec3(sq(texture(source, uv + off).rgb).r, sq(texture(source, uv).rgb).g, sq(texture(source, uv - off).rgb).b);
  vec3 b = sq(texture(near, uv).rgb), w = sq(texture(wide, uv).rgb);
  c += (b * .55 + w * .8) * bloom;
  // The sun in the glass.
  if (sunny > .003) {
    vec2 toMid = vec2(.5) - sunAt; float ratio = wide0; vec3 g = vec3(0.);
    for (int i = 0; i < 6; i++) { float f = float(i), at = .55 + f * .38 + fract(f * .618) * .3, size = .025 + fract(f * .37 + .2) * .075; vec2 q = (uv - sunAt - toMid * at) * vec2(ratio, 1.); float r = length(q) / size; g += (smoothstep(1., .86, r) * .4 + smoothstep(.16, 0., abs(r - 1.)) * .35) * mix(sunTint, vec3(.4 + .4 * sin(f * 2.), .5, .6 + .4 * cos(f * 3.)), .45) * .07; }
    float line = exp(-abs(uv.y - sunAt.y) * 150.) * exp(-abs(uv.x - sunAt.x) * 2.3); g += sunTint * line * .28; c += (g + sunTint * .05 * exp(-length((uv - sunAt) * vec2(ratio, 1.)) * 3.)) * sunny;
  }
  // A shoulder on the brights, so that they go to white and not to a flat color.
  c = c * (1. + c * .16) / (1. + c * .42) * 1.17;
  float l = dot(c, vec3(.2126, .7152, .0722)); c = mix(vec3(l), c, 1.14); c = mix(c, c * tint * 1.15, .55); c += vec3(.004, .006, .014) * (1. - l);
  float r = length((vUv - .5) * vec2(1.1, 1.)); c *= mix(1., smoothstep(1.02, .28, r), .62);
  float l0 = l; c = mix(c, vec3(1., .97, .92), flash); c *= 1. - dark;
  if (ink > .01) { float k = smoothstep(.2, .3, l0); c = mix(c, mix(vec3(.96, .98, 1.), vec3(.01, .01, .03), k), ink); }
  c = sqrt(max(c, 0.)); c += (rnd(vUv * 700.) - .5) * .032;
  float bar = bars * .105; c *= step(bar, vUv.y) * step(vUv.y, 1. - bar);
  gl_FragColor = vec4(c, 1.);
}`;

export function createFilm(stage) {
  const { renderer, scene, camera } = stage, tex = () => new GFX.FrameTexture(), whole = tex(), a = tex(), near = tex(), b = tex(), wide = tex(), v2 = () => ({ value: new GFX.Vector2() });
  const bright = plate(BRIGHT, { source: { value: whole }, step0: v2() }), blurs = [[a, b, 'x', 0.25], [b, near, 'y', 0.25], [near, a, 'x', 0.0625], [a, wide, 'y', 0.0625]].map(([from, to, way, scale]) => ({ pass: plate(BLUR, { source: { value: from }, step0: v2() }), to, way, scale }));
  // (The narrow and the wide blurs are of different sizes, so each has its own two pictures.)
  const c = tex();
  blurs[2].to = c; blurs[3].pass.uniforms.source.value = c;
  const number = (value) => ({ value });
  const final = plate(FINAL, { source: { value: whole }, near: { value: near }, wide: { value: wide }, middle: { value: new GFX.Vector2(0.5, 0.5) }, sunAt: v2(), screen: v2(), tint: { value: new GFX.Color(1, 1, 1) }, sunTint: { value: new GFX.Color(1, 1, 1) }, time: number(0), fringe: number(0.02), rush: number(0), flash: number(0), bloom: number(1), dark: number(0), ink: number(0), sunny: number(0), bars: number(0), shockR: number(0), shockP: number(0) });
  return {
    uniforms: final.uniforms,
    render(dt) {
      const W = renderer.domElement.width, H = renderer.domElement.height, u = final.uniforms;
      u.time.value = (u.time.value + dt) % 50;
      u.screen.value.set(W, H);
      renderer.capture(scene, camera, whole);
      bright.uniforms.step0.value.set(1 / W, 1 / H);
      renderer.capture(bright.scene, bright.camera, a, { scale: 0.25 });
      for (const { pass, to, way, scale } of blurs) { pass.uniforms.step0.value.set(way === 'x' ? 1 / (W * scale) : 0, way === 'y' ? 1 / (H * scale) : 0); renderer.capture(pass.scene, pass.camera, to, { scale }); }
      renderer.render(final.scene, final.camera);
    },
  };
}
