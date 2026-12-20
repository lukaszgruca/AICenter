// 2D wykres punktowy 7 500 agentów: X = Dochód miesięczny (zł), Y = Majątek / portfel (zł).
// Dane GUS BBGD 2025 (Tabl. 19 i 30, 5 grup kwintylowych po 1 500 agentów) + NBP/GUS BZGD (6 401,67 zł/os.).
// Portfel nie schodzi poniżej 0 zł (brak kredytów).
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const zl = v => Math.round(v).toLocaleString('pl-PL') + ' zł';

  const KWINTYLE = [
    { lo: 100.00,  hi: 2150.00, d: 1192.11, w: 1405.03 },
    { lo: 2150.00, hi: 2850.00, d: 2416.61, w: 1503.32 },
    { lo: 2850.00, hi: 3550.00, d: 3088.78, w: 1789.41 },
    { lo: 3550.00, hi: 4706.67, d: 3939.20, w: 2181.55 },
    { lo: 4706.67, hi: 14000.0, d: 6910.12, w: 3213.80 }
  ];
  const DOCHOD_OGOLEM = 3500.21;
  const OSZCZEDNOSCI_NA_OS = 15300 / 2.39; // 6401.67 zł
  const NA_GRUPE = 1500;
  const N = KWINTYLE.length * NA_GRUPE; // 7 500
  const TEMPO = 3; // 3 mies. / sek.

  const portfel = new Float64Array(N);
  const dochod = new Float64Array(N);
  const wydatki = new Float64Array(N);

  let miesiac = 0, gra = false, akumulator = 0, ostatni = 0;
  let wybrany = -1, najechany = -1;
  let maxX = 14000, maxY = 25000;

  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function interpWydatki(inc) {
    if (inc <= KWINTYLE[0].d) return KWINTYLE[0].w * (0.78 + 0.22 * (inc / KWINTYLE[0].d));
    for (let i = 0; i < KWINTYLE.length - 1; i++) {
      const a = KWINTYLE[i], b = KWINTYLE[i + 1];
      if (inc <= b.d) {
        const t = (inc - a.d) / (b.d - a.d);
        return a.w + t * (b.w - a.w);
      }
    }
    const last = KWINTYLE[4], prev = KWINTYLE[3];
    const slope = (last.w - prev.w) / (last.d - prev.d);
    return last.w + slope * (inc - last.d);
  }

  function inicjuj() {
    const rnd = prng(202507500);
    let idx = 0;
    maxX = 0;

    for (let g = 0; g < KWINTYLE.length; g++) {
      const k = KWINTYLE[g];
      const incArr = new Float64Array(NA_GRUPE);
      const expArr = new Float64Array(NA_GRUPE);
      let sumI = 0, sumE = 0;

      const alpha = g < 4 ? ((k.hi - k.lo) / (k.d - k.lo) - 1) : 1;
      for (let j = 0; j < NA_GRUPE; j++) {
        const u = (j + 0.5) / NA_GRUPE;
        let inc;
        if (g < 4) {
          // Krzywa potęgowa u^alpha: dokładnie od k.lo do k.hi bez przerw i z dokładną średnią GUS k.d
          inc = k.lo + Math.pow(u, alpha) * (k.hi - k.lo);
        } else {
          const tail = -Math.log(1 - u * 0.965);
          inc = k.lo + tail * (k.d - k.lo);
          if (inc > k.hi) inc = k.hi;
        }
        incArr[j] = inc;
        sumI += inc;
      }
      if (g === 4) {
        const meanI = sumI / NA_GRUPE;
        const scaleI = (k.d - k.lo) / Math.max(1, meanI - k.lo);
        for (let j = 0; j < NA_GRUPE; j++) incArr[j] = Math.min(k.hi, k.lo + (incArr[j] - k.lo) * scaleI);
      }
      for (let j = 0; j < NA_GRUPE; j++) {
        const inc = incArr[j];
        const jitterW = 0.88 + rnd() * 0.24;
        const exp = interpWydatki(inc) * jitterW;
        expArr[j] = exp;
        sumE += exp;
      }

      // Dopasuj średnie wydatki w grupie do dokładnej średniej GUS
      const scaleE = k.w / (sumE / NA_GRUPE);
      for (let j = 0; j < NA_GRUPE; j++) {
        const inc = incArr[j];
        const exp = expArr[j] * scaleE;
        const jitterS = 0.82 + rnd() * 0.36; // średnio 1.0
        const start = Math.max(0, OSZCZEDNOSCI_NA_OS * (inc / DOCHOD_OGOLEM) * jitterS);
        dochod[idx] = inc;
        wydatki[idx] = exp;
        portfel[idx] = start;
        if (inc > maxX) maxX = inc;
        idx++;
      }
    }

    maxX = Math.ceil(maxX / 1000) * 1000;
    miesiac = 0;
    wybrany = -1;
    najechany = -1;
    $('dymek').hidden = true;
    ustawGre(false);
    odswiezZegar();
    aktualizujSkaleY();
    rysuj();
  }

  function krok() {
    for (let i = 0; i < N; i++) {
      const np = portfel[i] + dochod[i] - wydatki[i];
      portfel[i] = np > 0 ? np : 0;
    }
    miesiac++;
    odswiezZegar();
    aktualizujSkaleY();
  }

  function ladnyKrok(zakres, maxTiki) {
    const raw = zakres / Math.max(2, maxTiki);
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / pow;
    const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return step * pow;
  }

  function aktualizujSkaleY() {
    let mx = 0;
    for (let i = 0; i < N; i++) if (portfel[i] > mx) mx = portfel[i];
    const target = Math.max(30000, mx * 1.08);
    const step = ladnyKrok(target, 5);
    maxY = Math.ceil(target / step) * step;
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

  function obszar() {
    const narrow = W < 540;
    const l = narrow ? 62 : 82;
    const r = narrow ? 14 : 24;
    const t = 18;
    const b = narrow ? 44 : 52;
    return { l, r, t, b, pw: Math.max(40, W - l - r), ph: Math.max(40, H - t - b), narrow };
  }

  function rozmiar() {
    const rect = plotno.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    W = rect.width; H = rect.height;
    plotno.width = Math.round(W * dpr);
    plotno.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function fmtOs(v) {
    if (v === 0) return '0';
    if (v >= 1000000) return (v / 1000000).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + ' mln';
    if (v >= 10000) return Math.round(v / 1000).toLocaleString('pl-PL') + (W < 540 ? 'k' : ' tys.');
    return Math.round(v).toLocaleString('pl-PL');
  }

  function rysuj() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    const o = obszar();
    const xOf = inc => o.l + (inc / maxX) * o.pw;
    const yOf = pf => o.t + o.ph - (Math.min(pf, maxY) / maxY) * o.ph;

    // Siatka i osie
    const stepX = ladnyKrok(maxX, o.narrow ? 4 : 7);
    const stepY = ladnyKrok(maxY, o.narrow ? 5 : 6);
    ctx.font = (o.narrow ? '10px' : '12px') + ' system-ui, sans-serif';

    ctx.strokeStyle = '#1c2633';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let v = 0; v <= maxX; v += stepX) {
      const x = Math.round(xOf(v)) + 0.5;
      ctx.moveTo(x, o.t); ctx.lineTo(x, o.t + o.ph);
    }
    for (let v = 0; v <= maxY; v += stepY) {
      const y = Math.round(yOf(v)) + 0.5;
      ctx.moveTo(o.l, y); ctx.lineTo(o.l + o.pw, y);
    }
    ctx.stroke();

    // Główne linie osi X i Y
    ctx.strokeStyle = '#3a4d66';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(o.l, o.t);
    ctx.lineTo(o.l, o.t + o.ph);
    ctx.lineTo(o.l + o.pw, o.t + o.ph);
    ctx.stroke();

    // Etykiety osi
    ctx.fillStyle = '#8fa0b3';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (let v = 0; v <= maxX; v += stepX) {
      ctx.fillText(fmtOs(v), xOf(v), o.t + o.ph + 7);
    }
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let v = 0; v <= maxY; v += stepY) {
      ctx.fillText(fmtOs(v), o.l - 8, yOf(v));
    }

    // Tytuły osi
    ctx.fillStyle = '#b9c7d6';
    ctx.font = (o.narrow ? '600 11px' : '600 12.5px') + ' system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Dochód miesięczny (zł)', o.l + o.pw / 2, H - 5);

    ctx.save();
    ctx.translate(o.narrow ? 5 : 14, o.t + o.ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Majątek / portfel (zł)', 0, 0);
    ctx.restore();

    // 7 500 kropek w 3 szybkich partiach
    const s = o.narrow ? 2.1 : 2.6, hs = s * 0.5;
    const s0 = o.narrow ? 2.8 : 3.4, hs0 = s0 * 0.5;

    // 1. Zielone (portfel > 0 i rośnie)
    ctx.fillStyle = 'rgba(61, 220, 132, 0.78)';
    for (let i = 0; i < N; i++) {
      if (portfel[i] > 0 && dochod[i] > wydatki[i]) {
        ctx.fillRect(xOf(dochod[i]) - hs, yOf(portfel[i]) - hs, s, s);
      }
    }

    // 2. Czerwone (portfel > 0 i maleje)
    ctx.fillStyle = 'rgba(255, 107, 107, 0.85)';
    for (let i = 0; i < N; i++) {
      if (portfel[i] > 0 && dochod[i] <= wydatki[i]) {
        ctx.fillRect(xOf(dochod[i]) - hs, yOf(portfel[i]) - hs, s, s);
      }
    }

    // 3. Puste czerwone (portfel === 0, leżą na podłodze 0 zł)
    ctx.strokeStyle = '#ff3b3b';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const yZero = yOf(0) - hs0;
    for (let i = 0; i < N; i++) {
      if (portfel[i] <= 0) {
        ctx.rect(xOf(dochod[i]) - hs0, yZero, s0, s0);
      }
    }
    ctx.stroke();

    // Zaznaczony lub najechany agent
    const akt = najechany >= 0 ? najechany : wybrany;
    if (akt >= 0) {
      ctx.beginPath();
      ctx.arc(xOf(dochod[akt]), yOf(portfel[akt]), 6, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  function znajdz(ev) {
    const rect = plotno.getBoundingClientRect();
    const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
    const o = obszar();
    let naj = -1, best = 14 * 14;
    for (let i = 0; i < N; i++) {
      const dx = o.l + (dochod[i] / maxX) * o.pw - mx;
      const dy = o.t + o.ph - (Math.min(portfel[i], maxY) / maxY) * o.ph - my;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) { best = d2; naj = i; }
    }
    return naj;
  }

  function pokazDymek(i) {
    const t = $('dymek');
    t.innerHTML = 'Portfel: ' + zl(portfel[i]) + '<br>Dochód: ' + zl(dochod[i]) + '/mies.<br>Wydatki: ' + zl(wydatki[i]) + '/mies.';
    t.hidden = false;
    const o = obszar();
    const x = o.l + (dochod[i] / maxX) * o.pw;
    const y = o.t + o.ph - (Math.min(portfel[i], maxY) / maxY) * o.ph;
    const tw = t.offsetWidth, th = t.offsetHeight;
    let lx = x + 12;
    if (lx + tw + 6 > W) lx = x - tw - 12;
    t.style.left = Math.max(6, Math.min(W - tw - 6, lx)) + 'px';
    t.style.top = Math.max(6, Math.min(H - th - 6, y - th - 10 < 6 ? y + 12 : y - th - 10)) + 'px';
  }

  plotno.addEventListener('mousemove', ev => {
    const idx = znajdz(ev);
    if (idx !== najechany) {
      najechany = idx;
      rysuj();
      const a = najechany >= 0 ? najechany : wybrany;
      if (a >= 0) pokazDymek(a); else $('dymek').hidden = true;
    }
  });
  plotno.addEventListener('mouseleave', () => {
    if (najechany >= 0) {
      najechany = -1;
      rysuj();
      if (wybrany >= 0) pokazDymek(wybrany); else $('dymek').hidden = true;
    }
  });
  plotno.addEventListener('click', ev => {
    const idx = znajdz(ev);
    wybrany = (idx >= 0 && idx !== wybrany) ? idx : -1;
    rysuj();
    if (wybrany >= 0) pokazDymek(wybrany); else $('dymek').hidden = true;
  });

  function petla(t) {
    const dt = ostatni ? Math.min(0.1, (t - ostatni) / 1000) : 0;
    ostatni = t;
    if (gra) {
      akumulator += dt * TEMPO;
      let zm = false;
      while (akumulator >= 1) { akumulator -= 1; krok(); zm = true; }
      if (zm) {
        rysuj();
        const a = najechany >= 0 ? najechany : wybrany;
        if (a >= 0 && !$('dymek').hidden) pokazDymek(a);
      }
    }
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
      let minP = Infinity, maxP = 0, zera = 0, sumP = 0;
      for (let i = 0; i < N; i++) {
        const p = portfel[i];
        if (p < minP) minP = p;
        if (p > maxP) maxP = p;
        if (p === 0) zera++;
        sumP += p;
      }
      return { miesiac, gra, n: N, minP: Math.round(minP), maxP: Math.round(maxP), avgP: Math.round(sumP / N), zera, maxX, maxY };
    }
  };
})();
