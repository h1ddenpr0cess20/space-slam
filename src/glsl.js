/** Shader pieces the sky, the planets and the ball share. */
export const NOISE = `
float hash13(vec3 p) { p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 hash33(vec3 p) { p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
const mat3 TURN = mat3(.00, .80, .60, -.80, .36, -.48, -.60, -.48, .64);
float fbm(vec3 p, int n) { float s = 0., a = .5; for (int i = 0; i < n; i++) { s += a * noise(p); p = TURN * p * 2.03; a *= .5; } return s; }
float ridged(vec3 p, int n) { float s = 0., a = .5; for (int i = 0; i < n; i++) { float v = 1. - abs(noise(p) * 2. - 1.); s += a * v * v; p = TURN * p * 2.07; a *= .5; } return s; }
/** How far p is from the edges between scattered cells: 0 on an edge. */
float cells(vec3 p) {
  vec3 i = floor(p), f = fract(p); float a = 9., b = 9.;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
    vec3 g = vec3(x, y, z), r = g + hash33(i + g) - f; float d = dot(r, r);
    if (d < a) { b = a; a = d; } else if (d < b) b = d;
  }
  return sqrt(b) - sqrt(a);
}
`;
/** The scene's colors are kept as the screen has them. */
/** Light that is laid over the picture (`lit`) adds up there as it is, or it would all burn out to white. */
export const OUT = `
vec4 shown(vec3 c, float a) { c = max(c, 0.); return vec4(OUTPUT_SRGB ? mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)) : c, a); }
vec4 lit(vec3 c) { return vec4(OUTPUT_SRGB ? pow(max(c, 0.), vec3(.86)) : c, 1.); }
`;
