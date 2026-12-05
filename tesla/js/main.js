import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { DIM, buildBody, makeSurface, planTaper } from './car.js';
import { createMaterials, applyPaint, FINISHES, COLORS, WHEEL_COLORS } from './materials.js';
import { buildWheel, WHEEL_DESIGNS } from './wheels.js';
import { buildBodyDetails, buildMirrors, buildSpoiler, buildSplitter, buildSkirts, buildDiffuser, STYLES, KIT_FINISHES } from './parts.js';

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
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
} catch (e) {
  document.getElementById('webgl-error').hidden = false;
  document.getElementById('loading').classList.add('done');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.setClearColor(0x000000, 0);

const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.035).texture;
scene.environmentIntensity = 0.95;

const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 3.2; controls.maxDistance = 13;
controls.maxPolarAngle = Math.PI * 0.495;
controls.target.set(0, 0.62, 0);
camera.position.set(4.9, 1.45, 4.7);
controls.autoRotateSpeed = 1.2;

const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(4, 7, 5); scene.add(key);
const rim = new THREE.DirectionalLight(0x9db8ff, 0.9); rim.position.set(-6, 3, -4); scene.add(rim);
const fill = new THREE.DirectionalLight(0xffe9d6, 0.5); fill.position.set(-4, 2, 6); scene.add(fill);

// podłoga + miękki cień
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
floor.position.y = -0.001; scene.add(floor);
const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: radialTexture([[0, 'rgba(0,0,0,0.9)'], [0.5, 'rgba(0,0,0,0.55)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }));
shadow.scale.set(5.6, 1, 2.9); shadow.position.y = 0.002; scene.add(shadow);

// ------------------------------------------------------------------ samochód
const mats = createMaterials();
mats.carbonMirror = mats.carbon.clone();
mats.carbonMirror.map = mats.carbon.map.clone(); mats.carbonMirror.map.repeat.set(7, 4); mats.carbonMirror.map.needsUpdate = true;

const root = new THREE.Group(); scene.add(root);
const bodyGroup = new THREE.Group(); root.add(bodyGroup);
const { geo, grid } = buildBody();
const bodyMesh = new THREE.Mesh(geo, mats.paint);
bodyGroup.add(bodyMesh);
bodyMesh.updateMatrixWorld(true);
const hit = makeSurface(bodyMesh);
const ctx = { grid, hit, mats };
bodyGroup.add(buildBodyDetails(ctx));
const mirrors = buildMirrors(mats, mats.paint);
bodyGroup.add(mirrors);

const kit = {}; // aktualne elementy
function disposeObj(o) {
  o.traverse((c) => { if (c.geometry) c.geometry.dispose(); });
  o.parent && o.parent.remove(o);
}
const kitMat = (id) => ({ carbon: mats.carbon, gloss: mats.gloss, matt: mats.matt, body: mats.bodyKit }[id] || mats.gloss);

function rebuildPart(name) {
  if (kit[name]) { disposeObj(kit[name]); kit[name] = null; }
  const s = state[name];
  if (!s.on) return;
  let g;
  if (name === 'splitter') g = buildSplitter(s.style, kitMat(s.mat), ctx);
  if (name === 'skirts') g = buildSkirts(s.style, kitMat(s.mat), ctx);
  if (name === 'diffuser') g = buildDiffuser(s.style, kitMat(s.mat), ctx);
  if (name === 'spoiler') g = buildSpoiler(s.type, kitMat(s.mat), ctx);
  kit[name] = g; bodyGroup.add(g);
}

let wheels = [];
function rebuildWheels() {
  wheels.forEach(disposeObj); wheels = [];
  const spots = [[DIM.xf, 1], [DIM.xf, -1], [DIM.xr, 1], [DIM.xr, -1]];
  for (const [x, s] of spots) {
    const w = buildWheel(state.wheel, mats, s < 0);
    if (s < 0) w.rotation.y = Math.PI;
    w.position.set(x, DIM.tireR, s * DIM.wheelZ);
    root.add(w); wheels.push(w);
  }
}

function paintHex() { return state.color === 'custom' ? state.custom : (COLORS.find((c) => c.id === state.color) || COLORS[0]).hex; }
function applyMaterials() {
  const hex = paintHex();
  applyPaint(mats.paint, hex, state.finish);
  applyPaint(mats.bodyKit, hex, state.finish);
  const wc = WHEEL_COLORS.find((c) => c.id === state.wheelColor) || WHEEL_COLORS[0];
  let whex = wc.id === 'body' ? hex : (wc.id === 'custom' ? state.wheelCustom : wc.hex);
  if (state.wheelColor === 'custom') whex = state.wheelCustom;
  mats.wheel.color.set(whex);
  mats.wheel.metalness = wc.id === 'body' ? mats.paint.metalness : wc.metal;
  mats.wheel.roughness = wc.id === 'body' ? mats.paint.roughness : wc.rough;
  if (state.wheelColor === 'custom') { mats.wheel.metalness = 0.85; mats.wheel.roughness = 0.28; }
  mats.caliper.color.set(state.caliper);
  const housings = mirrors.userData.housings;
  housings.forEach((h) => { h.material = state.mirrorsCarbon ? mats.carbonMirror : mats.paint; });
  bodyGroup.position.y = -state.lower / 1000;
  shadow.position.y = 0.002;
}

function applyAll() {
  applyMaterials();
  rebuildWheels();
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
  kb.appendChild($(`<p class="fine">Wygląd „karbon" to proceduralna tekstura. Nazwy stylów oznaczają jedynie inspirację — to nie są wierne kopie produktów.</p>`));
  panel.appendChild(kitSec);

  // felgi
  const wh = $(`<details class="sec" open><summary>Felgi i zaciski</summary><div class="body">
    <div><span class="lbl">Wzór felg</span><select id="wheel-design">${WHEEL_DESIGNS.map((w) => `<option value="${w.id}">${esc(w.label)}</option>`).join('')}</select></div>
    <div><span class="lbl">Kolor felg</span><div class="swatches" id="wheel-sw"></div></div>
    <label class="custom"><input type="color" id="wheel-custom" value="${state.wheelCustom}"> Własny kolor felg</label>
    <label class="custom"><input type="color" id="caliper" value="${state.caliper}"> Kolor zacisków (seryjnie czerwone)</label>
  </div></details>`);
  wh.querySelector('#wheel-design').onchange = (e) => { state.wheel = e.target.value; commit(false, false, 'wheels'); };
  const wsw = wh.querySelector('#wheel-sw');
  WHEEL_COLORS.forEach((c) => {
    const bg = c.hex || 'linear-gradient(135deg,#eee 0 50%,#222 50% 100%)';
    const b = $(`<button class="sw" type="button" data-id="${c.id}" title="${c.label}"><i style="background:${bg}"></i><span>${c.label}</span></button>`);
    b.onclick = () => { state.wheelColor = c.id; commit(); };
    wsw.appendChild(b);
  });
  wh.querySelector('#wheel-custom').oninput = (e) => { state.wheelColor = 'custom'; state.wheelCustom = e.target.value; commit(false, true); };
  wh.querySelector('#caliper').oninput = (e) => { state.caliper = e.target.value; commit(false, true); };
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
  panel.querySelector('#caliper').value = state.caliper;
  panel.querySelector('#wheel-design').value = state.wheel;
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
  const wd = WHEEL_DESIGNS.find((w) => w.id === state.wheel).label;
  const part = (n, t) => (state[n].on ? `${t} · ${KIT_FINISHES[state[n].mat].toLowerCase()}` : 'brak (seryjny)');
  const items = [
    ['Wersja', 'Model 3 Highland Performance'],
    ['Folia / lakier', `${colName}, ${fin.toLowerCase()}`],
    ['Przedni splitter', part('splitter', STYLES[state.splitter.style])],
    ['Progi', part('skirts', STYLES[state.skirts.style])],
    ['Dyfuzor tylny', part('diffuser', STYLES[state.diffuser.style])],
    ['Spoiler', state.spoiler.on ? `${{ stock: 'seryjny Performance', ducktail: 'ducktail', wing: 'skrzydło GT' }[state.spoiler.type]} · ${KIT_FINISHES[state.spoiler.mat].toLowerCase()}` : 'brak'],
    ['Lusterka', state.mirrorsCarbon ? 'karbon' : 'w kolorze nadwozia'],
    ['Felgi', `${wd}, ${wc}`],
    ['Zaciski', state.caliper.toLowerCase() === '#c8102e' ? 'czerwone (seryjne)' : state.caliper],
    ['Obniżenie', state.lower ? `${state.lower} mm` : 'seryjne'],
  ];
  panel.querySelector('#summary').innerHTML = items.map(([a, b]) => `<li><span>${esc(a)}</span><span>${esc(b)}</span></li>`).join('');
}

function commit(full = false, materialsOnly = false, part = null) {
  if (full) applyAll();
  else if (part === 'wheels') { applyMaterials(); rebuildWheels(); }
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
  front34: [4.9, 1.45, 4.7], side: [0.3, 0.95, 7.4], rear34: [-4.9, 1.45, 4.7], front: [7.6, 1.0, 0.01], rear: [-7.6, 1.1, 0.01], top: [0.5, 8.6, 0.5],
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
  g.fillText('Model 3 Highland Performance — konfigurator (model stylizowany)', Math.round(h / 40), h - Math.round(h / 40));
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
  camera.fov = w / h < 1 ? 42 : 30;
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
document.getElementById('loading').classList.add('done');
window.__ready = true;
window.__app = { setCam(p, t) { camera.position.set(...p); controls.target.set(...(t || [0, 0.6, 0])); controls.update(); tween = null; }, get state() { return state; }, PRESETS, commit, goView, applyState(s) { state = merge(DEFAULT, s); commit(true); } };
