import * as THREE from 'three';

export const WHEEL_DESIGNS = [
  { id: 'warp',    label: 'Warp 20″ (seryjne Performance)' },
  { id: 'forged5', label: 'Kute 5-ramienne 20″ (zamiennik)' },
  { id: 'mesh',    label: 'Multi-spoke „Y” 20″ (zamiennik)' },
  { id: 'turbine', label: 'Turbina 20″ (zamiennik)' },
];

// kształt ramienia: wstęga wokół linii środkowej
function ribbon(centerFn, widthFn, steps = 14) {
  const L = [], Rr = [];
  for (let k = 0; k <= steps; k++) {
    const t = k / steps, t2 = Math.min(1, t + 0.001), t1 = Math.max(0, t - 0.001);
    const c = centerFn(t), a = centerFn(t1), b = centerFn(t2);
    let tx = b[0] - a[0], ty = b[1] - a[1];
    const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
    const w = widthFn(t) / 2;
    L.push([c[0] - ty * w, c[1] + tx * w]);
    Rr.push([c[0] + ty * w, c[1] - tx * w]);
  }
  const s = new THREE.Shape();
  s.moveTo(L[0][0], L[0][1]);
  for (let k = 1; k < L.length; k++) s.lineTo(L[k][0], L[k][1]);
  for (let k = Rr.length - 1; k >= 0; k--) s.lineTo(Rr[k][0], Rr[k][1]);
  s.closePath();
  return s;
}

function spokeSet(design) {
  const out = []; // {shape, rot}
  const R0 = 0.05, R1 = 0.248;
  const lin = (r0, r1, off0, off1) => (t) => [lerp(r0, r1, t), lerp(off0, off1, t)];
  const lerp = (a, b, t) => a + (b - a) * t;
  if (design === 'warp') {
    for (let k = 0; k < 5; k++) {
      const rot = (k * Math.PI * 2) / 5;
      for (const s of [-1, 1]) {
        out.push({ shape: ribbon((t) => [lerp(R0, R1, t), s * (0.010 + 0.030 * t * t)], (t) => 0.020 - 0.004 * t), rot });
      }
    }
    // aero pierścień przy obręczy
    const ring = new THREE.Shape(); ring.absarc(0, 0, 0.245, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, 0.222, 0, Math.PI * 2, true); ring.holes.push(hole);
    out.push({ shape: ring, rot: 0 });
  } else if (design === 'forged5') {
    for (let k = 0; k < 5; k++) {
      out.push({ shape: ribbon((t) => [lerp(R0, R1, t), 0.012 * Math.sin(t * Math.PI)], (t) => lerp(0.085, 0.060, t)), rot: (k * Math.PI * 2) / 5 });
    }
  } else if (design === 'mesh') {
    for (let k = 0; k < 10; k++) {
      const rot = (k * Math.PI * 2) / 10;
      out.push({ shape: ribbon(lin(R0, 0.15, 0, 0), () => 0.024), rot });
      for (const s of [-1, 1]) out.push({ shape: ribbon(lin(0.145, R1, 0, s * 0.056), (t) => lerp(0.020, 0.016, t)), rot });
    }
  } else { // turbine
    for (let k = 0; k < 14; k++) {
      out.push({ shape: ribbon((t) => [lerp(R0, R1, t), 0.075 * t * t], (t) => lerp(0.030, 0.014, t)), rot: (k * Math.PI * 2) / 14 });
    }
    const ring = new THREE.Shape(); ring.absarc(0, 0, 0.245, 0, Math.PI * 2, false);
    const hole = new THREE.Path(); hole.absarc(0, 0, 0.232, 0, Math.PI * 2, true); ring.holes.push(hole);
    out.push({ shape: ring, rot: 0 });
  }
  return out;
}

const tireProfile = [
  [0.250, -0.100], [0.262, -0.114], [0.285, -0.122], [0.318, -0.118], [0.336, -0.098], [0.341, -0.06], [0.3425, 0],
  [0.341, 0.06], [0.336, 0.098], [0.318, 0.118], [0.285, 0.122], [0.262, 0.114], [0.250, 0.100],
].map((p) => new THREE.Vector2(p[0], p[1]));

// Koło z osią wzdłuż Z, lico w +Z. flip – lustrzane ustawienie zacisku dla lewej strony.
export function buildWheel(design, mats, flip = false) {
  const g = new THREE.Group();
  const tire = new THREE.Mesh(new THREE.LatheGeometry(tireProfile, 72).rotateX(Math.PI / 2), mats.tire);
  g.add(tire);
  // wargi obręczy
  const lipPts = [[0.222, 0.070], [0.248, 0.098], [0.2565, 0.112], [0.250, 0.120], [0.236, 0.108]].map((p) => new THREE.Vector2(p[0], p[1]));
  g.add(new THREE.Mesh(new THREE.LatheGeometry(lipPts, 72).rotateX(Math.PI / 2), mats.wheel));
  // beczka
  g.add(new THREE.Mesh(new THREE.CylinderGeometry(0.238, 0.238, 0.19, 48, 1, true).rotateX(Math.PI / 2), mats.rimInner));
  // tarcza hamulcowa
  const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.175, 0.026, 48).rotateX(Math.PI / 2), mats.rotor);
  rotor.position.z = -0.01; g.add(rotor);
  // zacisk (czerwony)
  const cs = new THREE.Shape();
  const a0 = -0.42, a1 = 0.42, r0 = 0.118, r1 = 0.205;
  cs.moveTo(Math.cos(a0) * r0, Math.sin(a0) * r0);
  cs.lineTo(Math.cos(a0) * r1, Math.sin(a0) * r1);
  cs.absarc(0, 0, r1, a0, a1, false);
  cs.lineTo(Math.cos(a1) * r0, Math.sin(a1) * r0);
  cs.absarc(0, 0, r0, a1, a0, true);
  const caliper = new THREE.Mesh(new THREE.ExtrudeGeometry(cs, { depth: 0.062, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2 }), mats.caliper);
  caliper.position.z = -0.032;
  const cal = new THREE.Group(); cal.add(caliper);
  cal.rotation.z = flip ? Math.PI - 2.5 : 2.5; // tył-góra
  g.add(cal);
  // piasta
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.062, 0.05, 40).rotateX(Math.PI / 2), mats.wheel);
  hub.position.z = 0.06; g.add(hub);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.012, 32).rotateX(Math.PI / 2), mats.trim);
  cap.position.z = 0.088; g.add(cap);
  // ramiona
  const spokes = new THREE.Group();
  const opt = { depth: 0.032, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 1, curveSegments: 10 };
  for (const s of spokeSet(design)) {
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s.shape, opt), mats.wheel);
    m.rotation.z = s.rot; m.position.z = 0.052;
    spokes.add(m);
  }
  g.add(spokes);
  g.userData.spokes = spokes;
  return g;
}
