// Volumetric ASCII: each scene is a procedural image (noise nebulae, coronas,
// galaxies…) sampled into a character grid. Brightness picks the glyph, the
// pixel's own colour paints it, and the SVG adds a bloom glow on top.

// Vertical-leaning glyphs give the dot-matrix grain of an LED wall rather than horizontal stripes.
export const RAMP = ' .:;!|iI#%@';

// ── math ───────────────────────────────────────────────────────────────────
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const mul = (a, k) => a.map((v) => v * k);
const add = (...cs) => cs.reduce((s, c) => s.map((v, i) => v + c[i]), [0, 0, 0]);

const hash = (a, b) => {
  let h = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
};
function noise(seed) {
  const h = (x, y) => hash(x + seed * 1013, y - seed * 7919);
  const vn = (x, y) => {
    const xi = Math.floor(x); const yi = Math.floor(y); const xf = x - xi; const yf = y - yi;
    const u = xf * xf * (3 - 2 * xf); const v = yf * yf * (3 - 2 * yf);
    const a = h(xi, yi); const b = h(xi + 1, yi); const c = h(xi, yi + 1); const d = h(xi + 1, yi + 1);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y, oct = 5) => {
    let s = 0; let amp = 0.5; let f = 1; let norm = 0;
    for (let i = 0; i < oct; i++) { s += amp * vn(x * f, y * f); norm += amp; f *= 2.03; amp *= 0.5; }
    return s / norm;
  };
}

// ── palette (linear-ish rgb, 0..1) ─────────────────────────────────────────
const IVORY = [1, 0.95, 0.86]; const AMBER = [1, 0.6, 0.26]; const GOLD = [1, 0.8, 0.45];
const EMBER = [0.78, 0.26, 0.12]; const TEAL = [0.4, 0.82, 0.86]; const ROSE = [0.95, 0.52, 0.58];
const BLUE = [0.55, 0.7, 1]; const AURORA = [0.35, 0.95, 0.68]; const VIOLET = [0.62, 0.48, 0.95];

// Sparse twinkling stars, a few warm or cool.
function starfield(u, v, density = 0.004, seed = 1) {
  const gx = Math.floor(u * 70); const gy = Math.floor(v * 70);
  const h = hash(gx * 3 + seed, gy * 5 - seed);
  if (h > density) return [0, 0, 0];
  const b = 0.25 + 0.75 * (h / density) ** 2;
  const tint = hash(gx, gy + 99); const c = tint < 0.15 ? AMBER : tint < 0.3 ? TEAL : IVORY;
  return mul(c, b);
}

// ── scenes: (u, v) => rgb. v in [-1, 1], u in [-aspect, aspect] ────────────

// A blooming nebula, ivory/amber core with teal fringes and ember dust lanes.
export function bloom({ cx = 0, cy = 0, scale = 1, seed = 3, stars = 0.004 } = {}) {
  const n = noise(seed); const n2 = noise(seed + 17);
  return (u, v) => {
    const x = (u - cx) / scale; const y = (v - cy) / scale;
    const d = Math.hypot(x, y); const a = Math.atan2(y, x);
    const warp = n(x * 1.8 + 4, y * 1.8 - 2, 4);
    const edge = 0.6 + 0.5 * (n(Math.cos(a) * 1.4 + 9, Math.sin(a) * 1.4 + d * 0.8, 4) - 0.5) + 0.2 * (warp - 0.5);
    const tex = n2(x * 4.5 + warp * 2.2, y * 4.5 - warp, 5);
    const body = smooth(edge + 0.05, edge - 0.3, d);
    const tendril = smooth(edge + 0.35, edge, d) * smooth(0.58, 0.78, tex) * 0.55;
    const dust = smooth(0.52, 0.72, n(x * 2.6 + 11, y * 2.6 - 4, 5));
    const core = Math.exp(-d * d * 8);
    let dens = body * (0.45 + 0.75 * tex) + tendril;
    dens *= 1 - 0.75 * dust * smooth(0.12, 0.55, d);
    let col = mix(IVORY, AMBER, core * 0.85);
    col = mix(col, TEAL, smooth(0.45, 0.95, d / edge) * smooth(0.5, 0.75, tex) * 0.85);
    col = mix(col, EMBER, dust * 0.7 * smooth(0.1, 0.5, d));
    return add(mul(col, dens * (1.05 + 0.8 * core)), dens < 0.05 ? starfield(u, v, stars, seed) : [0, 0, 0]);
  };
}

// Total eclipse: black disc, flaring corona, ember prominences.
export function eclipse({ cx = 0, cy = 0, R = 0.4, seed = 5 } = {}) {
  const n = noise(seed);
  return (u, v) => {
    const x = u - cx; const y = v - cy; const d = Math.hypot(x, y); const a = Math.atan2(y, x);
    if (d < R) return mul(TEAL, 0.03 * (1 - d / R));
    const h = d - R;
    const rays = n(Math.cos(a) * 3.2 + 7, Math.sin(a) * 3.2 + h * 1.2, 5);
    const streak = n(Math.cos(a) * 9, Math.sin(a) * 9, 3);
    const I = Math.exp(-h * 2.6) * (0.25 + 1.4 * rays * rays) * (0.7 + 0.6 * streak) + Math.exp(-h * 30) * 1.3;
    const prom = smooth(0.66, 0.8, n(Math.cos(a) * 5 + 3, Math.sin(a) * 5 - 3, 4)) * Math.exp(-h * 14) * 1.2;
    let col = mix(IVORY, GOLD, smooth(0, 0.12, h));
    col = mix(col, AMBER, smooth(0.08, 0.35, h));
    col = mix(col, EMBER, smooth(0.3, 0.8, h));
    return add(mul(col, I), mul(EMBER, prom), starfield(u, v, 0.005, seed));
  };
}

// Ringed gas giant, the ring in front of and behind the planet.
export function ringed({ cx = 0, cy = 0, R = 0.62, tilt = -0.32, seed = 8 } = {}) {
  const n = noise(seed); const L = [-0.62, -0.5, 0.6];
  const ln = Math.hypot(...L); const Ln = L.map((k) => k / ln);
  return (u, v) => {
    const x = u - cx; const y = v - cy;
    const xr = x * Math.cos(tilt) - y * Math.sin(tilt); const yr = x * Math.sin(tilt) + y * Math.cos(tilt);
    const rr = Math.hypot(xr, yr / 0.27) / R;
    const ringBand = rr > 1.28 && rr < 2.15 ? (0.45 + 0.55 * Math.abs(Math.sin(rr * 26 + n(rr * 6, 0, 2) * 4))) * smooth(1.28, 1.4, rr) * smooth(2.15, 1.95, rr) * (rr > 1.68 && rr < 1.74 ? 0.15 : 1) : 0;
    const ringCol = mul(mix(GOLD, IVORY, n(rr * 5, 1, 3)), ringBand * 0.9);
    const d = Math.hypot(x, y);
    if (d < R) {
      if (yr > 0 && ringBand > 0) return ringCol; // front half of ring
      const nx = x / R; const ny = y / R; const nz = Math.sqrt(clamp(1 - nx * nx - ny * ny));
      const lit = clamp(nx * Ln[0] + ny * Ln[1] + nz * Ln[2]);
      const bands = n(1, (yr / R) * 7 + n(nx * 3, ny * 3, 3) * 0.8, 4);
      const col = mix(mix(AMBER, GOLD, bands), IVORY, smooth(0.65, 0.85, bands) * 0.5);
      return add(mul(col, 0.08 + 1.05 * lit), mul(TEAL, 0.06 * (1 - lit) * nz));
    }
    const halo = mul(AMBER, Math.exp(-(d - R) * 9) * 0.35);
    return add(ringCol, halo, starfield(u, v, 0.005, seed));
  };
}

// Open star cluster with a faint constellation traced through it.
export function constellation({ seed = 12, aspect = 2.4 } = {}) {
  const n = noise(seed);
  const stars = [...Array(16)].map((_, i) => [(hash(i, seed) * 2 - 1) * aspect * 0.85, (hash(i + 50, seed) * 2 - 1) * 0.8, 0.4 + 0.8 * hash(i + 90, seed)]);
  const chain = [0, 3, 7, 2, 9, 5, 11].map((i) => stars[i]);
  const segDist = (px, py, [ax, ay], [bx, by]) => {
    const vx = bx - ax; const vy = by - ay; const t = clamp(((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy));
    return Math.hypot(px - ax - t * vx, py - ay - t * vy);
  };
  return (u, v) => {
    let col = mul(mix(TEAL, VIOLET, n(u, v, 3)), 0.07 * smooth(0.55, 0.85, n(u * 1.3 + 3, v * 1.3, 5)));
    for (let i = 0; i < chain.length - 1; i++) if (segDist(u, v, chain[i], chain[i + 1]) < 0.012) col = add(col, mul(TEAL, 0.35));
    for (const [sx, sy, b] of stars) {
      const dx = u - sx; const dy = v - sy; const d = Math.hypot(dx, dy);
      const glow = b * (Math.exp(-d * d * 900) * 1.6 + Math.exp(-d * 16) * 0.35);
      const spikes = b * 0.6 * (Math.exp(-Math.abs(dx) * 90) * Math.exp(-Math.abs(dy) * 7) + Math.exp(-Math.abs(dy) * 90) * Math.exp(-Math.abs(dx) * 7));
      col = add(col, mul(b > 0.9 ? GOLD : b > 0.6 ? IVORY : BLUE, glow + spikes));
    }
    return add(col, starfield(u, v, 0.006, seed));
  };
}

// Aurora curtains over a dark ridge line.
export function aurora({ seed = 21 } = {}) {
  const n = noise(seed);
  return (u, v) => {
    const ridge = 0.62 + 0.12 * n(u * 1.6, 3, 4) + 0.05 * Math.sin(u * 3);
    if (v > ridge) return mul(TEAL, 0.02);
    const base = 0.15 + 0.22 * Math.sin(u * 1.1 + 0.6) + 0.2 * (n(u * 0.9, 7, 4) - 0.5);
    const t = base - v; // height above the curtain's lower edge
    const up = t > 0 ? Math.exp(-t * 2.2) : Math.exp(t * 16);
    const ray = n(u * 16, v * 0.5 + 3, 4) ** 3 * 2.4;
    const fold = 0.6 + 0.6 * n(u * 2.2 + v * 0.8, 1, 3);
    const I = up * (0.25 + ray) * fold;
    const col = mix(AURORA, VIOLET, smooth(0.05, 0.75, t));
    return add(mul(col, I), mul(ROSE, 0.25 * smooth(0.5, 1, t) * up * ray), starfield(u, v, 0.006, seed));
  };
}

// Three stars on faint orbits around a common centre.
export function trinary({ seed = 31 } = {}) {
  const bodies = [[0, 0, 1.4, AMBER, 0.05], [-0.95, 0.22, 0.8, TEAL, 0.03], [0.9, -0.28, 0.8, ROSE, 0.03], [0.42, 0.42, 0.4, IVORY, 0.02]];
  const orbits = [[1, 0.36], [0.62, 0.22]];
  return (u, v) => {
    let col = [0, 0, 0];
    for (const [a, b] of orbits) {
      const e = Math.abs(Math.hypot(u / a, v / b) - 1) * Math.min(a, b);
      col = add(col, mul(IVORY, 0.22 * Math.exp(-e * e * 9000)));
    }
    for (const [x, y, b, c, k] of bodies) {
      const d = Math.hypot(u - x, v - y);
      col = add(col, mul(mix(IVORY, c, smooth(0, 0.08, d)), b * (Math.exp(-(d * d) / k ** 2 / 2) * 1.6 + Math.exp(-d * 7) * 0.4)));
    }
    return add(col, starfield(u, v, 0.006, seed));
  };
}

// Crescent moon with a halo and a small rose companion star.
export function crescent({ cx = 0.2, cy = 0, R = 0.44, seed = 41 } = {}) {
  const n = noise(seed); const L = [-0.9, -0.15, 0.3];
  const ln = Math.hypot(...L); const Ln = L.map((k) => k / ln);
  return (u, v) => {
    const x = u - cx; const y = v - cy; const d = Math.hypot(x, y);
    const mika = Math.hypot(u + 0.85, v + 0.35);
    const companion = mul(mix(IVORY, ROSE, smooth(0, 0.05, mika)), Math.exp(-mika * mika * 700) * 1.5 + Math.exp(-mika * 9) * 0.45);
    const clouds = mul(BLUE, 0.1 * smooth(0.55, 0.85, n(u * 1.5, v * 4 + 2, 5)) * smooth(0.2, 0.9, v));
    if (d < R) {
      const nx = x / R; const ny = y / R; const nz = Math.sqrt(clamp(1 - nx * nx - ny * ny));
      const lit = clamp(nx * Ln[0] + ny * Ln[1] + nz * Ln[2]);
      const crater = 0.75 + 0.35 * n(nx * 4 + 2, ny * 4, 4) - 0.25 * smooth(0.6, 0.75, n(nx * 6, ny * 6 + 5, 3));
      return add(mul(IVORY, lit ** 1.2 * crater * 1.1), mul(BLUE, 0.04 * nz), companion);
    }
    const halo = mul(mix(IVORY, BLUE, 0.5), Math.exp(-(d - R) * 9) * 0.14);
    return add(halo, companion, clouds, starfield(u, v, 0.005, seed));
  };
}

// Inclined spiral galaxy.
export function spiral({ cx = 0, cy = 0, scale = 1, tilt = 0.35, seed = 51 } = {}) {
  const n = noise(seed);
  return (u, v) => {
    const x0 = (u - cx) / scale; const y0 = (v - cy) / scale;
    const x = x0 * Math.cos(tilt) + y0 * Math.sin(tilt); const y = (-x0 * Math.sin(tilt) + y0 * Math.cos(tilt)) / 0.5;
    const r = Math.hypot(x, y) + 1e-6; const th = Math.atan2(y, x);
    const arm = smooth(0.1, 1, Math.cos(2 * (th - Math.log(r) * 2.4)));
    const tex = n(x * 4, y * 4, 5);
    const disk = Math.exp(-r * 2.1) * (0.25 + arm * 1.3 * (0.5 + tex));
    const core = Math.exp(-r * r * 30) * 1.6;
    const knots = smooth(0.68, 0.8, n(x * 9 + 4, y * 9, 4)) * arm * Math.exp(-r * 1.5) * 0.9;
    let col = mix(BLUE, TEAL, tex);
    col = mix(col, GOLD, smooth(0.5, 0.05, r));
    return add(mul(col, disk), mul(IVORY, core), mul(ROSE, knots), starfield(u, v, 0.005, seed));
  };
}

// Planet limb at the bottom with a sunrise breaking over the rim.
export function horizon({ seed = 61, aspect = 4 } = {}) {
  return (u, v) => {
    const pcx = 0; const pcy = 4.1; const PR = 3.75; // big planet below the frame
    const d = Math.hypot(u - pcx, v - pcy); const h = d - PR;
    const sun = Math.hypot(u - aspect * 0.42, v - (pcy - Math.sqrt(PR * PR - (aspect * 0.42) ** 2)));
    const sunGlow = mul(mix(IVORY, AMBER, smooth(0, 0.3, sun)), Math.exp(-sun * sun * 60) * 2 + Math.exp(-sun * 3) * 0.4);
    if (h < 0) {
      const lit = Math.exp(h * 5) * (0.25 + 0.6 * Math.exp(-((u - aspect * 0.42) ** 2) * 0.6));
      return add(mul(mix(EMBER, TEAL, 0.4), lit * 0.6), mul(sunGlow, Math.exp(h * 40)));
    }
    const atmo = mul(mix(TEAL, AMBER, Math.exp(-((u - aspect * 0.42) ** 2) * 0.4)), Math.exp(-h * 22) * 0.9);
    return add(atmo, sunGlow, starfield(u, v, 0.005, seed));
  };
}

// Thin milky-way band for section dividers.
export function band({ seed = 71 } = {}) {
  const n = noise(seed);
  return (u, v) => {
    const center = 0.25 * Math.sin(u * 0.4 + seed);
    const w = Math.exp(-(((v - center) * 2.2) ** 2));
    const dust = n(u * 2, v * 3, 5);
    const col = mix(mix(BLUE, IVORY, dust), AMBER, smooth(0.65, 0.8, dust) * 0.6);
    return add(mul(col, w * 0.1 * (0.3 + dust)), starfield(u, v, 0.008, seed));
  };
}

// ── raster → svg text ──────────────────────────────────────────────────────
// Returns rows of [glyph, '#rgb'|null] cells.
export function raster(scene, cols, rows, cellW, cellH, ss = 2) {
  const W = cols * cellW; const H = rows * cellH; const half = H / 2;
  const out = [];
  for (let r = 0; r < rows; r++) {
    const row = [];
    for (let c = 0; c < cols; c++) {
      let acc = [0, 0, 0];
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const px = (c + (sx + 0.5) / ss) * cellW; const py = (r + (sy + 0.5) / ss) * cellH;
          acc = add(acc, scene((px - W / 2) / half, (py - half) / half));
        }
      }
      const rgb = mul(acc, 1 / (ss * ss));
      const lum = 0.3 * rgb[0] + 0.59 * rgb[1] + 0.11 * rgb[2];
      if (lum < 0.035) { row.push([' ', null]); continue; }
      const glyph = RAMP[Math.max(1, Math.min(RAMP.length - 1, Math.round(clamp(lum) ** 0.75 * (RAMP.length - 1))))];
      const m = Math.max(...rgb); const k = clamp(0.4 + 0.75 * m) / m;
      const hex = '#' + rgb.map((ch) => Math.round(clamp(ch * k) * 15).toString(16)).join('');
      row.push([glyph, hex]);
    }
    out.push(row);
  }
  return out;
}

// ── photo ──────────────────────────────────────────────────────────────────
// Reads a binary PPM (P6) into { w, h, px } with channels in 0..1.
export function readPPM(buf) {
  const head = buf.toString('latin1', 0, 64).match(/^P6\s+(\d+)\s+(\d+)\s+(\d+)\s/);
  if (!head) throw new Error('portrait must be a binary PPM (P6)');
  const [hdr, w, h, max] = head; const off = hdr.length;
  const px = new Float32Array(w * h * 3);
  for (let i = 0; i < px.length; i++) px[i] = buf[off + i] / max;
  return { w: +w, h: +h, px };
}

// A photo as a scene: the square image fills the full height centred at cx.
// `floor` crushes the backdrop to black so only the lit parts become glyphs,
// and the edges fade out so the picture melts into the card.
export function photo(img, { cx = 1, floor = 0.2, gamma = 1.25, fade = 0.18 } = {}) {
  const at = (x, y, ch) => img.px[(y * img.w + x) * 3 + ch];
  return (x, y) => {
    const u = (x - cx + 1) / 2; const v = (y + 1) / 2;
    if (u < 0 || u > 1 || v < 0 || v > 1) return [0, 0, 0];
    const fx = u * (img.w - 1); const fy = v * (img.h - 1);
    const x0 = Math.floor(fx); const y0 = Math.floor(fy);
    const x1 = Math.min(x0 + 1, img.w - 1); const y1 = Math.min(y0 + 1, img.h - 1);
    const tx = fx - x0; const ty = fy - y0;
    const edge = smooth(0, fade, u) * smooth(0, fade, 1 - u) * smooth(0, fade * 0.5, v) * smooth(0, fade * 0.5, 1 - v);
    return [0, 1, 2].map((ch) => {
      const c = (at(x0, y0, ch) * (1 - tx) + at(x1, y0, ch) * tx) * (1 - ty) + (at(x0, y1, ch) * (1 - tx) + at(x1, y1, ch) * tx) * ty;
      return clamp((c - floor) / (1 - floor)) ** gamma * 1.15 * edge;
    });
  };
}
