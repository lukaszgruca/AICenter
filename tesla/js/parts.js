import * as THREE from 'three';
import { DIM, botF, topF, planTaper, makePatch, autoUV, surfaceRibbon, surfaceTube } from './car.js';

const smooth = (t) => { t = Math.min(1, Math.max(0, t)); return t * t * (3 - 2 * t); };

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

function mesh(geo, mat, uvScale) {
  if (uvScale) autoUV(geo, uvScale);
  const m = new THREE.Mesh(geo, mat);
  return m;
}

// ---------- elementy stałe nadwozia (szyby, światła, linie, lusterka, nadkola) ----------
export function buildBodyDetails(ctx) {
  const { grid, hit, mats } = ctx;
  const g = new THREE.Group();

  // szyby / dach szklany
  const glassGeo = makePatch(grid, {
    x0: -1.9, x1: 1.45,
    select: (i, j) => j >= grid.jShoulder,
    offset: () => 0.004,
  });
  g.add(new THREE.Mesh(glassGeo, mats.glass));
  // słupek B
  const bGeo = makePatch(grid, { x0: -0.14, x1: 0.0, select: (i, j) => j >= grid.jShoulder - 2, offset: () => 0.0065 });
  g.add(new THREE.Mesh(bGeo, mats.trim));

  // dolna czarna listwa przedniego zderzaka (lip seryjny Performance)
  const chin = makePatch(grid, { x0: 1.9, select: (i, j) => j <= grid.jWall, offset: () => 0.004 });
  g.add(new THREE.Mesh(chin, mats.plastic));
  // dolna część tylnego zderzaka (czarny dyfuzor seryjny)
  const rchin = makePatch(grid, { x1: -2.06, select: (i, j) => j <= grid.jWall, offset: () => 0.004 });
  g.add(new THREE.Mesh(rchin, mats.plastic));

  // linie podziału drzwi, klapy
  const lineMat = mats.trim;
  const side = [1, -1];
  for (const s of side) {
    const doorX = [0.98, -0.06, -1.02];
    for (const x of doorX) {
      const t = surfaceTube(hit, (u) => [x, 0.30 + u * 0.62, s * 2, 0, 0, -s], 14, 0.0028, 0.0005, lineMat);
      if (t) g.add(t);
    }
    // linia poziomą (próg okna) – czarna listwa
    const bl = surfaceTube(hit, (u) => [0.98 - u * 2.0, DIM.belt - 0.005, s * 2, 0, 0, -s], 30, 0.006, 0.001, mats.trim);
    if (bl) g.add(bl);
    // klamki
    for (const x of [0.5, -0.62]) {
      const h = surfaceTube(hit, (u) => [x - 0.07 + u * 0.14, 0.885, s * 2, 0, 0, -s], 6, 0.007, 0.001, mats.trim);
      if (h) g.add(h);
    }
  }
  // maska i bagażnik – cięcia
  const hood = surfaceTube(hit, (u) => [1.62, 3, -0.82 + u * 1.64, 0, -1, 0], 20, 0.0026, 0.0005, lineMat);
  if (hood) g.add(hood);
  const trunk = surfaceTube(hit, (u) => [-1.72, 3, -0.78 + u * 1.56, 0, -1, 0], 20, 0.0026, 0.0005, lineMat);
  if (trunk) g.add(trunk);

  // przednie światła – wąskie (Highland)
  for (const s of side) {
    const up = (u) => [3, 0.775 + 0.02 * u, s * (0.40 + 0.46 * u), -1, 0, 0];
    const lo = (u) => [3, 0.738 - 0.012 * u, s * (0.40 + 0.46 * u), -1, 0, 0];
    const lens = surfaceRibbon(hit, up, lo, 48, 0.0035, mats.lens);
    if (lens) g.add(lens);
    const drl = surfaceTube(hit, (u) => [3, 0.760 + 0.014 * u, s * (0.42 + 0.44 * u), -1, 0, 0], 24, 0.0042, 0.006, mats.drl);
    if (drl) g.add(drl);
    const low = surfaceTube(hit, (u) => [3, 0.742 - 0.011 * u, s * (0.50 + 0.28 * u), -1, 0, 0], 18, 0.0032, 0.006, mats.drl);
    if (low) g.add(low);
  }
  // dolny wlot (cienka szczelina)
  const slot = surfaceRibbon(hit, (u) => [3, 0.335, -0.55 + 1.1 * u, -1, 0, 0], (u) => [3, 0.305, -0.55 + 1.1 * u, -1, 0, 0], 20, 0.003, mats.trim);
  if (slot) g.add(slot);

  // tylne światła – pasek z „C"
  const barUp = (u) => [-3, 0.985, -0.9 + 1.8 * u, 1, 0, 0];
  const barLo = (u) => [-3, 0.925, -0.9 + 1.8 * u, 1, 0, 0];
  const bar = surfaceRibbon(hit, barUp, barLo, 40, 0.003, mats.tailLens);
  if (bar) g.add(bar);
  const led = surfaceTube(hit, (u) => [-3, 0.955, -0.92 + 1.84 * u, 1, 0, 0], 40, 0.0048, 0.006, mats.tail);
  if (led) g.add(led);
  for (const s of side) {
    // C: zawinięcie w dół i do środka
    const cpts = [[0.74, 0.988], [0.86, 0.982], [0.905, 0.945], [0.90, 0.905], [0.84, 0.872], [0.70, 0.866], [0.56, 0.872]];
    const cv = new THREE.CatmullRomCurve3(cpts.map((p) => new THREE.Vector3(p[0], p[1], 0)));
    const tubePts = [];
    for (let k = 0; k <= 24; k++) {
      const p = cv.getPoint(k / 24);
      const h = hit(-3, p.y, s * p.x, 1, 0, 0);
      if (h && h.n.x < -0.25) tubePts.push(h.p.clone().addScaledVector(h.n, 0.006));
    }
    if (tubePts.length > 3) {
      const tg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(tubePts, false, 'centripetal'), 40, 0.0046, 6, false);
      g.add(new THREE.Mesh(tg, mats.tail));
    }
  }

  // nadkola – czarne listwy
  for (const xc of [DIM.xf, DIM.xr]) {
    for (const s of side) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(DIM.archR + 0.012, 0.016, 8, 48, Math.PI * 1.02), mats.plastic);
      ring.rotation.z = -0.01;
      ring.position.set(xc, DIM.tireR, s * DIM.W * planTaper(xc) * 0.998);
      g.add(ring);
      // studnia koła
      const well = new THREE.Mesh(new THREE.CylinderGeometry(DIM.archR - 0.004, DIM.archR - 0.004, DIM.W * 0.98 - 0.55, 40, 1, true, 1.14, 4.0), mats.well);
      well.rotation.x = Math.PI / 2;
      well.position.set(xc, DIM.tireR, s * (0.55 + (DIM.W * 0.98 - 0.55) / 2));
      g.add(well);
      const cap = new THREE.Mesh(new THREE.CircleGeometry(DIM.archR, 40, -0.43, Math.PI + 0.86), mats.well);
      cap.position.set(xc, DIM.tireR, s * 0.55);
      g.add(cap);
    }
  }
  return g;
}

// ---------- lusterka ----------
export function buildMirrors(mats, matFor) {
  const g = new THREE.Group();
  for (const s of [1, -1]) {
    const grp = new THREE.Group();
    const housing = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), matFor);
    housing.scale.set(0.115, 0.048, 0.070);
    housing.rotation.y = s * 0.12;
    const glass = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 14, 0, Math.PI), mats.mirrorGlass);
    glass.scale.set(0.095, 0.040, 0.05);
    glass.rotation.y = Math.PI / 2 * -1 * s * 0 - Math.PI / 2;
    const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.02, 0.1, 10).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), mats.trim);
    stalk.position.set(0, -0.012, -s * 0.07);
    grp.add(housing, stalk);
    grp.position.set(0.92, 1.0, s * 0.99);
    g.add(grp);
  }
  g.userData.housings = g.children.map((c) => c.children[0]);
  return g;
}

// ---------- spoiler ----------
function airfoil(chord, thick, camber) {
  const pts = [];
  const N = 18;
  for (let k = 0; k <= N; k++) {
    const x = 0.5 - 0.5 * Math.cos((Math.PI * k) / N); // 0..1
    const yt = (thick / 0.2) * (0.2969 * Math.sqrt(x) - 0.126 * x - 0.3516 * x * x + 0.2843 * x ** 3 - 0.1015 * x ** 4) * chord;
    const yc = camber * chord * 4 * x * (1 - x);
    pts.push([x, yt, yc]);
  }
  const s = new THREE.Shape();
  // krawędź natarcia w +X (przód), spływu w -X
  s.moveTo(chord / 2 - pts[0][0] * chord, pts[0][2]);
  for (let k = 1; k <= N; k++) s.lineTo(chord / 2 - pts[k][0] * chord, pts[k][2] + pts[k][1]);
  for (let k = N - 1; k >= 0; k--) s.lineTo(chord / 2 - pts[k][0] * chord, pts[k][2] - pts[k][1] * 0.6);
  return s;
}

export function buildSpoiler(type, mat, ctx) {
  const g = new THREE.Group();
  const deck = ctx.hit(-2.17, 3, 0, 0, -1, 0);
  const y0 = deck ? deck.p.y : 1.03;
  const bev = { bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 1, curveSegments: 6 };
  const extrude = (shape, depth) => new THREE.ExtrudeGeometry(shape, { depth, ...bev });
  const poly = (pts) => { const s = new THREE.Shape(); s.moveTo(pts[0][0], pts[0][1]); pts.slice(1).forEach((p) => s.lineTo(p[0], p[1])); s.closePath(); return s; };
  if (type === 'stock') {
    const w = 1.36;
    const geo = extrude(poly([[0.07, -0.012], [0.07, 0.004], [0.0, 0.013], [-0.07, 0.031], [-0.088, 0.034], [-0.09, 0.018], [-0.075, -0.012]]), w);
    const m = mesh(geo, mat, 4); m.position.set(-2.2, y0 - 0.002, -w / 2); g.add(m);
  } else if (type === 'ducktail') {
    const w = 1.42;
    const geo = extrude(poly([[0.09, -0.012], [0.09, 0.008], [0.02, 0.026], [-0.06, 0.058], [-0.105, 0.082], [-0.12, 0.078], [-0.108, 0.03], [-0.095, -0.012]]), w);
    const m = mesh(geo, mat, 4); m.position.set(-2.19, y0 - 0.002, -w / 2); g.add(m);
  } else { // skrzydło GT
    const span = 1.55, chord = 0.27, h = 0.17;
    const wing = mesh(extrude(airfoil(chord, 0.075, 0.03), span), mat, 4);
    const wg = new THREE.Group(); wg.add(wing); wing.position.z = -span / 2;
    wg.rotation.z = -0.14; wg.position.set(-2.14, y0 + h, 0); g.add(wg);
    // wsporniki
    for (const s of [-1, 1]) {
      const st = mesh(extrude(poly([[0.03, 0], [-0.03, 0], [-0.016, h], [0.022, h]]), 0.018), mat, 4);
      st.position.set(-2.12, y0 - 0.004, s * 0.46 - 0.009); g.add(st);
      const ep = mesh(extrude(poly([[0.16, -0.045], [-0.16, -0.055], [-0.17, 0.07], [0.12, 0.05]]), 0.008), mat, 4);
      ep.position.set(-2.14, y0 + h - 0.0, s * span / 2 - 0.004); ep.rotation.z = -0.14; g.add(ep);
    }
  }
  return g;
}

// ---------- przedni splitter ----------
function planOutline(e, xs = 1.8, sideScale = 0.975, K = 26) {
  const xe = DIM.L + e;
  const pts = [];
  for (let k = 0; k <= K; k++) {
    const x = xs + (xe - xs) * (k / K);
    const t = Math.min(1, Math.max(0, (x - 1.7) / (xe - 1.7)));
    const z = DIM.W * sideScale * Math.pow(Math.max(0, 1 - Math.pow(t, 2.5)), 0.52);
    pts.push([x, z]);
  }
  return pts;
}

export function buildSplitter(style, mat, ctx) {
  const g = new THREE.Group();
  const P = { maxton: { e: 0.07, th: 0.014, lip: 0.03 }, up: { e: 0.105, th: 0.016, lip: 0.0 }, adro: { e: 0.055, th: 0.02, lip: 0.012 } }[style];
  const out = planOutline(P.e);
  const sh = new THREE.Shape();
  sh.moveTo(out[0][0], -out[0][1]);
  out.forEach((p) => sh.lineTo(p[0], -p[1]));
  for (let k = out.length - 1; k >= 0; k--) sh.lineTo(out[k][0], out[k][1]);
  sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: P.th, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 1, curveSegments: 6 });
  const plate = mesh(geo, mat, 4);
  plate.rotation.x = -Math.PI / 2;
  plate.position.y = 0.172;
  g.add(plate);
  if (P.lip > 0) {
    // wargowa listwa na krawędzi
    const inner = planOutline(P.e - 0.014, 1.8, 0.975 - 0.012);
    const ring = new THREE.Shape();
    ring.moveTo(out[0][0], -out[0][1]);
    out.forEach((p) => ring.lineTo(p[0], -p[1]));
    for (let k = out.length - 1; k >= 0; k--) ring.lineTo(out[k][0], out[k][1]);
    ring.closePath();
    const hole = new THREE.Path();
    hole.moveTo(inner[0][0], inner[0][1]);
    inner.forEach((p) => hole.lineTo(p[0], p[1]));
    for (let k = inner.length - 1; k >= 0; k--) hole.lineTo(inner[k][0], -inner[k][1]);
    ring.holes.push(hole);
    const rg = new THREE.ExtrudeGeometry(ring, { depth: P.lip, bevelEnabled: false });
    const rm = mesh(rg, mat, 4); rm.rotation.x = -Math.PI / 2; rm.position.y = 0.172 + P.th; g.add(rm);
  }
  if (style === 'up') {
    // canardy + deflektory
    for (const s of [-1, 1]) {
      for (let k = 0; k < 2; k++) {
        const c = new THREE.Shape();
        c.moveTo(0, 0); c.lineTo(0.17 - k * 0.03, 0.0); c.lineTo(0.14 - k * 0.03, 0.05); c.lineTo(0.02, 0.05); c.closePath();
        const cm = mesh(new THREE.ExtrudeGeometry(c, { depth: 0.008, bevelEnabled: false }), mat, 4);
        // płaska płetwa pochylona na zewnątrz
        cm.rotation.set(Math.PI / 2 * 0 , 0, 0);
        const holder = new THREE.Group(); holder.add(cm);
        holder.position.set(2.16 + k * 0.05, 0.255 + k * 0.02, s * (0.72 - k * 0.07));
        holder.rotation.set(s * 0.45, s * 0.1, 0);
        cm.rotation.y = 0;
        cm.position.set(-0.17, 0, 0);
        g.add(holder);
      }
      // deflektory (pionowe płetwy przy kołach)
      const d = new THREE.Shape(); d.moveTo(0, 0); d.lineTo(0.24, 0); d.lineTo(0.2, 0.08); d.lineTo(0.0, 0.1); d.closePath();
      const dm = mesh(new THREE.ExtrudeGeometry(d, { depth: 0.007, bevelEnabled: false }), mat, 4);
      dm.position.set(1.95, 0.178, s * 0.86); dm.rotation.set(0, 0, 0);
      g.add(dm);
    }
  }
  if (style === 'maxton') {
    // charakterystyczne boczne „uszy" splittera
    for (const s of [-1, 1]) {
      const e = new THREE.Shape(); e.moveTo(0, 0); e.lineTo(0.2, 0); e.lineTo(0.16, 0.045); e.lineTo(0.0, 0.04); e.closePath();
      const em = mesh(new THREE.ExtrudeGeometry(e, { depth: 0.007, bevelEnabled: false }), mat, 4);
      em.rotation.set(Math.PI / 2 * 0, 0, 0);
      em.position.set(2.0, 0.19, s * 0.80);
      g.add(em);
    }
  }
  return g;
}

// ---------- progi ----------
export function buildSkirts(style, mat, ctx) {
  const P = { maxton: { off: 0.014, hgt: 0.14, drop: 0.016, ledge: 0.034 }, up: { off: 0.028, hgt: 0.20, drop: 0.036, ledge: 0.0 }, adro: { off: 0.02, hgt: 0.16, drop: 0.026, ledge: 0.016 } }[style];
  const g = new THREE.Group();
  const x0 = -0.98, x1 = 0.98;
  const wx = (x) => Math.pow(Math.max(0, Math.sin(Math.PI * (x - x0) / (x1 - x0))), 0.35);
  const geo = makePatch(ctx.grid, {
    x0, x1, zmin: 0.52,
    select: (i, j, x, y, z, inf) => y < inf.yB + P.hgt,
    offset: (i, j, x, y, z) => {
      const inf = ctx.grid.info[i];
      const wy = smooth((inf.yB + P.hgt - y) / 0.05);
      const wl = smooth((inf.yB + 0.075 - y) / 0.04);
      return wx(x) * (P.off * wy + P.ledge * wl);
    },
    dy: (i, j, x, y, z) => -P.drop * wx(x) * smooth((ctx.grid.info[i].yB + 0.06 - y) / 0.05),
  });
  g.add(mesh(geo, mat, 4));
  return g;
}

// ---------- dyfuzor tylny ----------
export function buildDiffuser(style, mat, ctx) {
  const P = { maxton: { fins: 5, fh: 0.065, th: 0.012 }, up: { fins: 3, fh: 0.085, th: 0.016 }, adro: { fins: 4, fh: 0.06, th: 0.014 } }[style];
  const g = new THREE.Group();
  const ang = Math.atan2(0.17, 0.46);
  const piv = new THREE.Group();
  piv.position.set(-1.92, 0.165, 0);
  piv.rotation.z = -ang;
  const len = 0.5;
  const sh = new THREE.Shape();
  const pts = [];
  for (let k = 0; k <= 20; k++) {
    const lx = -len * (k / 20);
    const wx = -1.92 + lx * Math.cos(ang);
    pts.push([lx, DIM.W * 0.93 * planTaper(wx) * 0.9]);
  }
  sh.moveTo(pts[0][0], -pts[0][1]);
  pts.forEach((p) => sh.lineTo(p[0], -p[1]));
  for (let k = pts.length - 1; k >= 0; k--) sh.lineTo(pts[k][0], pts[k][1]);
  sh.closePath();
  const tray = mesh(new THREE.ExtrudeGeometry(sh, { depth: P.th, bevelEnabled: false }), mat, 4);
  tray.rotation.x = -Math.PI / 2; tray.position.y = -P.th; // pod płaszczyzną
  piv.add(tray);
  // płetwy
  const span = 0.34;
  for (let k = 0; k < P.fins; k++) {
    const z = P.fins === 1 ? 0 : -span + (2 * span * k) / (P.fins - 1);
    const f = new THREE.Shape();
    f.moveTo(-0.02, -P.th); f.lineTo(-len * 0.84, -P.th); f.lineTo(-len * 0.84, -P.th - P.fh); f.lineTo(-len * 0.4, -P.th - P.fh * 0.4); f.closePath();
    const fm = mesh(new THREE.ExtrudeGeometry(f, { depth: 0.012, bevelEnabled: false }), mat, 4);
    fm.position.z = z - 0.006;
    piv.add(fm);
  }
  g.add(piv);
  return g;
}
