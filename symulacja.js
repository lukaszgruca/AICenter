// 7 500 agentów: dochód i wydatki wg GUS BBGD 2025 (Tabl. 19 i 30, na 1 os.),
// oszczędności startowe wg NBP/GUS BZGD (mediana aktywów fin. 15 300 zł / 2,39 os. = 6 401,67 zł/os.)
// proporcjonalnie do dochodu grupy. Portfel nie schodzi poniżej 0 zł (brak kredytów).
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const zl = v => Math.round(v).toLocaleString('pl-PL') + ' zł';

  const GRUPY = [
    { dochod: 1192.11, wydatki: 1405.03 },
    { dochod: 2416.61, wydatki: 1503.32 },
    { dochod: 3088.78, wydatki: 1789.41 },
    { dochod: 3939.20, wydatki: 2181.55 },
    { dochod: 6910.12, wydatki: 3213.80 }
  ];
  const DOCHOD_OGOLEM = 3500.21;
  const OSZCZEDNOSCI_NA_OS = 15300 / 2.39; // 6401.67 zł
  const NA_GRUPE = 1500;
  const N = GRUPY.length * NA_GRUPE; // 7 500
  const TEMPO = 2; // 2 mies. / sek.

  const portfel = new Float64Array(N);
  const dochod = new Float64Array(N);
  const wydatki = new Float64Array(N);
  const px = new Float32Array(N);
  const py = new Float32Array(N);
  const vx = new Float32Array(N);
  const vy = new Float32Array(N);

  let miesiac = 0, gra = false, akumulator = 0, ostatni = 0;
  let wybrany = -1, najechany = -1;

  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function inicjuj() {
    const rnd = prng(202507500);
    let idx = 0;
    for (let g = 0; g < GRUPY.length; g++) {
      const gr = GRUPY[g];
      const start = Math.round(OSZCZEDNOSCI_NA_OS * (gr.dochod / DOCHOD_OGOLEM) * 100) / 100;
      for (let j = 0; j < NA_GRUPE; j++) {
        portfel[idx] = start;
        dochod[idx] = gr.dochod;
        wydatki[idx] = gr.wydatki;
        px[idx] = 0.015 + rnd() * 0.97;
        py[idx] = 0.02 + rnd() * 0.96;
        const kat = rnd() * Math.PI * 2;
        const sp = 0.004 + rnd() * 0.007;
        vx[idx] = Math.cos(kat) * sp;
        vy[idx] = Math.sin(kat) * sp;
        idx++;
      }
    }
    miesiac = 0;
    wybrany = -1;
    najechany = -1;
    $('dymek').hidden = true;
    ustawGre(false);
    odswiezZegar();
  }

  function krok() {
    for (let i = 0; i < N; i++) {
      const np = portfel[i] + dochod[i] - wydatki[i];
      portfel[i] = np > 0 ? np : 0;
    }
    miesiac++;
    odswiezZegar();
  }

  function odswiezZegar() {
    const lata = Math.floor(miesiac / 12), mies = miesiac % 12;
    const rok = miesiac === 0 ? 1 : (mies === 0 ? lata : lata + 1);
    $('zegar').textContent = 'Rok ' + rok + ', Miesiąc ' + (miesiac === 0 ? 0 : (mies === 0 ? 12 : mies));
  }

  function ustawGre(v) {
    gra = v;
    $('bStart').textContent = gra ? '⏸ Pauza' : '▶ Start';
    akumulator = 0;
  }

  const plotno = $('plotno'), ctx = plotno.getContext('2d');
  let W = 0, H = 0;
  function rozmiar() {
    const r = plotno.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height;
    plotno.width = Math.round(W * dpr);
    plotno.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function ruch(dt) {
    const f = dt * 0.9;
    for (let i = 0; i < N; i++) {
      let x = px[i] + vx[i] * f;
      let y = py[i] + vy[i] * f;
      if (x < 0.01 || x > 0.99) { vx[i] = -vx[i]; x = x < 0.01 ? 0.01 : 0.99; }
      if (y < 0.015 || y > 0.985) { vy[i] = -vy[i]; y = y < 0.015 ? 0.015 : 0.985; }
      px[i] = x; py[i] = y;
    }
  }

  function rysuj() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    let maks = 1;
    for (let g = 0; g < GRUPY.length; g++) {
      const p = portfel[g * NA_GRUPE];
      if (p > maks) maks = p;
    }
    const base = W < 500 ? 2.0 : 2.6;

    // 1. Zielone (portfel > 0 i rośnie)
    ctx.fillStyle = '#3ddc84';
    for (let i = 0; i < N; i++) {
      if (portfel[i] > 0 && dochod[i] > wydatki[i]) {
        const s = base + 2.2 * Math.sqrt(Math.min(portfel[i] / maks, 1));
        const hs = s * 0.5;
        ctx.fillRect(px[i] * W - hs, py[i] * H - hs, s, s);
      }
    }

    // 2. Czerwone (portfel > 0 i maleje)
    ctx.fillStyle = '#ff6b6b';
    for (let i = 0; i < N; i++) {
      if (portfel[i] > 0 && dochod[i] < wydatki[i]) {
        const s = base + 1.4 * Math.sqrt(Math.min(portfel[i] / maks, 1));
        const hs = s * 0.5;
        ctx.fillRect(px[i] * W - hs, py[i] * H - hs, s, s);
      }
    }

    // 3. Puste (portfel === 0)
    ctx.strokeStyle = '#ff3b3b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const s0 = base + 0.6, hs0 = s0 * 0.5;
    for (let i = 0; i < N; i++) {
      if (portfel[i] <= 0) {
        ctx.rect(px[i] * W - hs0, py[i] * H - hs0, s0, s0);
      }
    }
    ctx.stroke();

    const akt = najechany >= 0 ? najechany : wybrany;
    if (akt >= 0) {
      ctx.beginPath();
      ctx.arc(px[akt] * W, py[akt] * H, 6, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  function znajdz(ev) {
    const r = plotno.getBoundingClientRect();
    const mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let naj = -1, best = 14 * 14;
    for (let i = 0; i < N; i++) {
      const dx = px[i] * W - mx, dy = py[i] * H - my;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) { best = d2; naj = i; }
    }
    return naj;
  }

  function pokazDymek(i) {
    const t = $('dymek');
    t.innerHTML = 'Portfel: ' + zl(portfel[i]) + '<br>Dochód: ' + zl(dochod[i]) + '/mies.<br>Wydatki: ' + zl(wydatki[i]) + '/mies.';
    t.hidden = false;
    const x = px[i] * W, y = py[i] * H, tw = t.offsetWidth, th = t.offsetHeight;
    t.style.left = Math.max(6, Math.min(W - tw - 6, x + 12)) + 'px';
    t.style.top = Math.max(6, Math.min(H - th - 6, y - th - 10 < 6 ? y + 12 : y - th - 10)) + 'px';
  }

  plotno.addEventListener('mousemove', ev => {
    najechany = znajdz(ev);
    const a = najechany >= 0 ? najechany : wybrany;
    if (a >= 0) pokazDymek(a); else $('dymek').hidden = true;
  });
  plotno.addEventListener('mouseleave', () => {
    najechany = -1;
    if (wybrany >= 0) pokazDymek(wybrany); else $('dymek').hidden = true;
  });
  plotno.addEventListener('click', ev => {
    const idx = znajdz(ev);
    wybrany = (idx >= 0 && idx !== wybrany) ? idx : -1;
    if (wybrany >= 0) pokazDymek(wybrany); else $('dymek').hidden = true;
  });

  function petla(t) {
    const dt = ostatni ? Math.min(0.1, (t - ostatni) / 1000) : 0;
    ostatni = t;
    if (gra) {
      akumulator += dt * TEMPO;
      while (akumulator >= 1) { akumulator -= 1; krok(); }
    }
    ruch(dt);
    rysuj();
    const a = najechany >= 0 ? najechany : wybrany;
    if (a >= 0 && !$('dymek').hidden) pokazDymek(a);
    requestAnimationFrame(petla);
  }

  $('bStart').addEventListener('click', () => { ustawGre(!gra); if (gra) akumulator = 1; });
  $('bReset').addEventListener('click', () => inicjuj());
  window.addEventListener('resize', () => { rozmiar(); rysuj(); });

  rozmiar();
  inicjuj();
  requestAnimationFrame(petla);

  window.__sym = {
    krok,
    stan: () => {
      let minP = Infinity, zera = 0;
      for (let i = 0; i < N; i++) { if (portfel[i] < minP) minP = portfel[i]; if (portfel[i] === 0) zera++; }
      return {
        miesiac, gra, n: N, minP, zera,
        grupy: GRUPY.map((_, g) => Math.round(portfel[g * NA_GRUPE] * 100) / 100)
      };
    }
  };
})();
