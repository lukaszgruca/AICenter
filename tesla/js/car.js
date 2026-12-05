// Proceduralny, stylizowany model Tesla Model 3 "Highland" – zbudowany w całości z geometrii Three.js.
// Oś X = do przodu, Y = w górę, Z = w bok. Jednostki: metry.
import * as THREE from 'three';

export const DIM = {
  L: 2.36,        // połowa długości (4.72 m)
  W: 0.925,       // połowa szerokości (1.85 m)
  xf: 1.48,       // oś przednia
  xr: -1.395,     // oś tylna
  tireR: 0.342,   // promień opony 20"
  archR: 0.405,   // promień nadkola
  wheelZ: 0.79,   // środek koła w poprzek
  belt: 0.95,     // linia szyb
};

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);

// monotoniczna interpolacja sześcienna (bez przeregulowań)
export function monoSpline(pts) {
  const n = pts.length;
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  const d = [];
  const m = new Array(n);
  for (let i = 0; i < n - 1; i++) d[i] = (ys[i + 1] - ys[i]) / (xs[i + 1] - xs[i]);
  m[0] = d[0];
  m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) { m[i] = 0; m[i + 1] = 0; continue; }
    const a = m[i] / d[i], b = m[i + 1] / d[i];
    const s = a * a + b * b;
    if (s > 9) { const t = 3 / Math.sqrt(s); m[i] = t * a * d[i]; m[i + 1] = t * b * d[i]; }
  }
  return (x) => {
    x = clamp(x, xs[0], xs[n - 1]);
    let i = 0;
    while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i];
    const t = (x - xs[i]) / h;
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

// linia dachu (x, y) od tyłu do przodu
export const topF = monoSpline([
  [-2.36, 0.80], [-2.30, 0.96], [-2.18, 1.025], [-1.95, 1.05], [-1.72, 1.08], [-1.50, 1.17], [-1.25, 1.26],
  [-0.80, 1.375], [-0.20, 1.44], [0.30, 1.42], [0.80, 1.30], [1.25, 0.99], [1.55, 0.945],
  [2.00, 0.845], [2.20, 0.745], [2.32, 0.62], [2.36, 0.52],
]);
// spód nadwozia
export const botF = monoSpline([
  [-2.36, 0.40], [-2.30, 0.30], [-2.10, 0.24], [-1.90, 0.18], [-1.0, 0.17], [1.0, 0.17],
  [1.90, 0.18], [2.15, 0.21], [2.30, 0.27], [2.36, 0.36],
]);

export function planTaper(x) {
  if (x >= 0) {
    const xe = 1.75;
    if (x <= xe) return 1;
    const t = Math.min(1, (x - xe) / (DIM.L - xe));
    return Math.pow(Math.max(0, 1 - Math.pow(t, 2.4)), 0.55);
  }
  const xe = 1.95;
  const a = -x;
  if (a <= xe) return 1;
  const t = Math.min(1, (a - xe) / (DIM.L - xe));
  return Math.pow(Math.max(0, 1 - Math.pow(t, 3.0)), 0.5);
}

function chaikin(p) {
  const out = [p[0]];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[i], b = p[i + 1];
    out.push([0.75 * a[0] + 0.25 * b[0], 0.75 * a[1] + 0.25 * b[1]]);
    out.push([0.25 * a[0] + 0.75 * b[0], 0.25 * a[1] + 0.75 * b[1]]);
  }
  out.push(p[p.length - 1]);
  return out;
}

function resample(p, M) {
  const cum = [0];
  for (let i = 1; i < p.length; i++) cum.push(cum[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const total = cum[cum.length - 1];
  const out = [];
  let k = 0;
  for (let j = 0; j < M; j++) {
    const s = (j / (M - 1)) * total;
    while (k < p.length - 2 && cum[k + 1] < s) k++;
    const seg = cum[k + 1] - cum[k] || 1;
    const t = (s - cum[k]) / seg;
    out.push([lerp(p[k][0], p[k + 1][0], t), lerp(p[k][1], p[k + 1][1], t)]);
  }
  return out;
}

export const SEG = { A: 22, B: 34, C: 52 };
// półprzekrój (z>=0, y) w stacji x
function sectionHalf(x, M) {
  const yT = topF(x), yB = botF(x), H = yT - yB;
  const wb = DIM.W * planTaper(x);
  let ys = Math.min(DIM.belt, yT - 0.05);
  const y3 = yB + Math.min(0.10, H * 0.2);
  const y4 = Math.max(y3, ys - Math.min(0.08, H * 0.15));
  ys = Math.max(ys, y4);
  const g = smooth(clamp((yT - ys - 0.05) / 0.45, 0, 1));
  const wt = wb * (0.9 - 0.30 * g);
  const sh = wb * 0.985;
  const pts = [
    [0, yB],
    [wb * 0.78, yB],
    [wb * 0.965, yB + Math.min(0.03, H * 0.1)],
    [wb, y3],
    [wb, y4],
    [sh, ys],
    [sh - (sh - wt) * 0.40, ys + (yT - ys) * 0.5],
    [wt, yT - (0.06 * g + 0.012)],
    [wt * 0.62, yT - 0.006],
    [0, yT],
  ];
  let p = pts;
  for (let it = 0; it < 3; it++) p = chaikin(p);
  const near = (q) => { let bi = 0, bd = 1e9; p.forEach((v, i) => { const d = Math.hypot(v[0] - q[0], v[1] - q[1]); if (d < bd) { bd = d; bi = i; } }); return bi; };
  const iA = near(pts[3]);
  const iB = Math.max(iA + 2, near(pts[5]));
  const a = resample(p.slice(0, iA + 1), SEG.A);
  const b = resample(p.slice(iA, iB + 1), SEG.B);
  const c = resample(p.slice(iB), SEG.C);
  return { pts: a.concat(b.slice(1), c.slice(1)), ys, yT, yB, wb };
}

// Buduje korpus. Zwraca geometrię + siatkę do łatek (patch) i raycastów.
export function buildBody() {
  const M = SEG.A + SEG.B + SEG.C - 2;
  const R = 2 * M - 2;
  // stacje
  const xs = [];
  const endN = 34;
  for (let k = 0; k < endN; k++) { const t = k / endN; xs.push(-DIM.L + 0.52 * (1 - Math.pow(1 - t, 2.2))); }
  for (let x = -1.84; x < 1.8; x += 0.02) xs.push(x);
  for (let k = 0; k <= endN; k++) { const t = k / endN; xs.push(DIM.L - 0.56 * Math.pow(1 - t, 2.2)); }
  xs.sort((a, b) => a - b);
  const S = xs.length;
  const pos = new Float32Array(S * R * 3);
  const info = [];
  for (let i = 0; i < S; i++) {
    const sec = sectionHalf(xs[i], M);
    info.push({ ys: sec.ys, yT: sec.yT, yB: sec.yB, wb: sec.wb });
    for (let j = 0; j < R; j++) {
      let pj, sgn;
      if (j < M) { pj = sec.pts[j]; sgn = 1; } else { pj = sec.pts[2 * M - 2 - j]; sgn = -1; }
      const o = (i * R + j) * 3;
      pos[o] = xs[i]; pos[o + 1] = pj[1]; pos[o + 2] = pj[0] * sgn;
    }
  }
  // orientacja: sprawdź normalną quadu na dachu
  const quad = (i, j) => {
    const a = i * R + j, b = i * R + ((j + 1) % R), c = (i + 1) * R + j, d = (i + 1) * R + ((j + 1) % R);
    return [a, b, c, d];
  };
  const vec = (k) => new THREE.Vector3(pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]);
  const probe = quad(Math.floor(S / 2), M - 4);
  const n0 = new THREE.Triangle(vec(probe[0]), vec(probe[2]), vec(probe[1])).getNormal(new THREE.Vector3());
  const flip = n0.y < 0;

  const idx = [];
  const archC = [DIM.xf, DIM.xr];
  for (let i = 0; i < S - 1; i++) {
    for (let j = 0; j < R; j++) {
      const [a, b, c, d] = quad(i, j);
      const cx = (pos[a * 3] + pos[d * 3]) / 2;
      const cy = (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1] + pos[d * 3 + 1]) / 4;
      const cz = (pos[a * 3 + 2] + pos[d * 3 + 2]) / 2;
      let skip = false;
      if (Math.abs(cz) > 0.45) {
        for (const xc of archC) {
          if (Math.hypot(cx - xc, cy - DIM.tireR) < DIM.archR) { skip = true; break; }
        }
      }
      if (skip) continue;
      if (!flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const norm = geo.getAttribute('normal').array;
  return { geo, grid: { S, R, M, xs, pos, norm, info, flip, quad, jWall: SEG.A - 1, jShoulder: SEG.A + SEG.B - 2 } };
}

// Łatka na powierzchni korpusu (np. progi, szyby, listwy) – zwraca BufferGeometry
export function makePatch(grid, { x0 = -9, x1 = 9, select, offset = () => 0, dy = () => 0, zmin = 0 }) {
  const { S, R, xs, pos, norm, info, flip, quad } = grid;
  const map = new Map();
  const P = [], N = [], I = [];
  const get = (k, i, j) => {
    if (map.has(k)) return map.get(k);
    const o = k * 3;
    const off = offset(i, j, pos[o], pos[o + 1], pos[o + 2]);
    const d = dy(i, j, pos[o], pos[o + 1], pos[o + 2]);
    P.push(pos[o] + norm[o] * off, pos[o + 1] + norm[o + 1] * off + d, pos[o + 2] + norm[o + 2] * off);
    N.push(norm[o], norm[o + 1], norm[o + 2]);
    const id = P.length / 3 - 1;
    map.set(k, id);
    return id;
  };
  for (let i = 0; i < S - 1; i++) {
    if (xs[i] < x0 || xs[i + 1] > x1) continue;
    for (let j = 0; j < R; j++) {
      const q = quad(i, j);
      const jm = (jj) => (jj < grid.M ? jj : 2 * grid.M - 2 - jj);
      const ij = [[i, jm(j)], [i, jm((j + 1) % R)], [i + 1, jm(j)], [i + 1, jm((j + 1) % R)]];
      let ok = true;
      for (let t = 0; t < 4; t++) {
        const o = q[t] * 3;
        if (Math.abs(pos[o + 2]) < zmin || !select(ij[t][0], ij[t][1], pos[o], pos[o + 1], pos[o + 2], info[ij[t][0]])) { ok = false; break; }
      }
      if (!ok) continue;
      // pomiń quady wycięte (nadkola) – sprawdź czy istnieją w korpusie: używamy tego samego kryterium
      const cx = (pos[q[0] * 3] + pos[q[3] * 3]) / 2;
      const cy = (pos[q[0] * 3 + 1] + pos[q[1] * 3 + 1] + pos[q[2] * 3 + 1] + pos[q[3] * 3 + 1]) / 4;
      const cz = (pos[q[0] * 3 + 2] + pos[q[3] * 3 + 2]) / 2;
      if (Math.abs(cz) > 0.45 && (Math.hypot(cx - DIM.xf, cy - DIM.tireR) < DIM.archR + 0.01 || Math.hypot(cx - DIM.xr, cy - DIM.tireR) < DIM.archR + 0.01)) continue;
      const v = [get(q[0], ij[0][0], ij[0][1]), get(q[1], ij[1][0], ij[1][1]), get(q[2], ij[2][0], ij[2][1]), get(q[3], ij[3][0], ij[3][1])];
      if (!flip) I.push(v[0], v[2], v[1], v[1], v[2], v[3]); else I.push(v[0], v[1], v[2], v[1], v[3], v[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setIndex(I);
  return g;
}

// UV triplanarne (do tekstury karbonu)
export function autoUV(geo, scale = 6) {
  geo.computeVertexNormals();
  const p = geo.getAttribute('position'), n = geo.getAttribute('normal');
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    let u, v;
    if (ay >= ax && ay >= az) { u = x; v = z; } else if (ax >= az) { u = z; v = y; } else { u = x; v = y; }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Raycast pomocniczy po powierzchni korpusu
export function makeSurface(bodyMesh) {
  const rc = new THREE.Raycaster();
  const o = new THREE.Vector3(), d = new THREE.Vector3();
  return function hit(ox, oy, oz, dx, dy, dz) {
    o.set(ox, oy, oz); d.set(dx, dy, dz).normalize();
    rc.set(o, d);
    const r = rc.intersectObject(bodyMesh, false);
    if (!r.length) return null;
    const n = r[0].face.normal.clone();
    return { p: r[0].point.clone(), n };
  };
}

// wstęga wzdłuż powierzchni między dwiema krzywymi promieni
export function surfaceRibbon(hit, fnA, fnB, n, offset, material) {
  const P = [], I = [];
  let prev = -1;
  for (let k = 0; k <= n; k++) {
    const u = k / n;
    const a = hit(...fnA(u)), b = hit(...fnB(u));
    if (!a || !b) { prev = -1; continue; }
    P.push(a.p.x + a.n.x * offset, a.p.y + a.n.y * offset, a.p.z + a.n.z * offset);
    P.push(b.p.x + b.n.x * offset, b.p.y + b.n.y * offset, b.p.z + b.n.z * offset);
    const id = P.length / 3 - 2;
    if (prev >= 0) I.push(prev, prev + 1, id, prev + 1, id + 1, id);
    prev = id;
  }
  if (!I.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setIndex(I);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  return m;
}

// rurka wzdłuż powierzchni
export function surfaceTube(hit, fn, n, radius, offset, material) {
  const pts = [];
  for (let k = 0; k <= n; k++) {
    const h = hit(...fn(k / n));
    if (h) pts.push(h.p.clone().addScaledVector(h.n, offset));
  }
  if (pts.length < 2) return null;
  const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const g = new THREE.TubeGeometry(curve, Math.max(8, pts.length * 2), radius, 6, false);
  return new THREE.Mesh(g, material);
}
