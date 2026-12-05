import * as THREE from 'three';

export const FINISHES = {
  gloss:    { label: 'Połysk',  metalness: 0.15, roughness: 0.14, clearcoat: 1.0, clearcoatRoughness: 0.03, env: 1.0 },
  matt:     { label: 'Mat',     metalness: 0.0,  roughness: 0.88, clearcoat: 0.0, clearcoatRoughness: 0.5,  env: 0.55 },
  satin:    { label: 'Satyna',  metalness: 0.25, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, env: 0.8 },
  metallic: { label: 'Metalik', metalness: 0.85, roughness: 0.30, clearcoat: 1.0, clearcoatRoughness: 0.04, env: 1.1 },
  chrome:   { label: 'Chrom',   metalness: 1.0,  roughness: 0.04, clearcoat: 0.0, clearcoatRoughness: 0.0,  env: 1.5 },
};

export const COLORS = [
  { id: 'white', label: 'Biały',        hex: '#eeeeec' },
  { id: 'black', label: 'Czarny',       hex: '#0c0c0e' },
  { id: 'nardo', label: 'Szary Nardo',  hex: '#74777b' },
  { id: 'blue',  label: 'Niebieski',    hex: '#1d46b3' },
  { id: 'red',   label: 'Czerwony',     hex: '#b0121b' },
  { id: 'green', label: 'Zielony',      hex: '#245238' },
];

export const WHEEL_COLORS = [
  { id: 'graphite', label: 'Grafit',          hex: '#34373c', rough: 0.3, metal: 0.9 },
  { id: 'silver',   label: 'Srebrny',         hex: '#c9ccd1', rough: 0.25, metal: 1.0 },
  { id: 'black',    label: 'Czarny połysk',   hex: '#0b0b0d', rough: 0.2, metal: 0.4 },
  { id: 'matt',     label: 'Czarny mat',      hex: '#141416', rough: 0.8, metal: 0.2 },
  { id: 'bronze',   label: 'Brąz',            hex: '#8b6b3d', rough: 0.3, metal: 0.9 },
  { id: 'white',    label: 'Biały',           hex: '#e9e9e7', rough: 0.25, metal: 0.4 },
  { id: 'body',     label: 'Kolor nadwozia',  hex: null, rough: 0.2, metal: 0.4 },
];

export function carbonTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0a0a0c';
  g.fillRect(0, 0, 256, 256);
  const cell = 16; // 2x2 twill: komórka włókna
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 16; i++) {
      const x = i * cell, y = j * cell;
      const horiz = ((i >> 1) + (j >> 1)) % 2 === 0;
      // włókna w obrębie komórki
      const lg = horiz ? g.createLinearGradient(x, y, x, y + cell) : g.createLinearGradient(x, y, x + cell, y);
      lg.addColorStop(0, '#050506');
      lg.addColorStop(0.45, horiz ? '#3a3c42' : '#2a2c31');
      lg.addColorStop(0.55, horiz ? '#3a3c42' : '#2a2c31');
      lg.addColorStop(1, '#050506');
      g.fillStyle = lg;
      g.fillRect(x, y, cell, cell);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1, 1);
  return t;
}

export function createMaterials() {
  const carbonMap = carbonTexture();
  const m = {};
  m.paint = new THREE.MeshPhysicalMaterial({ color: '#eeeeec', metalness: 0.15, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.FrontSide });
  m.carbon = new THREE.MeshPhysicalMaterial({ color: '#ffffff', map: carbonMap, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.05, side: THREE.DoubleSide });
  m.gloss = new THREE.MeshPhysicalMaterial({ color: '#08080a', metalness: 0.2, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide });
  m.matt = new THREE.MeshPhysicalMaterial({ color: '#161618', metalness: 0.0, roughness: 0.85, side: THREE.DoubleSide });
  m.bodyKit = m.paint.clone(); m.bodyKit.side = THREE.DoubleSide; // wersja dwustronna dla elementów kitu
  m.plastic = new THREE.MeshStandardMaterial({ color: '#0c0c0e', roughness: 0.55, metalness: 0.0, side: THREE.DoubleSide });
  m.trim = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.35, metalness: 0.3, side: THREE.DoubleSide });
  m.glass = new THREE.MeshPhysicalMaterial({ color: '#0b1016', metalness: 0.55, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.4, side: THREE.DoubleSide });
  m.lens = new THREE.MeshPhysicalMaterial({ color: '#0d1117', metalness: 0.4, roughness: 0.08, clearcoat: 1, side: THREE.DoubleSide });
  m.drl = new THREE.MeshStandardMaterial({ color: '#dfeaff', emissive: '#bcd6ff', emissiveIntensity: 2.2, roughness: 0.3 });
  m.tail = new THREE.MeshStandardMaterial({ color: '#b00000', emissive: '#ff0000', emissiveIntensity: 1.5, roughness: 0.35 });
  m.tailLens = new THREE.MeshPhysicalMaterial({ color: '#3a0508', metalness: 0.2, roughness: 0.1, clearcoat: 1, side: THREE.DoubleSide });
  m.tire = new THREE.MeshStandardMaterial({ color: '#0d0d0e', roughness: 0.85, metalness: 0.0 });
  m.wheel = new THREE.MeshPhysicalMaterial({ color: '#34373c', metalness: 0.9, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.1 });
  m.rimInner = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.6, metalness: 0.6, side: THREE.DoubleSide });
  m.rotor = new THREE.MeshStandardMaterial({ color: '#7a7d83', roughness: 0.4, metalness: 0.95 });
  m.caliper = new THREE.MeshPhysicalMaterial({ color: '#c8102e', metalness: 0.2, roughness: 0.3, clearcoat: 1 });
  m.well = new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.9, metalness: 0, side: THREE.DoubleSide });
  m.mirrorGlass = new THREE.MeshStandardMaterial({ color: '#10161d', roughness: 0.05, metalness: 0.9 });
  return m;
}

export function applyPaint(mat, hex, finishId) {
  const f = FINISHES[finishId] || FINISHES.gloss;
  const col = new THREE.Color(hex);
  if (finishId === 'chrome') col.lerp(new THREE.Color('#ffffff'), 0.55);
  mat.color.copy(col);
  mat.metalness = f.metalness; mat.roughness = f.roughness;
  mat.clearcoat = f.clearcoat; mat.clearcoatRoughness = f.clearcoatRoughness;
  mat.envMapIntensity = f.env;
  mat.needsUpdate = true;
}
