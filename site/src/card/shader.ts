import { R_MIN } from "../ui/organism.ts";

/** Card size in drawing units: ten per millimetre of a 63 x 88 mm trading card. */
export const W = 630;
export const H = 880;
/** The art window, in drawing units from the top left. */
export const ART = { x: 36, y: 148, w: 558, h: 440 };

export const vertex = /* glsl */ `
varying vec2 vPos;
varying vec3 vView;
void main() {
  vPos = vec2(uv.x * ${W}.0, (1.0 - uv.y) * ${H}.0);
  vec4 world = modelMatrix * vec4(position, 1.0);
  // View direction in the card's own frame, so tilting the card changes the angle at every point.
  vView = (cameraPosition - world.xyz) * mat3(modelMatrix);
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

export const fragment = /* glsl */ `
precision highp float;
uniform float uTraits[8];
uniform vec2 uSeeds;
uniform float uMix;
uniform float uFoil;
uniform vec2 uTilt;
uniform sampler2D uFace;
varying vec2 vPos;
varying vec3 vView;

const float TAU = 6.28318530718;

float hashWith(vec2 p, float seed) {
  p = fract(p * vec2(123.34, 456.21) + seed);
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float hash(vec2 p) {
  return hashWith(p, uSeeds.x);
}
float noiseWith(vec2 p, float seed) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(hashWith(i, seed), hashWith(i + vec2(1, 0), seed), u.x),
    mix(hashWith(i + vec2(0, 1), seed), hashWith(i + vec2(1, 1), seed), u.x),
    u.y
  );
}
float noise(vec2 p) {
  return mix(noiseWith(p, uSeeds.x), noiseWith(p, uSeeds.y), uMix);
}
float fbm(vec2 p) {
  return 0.55 * noise(p) + 0.3 * noise(p * 2.03 + 7.1) + 0.15 * noise(p * 4.1 + 3.7);
}

// Same outline as the SVG figure: trait k at k/8 of a turn from the top, neighbours joined by a smoothstep.
float radiusAt(float turn) {
  float x = fract(turn) * 8.0;
  int k = int(floor(x)) % 8;
  float f = fract(x);
  float v = mix(uTraits[k], uTraits[(k + 1) % 8], f * f * (3.0 - 2.0 * f));
  return ${R_MIN} + ${(1 - R_MIN).toFixed(3)} * v / 100.0;
}

// Two-beam thin-film interference: the path difference 2 n d cos(theta) decides which wavelengths add up.
vec3 film(float nanometres, float cosView) {
  const float n = 1.45;
  float inside = sqrt(1.0 - (1.0 - cosView * cosView) / (n * n));
  vec3 phase = TAU * 2.0 * n * nanometres * inside / vec3(650.0, 532.0, 450.0);
  return 0.5 - 0.5 * cos(phase);
}

float roundedBox(vec2 p, vec2 centre, vec2 halfSize, float r) {
  vec2 q = abs(p - centre) - halfSize + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

// Flakes that flash when the tilt lines up with their own random facing.
float sparkle(vec2 p, float size) {
  vec2 cell = floor(p / size);
  vec2 at = fract(p / size) - 0.5;
  float h = hash(cell);
  float facing = fract(h * 31.7 + dot(uTilt, vec2(hash(cell + 9.1), hash(cell + 4.7)) - 0.5) * 9.0);
  float dot_ = smoothstep(0.42, 0.05, length(at - 0.5 * (vec2(hash(cell + 2.3), hash(cell + 5.9)) - 0.5)));
  return step(0.72, h) * dot_ * smoothstep(0.93, 1.0, facing);
}

void main() {
  vec3 view = normalize(vView);
  float cosView = clamp(view.z, 0.0, 1.0);
  vec2 p = vPos;
  float edge = roundedBox(p, vec2(${W / 2}.0, ${H / 2}.0), vec2(${W / 2}.0, ${H / 2}.0), 30.0);
  float px = fwidth(p.x) + 1e-4;
  float alpha = 1.0 - smoothstep(-px, 0.0, edge);

  // The angle is exaggerated: a real film needs more tilt than a phone comfortably gives.
  float lean = dot(uTilt, vec2(0.8, 0.6));
  float grain = fbm(p / 90.0);
  vec3 foil = film(330.0 + 170.0 * grain + 0.32 * (p.x + 0.7 * p.y) + 260.0 * lean, cosView);
  float sheen = exp(-pow((p.x * 0.8 + p.y * 0.6 - 520.0 - 620.0 * lean) / 130.0, 2.0));

  // Stock: near-black, with the foil showing through as a frame.
  vec3 col = vec3(0.043, 0.043, 0.059) + foil * 0.035 * uFoil;
  float inner = roundedBox(p, vec2(${W / 2}.0, ${H / 2}.0), vec2(${W / 2 - 14}.0, ${H / 2 - 14}.0), 18.0);
  float frame = smoothstep(-px, px, inner);
  col = mix(col, foil * (0.55 + 0.45 * uFoil) + 0.25 * sheen, frame);

  // Art window.
  vec2 centre = vec2(${ART.x + ART.w / 2}.0, ${ART.y + ART.h / 2}.0);
  float box = roundedBox(p, centre, vec2(${ART.w / 2}.0, ${ART.h / 2}.0), 8.0);
  // No branch here: fwidth needs its neighbours to run the same code.
  vec2 q = (p - centre) / ${ART.h / 2 - 12}.0;
  float turn = atan(q.y, q.x) / TAU + 0.25;
  float wobble = (fbm(q * 3.2) - 0.5);
  float f = length(q) / radiusAt(turn);
  float width = fwidth(f) + 1e-4;
  vec3 art = vec3(0.027, 0.027, 0.039);

  // Culture medium: faint echoes of the outline and scattered spores.
  float echo = abs(fract(f * 5.0) - 0.5) / (5.0 * width);
  art += foil * 0.10 * (1.0 - smoothstep(0.0, 1.4, echo)) * smoothstep(2.4, 1.0, f);
  vec2 cell = floor(q * 13.0);
  float spore = hash(cell + 11.0);
  float sporeDot = smoothstep(0.02 + 0.10 * spore, 0.0, length(fract(q * 13.0) - 0.5 - 0.6 * (vec2(spore, hash(cell)) - 0.5)));
  art += foil * step(0.8, spore) * sporeDot * 0.5;

  // Body: contour rings whose spacing drifts with the noise, coloured by the film.
  float inside = 1.0 - smoothstep(1.0 - 1.5 * width, 1.0, f);
  float g = f + 0.16 * wobble * smoothstep(1.0, 0.7, f);
  float rings = 11.0;
  float ring = abs(fract(g * rings) - 0.5) * 2.0;
  vec3 body = film(240.0 + 520.0 * g + 190.0 * wobble + 300.0 * lean, cosView);
  float relief = mix(0.20, 1.0, smoothstep(0.25, 0.85, ring));
  vec3 flesh = body * relief * (0.35 + 0.65 * smoothstep(0.0, 1.0, g)) * (0.62 + 0.38 * uFoil);
  float nucleus = 1.0 - smoothstep(0.10, 0.13, f + 0.05 * wobble);
  flesh = mix(flesh, vec3(0.722, 0.953, 0.353), nucleus);
  art = mix(art, flesh, inside);
  float rim = 1.0 - smoothstep(0.0, 2.2, abs(f - 1.0) / width);
  art = mix(art, vec3(0.93, 0.95, 1.0), rim * 0.9);
  float window = 1.0 - smoothstep(-px, 0.0, box);
  col = mix(col, art, window);
  col += foil * (sparkle(p, 9.0) + 0.6 * sparkle(p + 40.0, 5.0)) * uFoil * (0.35 + 0.65 * inside) * window;
  col += foil * sparkle(p, 7.0) * frame * uFoil;
  col += vec3(0.055) * sheen;

  vec4 face = texture2D(uFace, vec2(p.x / ${W}.0, 1.0 - p.y / ${H}.0));
  col = face.rgb + col * (1.0 - face.a);
  gl_FragColor = vec4(clamp(col, 0.0, 1.0) * alpha, alpha);
}`;
