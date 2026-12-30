export const VERTEX = `#version 300 es
void main() {
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`

const HEAD = `#version 300 es
precision highp float;
uniform float u_size;     // canvas side in pixels
uniform float u_reach;    // half the canvas, in moon radii
uniform float u_px;       // one pixel, in moon radii
uniform float u_angle;    // light to viewer: 0 full, pi new
uniform float u_spin;
uniform float u_time;
uniform float u_level;
uniform float u_eclipse;
uniform float u_ring;     // 0 to 1 while the ring leaves the moon
uniform float u_softness;
uniform int u_octaves;
uniform vec3 u_low, u_high, u_glow, u_night, u_alert;
out vec4 color;

float hash(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
vec3 hash3(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  vec2 e = vec2(0.0, 1.0);
  return mix(
    mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
    mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y),
    f.z);
}
float fbm(vec3 p) {
  float sum = 0.0, gain = 0.5, total = 0.0;
  for (int i = 0; i < u_octaves; i++) {
    sum += gain * noise(p);
    total += gain;
    gain *= 0.5;
    p = p * 2.03 + 17.1;
  }
  return sum / total;
}
`

const MAIN = `
vec3 turn(vec3 p) {
  float c = cos(u_spin), s = sin(u_spin);
  return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x);
}
void main() {
  vec2 p = (gl_FragCoord.xy / u_size * 2.0 - 1.0) * u_reach;
  // The axis leans, so light crosses the disc on a slant.
  p = mat2(0.921, -0.389, 0.389, 0.921) * p;
  float r = length(p);
  vec2 dir = p / max(r, 0.0001);
  vec3 light = vec3(sin(u_angle), 0.0, cos(u_angle));

  // A voice pushes the edge of the moon out in slow waves.
  float wave = noise(vec3(dir * 1.8, u_time * 1.6));
  float edge = 1.0 + u_level * (0.03 + 0.1 * wave);
  float d = r / edge;
  float px = u_px / edge;
  float disc = clamp((1.0 - d) / px + 0.5, 0.0, 1.0);

  vec3 body = vec3(0.0);
  if (disc > 0.0) {
    vec2 q2 = p / edge;
    q2 *= min(1.0, 0.9995 / max(d, 0.0001));
    float z = sqrt(max(1.0 - dot(q2, q2), 0.0));
    vec3 n = vec3(q2, z);
    vec3 q = turn(n);
    float facing = dot(n, light);

    // Relief only shows where light grazes the ground.
    float slope = 0.0;
    float graze = 1.0 - smoothstep(0.1, 0.42, abs(facing));
    if (u_octaves > 1) {
      vec3 along = light - n * facing;
      slope = (relief(turn(normalize(n + along * 0.03))) - relief(q)) / 0.03;
      // On a small moon a sharp crater turns into noise.
      slope *= mix(0.35, 1.0, smoothstep(0.03, 0.006, u_px));
    }

    vec3 day = u_high, dark = u_night;
    surface(q, n, light, day, dark);
    float soft = max(u_softness, px * 1.2);
    float lit = smoothstep(-soft, soft, facing - slope * graze * 0.35);
    float shade = 0.7 + 0.3 * sqrt(max(facing, 0.0));
    shade *= clamp(1.0 - slope * 0.5 * smoothstep(0.0, 0.2, facing), 0.55, 1.25);
    dark *= 0.75 + 0.35 * z;
    // A thin rim keeps a new moon visible on a dark page.
    dark += u_glow * pow(1.0 - z, 3.0) * 0.22;
    body = mix(dark, day * shade, lit);

    // Error: a second disc slides in front and hides the light.
    vec2 shadowAt = vec2(-1.0, 0.0) * (1.0 - u_eclipse) * 2.2;
    float gap = length(q2 - shadowAt) - 0.93;
    float hidden = smoothstep(px * 1.5, -px * 1.5, gap) * step(0.001, u_eclipse);
    body = mix(body, u_night * 0.45, hidden);
    body = mix(body, u_alert, smoothstep(0.55, 1.0, u_eclipse) * (1.0 - hidden));
  }

  float away = max(d - 1.0, 0.0);
  float fade = smoothstep(u_reach - 0.04, 1.0, r);
  float side = smoothstep(-0.5, 1.0, dot(dir, light.xy) + max(light.z, 0.0) * 1.1);
  float halo = exp(-away * 7.0) * side * (0.2 + 0.55 * u_level);
  halo += exp(-away * 3.6) * u_level * 0.3;
  vec3 haloColor = u_glow;

  float streaks = 0.55 + 0.9 * noise(vec3(dir * 3.0, u_time * 0.35));
  float corona = exp(-away * 6.0) * 0.75 * streaks * u_eclipse;
  haloColor = mix(haloColor, u_alert, u_eclipse);
  halo = mix(halo, corona, u_eclipse);

  float ringAt = 1.0 + u_ring * (u_reach - 1.0);
  float ringWidth = max(0.022, px);
  float ring = smoothstep(ringWidth, 0.0, abs(r - ringAt)) * (1.0 - u_ring) * step(0.001, u_ring);
  halo = clamp(halo * fade + ring * 0.9, 0.0, 1.0);

  float grain = (hash(vec3(gl_FragCoord.xy, 1.0)) - 0.5) / 255.0;
  float alpha = disc + halo * (1.0 - disc);
  vec3 rgb = clamp(body, 0.0, 1.0) * disc + haloColor * halo * (1.0 - disc);
  color = vec4(clamp(rgb + grain * alpha, 0.0, alpha), alpha);
}`

export const fragment = (world: string) => HEAD + world + MAIN

export const UNIFORMS = [
  "u_size",
  "u_reach",
  "u_px",
  "u_angle",
  "u_spin",
  "u_time",
  "u_level",
  "u_eclipse",
  "u_ring",
  "u_softness",
  "u_octaves",
  "u_low",
  "u_high",
  "u_glow",
  "u_night",
  "u_alert",
] as const
