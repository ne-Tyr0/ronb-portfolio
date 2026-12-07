// The black hole's light, traced once per size in a worker (DESIGN.md "Disk black hole"). The same trace as a
// shader cost about a second of compiling at load on an integrated GPU, during which the page could not respond;
// here it runs off the main thread in about a tenth of a second, and the scene reads the result from textures.
// Light is followed back from the eye around a Schwarzschild hole (units of its radius Rs) inside the circle RB;
// outside it, the weak-field bend. The scene's shader turns the gas and colours it each frame.
// In: k texels per Rs, n texels per side, the accent and text colours (sRGB 0 to 1).
// Out, n x n RGBA half floats each (as the textures store them, so the upload needs no conversion), row 0 at
// the bottom:
//   a  where the light came from on the name's plane (xy) and the stars' (zw), Rs from the hole
//   b  the first disk crossing: radius, cosine and sine of its angle; and how much light from behind gets through
//   c  that crossing's light and shift, later crossings' light, and light times shift
//   g  the disk's glow (rgb)
const RIN = 3, ROUT = 10; // the disk's edges
const D = 18; // the name's plane behind the hole; the stars' is three times further
const RB = 12.5; // the traced circle (scene.ts RB)
const INCL = 1.4312; // the disk's tilt, 82 degrees
const EXPO = 1.7; // the disk's exposure (scene.ts EXPO)

const clamp = (x: number, a: number, b: number) => Math.min(Math.max(x, a), b);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
// Weak field, straight path, to second order: where a ray at impact b meets a plane z behind the hole.
const born = (b: number, z: number) => {
  const S = Math.hypot(b, z);
  return b - (z + S - (b * b) / (2 * S)) / b - (2.945 * z * z) / (S * b * b);
};
// The thin disk: soft edges; flux after Shakura and Sunyaev times g^4; the shift g from Doppler (c, the cosine
// between the gas's motion and the ray) and gravity.
const edge = (r: number) => smooth(RIN, RIN * 1.12, r) * (1 - smooth(ROUT * 0.55, ROUT, r));
const flux = (r: number, g: number) => {
  const x = RIN / r;
  return ((x * x * x * (1 - Math.sqrt(x))) / 0.0566) * g ** 4;
};
const shift = (r: number, c: number) => {
  const v = Math.min(Math.sqrt(0.5 / (r - 1)), 0.75);
  return (Math.sqrt(1 - v * v) / (1 + v * c)) * Math.sqrt(1 - 1 / r);
};

// A float as a half float's bits, rounded to nearest (the values are kept within +-999).
const f32 = new Float32Array(1), u32 = new Uint32Array(f32.buffer);
const half = (v: number) => {
  f32[0] = v;
  const x = u32[0] ?? 0, s = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 112, m = x & 0x7fffff;
  if (e <= 0) return e < -10 ? s : s | ((((m | 0x800000) >> (1 - e)) + 0x1000) >> 13);
  return e > 30 ? s | 0x7c00 : s | ((e << 10) + ((m + 0x1000) >> 13));
};
const EMBER = [0.62, 0.32, 0.14]; // the coolest gas, as a share of the accent (scene.ts ramp)
const GLOW = [[3, 0.45], [5, 0.35]] as const; // mip level and weight

type Bake = { k: number; n: number; accent: number[]; text: number[] };
const scope = self as unknown as { onmessage: (e: MessageEvent<Bake>) => void; postMessage: (m: unknown, t: Transferable[]) => void };

scope.onmessage = ({ data: { k, n, accent, text } }) => {
  const a = new Uint16Array(n * n * 4), b = new Uint16Array(n * n * 4), c = new Uint16Array(n * n * 4);
  const mean = new Float32Array(n * n * 2); // the disk's mean light and shift, for the glow
  const ny = Math.sin(INCL), nz = Math.cos(INCL); // the disk's normal (0, ny, nz); its axes (1, 0, 0) and (0, nz, -ny)
  const h = n / 2;
  // Mirror image: the ray at -x is this one reflected, except that the gas there moves the other way, so its
  // Doppler cosine changes sign. Each ray is traced once and written twice.
  for (let j = 0; j < n; j++) {
    for (let i = h; i < n; i++) {
      const qx = (i + 0.5 - h) / k, qy = (j + 0.5 - h) / k;
      const bb = Math.hypot(qx, qy), ux = qx / bb, uy = qy / bb;
      let snx = ux * born(bb, D), sny = uy * born(bb, D), ssx = ux * born(bb, 3 * D), ssy = uy * born(bb, 3 * D);
      let r1 = 0, cx = 0, cy = 0, alpha = 1;
      const w = [0, 0], g1 = [0, 0], e2 = [0, 0], e2g = [0, 0];
      if (bb < RB) {
        // Start 22 Rs in front, already on the weak-field path, then follow the null geodesic exactly:
        // a = -3/2 h^2 r / |r|^5, with h, the angular momentum, conserved. Leapfrog steps, shorter near the hole.
        const Z0 = 22, S0 = Math.hypot(bb, Z0), p0 = bb + (Z0 - S0 + (bb * bb) / (2 * S0)) / bb;
        let px = ux * p0, py = uy * p0, pz = Z0;
        const v0 = -(1 - (Z0 * (2 * Z0 * Z0 + 3 * bb * bb)) / (2 * S0 ** 3)) / bb;
        let vx = ux * v0, vy = uy * v0, vz = -1;
        const vl = Math.hypot(vx, vy, vz);
        vx /= vl; vy /= vl; vz /= vl;
        const lx = py * vz - pz * vy, ly = pz * vx - px * vz, lz = px * vy - py * vx;
        const h2 = lx * lx + ly * ly + lz * lz;
        let plane = false, hx = 0, hy = 0, hz = 0, dx = 0, dy = 0, dz = 0;
        // (Math.sqrt, not Math.hypot, and r carried from one step to the next: this loop is nearly all the cost.)
        let r = Math.sqrt(px * px + py * py + pz * pz);
        for (let s = 0; s < 240; s++) {
          if (r < 1) break;
          const dt = clamp(0.07 * r, 0.012, 1.2);
          const ox = px, oy = py, oz = pz;
          let f = (0.75 * h2 * dt) / (r * r * r * r * r);
          vx -= px * f; vy -= py * f; vz -= pz * f;
          px += vx * dt; py += vy * dt; pz += vz * dt;
          const r2 = Math.sqrt(px * px + py * py + pz * pz);
          f = (0.75 * h2 * dt) / (r2 * r2 * r2 * r2 * r2);
          vx -= px * f; vy -= py * f; vz -= pz * f;
          r = r2;
          const s0 = oy * ny + oz * nz, s1 = py * ny + pz * nz;
          if (s0 * s1 < 0) {
            const t = s0 / (s0 - s1), x = ox + (px - ox) * t, y = oy + (py - oy) * t, z = oz + (pz - oz) * t;
            const rh = Math.hypot(x, y, z);
            if (rh > RIN && rh < ROUT) {
              // The gas's motion: n x hit, normalised; the cosine with the ray's direction.
              const tx = ny * z - nz * y, ty = nz * x, tz = -ny * x;
              const cos = (tx * vx + ty * vy + tz * vz) / (Math.hypot(tx, ty, tz) * Math.hypot(vx, vy, vz));
              const ke = edge(rh);
              for (const m of [0, 1]) {
                const g = shift(rh, m ? -cos : cos), e = alpha * flux(rh, g) * ke;
                // The first crossing keeps its place on the disk, so its gas can turn. Later ones (the thin
                // ring under the shadow) keep the gas's mean, 0.8.
                if (!r1) (w[m] = e), (g1[m] = g);
                else (e2[m] = (e2[m] ?? 0) + e * 0.8), (e2g[m] = (e2g[m] ?? 0) + e * 0.8 * g);
              }
              if (!r1) (r1 = rh), (cx = x / rh), (cy = (y * nz - z * ny) / rh);
              alpha *= 1 - 0.94 * ke;
              if (alpha < 0.03) break;
            }
          }
          if (pz < -D) {
            const t = (oz + D) / (oz - pz);
            hx = ox + (px - ox) * t; hy = oy + (py - oy) * t; hz = oz + (pz - oz) * t;
            const l = Math.hypot(vx, vy, vz);
            dx = vx / l; dy = vy / l; dz = vz / l;
            plane = true;
            break;
          }
          if (r2 > 50 && vz > 0) break;
        }
        if (plane) {
          // Hand over to the weak field across the circle's outer quarter, so there is no seam.
          const kb = smooth(0.75 * RB, RB, bb), far = (-3 * D - hz) / Math.min(dz, -0.05);
          snx = hx + (snx - hx) * kb; sny = hy + (sny - hy) * kb;
          ssx = hx + dx * far + (ssx - hx - dx * far) * kb; ssy = hy + dy * far + (ssy - hy - dy * far) * kb;
        } else (alpha = 0), (snx = sny = ssx = ssy = 0); // fell in, or stopped by the disk: nothing from behind
      }
      for (const m of [0, 1]) {
        const x = m ? n - 1 - i : i, o = (j * n + x) * 4, sg = m ? -1 : 1;
        a[o] = half(clamp(snx * sg, -999, 999)); a[o + 1] = half(clamp(sny, -999, 999));
        a[o + 2] = half(clamp(ssx * sg, -999, 999)); a[o + 3] = half(clamp(ssy, -999, 999));
        b[o] = half(r1); b[o + 1] = half(cx * sg); b[o + 2] = half(cy); b[o + 3] = half(alpha);
        const wm = w[m] ?? 0, gm = g1[m] ?? 0, em = e2[m] ?? 0, eg = e2g[m] ?? 0;
        c[o] = half(wm); c[o + 1] = half(gm); c[o + 2] = half(em); c[o + 3] = half(eg);
        const l = wm * 0.8 + em, q = (j * n + x) * 2;
        mean[q] = 1 - Math.exp(-l * EXPO);
        mean[q + 1] = l > 0 ? clamp(((wm * 0.8 * gm + eg) / l) * 0.5, 0, 1) : 0.5;
      }
    }
  }

  // The glow: the mean light's 2 x 2 box mipmaps, read bilinearly at levels 3 and 5 (8 and 32 texels), as a
  // GPU's mipmaps would be, and coloured as the scene colours the disk.
  const levels: Float32Array[] = [mean];
  for (let l = 1, s = n >> 1; l <= 5; l++, s >>= 1) {
    const up = levels[l - 1] ?? mean, lv = new Float32Array(s * s * 2), us = s * 2;
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) for (let ch = 0; ch < 2; ch++) {
      const at = (yy: number, xx: number) => up[(yy * us + xx) * 2 + ch] ?? 0;
      lv[(y * s + x) * 2 + ch] = (at(2 * y, 2 * x) + at(2 * y, 2 * x + 1) + at(2 * y + 1, 2 * x) + at(2 * y + 1, 2 * x + 1)) / 4;
    }
    levels.push(lv);
  }
  const read = (l: number, u: number, v: number, ch: number) => {
    const lv = levels[l] ?? mean, s = n >> l, x = clamp(u * s - 0.5, 0, s - 1), y = clamp(v * s - 0.5, 0, s - 1);
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const i00 = (y0 * s + x0) * 2 + ch, dx = x0 < s - 1 ? 2 : 0, dy = y0 < s - 1 ? s * 2 : 0;
    const top = (lv[i00] ?? 0) * (1 - fx) + (lv[i00 + dx] ?? 0) * fx;
    return top * (1 - fy) + ((lv[i00 + dy] ?? 0) * (1 - fx) + (lv[i00 + dy + dx] ?? 0) * fx) * fy;
  };
  const tone = (t: number, i: number) => {
    const ac = accent[i] ?? 1, tx = text[i] ?? 1, ember = EMBER[i] ?? 0;
    let v = ac * ember + (ac - ac * ember) * smooth(0, 0.45, t);
    v += (tx - v) * smooth(0.45, 0.85, t);
    return v + (1 - v) * smooth(0.85, 1.3, t);
  };
  const g = new Uint16Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, v = (j + 0.5) / n, o = (j * n + i) * 4;
    let r = 0, gg = 0, bl = 0;
    for (const [l, weight] of GLOW) {
      const m = read(l, u, v, 0);
      if (m <= 0) continue;
      const t = Math.sqrt(m) * read(l, u, v, 1) * 2;
      r += tone(t, 0) * m * weight; gg += tone(t, 1) * m * weight; bl += tone(t, 2) * m * weight;
    }
    if (r + gg + bl > 0) (g[o] = half(r)), (g[o + 1] = half(gg)), (g[o + 2] = half(bl));
  }
  scope.postMessage({ k, n, a, b, c, g }, [a.buffer, b.buffer, c.buffer, g.buffer]);
};
