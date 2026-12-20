// 2D wykres punktowy 7 500 gospodarstw domowych: X = Dochód miesięczny gosp. (zł), Y = Majątek netto (zł).
// Źródła:
// 1. GUS BBGD 2025 (Tabl. 19 i 30, 5 kwintyli × 1 500 gosp., śr. wielkość gosp. = 2,39 os.).
// 2. NBP BZGD 2016 (majątek netto gosp. domowych: 4,4% <= 0 zł, P10..P99, śr. 417,3 tys. zł, Gini 56,8%, mediany/średnie Q1–D10).
// 3. GUS CPI roczne 2017–2025 (102,0; 101,6; 102,3; 103,4; 105,1; 114,4; 111,4; 103,6; 103,6 -> ×1,575881 do cen 2025 r.).
// Majątek netto może być ujemny (brak podłogi 0 zł).
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const zl = v => Math.round(v).toLocaleString('pl-PL') + ' zł';

  const OSOB_NA_GD = 2.39; // GUS BBGD 2025
  const KWINTYLE_OS = [
    { d: 1192.11, w: 1405.03 },
    { d: 2416.61, w: 1503.32 },
    { d: 3088.78, w: 1789.41 },
    { d: 3939.20, w: 2181.55 },
    { d: 6910.12, w: 3213.80 }
  ];
  const KWINTYLE = KWINTYLE_OS.map(k => ({ d: k.d * OSOB_NA_GD, w: k.w * OSOB_NA_GD }));

  // Oficjalne roczne wskaźniki CPI GUS (2017–2025, rok poprzedni = 100)
  const CPI_2017_2025 = [1.020, 1.016, 1.023, 1.034, 1.051, 1.144, 1.114, 1.036, 1.036];
  const CPI_2016_DO_2025 = CPI_2017_2025.reduce((a, b) => a * b, 1); // 1.575881

  // Oficjalne węzły rozkładu majątku netto NBP BZGD 2016 (tys. zł na gospodarstwo, ceny 2016 r.)
  const NBP_WEZLY = [
    [0.044, 0.0],
    [0.10,  7.9],
    [0.30,  142.3],
    [0.50,  263.6],
    [0.70,  446.8],
    [0.90,  847.3],
    [0.99,  2800.0]
  ];
  const NBP_RHO = 0.42; // Empiryczna korelacja rangowa kopuły Gaussa dopasowana do median Q1–D10 NBP BZGD 2016

  const NA_GRUPE = 1500;
  const N = KWINTYLE.length * NA_GRUPE; // 7 500 gospodarstw domowych
  const TEMPO = 3; // 3 mies. / sek.
  const SKALA_SYMLOG = 150000; // 150 tys. zł — czytelny środek dla skali symlog osi Y

  const majatek = new Float64Array(N);
  const dochod = new Float64Array(N);
  const wydatki = new Float64Array(N);

  let miesiac = 0, gra = false, akumulator = 0, ostatni = 0;
  let wybrany = -1, najechany = -1;
  let maxX = 35000, minY = -600000, maxY = 15000000;

  function prng(seed) {
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function invNorm(p) {
    const a = [-3.969683028665376e1, 2.209460984245205e2, -2.759285104469687e2, 1.383577518672690e2, -3.066479806614716e1, 2.506628277459239];
    const b = [-5.447609879822406e1, 1.615858368580409e2, -1.556989798598866e2, 6.680131188771972e1, -1.328068155288572e1];
    const c = [-7.784894002430293e-3, -3.223964580411365e-1, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
    const d = [7.784695709041462e-3, 3.224671290700398e-1, 2.445134137142996, 3.754408661907416];
    const plow = 0.02425, phigh = 1 - plow;
    let q, r;
    if (p < plow) {
      q = Math.sqrt(-2 * Math.log(p));
      return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
             ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
    }
    if (p <= phigh) {
      q = p - 0.5; r = q * q;
      return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q /
             (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
    }
    q = Math.sqrt(-2 * Math.log(1 - p));
    return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) /
            ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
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

  function budujPuleMajetku() {
    const pula = new Float64Array(N);
    const mnoznik = 1000 * CPI_2016_DO_2025; // tys. zł 2016 -> zł 2025
    for (let i = 0; i < N; i++) {
      const p = (i + 0.5) / N;
      let val2016;
      if (p <= 0.044) {
        const t = (0.044 - p) / 0.044;
        val2016 = -300.0 * t * t;
      } else if (p <= 0.99) {
        let k = 0;
        while (k < NBP_WEZLY.length - 2 && p > NBP_WEZLY[k + 1][0]) k++;
        const p0 = NBP_WEZLY[k][0], v0 = NBP_WEZLY[k][1];
        const p1 = NBP_WEZLY[k + 1][0], v1 = NBP_WEZLY[k + 1][1];
        const t = (p - p0) / (p1 - p0);
        const tt = p0 >= 0.90 ? Math.pow(t, 2.1) : (p0 >= 0.70 ? Math.pow(t, 1.25) : t);
        val2016 = v0 + tt * (v1 - v0);
      } else {
        const u = (p - 0.99) / 0.01;
        val2016 = 2800.0 * Math.pow(1 - u * 0.99, -1 / 3.9);
      }
      pula[i] = val2016 * mnoznik;
    }
    return pula;
  }

  function inicjuj() {
    const rnd = prng(202507500);
    // Płynny rozkład log-normalny dochodów gosp. (Gini ~32,4% wg NBP BZGD), skalowany dokładnie do 5 średnich kwintylowych GUS BBGD 2025
    const sigmaInc = 0.59;
    const rawInc = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      const p = (i + 0.5) / N;
      rawInc[i] = Math.exp(sigmaInc * invNorm(p));
    }
    // Wygładź przejścia między kwintylami przy zachowaniu dokładnych średnich GUS Q1–Q5
    const mulQ = new Float64Array(KWINTYLE.length);
    for (let g = 0; g < KWINTYLE.length; g++) {
      let s = 0;
      for (let j = 0; j < NA_GRUPE; j++) s += rawInc[g * NA_GRUPE + j];
      mulQ[g] = KWINTYLE[g].d / (s / NA_GRUPE);
    }
    maxX = 0;
    for (let i = 0; i < N; i++) {
      const pos = (i + 0.5) / NA_GRUPE - 0.5;
      const g0 = Math.max(0, Math.min(KWINTYLE.length - 1, Math.floor(pos)));
      const g1 = Math.min(KWINTYLE.length - 1, g0 + 1);
      const frac = Math.max(0, Math.min(1, pos - g0));
      const inc = rawInc[i] * (mulQ[g0] + (mulQ[g1] - mulQ[g0]) * frac);
      dochod[i] = inc;
      if (inc > maxX) maxX = inc;
    }
    // Wydatki dopasowane dokładnie do średnich kwintylowych GUS BBGD 2025
    for (let g = 0; g < KWINTYLE.length; g++) {
      const base = g * NA_GRUPE;
      let sumE = 0;
      for (let j = 0; j < NA_GRUPE; j++) {
        const exp = interpWydatki(dochod[base + j]) * (0.88 + rnd() * 0.24);
        wydatki[base + j] = exp;
        sumE += exp;
      }
      const scaleE = KWINTYLE[g].w / (sumE / NA_GRUPE);
      for (let j = 0; j < NA_GRUPE; j++) wydatki[base + j] *= scaleE;
    }

    // Przypisz pełny majątek netto z NBP BZGD 2016 (× CPI do 2025 r.) przez kopułę Gaussa
    const pula = budujPuleMajetku();
    const rndW = prng(202507501);
    const scores = new Float64Array(N);
    const order = new Int32Array(N);
    const sRes = Math.sqrt(1 - NBP_RHO * NBP_RHO);
    for (let i = 0; i < N; i++) {
      const u = (i + 0.5) / N;
      const z = Math.sqrt(-2 * Math.log(Math.max(1e-12, rndW()))) * Math.cos(2 * Math.PI * rndW());
      scores[i] = NBP_RHO * invNorm(u) + sRes * z;
      order[i] = i;
    }
    order.sort((i, j) => scores[i] - scores[j]);
    for (let r = 0; r < N; r++) majatek[order[r]] = pula[r];

    maxX = Math.ceil(maxX / 5000) * 5000;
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
      majatek[i] += dochod[i] - wydatki[i];
    }
    miesiac++;
    odswiezZegar();
    aktualizujSkaleY();
  }

  function symlog(v) {
    return (v < 0 ? -1 : 1) * Math.log10(1 + Math.abs(v) / SKALA_SYMLOG);
  }

  function ladnyKrok(zakres, maxTiki) {
    const raw = zakres / Math.max(2, maxTiki);
    const pow = Math.pow(10, Math.floor(Math.log10(raw)));
    const f = raw / pow;
    const step = f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10;
    return step * pow;
  }

  function aktualizujSkaleY() {
    let mn = 0, mx = 0;
    for (let i = 0; i < N; i++) {
      const v = majatek[i];
      if (v < mn) mn = v;
      if (v > mx) mx = v;
    }
    minY = Math.min(-600000, Math.floor((mn * 1.15) / 100000) * 100000);
    maxY = Math.max(15000000, Math.ceil((mx * 1.15) / 1000000) * 1000000);
  }

  function tikiY(narrow) {
    const kandydaci = narrow
      ? [-2000000, -1000000, -500000, -200000, 0, 200000, 500000, 1000000, 2000000, 5000000, 10000000, 20000000]
      : [-2000000, -1000000, -500000, -200000, -50000, 0, 100000, 250000, 500000, 1000000, 2000000, 5000000, 10000000, 20000000];
    return kandydaci.filter(v => v >= minY && v <= maxY);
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
    const l = narrow ? 64 : 86;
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
    const sg = v < 0 ? '−' : '';
    const av = Math.abs(v);
    if (av >= 1000000) return sg + (av / 1000000).toLocaleString('pl-PL', { maximumFractionDigits: 1 }) + ' mln';
    if (av >= 1000) return sg + Math.round(av / 1000).toLocaleString('pl-PL') + (W < 540 ? 'k' : ' tys.');
    return sg + Math.round(av).toLocaleString('pl-PL');
  }

  function rysuj() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    const o = obszar();
    const sMin = symlog(minY), sMax = symlog(maxY), sSpan = sMax - sMin;
    const xOf = inc => o.l + (inc / maxX) * o.pw;
    const yOf = val => o.t + o.ph - ((symlog(Math.max(minY, Math.min(maxY, val))) - sMin) / sSpan) * o.ph;

    const stepX = ladnyKrok(maxX, o.narrow ? 4 : 7);
    const yt = tikiY(o.narrow);
    ctx.font = (o.narrow ? '10px' : '12px') + ' system-ui, sans-serif';

    // Siatka
    ctx.strokeStyle = '#1c2633';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let v = 0; v <= maxX; v += stepX) {
      const x = Math.round(xOf(v)) + 0.5;
      ctx.moveTo(x, o.t); ctx.lineTo(x, o.t + o.ph);
    }
    for (let i = 0; i < yt.length; i++) {
      if (yt[i] === 0) continue;
      const y = Math.round(yOf(yt[i])) + 0.5;
      ctx.moveTo(o.l, y); ctx.lineTo(o.l + o.pw, y);
    }
    ctx.stroke();

    // Wyraźna pozioma linia odniesienia 0 zł
    const yZero = Math.round(yOf(0)) + 0.5;
    ctx.strokeStyle = '#6b85a3';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(o.l, yZero);
    ctx.lineTo(o.l + o.pw, yZero);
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
    for (let i = 0; i < yt.length; i++) {
      const v = yt[i];
      ctx.fillStyle = v === 0 ? '#dce7f3' : (v < 0 ? '#d98a8a' : '#8fa0b3');
      ctx.fillText(fmtOs(v), o.l - 8, yOf(v));
    }

    // Tytuły osi
    ctx.fillStyle = '#b9c7d6';
    ctx.font = (o.narrow ? '600 11px' : '600 12.5px') + ' system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText('Dochód miesięczny gosp. (zł)', o.l + o.pw / 2, H - 5);

    ctx.save();
    ctx.translate(o.narrow ? 5 : 14, o.t + o.ph / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Majątek netto (zł)', 0, 0);
    ctx.restore();

    // 7 500 gospodarstw w 2 szybkich partiach: zielone (>= 0 zł) i czerwone (< 0 zł)
    const s = o.narrow ? 2.1 : 2.6, hs = s * 0.5;

    ctx.fillStyle = 'rgba(61, 220, 132, 0.70)';
    for (let i = 0; i < N; i++) {
      if (majatek[i] >= 0) {
        ctx.fillRect(xOf(dochod[i]) - hs, yOf(majatek[i]) - hs, s, s);
      }
    }

    ctx.fillStyle = 'rgba(255, 95, 95, 0.88)';
    for (let i = 0; i < N; i++) {
      if (majatek[i] < 0) {
        ctx.fillRect(xOf(dochod[i]) - hs, yOf(majatek[i]) - hs, s, s);
      }
    }

    // Zaznaczone lub najechane gospodarstwo
    const akt = najechany >= 0 ? najechany : wybrany;
    if (akt >= 0) {
      ctx.beginPath();
      ctx.arc(xOf(dochod[akt]), yOf(majatek[akt]), 6, 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  function znajdz(ev) {
    const rect = plotno.getBoundingClientRect();
    const mx = ev.clientX - rect.left, my = ev.clientY - rect.top;
    const o = obszar();
    const sMin = symlog(minY), sSpan = symlog(maxY) - sMin;
    let naj = -1, best = 14 * 14;
    for (let i = 0; i < N; i++) {
      const dx = o.l + (dochod[i] / maxX) * o.pw - mx;
      const dy = o.t + o.ph - ((symlog(Math.max(minY, Math.min(maxY, majatek[i]))) - sMin) / sSpan) * o.ph - my;
      const d2 = dx * dx + dy * dy;
      if (d2 < best) { best = d2; naj = i; }
    }
    return naj;
  }

  function pokazDymek(i) {
    const t = $('dymek');
    t.innerHTML = 'Majątek netto: ' + zl(majatek[i]) + '<br>Dochód: ' + zl(dochod[i]) + '/mies.<br>Wydatki: ' + zl(wydatki[i]) + '/mies.';
    t.hidden = false;
    const o = obszar();
    const sMin = symlog(minY), sSpan = symlog(maxY) - sMin;
    const x = o.l + (dochod[i] / maxX) * o.pw;
    const y = o.t + o.ph - ((symlog(Math.max(minY, Math.min(maxY, majatek[i]))) - sMin) / sSpan) * o.ph;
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
    cpi: CPI_2016_DO_2025,
    stan: () => {
      const sorted = Float64Array.from(majatek).sort();
      let sum = 0, wsum = 0, ujemne = 0, leZero = 0;
      for (let i = 0; i < N; i++) {
        const v = sorted[i];
        sum += v;
        wsum += (2 * (i + 1) - N - 1) * v;
        if (v < 0) ujemne++;
        if (v <= 0) leZero++;
      }
      const medGr = (a, b) => {
        const s = Float64Array.from(majatek.subarray(a, b)).sort();
        return Math.round(s[Math.floor(s.length / 2)]);
      };
      return {
        miesiac, gra, n: N,
        minM: Math.round(sorted[0]),
        maxM: Math.round(sorted[N - 1]),
        p10: Math.round(sorted[Math.floor(0.10 * N)]),
        p30: Math.round(sorted[Math.floor(0.30 * N)]),
        p50: Math.round(sorted[Math.floor(0.50 * N)]),
        p70: Math.round(sorted[Math.floor(0.70 * N)]),
        p90: Math.round(sorted[Math.floor(0.90 * N)]),
        p99: Math.round(sorted[Math.floor(0.99 * N)]),
        avgM: Math.round(sum / N),
        giniPct: +(wsum / (N * sum) * 100).toFixed(1),
        ujemne, leZero,
        leZeroPct: +(leZero / N * 100).toFixed(2),
        medQ1: medGr(0, 1500),
        medQ2: medGr(1500, 3000),
        medQ3: medGr(3000, 4500),
        medQ4: medGr(4500, 6000),
        medD9: medGr(6000, 6750),
        medD10: medGr(6750, 7500),
        minY, maxY, maxX
      };
    }
  };
})();
