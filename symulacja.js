// Symulacja – 7 500 agentów odzwierciedlających populację Polski wg GUS (BBGD 2025, Tabl. 19 i 30).
// Minimalna ilość danych: każdy agent ma wyłącznie portfel, dochód i wydatki. Co miesiąc: portfel += dochód − wydatki.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const zl = v => Math.round(v).toLocaleString('pl-PL') + ' zł';
  const zl2 = v => v.toLocaleString('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' zł';
  const pct = (n, tot) => (100 * n / tot).toLocaleString('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';

  // Oficjalne dane GUS: "Budżety gospodarstw domowych w 2025 r." (Tabl. 19 i Tabl. 30, na 1 osobę, zł/mies.)
  const KWINTYLE = [
    { kod: 'I',   nazwa: 'Kwintyl I (0–20%)',    granica: 'do 2 150,00 zł',    dochod: 1192.11, wydatki: 1405.03 },
    { kod: 'II',  nazwa: 'Kwintyl II (20–40%)',  granica: 'do 2 850,00 zł',    dochod: 2416.61, wydatki: 1503.32 },
    { kod: 'III', nazwa: 'Kwintyl III (40–60%)', granica: 'do 3 550,00 zł',    dochod: 3088.78, wydatki: 1789.41 },
    { kod: 'IV',  nazwa: 'Kwintyl IV (60–80%)',  granica: 'do 4 706,67 zł',    dochod: 3939.20, wydatki: 2181.55 },
    { kod: 'V',   nazwa: 'Kwintyl V (80–100%)',  granica: 'powyżej 4 706,67 zł', dochod: 6910.12, wydatki: 3213.80 }
  ];
  const OGOLEM_GUS = { dochod: 3500.21, wydatki: 2015.42 };

  const NA_KWINTYL = 1500;       // 20% z 7 500
  const N = KWINTYLE.length * NA_KWINTYL; // 7 500 agentów
  const COLS_B = 30, ROWS_B = 50; // 30 × 50 = 1 500 kropek w każdym z 5 pasów (150 × 50 = 7 500)

  // Tablice typowane dla płynności 60 FPS na Tesli i telefonie
  const portfel = new Float64Array(N);
  const dochod = new Float64Array(N);
  const wydatki = new Float64Array(N);
  const grupa = new Uint8Array(N);

  let miesiac = 0, horyzont = 120, tempo = 1, gra = false, akumulator = 0, ostatni = 0;
  let wybrany = -1, najechany = -1;
  const historia = [];

  // Wypełnij tabelę źródłową GUS
  function zbudujTabele() {
    const tb = $('tabelaGUS');
    let html = '';
    for (const k of KWINTYLE) {
      const b = k.dochod - k.wydatki;
      html += '<tr><td>' + k.nazwa + '</td><td class="num">20%</td><td class="num">' + NA_KWINTYL.toLocaleString('pl-PL') + '</td>' +
        '<td class="num">' + k.granica + '</td><td class="num">' + zl2(k.dochod) + '</td><td class="num">' + zl2(k.wydatki) + '</td>' +
        '<td class="num ' + (b >= 0 ? 'zielony' : 'czerwony') + '">' + (b >= 0 ? '+' : '') + zl2(b) + '</td></tr>';
    }
    const bo = OGOLEM_GUS.dochod - OGOLEM_GUS.wydatki;
    html += '<tr class="ogolem"><td>Ogółem (Polska, GUS)</td><td class="num">100%</td><td class="num">' + N.toLocaleString('pl-PL') + '</td>' +
      '<td class="num">—</td><td class="num">' + zl2(OGOLEM_GUS.dochod) + '</td><td class="num">' + zl2(OGOLEM_GUS.wydatki) + '</td>' +
      '<td class="num zielony">+' + zl2(bo) + '</td></tr>';
    tb.innerHTML = html;
  }

  function czytajPortfelStart() {
    const v = Number($('pPortfel').value);
    const blad = $('bladp');
    if (!Number.isFinite(v) || v < 0) {
      blad.textContent = 'Portfel startowy musi być liczbą ≥ 0.';
      blad.hidden = false;
      return null;
    }
    blad.hidden = true;
    return v;
  }

  function inicjuj() {
    const start = czytajPortfelStart();
    if (start === null) return false;
    let idx = 0;
    for (let g = 0; g < KWINTYLE.length; g++) {
      const k = KWINTYLE[g];
      for (let j = 0; j < NA_KWINTYL; j++) {
        grupa[idx] = g;
        portfel[idx] = start;
        dochod[idx] = k.dochod;
        wydatki[idx] = k.wydatki;
        idx++;
      }
    }
    miesiac = 0;
    wybrany = -1;
    najechany = -1;
    $('dymek').hidden = true;
    historia.length = 0;
    zapiszHistorie();
    ustawGre(false);
    odswiez();
    rysuj();
    return true;
  }

  function krok() {
    if (miesiac >= horyzont) return;
    for (let i = 0; i < N; i++) {
      portfel[i] += dochod[i] - wydatki[i];
    }
    miesiac++;
    zapiszHistorie();
    if (miesiac >= horyzont) ustawGre(false);
  }

  // ---------- historia i wykres ----------
  function zapiszHistorie() {
    let suma = 0, pow = 0;
    for (let i = 0; i < N; i++) {
      suma += portfel[i];
      if (portfel[i] > 0) pow++;
    }
    historia.push({ m: miesiac, sredni: suma / N, pow, niepow: N - pow });
  }
  const etykieta = m => m === 0 ? 'start' : (m % 12 === 0 ? 'rok ' + (m / 12) : 'r' + (Math.floor(m / 12) + 1) + ' m' + (m % 12));

  let wykres = null;
  function stworzWykres() {
    if (!window.Chart) return;
    Chart.defaults.color = '#a9b6c3';
    Chart.defaults.borderColor = '#243041';
    wykres = new Chart($('wykres'), {
      type: 'line',
      data: {
        labels: [],
        datasets: [
          { label: 'Średni portfel', data: [], yAxisID: 'y', borderColor: '#8fc1ff', backgroundColor: '#8fc1ff', borderWidth: 2.5, pointRadius: 0, tension: 0.1 },
          { label: 'Agenci z portfelem > 0', data: [], yAxisID: 'y1', borderColor: '#3ddc84', backgroundColor: '#3ddc84', borderWidth: 2, pointRadius: 0, stepped: true },
          { label: 'Agenci z portfelem ≤ 0', data: [], yAxisID: 'y1', borderColor: '#ff6b6b', backgroundColor: '#ff6b6b', borderWidth: 2, pointRadius: 0, stepped: true }
        ]
      },
      options: {
        animation: false, responsive: true, maintainAspectRatio: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { labels: { boxWidth: 12, usePointStyle: true } },
          tooltip: {
            callbacks: {
              label: c => c.datasetIndex === 0
                ? ' Średni portfel: ' + zl(c.parsed.y)
                : ' ' + c.dataset.label + ': ' + c.parsed.y.toLocaleString('pl-PL')
            }
          }
        },
        scales: {
          x: { ticks: { maxTicksLimit: 16, autoSkip: true, maxRotation: 0 }, grid: { color: '#1d2733' } },
          y: { position: 'left', title: { display: window.innerWidth > 600, text: 'Średni portfel (zł)' }, ticks: { callback: v => Number(v).toLocaleString('pl-PL') }, grid: { color: '#1d2733' } },
          y1: { position: 'right', min: 0, max: N, title: { display: window.innerWidth > 600, text: 'Liczba agentów' }, ticks: { callback: v => Number(v).toLocaleString('pl-PL') }, grid: { drawOnChartArea: false } }
        }
      }
    });
  }

  function odswiezWykres() {
    if (!wykres) return;
    const lab = [], d0 = [], d1 = [], d2 = [];
    for (let m = 0; m <= horyzont; m++) lab.push(etykieta(m));
    for (const h of historia) { d0.push(h.sredni); d1.push(h.pow); d2.push(h.niepow); }
    wykres.data.labels = lab;
    wykres.data.datasets[0].data = d0;
    wykres.data.datasets[1].data = d1;
    wykres.data.datasets[2].data = d2;
    wykres.update('none');
  }

  // ---------- KPI ----------
  function odswiez() {
    let plus = 0, minus = 0, zero = 0, suma = 0;
    for (let i = 0; i < N; i++) {
      const b = dochod[i] - wydatki[i];
      if (b > 0) plus++;
      else if (b < 0) minus++;
      if (portfel[i] <= 0) zero++;
      suma += portfel[i];
    }
    const lata = Math.floor(miesiac / 12), mies = miesiac % 12;
    const rok = miesiac === 0 ? 1 : (mies === 0 ? lata : lata + 1);
    $('kCzas').textContent = miesiac < 12 ? miesiac + ' mies.' : lata + ' l. ' + mies + ' mies.';
    $('kPlus').textContent = plus.toLocaleString('pl-PL');
    $('kPlusP').textContent = pct(plus, N) + ' (kwintyle II–V)';
    $('kMinus').textContent = minus.toLocaleString('pl-PL');
    $('kMinusP').textContent = pct(minus, N) + ' (kwintyl I)';
    $('kZero').textContent = zero.toLocaleString('pl-PL');
    $('kZeroP').textContent = pct(zero, N);
    $('kSredni').textContent = zl(suma / N);
    $('zegar').textContent = 'Rok ' + rok + ', Miesiąc ' + (miesiac === 0 ? 0 : (mies === 0 ? 12 : mies));
    $('pasek').style.width = (100 * miesiac / horyzont) + '%';
    $('postep').textContent = miesiac + ' / ' + horyzont + ' mies.';
    $('bKrok').disabled = miesiac >= horyzont;
    $('bStart').disabled = miesiac >= horyzont;
    odswiezWykres();
    const a = najechany >= 0 ? najechany : wybrany;
    if (a >= 0) pokazDymek(a);
  }

  function ustawGre(v) {
    gra = v && miesiac < horyzont;
    $('bStart').textContent = gra ? '⏸ Pauza' : '▶ Start';
    akumulator = 0;
  }

  // ---------- piaskownica (7 500 kropek w 5 pasach kwintylowych, szybkie rysowanie) ----------
  const plotno = $('plotno'), ctx = plotno.getContext('2d');
  let W = 0, H = 0;
  const PAD_TOP = 30, PAD_BOT = 24, PAD_X = 8, GAP_B = 8;

  function geometria() {
    const bw = (W - 2 * PAD_X - GAP_B * 4) / 5;
    const bh = Math.max(40, H - PAD_TOP - PAD_BOT);
    const cw = bw / COLS_B;
    const ch = bh / ROWS_B;
    return { bw, bh, cw, ch };
  }

  function pozycjaAgenta(i, g) {
    const b = grupa[i];
    const loc = i - b * NA_KWINTYL;
    const col = loc % COLS_B;
    const row = (loc - col) / COLS_B;
    const bx = PAD_X + b * (g.bw + GAP_B);
    return { x: bx + (col + 0.5) * g.cw, y: PAD_TOP + (row + 0.5) * g.ch, b };
  }

  function rozmiar() {
    const r = plotno.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height;
    plotno.width = Math.round(W * dpr);
    plotno.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function rysuj() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    const g = geometria();
    const compact = W < 540;

    // Maksymalny dodatni portfel do delikatnego skalowania rozmiaru kropki w ramach komórki
    let maks = 1;
    for (let b = 0; b < 5; b++) {
      const p = portfel[b * NA_KWINTYL];
      if (p > maks) maks = p;
    }

    const baseCell = Math.min(g.cw, g.ch);

    // Nagłówki, tła pasów i stopki z aktualnym portfelem w kwintylu
    ctx.textAlign = 'center';
    for (let b = 0; b < 5; b++) {
      const bx = PAD_X + b * (g.bw + GAP_B);
      ctx.fillStyle = '#0f161f';
      ctx.fillRect(bx, PAD_TOP - 2, g.bw, g.bh + 4);
      ctx.strokeStyle = '#223042';
      ctx.lineWidth = 1;
      ctx.strokeRect(bx + 0.5, PAD_TOP - 1.5, g.bw - 1, g.bh + 3);

      ctx.fillStyle = '#c9d4df';
      ctx.font = (compact ? '600 10px' : '600 12px') + ' system-ui, sans-serif';
      ctx.fillText(compact ? 'Kw. ' + KWINTYLE[b].kod : 'Kwintyl ' + KWINTYLE[b].kod + ' (20%)', bx + g.bw / 2, 19);

      const pf = portfel[b * NA_KWINTYL];
      ctx.fillStyle = pf <= 0 ? '#ff6b6b' : '#3ddc84';
      ctx.font = (compact ? '600 10px' : '600 11.5px') + ' system-ui, sans-serif';
      ctx.fillText(zl(pf), bx + g.bw / 2, H - 7);
    }

    // Rysowanie wszystkich 7 500 agentów w 5 partiach (po 1 500 na pas — 1 zmiana stylu na pas)
    for (let b = 0; b < 5; b++) {
      const bx = PAD_X + b * (g.bw + GAP_B);
      const repIdx = b * NA_KWINTYL;
      const pf = portfel[repIdx];
      const bil = dochod[repIdx] - wydatki[repIdx];

      // Rozmiar kropki zależny od portfela, zawsze mieszczący się w komórce
      let s;
      if (pf <= 0) {
        s = Math.max(1.6, Math.min(baseCell * 0.72, 4.4));
      } else {
        const ratio = Math.sqrt(Math.min(pf / maks, 1));
        s = Math.max(1.6, Math.min(baseCell * (0.42 + 0.42 * ratio), 6.2));
      }
      const hs = s / 2;

      if (pf <= 0) {
        // Portfel ≤ 0: czerwona ramka (lub czerwony kwadracik na bardzo małym ekranie)
        ctx.strokeStyle = '#ff3b3b';
        ctx.fillStyle = '#ff3b3b';
        const strokeMode = s >= 3.2;
        if (strokeMode) {
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          for (let loc = 0; loc < NA_KWINTYL; loc++) {
            const col = loc % COLS_B;
            const row = (loc - col) / COLS_B;
            const x = bx + (col + 0.5) * g.cw - hs;
            const y = PAD_TOP + (row + 0.5) * g.ch - hs;
            ctx.rect(x, y, s, s);
          }
          ctx.stroke();
        } else {
          for (let loc = 0; loc < NA_KWINTYL; loc++) {
            const col = loc % COLS_B;
            const row = (loc - col) / COLS_B;
            const x = bx + (col + 0.5) * g.cw - hs;
            const y = PAD_TOP + (row + 0.5) * g.ch - hs;
            ctx.fillRect(x, y, s, s);
          }
        }
      } else {
        ctx.fillStyle = bil > 0 ? '#3ddc84' : bil < 0 ? '#ff6b6b' : '#ffd166';
        for (let loc = 0; loc < NA_KWINTYL; loc++) {
          const col = loc % COLS_B;
          const row = (loc - col) / COLS_B;
          const x = bx + (col + 0.5) * g.cw - hs;
          const y = PAD_TOP + (row + 0.5) * g.ch - hs;
          ctx.fillRect(x, y, s, s);
        }
      }
    }

    // Zaznaczony lub najechany agent
    const akt = najechany >= 0 ? najechany : wybrany;
    if (akt >= 0) {
      const pos = pozycjaAgenta(akt, g);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, Math.max(5, baseCell * 0.8), 0, Math.PI * 2);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
    }
  }

  // O(1) wyznaczenie klikniętego / najechanego agenta spośród 7 500
  function znajdz(ev) {
    const r = plotno.getBoundingClientRect();
    const mx = ev.clientX - r.left, my = ev.clientY - r.top;
    const g = geometria();
    if (my < PAD_TOP || my >= PAD_TOP + g.bh) return -1;
    const step = g.bw + GAP_B;
    const relX = mx - PAD_X;
    if (relX < 0) return -1;
    const b = Math.floor(relX / step);
    if (b < 0 || b >= 5) return -1;
    const inBandX = relX - b * step;
    if (inBandX < 0 || inBandX >= g.bw) return -1;
    const col = Math.min(COLS_B - 1, Math.max(0, Math.floor(inBandX / g.cw)));
    const row = Math.min(ROWS_B - 1, Math.max(0, Math.floor((my - PAD_TOP) / g.ch)));
    return b * NA_KWINTYL + row * COLS_B + col;
  }

  function pokazDymek(idx) {
    const t = $('dymek');
    const g = grupa[idx], k = KWINTYLE[g];
    const b = dochod[idx] - wydatki[idx];
    t.innerHTML =
      '<b>Agent #' + (idx + 1).toLocaleString('pl-PL') + '</b> · ' + k.nazwa +
      '<br>Portfel: ' + zl2(portfel[idx]) +
      '<br>Dochód/mies.: ' + zl2(dochod[idx]) +
      '<br>Wydatki/mies.: ' + zl2(wydatki[idx]) +
      '<br>Bilans/mies.: <span class="' + (b > 0 ? 'zielony' : b < 0 ? 'czerwony' : '') + '">' + (b >= 0 ? '+' : '') + zl2(b) + '</span>';
    t.hidden = false;
    const pos = pozycjaAgenta(idx, geometria());
    const tw = t.offsetWidth, th = t.offsetHeight;
    let lx = pos.x + 14;
    if (lx + tw + 6 > W) lx = pos.x - tw - 14;
    t.style.left = Math.max(6, Math.min(W - tw - 6, lx)) + 'px';
    t.style.top = Math.max(6, Math.min(H - th - 6, pos.y - th - 10 < 6 ? pos.y + 14 : pos.y - th - 10)) + 'px';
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
    const dt = ostatni ? Math.min(0.25, (t - ostatni) / 1000) : 0;
    ostatni = t;
    if (gra) {
      akumulator += dt * tempo;
      let zm = false;
      while (akumulator >= 1 && miesiac < horyzont) {
        akumulator -= 1;
        krok();
        zm = true;
      }
      if (zm) { odswiez(); rysuj(); }
    }
    requestAnimationFrame(petla);
  }

  // ---------- sterowanie ----------
  $('bStart').addEventListener('click', () => { ustawGre(!gra); if (gra) akumulator = 1; });
  $('bKrok').addEventListener('click', () => { ustawGre(false); krok(); odswiez(); rysuj(); });
  $('bReset').addEventListener('click', () => inicjuj());
  $('pPortfel').addEventListener('change', () => inicjuj());

  function przelacznik(id, fn) {
    $(id).addEventListener('click', ev => {
      const b = ev.target.closest('button');
      if (!b) return;
      for (const x of $(id).querySelectorAll('button')) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      fn(Number(b.dataset.v));
    });
  }
  przelacznik('tempo', v => { tempo = v; });
  przelacznik('horyzont', v => {
    horyzont = v;
    if (miesiac > horyzont) inicjuj();
    else { if (miesiac >= horyzont) ustawGre(false); odswiez(); }
  });

  window.addEventListener('resize', () => { rozmiar(); rysuj(); });

  zbudujTabele();
  rozmiar();
  stworzWykres();
  inicjuj();
  requestAnimationFrame(petla);

  window.__sym = {
    stan: () => ({
      miesiac, horyzont, tempo, gra, n: N,
      kwintyle: KWINTYLE.map((k, g) => ({
        kod: k.kod,
        portfel: Math.round(portfel[g * NA_KWINTYL] * 100) / 100,
        dochod: dochod[g * NA_KWINTYL],
        wydatki: wydatki[g * NA_KWINTYL]
      }))
    })
  };
})();
