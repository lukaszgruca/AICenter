// Elementy body kitu dopasowywane automatycznie do realnej bryły nadwozia (GLB).
// Kształty są własne i uproszczone — „style" oznaczają wyłącznie inspirację.
import * as THREE from 'three';

export const STYLES = {
  maxton: 'Styl Maxton Design',
  up: 'Styl Unplugged Performance',
  adro: 'Styl ADRO',
};
export const KIT_FINISHES = {
  carbon: 'Karbon (look)',
  gloss: 'Czarny połysk',
  matt: 'Czarny mat',
  body: 'Kolor nadwozia',
};

// ---------- analiza bryły ----------
// pts: Float32Array [x,y,z,...] w układzie świata (m), przód auta = +X, góra = +Y.
export function analyzeBody(pts, wheels) {
  const n = pts.length / 3;
  let minX = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1]; if (x < minX) minX = x; if (x > maxX) maxX = x; if (y > maxY) maxY = y; }
  const NB = 41;
  // szerokość nadwozia w strefie drzwi (bez lusterek): |z| max dla y w 0.3–0.75 m
  let halfW = 0;
  for (let i = 0; i < n; i++) { const y = pts[i * 3 + 1]; if (y > 0.3 && y < 0.75) halfW = Math.max(halfW, Math.abs(pts[i * 3 + 2])); }

  // kontur dolnej krawędzi zderzaka (przód/tył)
  function lowContour(front) {
    const zone = 0.6;
    const inZone = (x) => (front ? x > maxX - zone : x < minX + zone);
    const binOf = (z) => Math.round(((z / halfW) * 0.5 + 0.5) * (NB - 1));
    const low = new Array(NB).fill(Infinity);
    let yLow = Infinity;
    for (let i = 0; i < n; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1]; if (!inZone(x)) continue;
      const b = binOf(pts[i * 3 + 2]); if (b < 0 || b >= NB) continue;
      if (y < low[b]) low[b] = y; if (y < yLow) yLow = y;
    }
    const bins = new Array(NB).fill(null);
    for (let i = 0; i < n; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1]; if (!inZone(x)) continue;
      const b = binOf(pts[i * 3 + 2]); if (b < 0 || b >= NB) continue;
      if (y > low[b] + 0.05) continue;
      if (bins[b] === null || (front ? x > bins[b] : x < bins[b])) bins[b] = x;
    }
    const pts2 = [];
    for (let b = 0; b < NB; b++) if (bins[b] !== null) pts2.push([((b / (NB - 1)) - 0.5) * 2 * halfW, bins[b]]);
    const cl = []; for (let b = 0; b < NB; b++) { const z = ((b / (NB - 1)) - 0.5) * 2 * halfW; if (Math.abs(z) < halfW * 0.45 && low[b] < Infinity) cl.push(low[b]); }
    cl.sort((a, b) => a - b);
    return { yLow, yCenter: cl.length ? cl[Math.floor(cl.length / 2)] : yLow, contour: smooth1(pts2) };
  }
  // tylna krawędź klapy bagażnika (miejsce na lotkę)
  function deckEdge() {
    // dla każdego pasa z: górna obwiednia y(x) tyłu auta; krawędź klapy = pierwsze (od tyłu) miejsce,
    // gdzie pionowa ściana zderzaka/klapy przechodzi w niemal poziomy pokład
    const binOf = (z) => Math.round(((z / halfW) * 0.5 + 0.5) * (NB - 1));
    const K = 70, step = 0.01;
    const E = Array.from({ length: NB }, () => new Array(K).fill(-Infinity));
    for (let i = 0; i < n; i++) {
      const x = pts[i * 3], y = pts[i * 3 + 1]; if (y < 0.7) continue;
      const k = Math.floor((x - minX) / step); if (k < 0 || k >= K) continue;
      const b = binOf(pts[i * 3 + 2]); if (b < 0 || b >= NB) continue;
      if (y > E[b][k]) E[b][k] = y;
    }
    const out = [];
    for (let b = 0; b < NB; b++) {
      const e = E[b];
      // wypełnij luki i wymuś monotoniczność (obwiednia „od tyłu")
      let run = -Infinity; const f = e.map((v) => (run = Math.max(run, v)));
      let hit = -1;
      for (let k = 0; k < K - 4; k++) { if (f[k] < 0.85) continue; if ((f[k + 4] - f[k]) / (4 * step) < 0.35) { hit = k; break; } }
      if (hit < 0) continue;
      out.push({ z: ((b / (NB - 1)) - 0.5) * 2 * halfW, x: minX + (hit + 0.5) * step, y: f[hit] });
    }
    const lim = out.filter((p) => Math.abs(p.z) < halfW * 0.66);
    const sm = (arr, key, w) => arr.map((p, i) => { let s = 0, c = 0; for (let k = -w; k <= w; k++) { const q = arr[i + k]; if (q) { s += q[key]; c++; } } return s / c; });
    const xs = sm(lim, 'x', 3), ys = sm(lim, 'y', 3);
    return lim.map((p, i) => ({ z: p.z, x: xs[i], y: ys[i] }));
  }
  // próg: najniższy punkt nadwozia między kołami i jego zasięg boczny
  const xf = Math.max(...wheels.map((w) => w.x)), xr = Math.min(...wheels.map((w) => w.x));
  const R = wheels[0].r;
  const sx0 = xr + R * 1.15, sx1 = xf - R * 1.15;
  let sillY = Infinity;
  for (let i = 0; i < n; i++) { const x = pts[i * 3]; if (x > sx0 && x < sx1 && Math.abs(pts[i * 3 + 2]) > halfW - 0.25) sillY = Math.min(sillY, pts[i * 3 + 1]); }
  let sillW = 0;
  for (let i = 0; i < n; i++) { const x = pts[i * 3], y = pts[i * 3 + 1]; if (x > sx0 && x < sx1 && y < sillY + 0.08) sillW = Math.max(sillW, Math.abs(pts[i * 3 + 2])); }
  return { minX, maxX, maxY, halfW, front: lowContour(true), rear: lowContour(false), deck: deckEdge(), sill: { x0: sx0, x1: sx1, y: sillY, w: sillW }, R, xf, xr };
}
function smooth1(p) {
  return p.map((q, i) => {
    let s = 0, c = 0;
    for (let k = -2; k <= 2; k++) { const r = p[i + k]; if (r) { s += r[1]; c++; } }
    return [q[0], s / c];
  });
}

// ---------- geometria pomocnicza ----------
// płyta w płaszczyźnie XZ: krawędź zewnętrzna = kontur przesunięty o `out`, wewnętrzna o `-depth`
function contourPlate(contour, sign, out, depth, thick, zScale = 1) {
  const shape = new THREE.Shape();
  const c = contour.filter((p) => Math.abs(p[0]) <= contour[contour.length - 1][0] * zScale + 1e-6 || zScale >= 1);
  const pts = c.map(([z, x]) => [z * zScale, x]);
  pts.forEach(([z, x], i) => { const X = x + sign * out; i ? shape.lineTo(z, X) : shape.moveTo(z, X); });
  for (let i = pts.length - 1; i >= 0; i--) { const [z, x] = pts[i]; const edge = Math.min(1, (pts.length / 2 - Math.abs(i - pts.length / 2)) / 3); shape.lineTo(z, x - sign * depth * (0.35 + 0.65 * edge)); }
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick, bevelEnabled: true, bevelThickness: thick * 0.3, bevelSize: Math.min(0.006, thick * 0.4), bevelSegments: 2, curveSegments: 4 });
  // shape (u=z, v=x), wyciągnięcie wzdłuż +w → obracamy do: x=v, y=w, z=u
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) { const u = pos.getX(i), v = pos.getY(i), w = pos.getZ(i); pos.setXYZ(i, v, w, u); }
  g.computeVertexNormals();
  boxUV(g, 14);
  return g;
}
export function boxUV(g, scale) {
  const pos = g.attributes.position, nor = g.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    let u, v;
    if (ay >= ax && ay >= az) { u = pos.getX(i); v = pos.getZ(i); } else if (ax >= az) { u = pos.getZ(i); v = pos.getY(i); } else { u = pos.getX(i); v = pos.getY(i); }
    uv[i * 2] = u * scale; uv[i * 2 + 1] = v * scale;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}
function box(w, h, d, mat, x, y, z) {
  const m = new THREE.Mesh(boxUV(new THREE.BoxGeometry(w, h, d), 14), mat); m.position.set(x, y, z); return m;
}
function shadowAll(g) { g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } }); return g; }

// ---------- części ----------
export function buildSplitter(style, mat, A) {
  const g = new THREE.Group();
  const { yLow, contour } = A.front;
  const cfg = { maxton: { out: 0.035, depth: 0.16, t: 0.012 }, up: { out: 0.045, depth: 0.2, t: 0.010 }, adro: { out: 0.055, depth: 0.18, t: 0.016 } }[style] || {};
  const plate = new THREE.Mesh(contourPlate(contour, 1, cfg.out, cfg.depth, cfg.t), mat);
  plate.position.y = yLow - cfg.t - 0.004;
  g.add(plate);
  const zEdge = contour[contour.length - 1][0];
  const xAt = (z) => { let best = contour[0]; for (const p of contour) if (Math.abs(p[0] - z) < Math.abs(best[0] - z)) best = p; return best[1]; };
  if (style === 'maxton' || style === 'adro') {
    // pionowe „winglety" na końcach
    for (const s of [-1, 1]) {
      const z = s * zEdge * 0.9;
      const w = box(0.13, 0.05, 0.008, mat, xAt(z) - 0.03, yLow + 0.012, z);
      w.rotation.y = s * 0.55; g.add(w);
    }
  }
  if (style === 'up') {
    // canardy na narożnikach zderzaka
    for (const s of [-1, 1]) for (const [dz, dy] of [[0.82, 0.13], [0.88, 0.21]]) {
      const z = s * zEdge * dz;
      const c = box(0.17, 0.008, 0.07, mat, xAt(z) - 0.05, yLow + dy, z + s * 0.02);
      c.rotation.set(s * -0.12, s * 0.62, 0.12); g.add(c);
    }
  }
  if (style === 'adro') {
    // lekko podwinięta krawędź spływu
    const lip = new THREE.Mesh(contourPlate(contour.filter((p) => Math.abs(p[0]) < zEdge * 0.85), 1, cfg.out + 0.002, 0.03, 0.022), mat);
    lip.position.y = yLow - cfg.t - 0.02; g.add(lip);
  }
  return shadowAll(g);
}

export function buildSkirts(style, mat, A) {
  const g = new THREE.Group();
  const { x0, x1, y, w } = A.sill;
  const L = (x1 - x0) * 0.98, cx = (x0 + x1) / 2;
  const cfg = { maxton: { out: 0.03, h: 0.012 }, up: { out: 0.04, h: 0.01 }, adro: { out: 0.035, h: 0.026 } }[style] || {};
  for (const s of [-1, 1]) {
    const blade = box(L, cfg.h, 0.11, mat, cx, y - cfg.h / 2 - 0.004, s * (w - 0.055 + cfg.out));
    g.add(blade);
    if (style === 'maxton') { // pionowa płetwa z przodu progu
      const f = box(0.08, 0.04, 0.006, mat, x1 - 0.06, y - 0.004 + 0.016, s * (w + cfg.out - 0.004)); g.add(f);
    }
    if (style === 'up') { // dwie małe płetwy na końcach
      for (const fx of [x0 + 0.08, x1 - 0.08]) { const f = box(0.1, 0.035, 0.006, mat, fx, y + 0.012, s * (w + cfg.out - 0.003)); g.add(f); }
    }
  }
  return shadowAll(g);
}

export function buildDiffuser(style, mat, A) {
  const g = new THREE.Group();
  const { yCenter, contour } = A.rear;
  const zEdge = contour[contour.length - 1][0];
  const inner = contour.filter((p) => Math.abs(p[0]) < zEdge * 0.72);
  const cfg = { maxton: { fins: 4, fh: 0.07, out: 0.025 }, up: { fins: 6, fh: 0.09, out: 0.035 }, adro: { fins: 2, fh: 0.06, out: 0.04 } }[style] || {};
  const y0 = yCenter - 0.006;
  const plate = new THREE.Mesh(contourPlate(inner, -1, cfg.out, 0.34, 0.008), mat);
  plate.position.y = y0 - 0.008;
  plate.rotation.z = 0; g.add(plate);
  const xEdge = Math.min(...inner.map((p) => p[1]));
  const zMax = inner[inner.length - 1][0];
  for (let i = 0; i < cfg.fins; i++) {
    const z = -zMax * 0.75 + (i * 1.5 * zMax) / (cfg.fins - 1);
    // płetwa: trójkąt rosnący ku tyłowi, od płyty w górę (w zagłębienie zderzaka)
    const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(-0.3, 0); sh.lineTo(-0.3, cfg.fh); sh.lineTo(-0.24, cfg.fh); sh.lineTo(0, 0.01);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.007, bevelEnabled: false }); geo.translate(0, 0, -0.0035); boxUV(geo, 14);
    const fin = new THREE.Mesh(geo, mat);
    const lx = inner.reduce((b, r) => (Math.abs(r[0] - z) < Math.abs(b[0] - z) ? r : b))[1];
    fin.position.set(lx - cfg.out + 0.3, y0 - 0.01, z); g.add(fin);
  }
  return shadowAll(g);
}

export function buildSpoiler(type, mat, A) {
  const g = new THREE.Group();
  const d = A.deck;
  if (d.length < 4) return g;
  if (type === 'stock' || type === 'ducktail') {
    const h = type === 'stock' ? 0.024 : 0.06, depth = type === 'stock' ? 0.08 : 0.18;
    // profil (x do przodu, y w górę) — zamknięty klin, „loft" wzdłuż krawędzi klapy
    const prof = [[depth, -0.004], [depth * 0.5, h * 0.25], [0.006, h * 0.8], [-0.012, h], [-0.022, h * 0.9], [-0.016, -0.004]];
    const P = prof.length, N = d.length;
    const pos = [], index = [];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), k = Math.min(1, Math.sin(Math.PI * t) * 2.2) * 0.9 + 0.1;
      for (const [px, py] of prof) pos.push(d[i].x + 0.012 + px, d[i].y - 0.003 + py * k, d[i].z);
    }
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < P; j++) {
      const a0 = i * P + j, a1 = i * P + ((j + 1) % P), b0 = a0 + P, b1 = a1 + P;
      index.push(a0, b0, a1, a1, b0, b1);
    }
    // zaślepki końców
    for (const i of [0, N - 1]) for (let j = 1; j < P - 1; j++) index.push(i * P, i * P + j, i * P + j + 1);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(index);
    geo.computeVertexNormals(); boxUV(geo, 14);
    const m = new THREE.Mesh(geo, mat); g.add(m);
  } else {
    // skrzydło GT na dwóch słupkach
    const edge = d.reduce((s, p) => s + p.x, 0) / d.length, top = Math.max(...d.map((p) => p.y));
    const span = A.halfW * 1.55;
    const shape = new THREE.Shape();
    shape.moveTo(0, 0); shape.bezierCurveTo(0.06, 0.035, 0.18, 0.03, 0.27, 0.0); shape.bezierCurveTo(0.18, 0.012, 0.06, 0.008, 0, 0);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: span, bevelEnabled: false, curveSegments: 10 });
    geo.translate(-0.27, 0, -span / 2); boxUV(geo, 14);
    const wing = new THREE.Mesh(geo, mat); wing.position.set(edge + 0.06, top + 0.2, 0); wing.rotation.z = 0.1; g.add(wing);
    for (const s of [-1, 1]) {
      const ep = box(0.26, 0.09, 0.006, mat, edge - 0.09, top + 0.19, s * (span / 2 + 0.003)); g.add(ep);
      const st = box(0.06, 0.2, 0.012, mat, edge + 0.0, top + 0.1, s * span * 0.3); st.rotation.z = -0.25; g.add(st);
    }
  }
  return shadowAll(g);
}
