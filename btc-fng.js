/* AICenter – Bitcoin: Crypto Fear & Greed Index (Alternative.me). Dane na żywo: https://api.alternative.me/fng/?limit=0, kopia zapasowa: data/btc-fng.json */
(function () {
  'use strict';
  const DZIEN = 86400000;
  const ODSTEP = 15 * 60 * 1000; // odświeżanie co 15 min
  const API = 'https://api.alternative.me/fng/?limit=0&format=json';
  const $ = (id) => document.getElementById(id);
  const PL = { 'Extreme Fear': 'Skrajny strach', 'Fear': 'Strach', 'Neutral': 'Neutralny', 'Greed': 'Chciwość', 'Extreme Greed': 'Skrajna chciwość' };
  // progi zaobserwowane w danych Alternative.me (7.12.2026): 0–25 / 26–46 / 47–54 / 55–75 / 76–100
  const PASMA = [
    { od: 0, do: 26, k: '#e5484d', en: 'Extreme Fear' },
    { od: 26, do: 47, k: '#f28c28', en: 'Fear' },
    { od: 47, do: 55, k: '#e8c547', en: 'Neutral' },
    { od: 55, do: 76, k: '#8bc34a', en: 'Greed' },
    { od: 76, do: 100, k: '#2ecc71', en: 'Extreme Greed' }
  ];
  function kolor(v) { for (const p of PASMA) if (v < p.do) return p.k; return PASMA[4].k; }
  function zProgow(v) { for (const p of PASMA) if (v < p.do) return p.en; return PASMA[4].en; }

  let fng = [];      // {x: ms (00:00 UTC), v, c}
  let btc = [];      // {x, y} kurs dzienny BTC/USD
  let zakres = '90';
  let pokazBtc = true;
  let stan = { zrodlo: null, pobrano: null, blad: null, nextAt: null };
  let chart = null;

  const fmtData = (ms) => new Date(ms).toLocaleDateString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
  const fmtCzas = (d) => d.toLocaleString('pl-PL', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });

  function normalizuj(arr) {
    const m = new Map();
    for (const r of arr) {
      const t = Number(r.timestamp) * 1000, v = Number(r.value);
      if (!isFinite(t) || !isFinite(v) || v < 0 || v > 100) continue;
      const x = Math.floor(t / DZIEN) * DZIEN; // dzień UTC
      m.set(x, { x, v: Math.round(v), c: r.value_classification || zProgow(v), ttu: r.time_until_update != null ? Number(r.time_until_update) : null });
    }
    return [...m.values()].sort((a, b) => a.x - b.x);
  }

  async function json(url, t) {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), t || 8000);
    try { const r = await fetch(url, { signal: ac.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(tm); }
  }

  // ---------- miernik ----------
  function rysujMiernik(v) {
    const cx = 130, cy = 124, R = 96, gr = 20;
    const P = (val, r) => { const a = Math.PI * (1 - val / 100); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
    let s = '';
    for (const p of PASMA) {
      const [x1, y1] = P(p.od + 0.6, R), [x2, y2] = P(p.do - 0.6, R);
      s += `<path d="M${x1.toFixed(1)} ${y1.toFixed(1)} A${R} ${R} 0 0 1 ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke="${p.k}" stroke-width="${gr}" fill="none" stroke-linecap="butt"/>`;
    }
    for (const t of [0, 25, 50, 75, 100]) {
      const [x, y] = P(t, R + gr / 2 + 12);
      s += `<text x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}" text-anchor="middle" class="fng-tick">${t}</text>`;
    }
    if (v != null) {
      const [nx, ny] = P(v, R - gr / 2 - 3);
    const [bx, by] = P(v, 34);
      s += `<line x1="${bx.toFixed(1)}" y1="${by.toFixed(1)}" x2="${nx.toFixed(1)}" y2="${ny.toFixed(1)}" stroke="#e4e9ef" stroke-width="4" stroke-linecap="round"/>`;
      s += `<circle cx="${cx}" cy="${cy}" r="8" fill="#e4e9ef"/><circle cx="${cx}" cy="${cy}" r="3.5" fill="#171e27"/>`;
    }
    $('fng-gauge').innerHTML = s;
  }

  function punkt(etykieta, p) {
    const el = $(etykieta);
    if (!p) { el.querySelector('.v').textContent = '–'; el.querySelector('.d').textContent = ''; return; }
    el.querySelector('.v').innerHTML = `<b style="color:${kolor(p.v)}">${p.v}</b> <span>${p.c}</span>`;
    el.querySelector('.d').textContent = fmtData(p.x);
  }

  function pokazAktualny() {
    if (!fng.length) {
      $('fng-val').textContent = '–'; $('fng-lab').textContent = 'Brak danych'; $('fng-lab-pl').textContent = '';
      rysujMiernik(null); return;
    }
    const last = fng[fng.length - 1];
    $('fng-val').textContent = last.v;
    $('fng-val').style.color = kolor(last.v);
    $('fng-lab').textContent = last.c;
    $('fng-lab').style.color = kolor(last.v);
    $('fng-lab-pl').textContent = PL[last.c] || '';
    $('fng-data').textContent = 'Stan na ' + fmtData(last.x) + ' (dzień UTC)';
    rysujMiernik(last.v);
    const na = (n) => { const t = last.x - n * DZIEN; let b = null; for (const p of fng) if (p.x <= t) b = p; return b; };
    punkt('fng-wcz', na(1)); punkt('fng-7', na(7)); punkt('fng-30', na(30));
  }

  function pokazStatus() {
    const el = $('fng-status');
    let t;
    if (stan.zrodlo === 'live') {
      t = `Na żywo z API Alternative.me · pobrano ${fmtCzas(stan.pobrano)} (czas lokalny)`;
      if (fng.length && fng[fng.length - 1].ttu != null) {
        t += ` · następna aktualizacja indeksu ok. ${fmtCzas(new Date(stan.pobrano.getTime() + fng[fng.length - 1].ttu * 1000))}`;
      }
      t += ' · odświeżanie co 15 min';
      el.className = 'fng-status';
    } else if (stan.zrodlo === 'snapshot') {
      t = `API Alternative.me niedostępne z przeglądarki – pokazano zapisaną kopię danych (${stan.snapshotZakres || 'data/btc-fng.json'}). Odświeżanie co 15 min.`;
      el.className = 'fng-status uwag';
    } else t = 'Wczytywanie danych…';
    el.textContent = t;
  }

  // ---------- wykres ----------
  function zakresOd() {
    if (!fng.length) return 0;
    const last = fng[fng.length - 1].x;
    if (zakres === 'all') return 0;
    return last - (Number(zakres) - 1) * DZIEN;
  }
  function daneWykresu() {
    let od = zakresOd();
    if (fng.length) od = Math.max(od, fng[0].x); // historia indeksu zaczyna się w II 2018
    return { f: fng.filter((p) => p.x >= od).map((p) => ({ x: p.x, y: p.v, c: p.c })), b: btc.filter((p) => p.x >= od && (!fng.length || p.x <= fng[fng.length - 1].x)) };
  }
  const pasmaPlugin = {
    id: 'fngPasma',
    beforeDatasetsDraw(c) {
      const y = c.scales.y, a = c.chartArea, ctx = c.ctx;
      if (!y || !a) return;
      ctx.save();
      for (const p of PASMA) {
        const y1 = y.getPixelForValue(Math.min(p.do, 100)), y2 = y.getPixelForValue(p.od);
        ctx.fillStyle = p.k + '22';
        ctx.fillRect(a.left, y1, a.right - a.left, y2 - y1);
      }
      ctx.restore();
    }
  };
  function stworzWykres() {
    if (typeof Chart === 'undefined') { $('fng-wykres-box').innerHTML = '<p>Nie udało się wczytać biblioteki wykresów (CDN).</p>'; return; }
    const d = daneWykresu();
    chart = new Chart($('fng-chart'), {
      type: 'line',
      data: {
        datasets: [
          {
            label: 'Fear & Greed', yAxisID: 'y', data: d.f, borderColor: '#8fc1ff', borderWidth: 2, pointRadius: 0, pointHoverRadius: 5, tension: 0,
            segment: { borderColor: (ctx) => kolor(ctx.p1.parsed.y) }, fill: false, order: 1
          },
          { label: 'Kurs BTC/USD', yAxisID: 'y2', data: d.b, borderColor: '#f7931a', borderWidth: 1.6, pointRadius: 0, pointHoverRadius: 4, borderDash: [], hidden: !pokazBtc, order: 2 }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'index', intersect: false },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              title: (it) => fmtData(it[0].parsed.x),
              label: (it) => {
                if (it.datasetIndex === 0) { const c = it.raw.c; return `Fear & Greed: ${it.parsed.y} – ${c} (${PL[c] || ''})`; }
                return `BTC/USD: ${it.parsed.y.toLocaleString('pl-PL', { maximumFractionDigits: 0 })} $`;
              }
            }
          }
        },
        scales: {
          x: { type: 'time', time: { tooltipFormat: 'dd.MM.yyyy' }, grid: { color: '#24304155' }, ticks: { color: '#a9b6c3', maxRotation: 0, autoSkipPadding: 18 } },
          y: { min: 0, max: 100, position: 'left', grid: { color: '#24304155' }, ticks: { color: '#a9b6c3', stepSize: 25 } },
          y2: { position: 'right', display: pokazBtc, type: zakres === 'all' ? 'logarithmic' : 'linear', grid: { drawOnChartArea: false }, ticks: { color: '#f7931a', callback: (v) => Number(v).toLocaleString('pl-PL', { maximumFractionDigits: 0 }) + ' $' } }
        }
      },
      plugins: [pasmaPlugin]
    });
  }
  function odswiezWykres() {
    if (!chart) return;
    const d = daneWykresu();
    chart.data.datasets[0].data = d.f;
    chart.data.datasets[1].data = d.b;
    chart.data.datasets[1].hidden = !pokazBtc;
    chart.options.scales.y2.display = pokazBtc;
    chart.options.scales.y2.type = zakres === 'all' ? 'logarithmic' : 'linear';
    chart.update('none');
  }

  // ---------- dane ----------
  function zeSnapshot(j) {
    if (!j || !Array.isArray(j.d) || !Array.isArray(j.v)) return [];
    const t0 = Number(j.t0) * 1000;
    const out = j.d.map((o, i) => ({ x: t0 + o * DZIEN, v: j.v[i], c: (j.c && j.c[i]) || zProgow(j.v[i]), ttu: null }));
    stan.snapshotZakres = `dane do ${j.meta && j.meta.do ? j.meta.do : fmtData(out[out.length - 1].x)}`;
    return out;
  }

  async function pobierzBtc() {
    try {
      const j = await json('data/btc-daily.json', 15000);
      const t0 = Date.parse(j.start + 'T00:00:00Z');
      btc = j.d.map((o, i) => ({ x: t0 + o * DZIEN, y: j.c[i] }));
    } catch (e) { btc = []; }
    try { // ostatnie świece na żywo (tak jak główny wykres)
      const j = await json('https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=45');
      const ohlc = j && j.data && j.data.ohlc;
      if (Array.isArray(ohlc)) for (const k of ohlc) {
        const x = Math.floor(Number(k.timestamp) * 1000 / DZIEN) * DZIEN, y = Number(k.close);
        if (!isFinite(x) || !isFinite(y) || y <= 0) continue;
        const i = btc.findIndex((p) => p.x === x);
        if (i >= 0) btc[i] = { x, y }; else if (btc.length && x === btc[btc.length - 1].x + DZIEN) btc.push({ x, y });
      }
    } catch (e) { /* zostaje kopia statyczna */ }
  }

  async function odswiez() {
    try {
      const j = await json(API, 10000);
      const arr = normalizuj(j && j.data);
      if (arr.length < 2) throw new Error('pusta odpowiedź');
      fng = arr; stan.zrodlo = 'live'; stan.pobrano = new Date(); stan.blad = null;
    } catch (e) {
      stan.blad = e.message;
      if (!fng.length || stan.zrodlo !== 'live') {
        try { const s = zeSnapshot(await json('data/btc-fng.json', 15000)); if (s.length) { fng = s; stan.zrodlo = 'snapshot'; } } catch (e2) { /* brak */ }
      }
    }
    pokazAktualny(); pokazStatus();
    if (!chart) stworzWykres(); else odswiezWykres();
    // wspólne dane dla głównego wykresu kursu (bitcoin.js) – jedno pobranie z API
    if (!window.__fng) window.__fng = { get fng() { return fng; }, get stan() { return stan; }, odswiez, kolor, PL };
    document.dispatchEvent(new CustomEvent('fng-dane', { detail: { fng, zrodlo: stan.zrodlo } }));
  }

  function sterowanie() {
    $('fng-zakres').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      zakres = b.dataset.v;
      $('fng-zakres').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      odswiezWykres();
    });
    $('fng-btc').addEventListener('change', (e) => { pokazBtc = e.target.checked; odswiezWykres(); });
  }

  async function start() {
    sterowanie();
    rysujMiernik(null);
    await pobierzBtc();
    await odswiez();
    setInterval(odswiez, ODSTEP);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && stan.pobrano && Date.now() - stan.pobrano.getTime() > ODSTEP) odswiez(); });
    window.__fng = { get fng() { return fng; }, get stan() { return stan; }, odswiez, kolor, PL };
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
