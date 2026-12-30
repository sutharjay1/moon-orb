export interface Palette {
  /** The darker surface colour on the lit side. */
  low: string
  /** The brighter surface colour on the lit side. */
  high: string
  /** The light around the moon, and anything that glows on its night side. */
  glow: string
  /** The side in shadow. */
  night: string
}

export interface World {
  palette: Palette
  /** How wide the edge between light and shadow is. */
  softness: number
  /** GLSL: `float relief(vec3 q)` and `void surface(...)`. */
  glsl: string
}

const FLAT = `float relief(vec3 q) { return 0.0; }`

const chalk: World = {
  palette: {
    low: "#8d8a86",
    high: "#f4f0e8",
    glow: "#dcd8ff",
    night: "#24242b",
  },
  softness: 0.07,
  glsl: `
    float crater(vec3 p, float seed) {
      vec3 base = floor(p - 0.5);
      float h = 0.0;
      for (int i = 0; i < 8; i++) {
        vec3 cell = base + vec3(i & 1, (i >> 1) & 1, (i >> 2) & 1);
        vec3 rnd = hash3(cell + seed);
        float size = 0.16 + 0.3 * rnd.x * rnd.y;
        float x = length(p - cell - 0.5 - (rnd - 0.5) * 0.5) / size;
        float bowl = min(x * x, 1.0) - 1.0;
        float wall = exp(-pow((x - 1.0) * 4.5, 2.0));
        h += (bowl * 0.8 + wall * 0.55) * size;
      }
      return h;
    }
    float relief(vec3 q) {
      float h = crater(q * 2.3, 3.0) + 0.05 * fbm(q * 5.0);
      if (u_octaves > 2) h += crater(q * 5.2, 11.0) * 0.45;
      return h * 0.42;
    }
    void surface(vec3 q, vec3 n, vec3 l, inout vec3 day, inout vec3 dark) {
      float seas = smoothstep(0.44, 0.62, fbm(q * 1.5 + 4.0));
      float dust = fbm(q * 7.0);
      day = mix(u_high, u_low, seas * 0.7) * (0.86 + 0.28 * dust);
    }`,
}

const tide: World = {
  palette: {
    low: "#0b3f9c",
    high: "#38b6e8",
    glow: "#7fd4ff",
    night: "#07142e",
  },
  softness: 0.13,
  glsl: `
    ${FLAT}
    void surface(vec3 q, vec3 n, vec3 l, inout vec3 day, inout vec3 dark) {
      float t = u_time * 0.05;
      vec3 bend = vec3(fbm(q * 1.6 + t), fbm(q * 1.6 + 7.0 - t), fbm(q * 1.6 + 13.0));
      float cloud = fbm(q * vec3(1.7, 3.2, 1.7) + bend * 2.2);
      float cover = smoothstep(0.5, 0.68, cloud);
      float depth = smoothstep(0.3, 0.7, fbm(q * 2.0 + bend));
      vec3 sea = mix(u_low, u_high, depth);
      float glint = pow(max(dot(n, normalize(l + vec3(0.0, 0.0, 1.0))), 0.0), 48.0);
      day = mix(sea + glint * 0.55, vec3(0.97, 0.985, 1.0), cover * 0.92);
      dark = mix(dark, dark + u_low * 0.3, cover);
    }`,
}

const ember: World = {
  palette: {
    low: "#c8330a",
    high: "#ffb066",
    glow: "#ff7a29",
    night: "#1b0c08",
  },
  softness: 0.1,
  glsl: `
    float vein(vec3 q, float scale, float sharp) {
      float n = noise(q * scale + noise(q * scale * 1.7) * 0.9);
      return pow(1.0 - abs(2.0 * n - 1.0), sharp);
    }
    float relief(vec3 q) { return -0.045 * vein(q, 3.2, 7.0); }
    void surface(vec3 q, vec3 n, vec3 l, inout vec3 day, inout vec3 dark) {
      float cracks = max(vein(q, 3.2, 13.0), 0.6 * vein(q + 5.0, 6.4, 11.0));
      float crust = fbm(q * 3.0);
      day = mix(u_low, u_high, smoothstep(0.28, 0.66, crust));
      day = mix(day, vec3(1.0, 0.94, 0.8), cracks * 0.75);
      float breath = 0.75 + 0.25 * sin(u_time * 1.3 + crust * 9.0);
      dark += u_glow * cracks * 0.6 * breath;
    }`,
}

const gale: World = {
  palette: {
    low: "#a4547c",
    high: "#ffdcb8",
    glow: "#ffb3c7",
    night: "#1f1020",
  },
  softness: 0.2,
  glsl: `
    ${FLAT}
    void surface(vec3 q, vec3 n, vec3 l, inout vec3 day, inout vec3 dark) {
      float drift = u_time * 0.04;
      vec3 s = q - normalize(vec3(0.72, -0.3, 0.62));
      float storm = exp(-dot(s * vec3(1.0, 1.9, 1.0), s * vec3(1.0, 1.9, 1.0)) * 14.0);
      float curl = fbm(vec3(q.x * 2.2 + drift, q.y * 5.0, q.z * 2.2));
      float y = q.y + (curl - 0.5) * 0.24 + storm * 0.22;
      float band = noise(vec3(y * 6.5, 1.7, 0.3)) * 0.65 + noise(vec3(y * 15.0, 5.1, curl)) * 0.35;
      day = mix(u_low, u_high, smoothstep(0.28, 0.66, band));
      day = mix(day, u_low * 0.86, smoothstep(0.35, 0.9, storm) * 0.85);
    }`,
}

const frost: World = {
  palette: {
    low: "#7fb7c9",
    high: "#f3fcff",
    glow: "#8ff0e4",
    night: "#0d2029",
  },
  softness: 0.16,
  glsl: `
    float fracture(vec3 q, float scale) {
      float n = noise(q * scale + fbm(q * 2.0) * 1.2);
      return pow(1.0 - abs(2.0 * n - 1.0), 22.0);
    }
    float relief(vec3 q) { return -0.03 * fracture(q, 2.4); }
    void surface(vec3 q, vec3 n, vec3 l, inout vec3 day, inout vec3 dark) {
      float lines = max(fracture(q, 2.4), 0.7 * fracture(q.zxy + 3.0, 4.6));
      float sheet = smoothstep(0.3, 0.7, fbm(q * 2.2));
      day = mix(u_high, mix(u_high, u_low, 0.55), sheet);
      day = mix(day, u_low * 0.72, lines * 0.8);
      float edge = exp(-pow(dot(n, l) * 4.2, 2.0));
      day += u_glow * edge * 0.12;
      dark += u_glow * (edge * 0.3 + lines * 0.12);
    }`,
}

const etch: World = {
  palette: {
    low: "#2b2a33",
    high: "#f6efe0",
    glow: "#e9dcc0",
    night: "#23222b",
  },
  softness: 0.03,
  glsl: `
    ${FLAT}
    float hatch(float v, float ink) {
      float w = max(fwidth(v), 0.0001);
      float d = abs(fract(v) - 0.5) * 2.0;
      return smoothstep(ink + w * 1.6, ink - w * 1.6, d);
    }
    void surface(vec3 q, vec3 n, vec3 l, inout vec3 day, inout vec3 dark) {
      float rows = clamp(1.0 / (u_px * 5.0), 7.0, 30.0);
      float lat = asin(clamp(n.y, -1.0, 1.0)) * rows * 0.64;
      float lon = asin(clamp(n.x * 0.82 + n.y * 0.57, -1.0, 1.0)) * rows * 0.64;
      float seas = smoothstep(0.42, 0.62, fbm(q * 1.8 + 2.0));
      float shade = 1.0 - max(dot(n, l), 0.0);
      float ink = hatch(lat, clamp(0.02 + 0.42 * shade * shade + 0.5 * seas, 0.0, 0.8));
      ink = max(ink, hatch(lon, clamp(0.62 * seas * shade, 0.0, 0.7)));
      float room = smoothstep(0.075, 0.035, u_px);
      day = mix(u_high, u_low, mix(seas * 0.28, ink, room));
      dark = mix(dark, u_high, 0.2 * room * hatch(lat, 0.14));
    }`,
}

export const worlds = { chalk, tide, ember, gale, frost, etch }

export type WorldName = keyof typeof worlds

export const worldNames = Object.keys(worlds) as WorldName[]
