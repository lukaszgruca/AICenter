import * as THREE from 'three';

// Wspólne uniformy shadera „flip”: kolor zależy od kąta między normalną a kierunkiem patrzenia.
export const flip = {
  uMode: { value: 0 },            // 0 = zwykły lakier, 1 = flip 3 kolory, 2 = tęcza (holo)
  uA: { value: new THREE.Color('#ffffff') },
  uB: { value: new THREE.Color('#888888') },
  uC: { value: new THREE.Color('#000000') },
};

export function enableFlip(mat) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, flip);
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', `uniform float uMode; uniform vec3 uA; uniform vec3 uB; uniform vec3 uC;
vec3 flipHsv(vec3 c){ vec4 K = vec4(1.0, 2.0/3.0, 1.0/3.0, 3.0); vec3 p = abs(fract(c.xxx + K.xyz) * 6.0 - K.www); return c.z * mix(K.xxx, clamp(p - K.xxx, 0.0, 1.0), c.y); }
void main() {`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (uMode > 0.5) {
    vec3 flipV = normalize(vViewPosition);
    float flipNdv = clamp(abs(dot(normal, flipV)), 0.0, 1.0);
    float flipT = smoothstep(0.04, 0.9, 1.0 - flipNdv);
    if (uMode < 1.5) {
      vec3 flipCol = mix(mix(uA, uB, smoothstep(0.0, 0.6, flipT)), uC, smoothstep(0.45, 1.0, flipT));
      diffuseColor.rgb = flipCol;
    } else {
      float flipH = fract(flipT * 1.15 + normal.x * 0.45 + normal.y * 0.3 + 0.62);
      diffuseColor.rgb = pow(flipHsv(vec3(flipH, 0.72, 0.95)), vec3(2.2));
    }
  }`);
  };
  mat.customProgramCacheKey = () => 'tesla-flip-v1';
}

// Stan lakieru: zwykły kolor (hex) albo flip (3 kolory) albo tęcza.
export function applyLook(mat, hex, look, extra = {}) {
  mat.color.set(hex);
  mat.metalness = look.metalness; mat.roughness = look.roughness;
  mat.clearcoat = look.clearcoat; mat.clearcoatRoughness = look.clearcoatRoughness;
  mat.envMapIntensity = look.env;
  mat.needsUpdate = true;
}
export function setFlip(mode, colors) {
  flip.uMode.value = mode;
  if (colors) { flip.uA.value.set(colors[0]); flip.uB.value.set(colors[1]); flip.uC.value.set(colors[2]); }
}
// ten sam model barwy w JS — do podglądów-miniaturek folii (renderowanych przez nas)
export function renderSwatch(canvas, colors, mode = 1) {
  const W = canvas.width, H = canvas.height, g = canvas.getContext('2d');
  const img = g.createImageData(W, H);
  const A = new THREE.Color(colors[0]), B = new THREE.Color(colors[1]), C = new THREE.Color(colors[2]);
  const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const toS = (v) => Math.round(255 * Math.min(1, Math.pow(Math.max(0, v), 1 / 2.2)));
  const hsv = (h, s, v) => { const f = (n) => { const k = (n + h * 6) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); }; return [f(5), f(3), f(1)]; };
  const R = Math.min(W * 0.34, H * 0.46), cx = W * 0.5, cy = H * 0.52;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    // tło: ciemny gradient studyjny
    let r = 0.055 + 0.05 * (1 - y / H), gg = 0.065 + 0.055 * (1 - y / H), b = 0.085 + 0.07 * (1 - y / H);
    const dx = (x - cx) / R, dy = (y - cy) / R, d2 = dx * dx + dy * dy;
    // cień pod kulą
    const sh = Math.exp(-(((x - cx) / (R * 1.2)) ** 2 + ((y - (cy + R * 1.05)) / (R * 0.18)) ** 2));
    r *= 1 - 0.7 * sh; gg *= 1 - 0.7 * sh; b *= 1 - 0.7 * sh;
    if (d2 < 1) {
      const nz = Math.sqrt(1 - d2), t = sm(0.04, 0.9, 1 - nz);
      let col;
      if (mode === 2) { const h = (t * 1.15 + dx * 0.45 - dy * 0.3 + 0.62) % 1; col = hsv(h < 0 ? h + 1 : h, 0.72, 0.95).map((v) => Math.pow(v, 2.2)); }
      else {
        const m1 = (a, bb, k) => a + (bb - a) * k;
        const k1 = sm(0, 0.6, t), k2 = sm(0.45, 1, t);
        col = [0, 1, 2].map((c) => { const ch = ['r', 'g', 'b'][c]; return m1(m1(A[ch], B[ch], k1), C[ch], k2); });
      }
      // oświetlenie: odbicie softboxa (górny lewy) + fresnel
      const nx = dx, ny = -dy, hx = nx * 0.55 + ny * 0.7 + nz * 0.45;
      const spec = Math.pow(Math.max(0, hx), 38) * 0.9 + Math.pow(Math.max(0, -nx * 0.6 + ny * 0.3 + nz * 0.74), 60) * 0.35;
      const diff = 0.38 + 0.62 * Math.max(0, nx * 0.4 + ny * 0.6 + nz * 0.7);
      r = col[0] * diff * 1.15 + spec; gg = col[1] * diff * 1.15 + spec; b = col[2] * diff * 1.15 + spec;
      const edge = Math.min(1, (1 - Math.sqrt(d2)) * R / 1.5); // antyaliasing krawędzi
      const bgR = 0.06, bgG = 0.07, bgB = 0.09;
      r = r * edge + bgR * (1 - edge); gg = gg * edge + bgG * (1 - edge); b = b * edge + bgB * (1 - edge);
    }
    img.data[i] = toS(r); img.data[i + 1] = toS(gg); img.data[i + 2] = toS(b); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
}
