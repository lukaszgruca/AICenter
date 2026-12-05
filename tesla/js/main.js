import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { createMaterials, applyPaint, FINISHES, COLORS, WHEEL_COLORS } from './materials.js';
import { analyzeBody, buildSpoiler, buildSplitter, buildSkirts, buildDiffuser, STYLES, KIT_FINISHES } from './kit.js';

// ------------------------------------------------------------------ stan
const STORAGE_KEY = 'm3h-configurator-v1';
const DEFAULT = {
  color: 'white', custom: '#eeeeec', finish: 'gloss',
  wheel: 'warp', wheelColor: 'graphite', wheelCustom: '#888888', caliper: '#c8102e',
  splitter: { on: false, style: 'maxton', mat: 'gloss' },
  skirts:   { on: false, style: 'maxton', mat: 'gloss' },
  diffuser: { on: false, style: 'maxton', mat: 'gloss' },
  spoiler:  { on: true, type: 'stock', mat: 'carbon' },   // Performance: seryjny karbonowy spoiler
  mirrorsCarbon: false,
  lower: 0,
};
const clone = (o) => JSON.parse(JSON.stringify(o));
function merge(base, extra) {
  const out = clone(base);
  for (const k of Object.keys(extra || {})) {
    if (extra[k] && typeof extra[k] === 'object' && !Array.isArray(extra[k]) && out[k] && typeof out[k] === 'object') out[k] = { ...out[k], ...extra[k] };
    else if (k in out) out[k] = extra[k];
  }
  return out;
}
const PRESETS = {
  'Seryjny Performance': {},
  'Stealth': { color: 'black', finish: 'satin', wheel: 'forged5', wheelColor: 'matt', splitter: { on: true, style: 'maxton', mat: 'gloss' }, skirts: { on: true, style: 'maxton', mat: 'gloss' }, diffuser: { on: true, style: 'maxton', mat: 'gloss' }, spoiler: { on: true, type: 'stock', mat: 'gloss' }, lower: 20 },
  'Track': { color: 'nardo', finish: 'gloss', wheel: 'turbine', wheelColor: 'black', splitter: { on: true, style: 'up', mat: 'carbon' }, skirts: { on: true, style: 'up', mat: 'carbon' }, diffuser: { on: true, style: 'up', mat: 'carbon' }, spoiler: { on: true, type: 'wing', mat: 'carbon' }, mirrorsCarbon: true, lower: 35 },
  'Clean': { color: 'white', finish: 'gloss', wheel: 'warp', wheelColor: 'silver', splitter: { on: true, style: 'adro', mat: 'body' }, spoiler: { on: true, type: 'stock', mat: 'carbon' }, lower: 15 },
  'Show': { color: 'blue', finish: 'metallic', wheel: 'mesh', wheelColor: 'bronze', splitter: { on: true, style: 'adro', mat: 'carbon' }, skirts: { on: true, style: 'adro', mat: 'carbon' }, diffuser: { on: true, style: 'adro', mat: 'carbon' }, spoiler: { on: true, type: 'ducktail', mat: 'body' }, mirrorsCarbon: true, lower: 25 },
  'Chrom': { color: 'custom', custom: '#c9ced6', finish: 'chrome', wheel: 'forged5', wheelColor: 'black', splitter: { on: true, style: 'maxton', mat: 'gloss' }, skirts: { on: true, style: 'maxton', mat: 'gloss' }, spoiler: { on: true, type: 'stock', mat: 'gloss' }, lower: 20 },
};

let state = loadState();
function loadState() {
  try {
    const h = location.hash.match(/[#&]c=([^&]+)/);
    if (h) return merge(DEFAULT, JSON.parse(decodeURIComponent(escape(atob(h[1].replace(/-/g, '+').replace(/_/g, '/'))))));
  } catch (e) { /* ignoruj */ }
  try { const s = localStorage.getItem(STORAGE_KEY); if (s) return merge(DEFAULT, JSON.parse(s)); } catch (e) { /* ignoruj */ }
  return clone(DEFAULT);
}
function persist() {
  const json = JSON.stringify(state);
  try { localStorage.setItem(STORAGE_KEY, json); } catch (e) { /* ignoruj */ }
  try {
    const b64 = btoa(unescape(encodeURIComponent(json))).replace(/\+/g, '-').replace(/\//g, '_');
    history.replaceState(null, '', '#c=' + b64);
  } catch (e) { /* ignoruj */ }
}

// ------------------------------------------------------------------ scena
const canvas = document.getElementById('gl');
const loadingEl = document.getElementById('loading');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
} catch (e) {
  document.getElementById('webgl-error').hidden = false;
  loadingEl.classList.add('done');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.setClearColor(0x000000, 0);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
scene.environmentIntensity = 1.0;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 3.4; controls.maxDistance = 14;
controls.maxPolarAngle = Math.PI * 0.49;
controls.target.set(0, 0.62, 0);
camera.position.set(5.4, 1.55, 5.2);
controls.autoRotateSpeed = 1.2;

const key = new THREE.DirectionalLight(0xffffff, 1.5); key.position.set(3, 8, 4);
key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 20 });
key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; key.shadow.radius = 4;
scene.add(key);
const rim = new THREE.DirectionalLight(0x9db8ff, 0.8); rim.position.set(-6, 3, -4); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffe9d6, 0.45); fill.position.set(-4, 2, 6); scene.add(fill);

// podłoga + cień kontaktowy + cień z mapy cieni
function radialTexture(stops, size = 256) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  stops.forEach(([o, col]) => gr.addColorStop(o, col));
  g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0x1b1f27, roughness: 0.75, metalness: 0.0, transparent: true, alphaMap: radialTexture([[0, '#fff'], [0.45, '#bbb'], [1, '#000']]), envMapIntensity: 0.25 }));
floor.position.y = -0.002; scene.add(floor);
const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(12, 12).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: 0.45 }));
shadowCatcher.receiveShadow = true; shadowCatcher.position.y = 0.0; scene.add(shadowCatcher);
const blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(0,0,0,0.85)'], [0.5, 'rgba(0,0,0,0.5)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
blob.scale.set(5.4, 1, 2.6); blob.position.y = 0.001; scene.add(blob);

// ------------------------------------------------------------------ materiały
const mats = createMaterials();
mats.paint.side = THREE.DoubleSide;
mats.carbonMirror = mats.carbon.clone();
mats.carbonMirror.map = mats.carbon.map.clone(); mats.carbonMirror.map.repeat.set(1, 1); mats.carbonMirror.map.needsUpdate = true;

// ------------------------------------------------------------------ model GLB
// Model: „2024 Tesla Model 3" — RBLXSupercars, CC BY 4.0 (szczegóły: models/CREDITS.md)
const MODEL_URL = 'models/model3-highland.glb';
const MAT_BODY = 'Geohoodsub00021Mtl';   // lakier nadwozia
const MAT_RIM = 'Georimblurlfsub021Mtl'; // lica felg
const MAT_TIRE = 'Tire1Mtl';
const MAT_MIXED = 'Georimblurlfsub01Mtl'; // czarne elementy: listwy, wnętrze, beczki felg
const CAR_LENGTH = 4.72; // m (Model 3 Highland: 4720 mm)

const root = new THREE.Group(); scene.add(root);
const bodyGroup = new THREE.Group(); root.add(bodyGroup);   // obniżane
const wheelGroup = new THREE.Group(); root.add(wheelGroup); // stałe
const kitGroup = new THREE.Group(); bodyGroup.add(kitGroup);
let A = null; // analiza bryły
let mirrorMeshes = [];
let ready = false;

function worldPoints(mesh) {
  const geo = mesh.geometry, pos = geo.attributes.position, idx = geo.index;
  const v = new THREE.Vector3();
  mesh.updateMatrixWorld(true);
  const n = pos.count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(mesh.matrixWorld); arr[i * 3] = v.x; arr[i * 3 + 1] = v.y; arr[i * 3 + 2] = v.z; }
  return arr;
}
// podział siatki na dwie wg predykatu trójkąta (wspólne atrybuty)
function splitMesh(mesh, world, pred) {
  const idx = mesh.geometry.index;
  const a = [], b = [];
  const c = new THREE.Vector3();
  for (let t = 0; t < idx.count; t += 3) {
    const i0 = idx.getX(t), i1 = idx.getX(t + 1), i2 = idx.getX(t + 2);
    c.set((world[i0 * 3] + world[i1 * 3] + world[i2 * 3]) / 3, (world[i0 * 3 + 1] + world[i1 * 3 + 1] + world[i2 * 3 + 1]) / 3, (world[i0 * 3 + 2] + world[i1 * 3 + 2] + world[i2 * 3 + 2]) / 3);
    (pred(c) ? a : b).push(i0, i1, i2);
  }
  const mk = (list) => {
    const g = new THREE.BufferGeometry();
    for (const k of Object.keys(mesh.geometry.attributes)) g.setAttribute(k, mesh.geometry.attributes[k]);
    g.setIndex(list); g.computeBoundingBox(); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mesh.material);
    m.matrixAutoUpdate = false; m.matrix.copy(mesh.matrixWorld); m.matrixWorld.copy(mesh.matrixWorld);
    m.name = mesh.name;
    return m;
  };
  return [mk(a), mk(b)];
}

function onModel(gltf) {
  const model = gltf.scene;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3());
  const s = CAR_LENGTH / size.x;
  model.scale.setScalar(s);
  model.updateMatrixWorld(true);
  box.setFromObject(model);
  const c = box.getCenter(new THREE.Vector3());
  model.position.set(-c.x, -box.min.y, -c.z);
  model.updateMatrixWorld(true);

  const meshes = [];
  model.traverse((o) => { if (o.isMesh) meshes.push(o); });
  // koła z siatki opon: 4 skupiska wg znaku x i z
  const tire = meshes.find((m) => m.material.name === MAT_TIRE);
  const tp = worldPoints(tire);
  const wheels = [];
  for (const sx of [1, -1]) for (const sz of [1, -1]) {
    const bb = new THREE.Box3();
    for (let i = 0; i < tp.length; i += 3) if (Math.sign(tp[i]) === sx && Math.sign(tp[i + 2]) === sz) bb.expandByPoint(new THREE.Vector3(tp[i], tp[i + 1], tp[i + 2]));
    const cc = bb.getCenter(new THREE.Vector3());
    wheels.push({ x: cc.x, y: cc.y, z: cc.z, r: (bb.max.y - bb.min.y) / 2, zin: sz > 0 ? bb.min.z : bb.max.z, zout: sz > 0 ? bb.max.z : bb.min.z });
  }
  const inWheel = (p) => wheels.some((w) => Math.hypot(p.x - w.x, p.y - w.y) < w.r * 1.0 && Math.abs(p.z) > Math.abs(w.zin) - 0.12 && Math.sign(p.z) === Math.sign(w.z));

  let bodyPts = null;
  for (const m of meshes) {
    const name = m.material.name;
    m.castShadow = !m.material.transparent; m.receiveShadow = true;
    if (name === MAT_TIRE || name === MAT_RIM) { wheelGroup.attach(m); continue; }
    const world = worldPoints(m);
    if (name === MAT_MIXED) {
      const [wpart, rest] = splitMesh(m, world, inWheel);
      m.parent.remove(m);
      // ciemne elementy (szczeliny, podłoga komory) leżą miejscami tuż pod lakierem i „przebijają" go
      // drobnymi kropkami — lekko odsuwamy je w buforze głębi, by lakier wygrywał
      const mm = m.material.clone(); mm.polygonOffset = true; mm.polygonOffsetFactor = 1; mm.polygonOffsetUnits = 2;
      rest.material = mm;
      [wpart, rest].forEach((x) => { x.castShadow = true; x.receiveShadow = true; });
      wheelGroup.add(wpart); bodyGroup.add(rest);
      continue;
    }
    if (name === MAT_BODY) {
      bodyPts = world;
      // obudowy lusterek: wystają poza szerokość nadwozia na wysokości szyb
      let halfW = 0;
      for (let i = 0; i < world.length; i += 3) if (world[i + 1] > 0.3 && world[i + 1] < 0.75) halfW = Math.max(halfW, Math.abs(world[i + 2]));
      const isMirror = (p) => Math.abs(p.z) > halfW + 0.015 && p.y > 0.8 && p.y < 1.25;
      const [mir, rest] = splitMesh(m, world, isMirror);
      m.parent.remove(m);
      mir.material = mats.paint; rest.material = mats.paint;
      [mir, rest].forEach((x) => { x.castShadow = true; x.receiveShadow = true; bodyGroup.add(x); });
      mirrorMeshes = [mir];
      continue;
    }
    bodyGroup.attach(m);
  }
  // materiał felg
  wheelGroup.traverse((o) => { if (o.isMesh && o.material.name === MAT_RIM) o.material = mats.wheel; });
  model.parent && model.parent.remove(model);

  A = analyzeBody(bodyPts, wheels);
  A.wheels = wheels;
  const len = A.maxX - A.minX;
  blob.scale.set(len * 1.12, 1, A.halfW * 2 * 1.3);

  ready = true;
  applyAll();
  refreshUI();
  loadingEl.classList.add('done');
  window.__loadMs = Math.round(performance.now() - t0);
  window.__ready = true;
}

const t0 = performance.now();
const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
loader.load(MODEL_URL, onModel, (ev) => {
  if (ev.lengthComputable && ev.total) loadingEl.textContent = `Ładowanie modelu 3D… ${Math.round((ev.loaded / ev.total) * 100)}%`;
}, (err) => {
  console.error('Błąd ładowania modelu', err);
  loadingEl.textContent = 'Nie udało się wczytać modelu 3D. Odśwież stronę.';
});

// ------------------------------------------------------------------ body kit
const kit = {};
function disposeObj(o) {
  o.traverse((c) => { if (c.geometry) c.geometry.dispose(); });
  o.parent && o.parent.remove(o);
}
function kitMat(id) { return id === 'carbon' ? mats.carbon : id === 'matt' ? mats.matt : id === 'body' ? mats.bodyKit : mats.gloss; }
function rebuildPart(name) {
  if (!A) return;
  if (kit[name]) { disposeObj(kit[name]); kit[name] = null; }
  const s = state[name];
  if (!s.on) return;
  let g;
  if (name === 'splitter') g = buildSplitter(s.style, kitMat(s.mat), A);
  if (name === 'skirts') g = buildSkirts(s.style, kitMat(s.mat), A);
  if (name === 'diffuser') g = buildDiffuser(s.style, kitMat(s.mat), A);
  if (name === 'spoiler') g = buildSpoiler(s.type, kitMat(s.mat), A);
  kit[name] = g; kitGroup.add(g);
}

function paintHex() { return state.color === 'custom' ? state.custom : (COLORS.find((c) => c.id === state.color) || COLORS[0]).hex; }
function applyMaterials() {
  const hex = paintHex();
  applyPaint(mats.paint, hex, state.finish);
  applyPaint(mats.bodyKit, hex, state.finish);
  const wc = WHEEL_COLORS.find((c) => c.id === state.wheelColor) || WHEEL_COLORS[0];
  let whex = wc.id === 'body' ? hex : wc.hex;
  if (state.wheelColor === 'custom') whex = state.wheelCustom;
  mats.wheel.color.set(whex);
  mats.wheel.metalness = wc.id === 'body' ? mats.paint.metalness : wc.metal;
  mats.wheel.roughness = wc.id === 'body' ? mats.paint.roughness : wc.rough;
  if (state.wheelColor === 'custom') { mats.wheel.metalness = 0.85; mats.wheel.roughness = 0.28; }
  mirrorMeshes.forEach((h) => { h.material = state.mirrorsCarbon ? mats.carbonMirror : mats.paint; });
  bodyGroup.position.y = -state.lower / 1000;
}

function applyAll() {
  applyMaterials();
  ['splitter', 'skirts', 'diffuser', 'spoiler'].forEach(rebuildPart);
}

// ------------------------------------------------------------------ UI
const panel = document.getElementById('panel');
const $ = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const optionList = (obj, cur) => Object.entries(obj).map(([k, v]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
function buildUI() {
  panel.innerHTML = '';
  // presety
  const pre = $(`<details class="sec" open><summary>Gotowe stylizacje</summary><div class="body"><div class="chips" id="presets"></div><p class="fine">Presety nadpisują całą konfigurację. Możesz je dalej zmieniać.</p></div></details>`);
  const pc = pre.querySelector('#presets');
  Object.keys(PRESETS).forEach((name) => {
    const b = $(`<button class="chip" type="button">${esc(name)}</button>`);
    b.onclick = () => { state = merge(DEFAULT, PRESETS[name]); commit(true); };
    pc.appendChild(b);
  });
  panel.appendChild(pre);

  // kolor folii
  const col = $(`<details class="sec" open><summary>Kolor folii / lakieru</summary><div class="body">
    <div class="swatches" id="swatches"></div>
    <label class="custom"><input type="color" id="custom-color" value="${state.custom}"> Własny kolor</label>
    <div><span class="lbl">Wykończenie</span><div class="chips" id="finishes"></div></div>
    <p class="fine">Połysk, mat, satyna, metalik i chrom to różne parametry materiału PBR (chropowatość, metaliczność, lakier).</p>
  </div></details>`);
  const sw = col.querySelector('#swatches');
  COLORS.forEach((c) => {
    const b = $(`<button class="sw" type="button" data-id="${c.id}" title="${c.label}"><i style="background:${c.hex}"></i><span>${c.label}</span></button>`);
    b.onclick = () => { state.color = c.id; commit(); };
    sw.appendChild(b);
  });
  col.querySelector('#custom-color').oninput = (e) => { state.color = 'custom'; state.custom = e.target.value; commit(false, true); };
  const fin = col.querySelector('#finishes');
  Object.entries(FINISHES).forEach(([id, f]) => {
    const b = $(`<button class="chip" type="button" data-id="${id}">${f.label}</button>`);
    b.onclick = () => { state.finish = id; commit(); };
    fin.appendChild(b);
  });
  panel.appendChild(col);

  // body kit
  const kitSec = $(`<details class="sec" open><summary>Body kit</summary><div class="body" id="kit-body"></div></details>`);
  const kb = kitSec.querySelector('#kit-body');
  const partCard = (name, title, styleHtml) => {
    const el = $(`<div class="part" data-part="${name}"><div class="head"><span>${title}</span><label class="switch"><input type="checkbox" aria-label="${title}"><b></b></label></div>
      <div class="opts">${styleHtml}<div><span class="lbl">Wykończenie</span><select data-k="mat">${optionList(KIT_FINISHES, state[name].mat)}</select></div></div></div>`);
    el.querySelector('input[type=checkbox]').onchange = (e) => { state[name].on = e.target.checked; commit(false, false, name); };
    el.querySelectorAll('select').forEach((s) => { s.onchange = () => { state[name][s.dataset.k] = s.value; commit(false, false, name); }; });
    return el;
  };
  const styleSel = (name) => `<div><span class="lbl">Styl (inspirowany)</span><select data-k="style">${optionList(STYLES, state[name].style)}</select></div>`;
  kb.appendChild(partCard('splitter', 'Przedni splitter (lip)', styleSel('splitter')));
  kb.appendChild(partCard('skirts', 'Progi boczne', styleSel('skirts')));
  kb.appendChild(partCard('diffuser', 'Dyfuzor tylny', styleSel('diffuser')));
  kb.appendChild(partCard('spoiler', 'Spoiler bagażnika', `<div><span class="lbl">Typ</span><select data-k="type">${optionList({ stock: 'Seryjny Performance (lip)', ducktail: 'Ducktail', wing: 'Skrzydło GT' }, state.spoiler.type)}</select></div>`));
  const mir = $(`<div class="part" data-part="mirrors"><div class="head"><span>Obudowy lusterek z karbonu</span><label class="switch"><input type="checkbox" aria-label="Karbonowe lusterka"><b></b></label></div></div>`);
  mir.querySelector('input').onchange = (e) => { state.mirrorsCarbon = e.target.checked; commit(false, true); };
  kb.appendChild(mir);
  kb.appendChild($(`<p class="fine">Elementy kitu są dopasowywane automatycznie do bryły modelu. Wygląd „karbon" to proceduralna tekstura. Nazwy stylów oznaczają jedynie inspirację — to nie są wierne kopie produktów.</p>`));
  panel.appendChild(kitSec);

  // felgi
  const wh = $(`<details class="sec" open><summary>Felgi</summary><div class="body">
    <div><span class="lbl">Kolor felg</span><div class="swatches" id="wheel-sw"></div></div>
    <label class="custom"><input type="color" id="wheel-custom" value="${state.wheelCustom}"> Własny kolor felg</label>
    <p class="fine">Wzór felg pochodzi z modelu 3D (seryjne felgi Highland) — zmieniasz ich kolor.</p>
  </div></details>`);
  const wsw = wh.querySelector('#wheel-sw');
  WHEEL_COLORS.forEach((c) => {
    const bg = c.hex || 'linear-gradient(135deg,#eee 0 50%,#222 50% 100%)';
    const b = $(`<button class="sw" type="button" data-id="${c.id}" title="${c.label}"><i style="background:${bg}"></i><span>${c.label}</span></button>`);
    b.onclick = () => { state.wheelColor = c.id; commit(); };
    wsw.appendChild(b);
  });
  wh.querySelector('#wheel-custom').oninput = (e) => { state.wheelColor = 'custom'; state.wheelCustom = e.target.value; commit(false, true); };
  panel.appendChild(wh);

  // zawieszenie
  const su = $(`<details class="sec" open><summary>Obniżenie</summary><div class="body">
    <div class="row"><span class="lbl" style="margin:0">Obniżenie nadwozia</span><b id="lower-val"></b></div>
    <input type="range" id="lower" min="0" max="40" step="1" value="${state.lower}" aria-label="Obniżenie w milimetrach">
    <p class="fine">Wizualne obniżenie nadwozia względem kół (0–40 mm).</p>
  </div></details>`);
  su.querySelector('#lower').oninput = (e) => { state.lower = +e.target.value; commit(false, true); };
  panel.appendChild(su);

  // podsumowanie
  panel.appendChild($(`<details class="sec" open><summary>Podsumowanie konfiguracji</summary><div class="body"><ul class="summary" id="summary"></ul></div></details>`));
}

function refreshUI() {
  panel.querySelectorAll('#swatches .sw').forEach((b) => b.setAttribute('aria-pressed', String(state.color === b.dataset.id)));
  panel.querySelectorAll('#finishes .chip').forEach((b) => b.setAttribute('aria-pressed', String(state.finish === b.dataset.id)));
  panel.querySelectorAll('#wheel-sw .sw').forEach((b) => b.setAttribute('aria-pressed', String(state.wheelColor === b.dataset.id)));
  panel.querySelector('#custom-color').value = state.custom;
  panel.querySelector('#wheel-custom').value = state.wheelCustom;
  panel.querySelector('#lower').value = state.lower;
  panel.querySelector('#lower-val').textContent = state.lower + ' mm';
  ['splitter', 'skirts', 'diffuser', 'spoiler'].forEach((n) => {
    const el = panel.querySelector(`[data-part="${n}"]`);
    el.querySelector('input[type=checkbox]').checked = state[n].on;
    el.dataset.off = String(!state[n].on);
    el.querySelectorAll('select').forEach((s) => { s.value = state[n][s.dataset.k]; });
  });
  panel.querySelector('[data-part="mirrors"] input').checked = state.mirrorsCarbon;
  // podsumowanie
  const fin = FINISHES[state.finish].label;
  const colName = state.color === 'custom' ? `Własny (${state.custom})` : COLORS.find((c) => c.id === state.color).label;
  const wc = state.wheelColor === 'custom' ? `własny (${state.wheelCustom})` : WHEEL_COLORS.find((c) => c.id === state.wheelColor).label.toLowerCase();
  const part = (n, t) => (state[n].on ? `${t} · ${KIT_FINISHES[state[n].mat].toLowerCase()}` : 'brak (seryjny)');
  const items = [
    ['Model 3D', 'Model 3 Highland (2024)'],
    ['Folia / lakier', `${colName}, ${fin.toLowerCase()}`],
    ['Przedni splitter', part('splitter', STYLES[state.splitter.style])],
    ['Progi', part('skirts', STYLES[state.skirts.style])],
    ['Dyfuzor tylny', part('diffuser', STYLES[state.diffuser.style])],
    ['Spoiler', state.spoiler.on ? `${{ stock: 'seryjny Performance', ducktail: 'ducktail', wing: 'skrzydło GT' }[state.spoiler.type]} · ${KIT_FINISHES[state.spoiler.mat].toLowerCase()}` : 'brak'],
    ['Lusterka', state.mirrorsCarbon ? 'karbon' : 'w kolorze nadwozia'],
    ['Felgi', `seryjne Highland, ${wc}`],
    ['Obniżenie', state.lower ? `${state.lower} mm` : 'seryjne'],
  ];
  panel.querySelector('#summary').innerHTML = items.map(([a, b]) => `<li><span>${esc(a)}</span><span>${esc(b)}</span></li>`).join('');
}

function commit(full = false, materialsOnly = false, part = null) {
  if (!ready) { refreshUI(); persist(); return; }
  if (full) applyAll();
  else if (part) { applyMaterials(); rebuildPart(part); }
  else {
    applyMaterials();
    // zmiana wykończenia części „kolor nadwozia" nie wymaga przebudowy – materiał współdzielony
  }
  if (!full && !part && !materialsOnly) { /* kolor/wykończenie: tylko materiały */ }
  refreshUI();
  persist();
}

// ------------------------------------------------------------------ widoki kamery
const VIEWS = {
  front34: [5.4, 1.55, 5.2], side: [0.3, 0.95, 7.6], rear34: [-5.4, 1.55, 5.2], front: [7.8, 1.0, 0.01], rear: [-7.8, 1.1, 0.01], top: [0.5, 9.0, 0.5],
};
let tween = null;
function goView(id) {
  const to = new THREE.Vector3(...VIEWS[id]);
  const from = camera.position.clone();
  tween = { t: 0, from, to };
  document.querySelectorAll('.views button[data-view]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.view === id)));
}
document.querySelectorAll('.views button[data-view]').forEach((b) => { b.onclick = () => goView(b.dataset.view); });
const rotBtn = document.getElementById('btn-rotate');
rotBtn.onclick = () => { controls.autoRotate = !controls.autoRotate; rotBtn.setAttribute('aria-pressed', String(controls.autoRotate)); };
controls.addEventListener('start', () => { tween = null; });

// ------------------------------------------------------------------ przyciski
document.getElementById('btn-reset').onclick = () => { state = clone(DEFAULT); commit(true); goView('front34'); };
document.getElementById('btn-share').onclick = async (e) => {
  persist();
  const btn = e.currentTarget; const old = btn.textContent;
  try { await navigator.clipboard.writeText(location.href); btn.textContent = 'Skopiowano ✓'; }
  catch (err) { window.prompt('Skopiuj link do konfiguracji:', location.href); }
  setTimeout(() => { btn.textContent = old; }, 1600);
};
document.getElementById('btn-png').onclick = () => {
  renderer.render(scene, camera);
  const w = canvas.width, h = canvas.height;
  const out = document.createElement('canvas'); out.width = w; out.height = h;
  const g = out.getContext('2d');
  const gr = g.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.3, Math.max(w, h) * 0.8);
  gr.addColorStop(0, '#232a38'); gr.addColorStop(0.55, '#131720'); gr.addColorStop(1, '#0b0d11');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.drawImage(canvas, 0, 0);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = `${Math.round(h / 45)}px system-ui, sans-serif`;
  g.fillText('Model 3 Highland Performance — konfigurator (model 3D: RBLXSupercars, CC BY 4.0)', Math.round(h / 40), h - Math.round(h / 40));
  out.toBlob((blob) => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'model3-highland-konfiguracja.png';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, 'image/png');
};

// ------------------------------------------------------------------ pętla
function resize() {
  const v = canvas.parentElement; const w = v.clientWidth, h = v.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // na wąskich ekranach cofnij kamerę, by auto się mieściło
  // stały poziomy kąt widzenia (~46°) — na wąskich ekranach zwiększ pionowy FOV, by auto się mieściło
  const a = w / h;
  camera.fov = a >= 1.55 ? 30 : Math.min(62, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(15)) * 1.55 / a)));
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(canvas.parentElement);
window.addEventListener('resize', resize);

const clock = new THREE.Clock();
renderer.setAnimationLoop(() => {
  const dt = Math.min(0.05, clock.getDelta());
  if (tween) {
    tween.t = Math.min(1, tween.t + dt / 0.9);
    const k = tween.t * tween.t * (3 - 2 * tween.t);
    camera.position.lerpVectors(tween.from, tween.to, k);
    if (tween.t >= 1) tween = null;
  }
  controls.update();
  renderer.render(scene, camera);
});

buildUI();
applyAll();
refreshUI();
persist();
resize();
window.__app = { get A() { return A; }, get loadMs() { return window.__loadMs; }, setCam(p, t) { camera.position.set(...p); controls.target.set(...(t || [0, 0.6, 0])); controls.update(); tween = null; }, get state() { return state; }, PRESETS, commit, goView, applyState(s) { state = merge(DEFAULT, s); commit(true); } };
