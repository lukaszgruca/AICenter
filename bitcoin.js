/* AICenter – Bitcoin: kurs BTC/USD + wydarzenia. Dane: data/btc-daily.json, data/btc-events.json */
(function () {
  'use strict';
  const DZIEN = 86400000;
  const KAT = {
    halving: { n: 'Halving', k: '#f7931a' },
    regulacje: { n: 'Regulacje', k: '#8fc1ff' },
    makro: { n: 'Makro', k: '#c9d4df' },
    rynek: { n: 'Krypto / rynek', k: '#ffd166' },
    instytucje: { n: 'Instytucje', k: '#7be0c3' },
    cykl: { n: 'Dno / szczyt', k: '#c79bff' }
  };
  const ZIEL = '#3ddc84', CZER = '#ff6b6b';
  const nfInt = new Intl.NumberFormat('pl-PL', { maximumFractionDigits: 0 });
  const nf2 = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf1 = new Intl.NumberFormat('pl-PL', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const $ = (id) => document.getElementById(id);

  function usd(v) {
    if (v == null || !isFinite(v)) return '–';
    if (v < 1) return nf2.format(v) + ' $';
    if (v < 1000) return nf2.format(v) + ' $';
    return nfInt.format(Math.round(v)) + ' $';
  }
  function usdKr(v) {
    if (v >= 1e6) return (v / 1e6) + 'M $';
    if (v >= 1000) return nfInt.format(v / 1000) + 'k $';
    if (v >= 1) return nfInt.format(v) + ' $';
    return String(v).replace('.', ',') + ' $';
  }
  function proc(v) {
    if (v == null || !isFinite(v)) return '–';
    const s = Math.abs(v) >= 1000 ? nfInt.format(v) : nf1.format(v);
    return (v > 0 ? '+' : v < 0 ? '−' : '') + s.replace('-', '') + '%';
  }
  function dataPl(ms) {
    const d = new Date(ms);
    return String(d.getUTCDate()).padStart(2, '0') + '.' + String(d.getUTCMonth() + 1).padStart(2, '0') + '.' + d.getUTCFullYear();
  }
  function iso(ms) { return new Date(ms).toISOString().slice(0, 10); }
  function ms(isoStr) { return Date.parse(isoStr + 'T00:00:00Z'); }
  function zawin(t, n) {
    const w = String(t).split(' '); const out = []; let l = '';
    for (const x of w) { if ((l + ' ' + x).trim().length > n && l) { out.push(l); l = x; } else l = (l + ' ' + x).trim(); }
    if (l) out.push(l); return out;
  }
  function escapeHtml(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

  // ---------- stan ----------
  let ceny = [];      // [{x, y}]
  let rp = [];        // [{x, y}]
  let wma = [];       // [{x, y}]
  let zdarzenia = []; // z id
  let meta = null, metaEv = null;
  let chart = null;
  let aktywnyId = null, najechanyId = null;
  const filtr = { kier: 'all', kat: new Set(Object.keys(KAT)) };
  let liveInfo = null;

  function liczWMA() {
    // tygodnie poniedziałek–niedziela (UTC); zamknięcie tygodnia = ostatnie zamknięcie dzienne w tygodniu
    const tyg = [];
    let klucz = null;
    for (const p of ceny) {
      const d = new Date(p.x); const dw = (d.getUTCDay() + 6) % 7;
      const k = p.x - dw * DZIEN;
      if (k !== klucz) { tyg.push({ x: p.x, y: p.y }); klucz = k; } else { tyg[tyg.length - 1] = { x: p.x, y: p.y }; }
    }
    const out = []; let suma = 0;
    for (let i = 0; i < tyg.length; i++) {
      suma += tyg[i].y;
      if (i >= 200) suma -= tyg[i - 200].y;
      if (i >= 199) out.push({ x: tyg[i].x, y: suma / 200 });
    }
    wma = out;
  }
  function szukaj(arr, x) { // indeks ostatniego punktu <= x
    let lo = 0, hi = arr.length - 1, r = -1;
    while (lo <= hi) { const m = (lo + hi) >> 1; if (arr[m].x <= x) { r = m; lo = m + 1; } else hi = m - 1; }
    return r;
  }
  function wartWDniu(arr, x) { const i = szukaj(arr, x); return i >= 0 && x - arr[i].x < 8 * DZIEN ? arr[i].y : null; }

  function widoczne() {
    return zdarzenia.filter((e) => filtr.kat.has(e.category) && (filtr.kier === 'all' || e.direction === filtr.kier));
  }

  // ---------- statystyki ----------
  function statystyki() {
    const ost = ceny[ceny.length - 1];
    let ath = ceny[0];
    for (const p of ceny) if (p.y > ath.y) ath = p;
    const live = liveInfo && liveInfo.spot;
    const kurs = live ? liveInfo.spot : ost.y;
    $('s-kurs').textContent = usd(kurs);
    const prev = ceny[ceny.length - 2];
    $('s-kurs-pod').textContent = live
      ? 'Coinbase spot, ' + liveInfo.czas + ' · dzienne: ' + proc((kurs / prev.y - 1) * 100) + ' vs zamkn. ' + dataPl(prev.x)
      : 'zamknięcie ' + dataPl(ost.x) + ' (Bitstamp) · ' + proc((ost.y / prev.y - 1) * 100) + ' d/d';
    $('s-ath').textContent = usd(ath.y);
    $('s-ath-pod').textContent = dataPl(ath.x) + ' · wykryte z danych (Bitstamp)';
    $('s-dd').textContent = proc((kurs / ath.y - 1) * 100);
    $('s-dd').className = 'wart ' + (kurs < ath.y ? 'spadek' : 'wzrost');
    const dni = Math.round((ost.x - ath.x) / DZIEN);
    $('s-dd-pod').textContent = dni > 0 ? dni + ' dni od rekordu' : 'nowy rekord';
    const w = wma[wma.length - 1];
    $('s-wma').textContent = usd(w.y);
    $('s-wma-pod').textContent = 'kurs ' + proc((kurs / w.y - 1) * 100) + ' względem 200WMA';
    const r = rp[rp.length - 1];
    $('s-rp').textContent = usd(r.y);
    $('s-rp-pod').textContent = 'Coin Metrics, ' + dataPl(r.x) + ' · kurs ' + proc((kurs / r.y - 1) * 100);
  }

  // ---------- lista ----------
  function rysujListe() {
    const ol = $('lista'); const vis = widoczne();
    $('licznik').textContent = vis.length + ' z ' + zdarzenia.length;
    ol.innerHTML = vis.slice().reverse().map((e) => {
      const k = e.direction === 'wzrost' ? ZIEL : CZER;
      const def = e.impact_def ? e.impact_def : (e.impact_partial ? 'do dziś (' + e.days_available + ' dni)' : '30 dni');
      const zr = e.source === '#dane' ? '<span>wykryte z danych</span>' : '<a href="' + escapeHtml(e.source) + '" target="_blank" rel="noopener">źródło ↗</a>';
      return '<li data-id="' + e.id + '" style="--k:' + k + '"' + (e.id === aktywnyId ? ' class="aktywny"' : '') + '>' +
        '<button type="button" class="zd"><div class="gora"><span>' + dataPl(e.x) + ' · ' + KAT[e.category].n + '</span>' +
        '<span class="wplyw ' + e.direction + '">' + proc(e.impact) + '</span></div>' +
        '<div class="tyt">' + escapeHtml(e.title) + '</div><div class="op">' + escapeHtml(e.desc) + '</div></button>' +
        '<div class="dol"><span>cena ' + usd(e.price) + ' · wpływ: ' + def + '</span>' + zr + '</div></li>';
    }).join('');
  }
  function podswietlListe(id, przewin) {
    const ol = $('lista');
    ol.querySelectorAll('li.najechany').forEach((li) => li.classList.remove('najechany'));
    if (id == null) return;
    const li = ol.querySelector('li[data-id="' + id + '"]');
    if (!li) return;
    li.classList.add('najechany');
    if (przewin) {
      const top = li.offsetTop - ol.offsetTop;
      if (top < ol.scrollTop || top + li.offsetHeight > ol.scrollTop + ol.clientHeight) ol.scrollTo({ top: Math.max(0, top - 40), behavior: 'smooth' });
    }
  }
  function ustawAktywny(id, przewinListe) {
    aktywnyId = id;
    $('lista').querySelectorAll('li').forEach((li) => li.classList.toggle('aktywny', Number(li.dataset.id) === id));
    if (przewinListe) podswietlListe(id, true);
  }

  // ---------- wykres ----------
  function daneZdarzen() { return widoczne().map((e) => ({ x: e.x, y: e.price, id: e.id })); }

  function dopasujY() {
    if (!chart) return;
    const sx = chart.scales.x; const mn = sx.min, mx = sx.max;
    let lo = Infinity, hi = -Infinity;
    const zbiory = [ceny];
    if ($('pok-wma').checked) zbiory.push(wma);
    if ($('pok-rp').checked) zbiory.push(rp);
    for (const arr of zbiory) {
      let i = Math.max(0, szukaj(arr, mn));
      for (; i < arr.length && arr[i].x <= mx; i++) { const v = arr[i].y; if (v == null) continue; if (v < lo) lo = v; if (v > hi) hi = v; }
    }
    if (!isFinite(lo)) return;
    const log = chart.options.scales.y.type === 'logarithmic';
    if (log) { chart.options.scales.y.min = lo / 1.25; chart.options.scales.y.max = hi * 1.25; }
    else { const p = (hi - lo) * 0.08; chart.options.scales.y.min = Math.max(0, lo - p); chart.options.scales.y.max = hi + p; }
    chart.update('none');
  }

  const pionowe = {
    id: 'pionowe',
    beforeDatasetsDraw(c) {
      const { ctx, chartArea: a, scales: { x, y } } = c;
      ctx.save();
      ctx.beginPath(); ctx.rect(a.left, a.top, a.right - a.left, a.bottom - a.top); ctx.clip();
      for (const e of widoczne()) {
        const px = x.getPixelForValue(e.x);
        if (px < a.left || px > a.right) continue;
        const akt = e.id === aktywnyId || e.id === najechanyId;
        ctx.strokeStyle = e.direction === 'wzrost' ? ZIEL : CZER;
        ctx.globalAlpha = akt ? 0.85 : (e.category === 'halving' ? 0.35 : 0.16);
        ctx.lineWidth = akt ? 1.5 : 1;
        ctx.setLineDash(e.category === 'halving' && !akt ? [4, 4] : []);
        ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke();
      }
      ctx.restore();
    }
  };

  // tryb interakcji: najpierw najbliższy znacznik wydarzenia (do 14 px), w przeciwnym razie punkt ceny pod kursorem
  Chart.Interaction.modes.btc = function (c, e) {
    const pos = Chart.helpers.getRelativePosition(e, c);
    const a = c.chartArea;
    if (pos.x < a.left || pos.x > a.right || pos.y < a.top || pos.y > a.bottom) return [];
    const m0 = c.getDatasetMeta(0);
    let best = null, bd = 14 * 14;
    m0.data.forEach((el, i) => { const dx = el.x - pos.x, dy = el.y - pos.y, d = dx * dx + dy * dy; if (d < bd) { bd = d; best = { element: el, datasetIndex: 0, index: i }; } });
    if (best) return [best];
    const xv = c.scales.x.getValueForPixel(pos.x);
    const i = szukaj(ceny, xv);
    if (i < 0) return [];
    const m1 = c.getDatasetMeta(1);
    return m1.data[i] ? [{ element: m1.data[i], datasetIndex: 1, index: i }] : [];
  };

  function zdarzenieZ(item) { return zdarzenia[item.raw.id]; }

  function stworzWykres() {
    const css = getComputedStyle(document.documentElement);
    const kTekst = css.getPropertyValue('--tekst-stlumiony').trim() || '#a9b6c3';
    const kSiatka = 'rgba(120,140,165,0.14)';
    const minX = ceny[0].x, maxX = ceny[ceny.length - 1].x;
    chart = new Chart($('wykres'), {
      data: {
        datasets: [
          {
            type: 'scatter', label: 'Wydarzenia', data: daneZdarzen(), parsing: false, order: 0,
            pointRadius: (c) => (c.raw && (c.raw.id === aktywnyId || c.raw.id === najechanyId) ? 9 : 5),
            pointHoverRadius: 9,
            pointBackgroundColor: (c) => (c.raw && zdarzenia[c.raw.id].direction === 'wzrost' ? ZIEL : CZER),
            pointBorderColor: (c) => (c.raw && (c.raw.id === aktywnyId) ? '#ffffff' : 'rgba(15,20,26,0.9)'),
            pointBorderWidth: (c) => (c.raw && c.raw.id === aktywnyId ? 2.5 : 1.2),
            pointStyle: (c) => (c.raw && zdarzenia[c.raw.id].category === 'halving' ? 'rectRot' : c.raw && zdarzenia[c.raw.id].category === 'cykl' ? 'triangle' : 'circle')
          },
          { type: 'line', label: 'BTC/USD', data: ceny, parsing: false, normalized: true, borderColor: '#f7931a', borderWidth: 1.6, pointRadius: 0, pointHoverRadius: 4, pointHoverBackgroundColor: '#f7931a', order: 2 },
          { type: 'line', label: '200WMA', data: wma, parsing: false, normalized: true, borderColor: '#8fc1ff', borderWidth: 1.6, pointRadius: 0, pointHitRadius: 0, order: 3, hidden: !$('pok-wma').checked },
          { type: 'line', label: 'Realized price', data: rp, parsing: false, normalized: true, borderColor: '#c79bff', borderDash: [5, 4], borderWidth: 1.4, pointRadius: 0, pointHitRadius: 0, order: 4, hidden: !$('pok-rp').checked, spanGaps: true }
        ]
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'btc', intersect: false },
        layout: { padding: { right: 6 } },
        scales: {
          x: {
            type: 'time', min: minX, max: maxX,
            time: { tooltipFormat: 'dd.MM.yyyy', displayFormats: { day: 'dd.MM', week: 'dd.MM', month: 'MM.yyyy', quarter: 'MM.yyyy', year: 'yyyy' } },
            ticks: { color: kTekst, maxRotation: 0, autoSkip: true, autoSkipPadding: 18 },
            grid: { color: kSiatka }
          },
          y: {
            type: 'logarithmic', position: 'right',
            ticks: {
              color: kTekst,
              callback: function (v) {
                if (this.type === 'logarithmic') {
                  const m = v / Math.pow(10, Math.floor(Math.log10(v) + 1e-9));
                  const r = this.max / this.min;
                  const dozw = r < 4 ? [1, 2, 3, 4, 5, 6, 7, 8, 9] : r < 40 ? [1, 2, 3, 5, 7] : [1, 2, 5];
                  if (!dozw.some((k) => Math.abs(m - k) < 1e-6)) return '';
                }
                return usdKr(v);
              }
            },
            grid: { color: kSiatka }
          }
        },
        plugins: {
          legend: { display: false },
          decimation: { enabled: false },
          tooltip: {
            backgroundColor: 'rgba(16,22,30,0.96)', borderColor: '#33445a', borderWidth: 1,
            titleColor: '#e4e9ef', bodyColor: '#c3ced9', padding: 10, displayColors: false,
            bodyFont: { size: 12 }, titleFont: { size: 13, weight: '650' },
            callbacks: {
              title: (items) => {
                if (!items.length) return '';
                const it = items[0];
                if (it.datasetIndex === 0) { const e = zdarzenieZ(it); return dataPl(e.x) + ' · ' + e.title; }
                return dataPl(it.raw.x);
              },
              label: (it) => {
                if (it.datasetIndex === 0) {
                  const e = zdarzenieZ(it);
                  const lines = ['Kategoria: ' + KAT[e.category].n, 'Cena (zamknięcie): ' + usd(e.price)];
                  if (e.impact_def) lines.push('Wpływ (' + e.impact_def + '): ' + proc(e.impact) + (e.impact_partial ? ' – do dziś' : ''));
                  else {
                    lines.push('Wpływ 30 dni: ' + proc(e.impact) + (e.impact_partial ? ' (do dziś, ' + e.days_available + ' dni)' : ''));
                    if (!e.impact_partial) lines.push('Wpływ 90 dni: ' + proc(e.impact90) + (e.impact90_partial ? ' (do dziś)' : ''));
                  }
                  lines.push('');
                  return lines.concat(zawin(e.desc, Math.max(30, Math.min(56, Math.round(chart.width / 7.2)))));
                }
                const lines = ['BTC/USD: ' + usd(it.raw.y)];
                if ($('pok-wma').checked) { const w = wartWDniu(wma, it.raw.x); if (w) lines.push('200WMA: ' + usd(w)); }
                if ($('pok-rp').checked) { const r = wartWDniu(rp, it.raw.x); if (r) lines.push('Realized price: ' + usd(r)); }
                return lines;
              },
              labelTextColor: (it) => (it.datasetIndex === 0 ? '#c3ced9' : '#e4e9ef')
            }
          },
          zoom: {
            limits: { x: { min: minX, max: maxX, minRange: 14 * DZIEN } },
            pan: { enabled: true, mode: 'x', onPanComplete: () => { odznaczZakres(); dopasujY(); } },
            zoom: { wheel: { enabled: true, speed: 0.12 }, pinch: { enabled: true }, mode: 'x', onZoomComplete: () => { odznaczZakres(); dopasujY(); } }
          }
        },
        onHover: (evt, els) => {
          const el = els.find((x) => x.datasetIndex === 0);
          const id = el ? chart.data.datasets[0].data[el.index].id : null;
          evt.native && (evt.native.target.style.cursor = el ? 'pointer' : 'default');
          if (id !== najechanyId) { najechanyId = id; podswietlListe(id, id != null); chart.update('none'); }
        },
        onClick: (evt, els) => {
          const el = els.find((x) => x.datasetIndex === 0);
          if (el) ustawAktywny(chart.data.datasets[0].data[el.index].id, true);
        }
      },
      plugins: [pionowe]
    });
    dopasujY();
  }

  function odznaczZakres() {
    document.querySelectorAll('#zakres button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('cykl').classList.remove('wybrany');
  }
  function ustawZakres(min, max) {
    const minX = ceny[0].x, maxX = ceny[ceny.length - 1].x;
    min = Math.max(minX, min); max = Math.min(maxX, max);
    chart.zoomScale('x', { min, max }, 'none');
    dopasujY();
  }
  function pokazZdarzenie(id) {
    const e = zdarzenia[id];
    const maxX = ceny[ceny.length - 1].x;
    let okno = 200 * DZIEN;
    let min = e.x - okno, max = e.x + okno;
    if (max > maxX) { min -= max - maxX; max = maxX; }
    odznaczZakres();
    ustawAktywny(id, true);
    ustawZakres(min, max);
    const idx = chart.data.datasets[0].data.findIndex((p) => p.id === id);
    if (idx >= 0) {
      const el = chart.getDatasetMeta(0).data[idx];
      chart.tooltip.setActiveElements([{ datasetIndex: 0, index: idx }], { x: el.x, y: el.y });
      chart.update('none');
    }
    if (window.matchMedia('(max-width: 1180px)').matches) {
      const r = $('wykres').getBoundingClientRect();
      if (r.top < 0 || r.bottom > window.innerHeight) $('wykres').scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  function odswiezZdarzenia() {
    chart.data.datasets[0].data = daneZdarzen();
    if (aktywnyId != null && !widoczne().some((e) => e.id === aktywnyId)) aktywnyId = null;
    chart.tooltip.setActiveElements([], { x: 0, y: 0 });
    chart.update('none');
    rysujListe();
  }

  function sterowanie() {
    $('skala').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      $('skala').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      chart.options.scales.y.type = b.dataset.v;
      dopasujY();
    });
    $('zakres').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      odznaczZakres(); b.setAttribute('aria-pressed', 'true'); $('cykl').value = '';
      const maxX = ceny[ceny.length - 1].x;
      if (b.dataset.v === 'all') { chart.resetZoom('none'); dopasujY(); }
      else ustawZakres(maxX - Number(b.dataset.v) * 365.25 * DZIEN, maxX);
    });
    $('cykl').addEventListener('change', () => {
      const v = $('cykl').value; if (!v) return;
      const [a, b] = v.split('|').map(Number);
      odznaczZakres(); $('cykl').classList.add('wybrany');
      ustawZakres(a, b);
    });
    $('reset').addEventListener('click', () => {
      odznaczZakres(); $('zakres').querySelector('[data-v="all"]').setAttribute('aria-pressed', 'true'); $('cykl').value = '';
      chart.resetZoom('none'); dopasujY();
    });
    $('pok-wma').addEventListener('change', () => { chart.data.datasets[2].hidden = !$('pok-wma').checked; dopasujY(); });
    $('pok-rp').addEventListener('change', () => { chart.data.datasets[3].hidden = !$('pok-rp').checked; dopasujY(); });
    $('kierunek').addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      $('kierunek').querySelectorAll('button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      filtr.kier = b.dataset.v; odswiezZdarzenia();
    });
    const kc = $('kategorie');
    kc.innerHTML = Object.entries(KAT).map(([k, o]) => {
      const n = zdarzenia.filter((e) => e.category === k).length;
      return '<button type="button" class="chip" data-k="' + k + '" aria-pressed="true"><i style="background:' + o.k + '"></i>' + o.n + ' (' + n + ')</button>';
    }).join('');
    kc.addEventListener('click', (ev) => {
      const b = ev.target.closest('button'); if (!b) return;
      const k = b.dataset.k;
      if (filtr.kat.has(k)) filtr.kat.delete(k); else filtr.kat.add(k);
      b.setAttribute('aria-pressed', String(filtr.kat.has(k)));
      odswiezZdarzenia();
    });
    $('lista').addEventListener('click', (ev) => {
      if (ev.target.closest('a')) return;
      const li = ev.target.closest('li'); if (!li) return;
      pokazZdarzenie(Number(li.dataset.id));
    });
    $('lista').addEventListener('mouseover', (ev) => {
      const li = ev.target.closest('li'); const id = li ? Number(li.dataset.id) : null;
      if (id !== najechanyId) { najechanyId = id; chart.update('none'); }
    });
    $('lista').addEventListener('mouseleave', () => { najechanyId = null; chart.update('none'); });
  }

  function cykle() {
    const h = zdarzenia.filter((e) => e.category === 'halving').map((e) => e.x);
    const minX = ceny[0].x, maxX = ceny[ceny.length - 1].x;
    const gr = [minX].concat(h).concat([maxX]);
    const sel = $('cykl');
    for (let i = 0; i < gr.length - 1; i++) {
      const a = gr[i], b = gr[i + 1];
      const naz = i === 0 ? 'Przed 1. halvingiem (' + new Date(a).getUTCFullYear() + '–' + new Date(b).getUTCFullYear() + ')'
        : 'Cykl ' + i + ': ' + new Date(a).getUTCFullYear() + '–' + (i === gr.length - 2 ? 'dziś' : new Date(b).getUTCFullYear());
      const o = document.createElement('option'); o.value = a + '|' + b; o.textContent = naz; sel.appendChild(o);
    }
  }

  function tabelaZrodel() {
    const rows = meta.zrodla.map((z) => '<tr><td>' + dataPl(ms(z.od)) + ' – ' + dataPl(ms(z.do)) + '</td><td>Kurs dzienny (zamknięcie, UTC)</td><td><a href="' + z.url + '" target="_blank" rel="noopener">' + escapeHtml(z.nazwa) + '</a></td></tr>');
    rows.push('<tr><td>od ' + dataPl(ms(meta.realized.od)) + '</td><td>Realized price</td><td><a href="' + meta.realized.url + '" target="_blank" rel="noopener">' + escapeHtml(meta.realized.nazwa) + '</a> (' + escapeHtml(meta.realized.licencja) + ')</td></tr>');
    rows.push('<tr><td>od ' + dataPl(wma[0].x) + '</td><td>200WMA</td><td>liczona w przeglądarce z kursu dziennego</td></tr>');
    rows.push('<tr><td>' + zdarzenia.length + ' wydarzeń</td><td>Wydarzenia, ceny i wpływ %</td><td>opisy: linki przy każdym wydarzeniu; ceny i % – z powyższych danych (plik data/btc-events.json)</td></tr>');
    rows.push('<tr><td>kontrola</td><td>Zgodność źródeł</td><td>' + escapeHtml(meta.kontrola) + '; dodatkowo porównano z Blockchain.com (mediana różnic 1–2%, inna pora wyceny dnia) i Binance BTCUSDT (ok. 0,1–0,2%).</td></tr>');
    $('tab-zrodla').innerHTML = rows.join('');
  }

  function status() {
    const s = $('status');
    const ost = ceny[ceny.length - 1];
    if (liveInfo && liveInfo.ok) {
      s.className = '';
      s.textContent = 'Dane: ' + dataPl(ceny[0].x) + ' – ' + dataPl(ost.x) + ' · odświeżone na żywo ' + liveInfo.czas + ' (' + liveInfo.zrodla.join(' + ') + ')';
    } else if (liveInfo && !liveInfo.ok) {
      s.className = 'blad';
      s.textContent = 'Odświeżanie na żywo niedostępne – dane statyczne ' + dataPl(ceny[0].x) + ' – ' + dataPl(ost.x) + ' (stan z ' + meta.wygenerowano + ')';
    } else {
      s.className = '';
      s.textContent = 'Dane statyczne ' + dataPl(ceny[0].x) + ' – ' + dataPl(ost.x) + ' · sprawdzanie aktualnego kursu…';
    }
  }

  async function pobierzJson(url, t) {
    const ac = new AbortController(); const tm = setTimeout(() => ac.abort(), t || 7000);
    try { const r = await fetch(url, { signal: ac.signal, cache: 'no-store' }); if (!r.ok) throw new Error('HTTP ' + r.status); return await r.json(); }
    finally { clearTimeout(tm); }
  }

  async function odswiezLive() {
    const info = { ok: false, zrodla: [], czas: new Date().toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' }) };
    try {
      const j = await pobierzJson('https://www.bitstamp.net/api/v2/ohlc/btcusd/?step=86400&limit=45');
      const ohlc = j && j.data && j.data.ohlc;
      if (Array.isArray(ohlc) && ohlc.length) {
        let zm = 0;
        for (const k of ohlc) {
          const x = Number(k.timestamp) * 1000, y = Number(k.close);
          if (!isFinite(x) || !isFinite(y) || y <= 0) continue;
          const i = szukaj(ceny, x);
          if (i >= 0 && ceny[i].x === x) { if (ceny[i].y !== y) { ceny[i] = { x, y }; zm++; } }
          else if (x > ceny[ceny.length - 1].x) { ceny.push({ x, y }); zm++; }
        }
        info.ok = true; info.zrodla.push('Bitstamp');
        if (zm) { liczWMA(); chart.data.datasets[2].data = wma; }
      }
    } catch (e) { /* brak dostępu – zostają dane statyczne */ }
    try {
      const j = await pobierzJson('https://api.coinbase.com/v2/prices/BTC-USD/spot');
      const v = Number(j && j.data && j.data.amount);
      if (isFinite(v) && v > 0) { info.spot = v; info.ok = true; info.zrodla.push('Coinbase spot'); }
    } catch (e) { /* ignoruj */ }
    liveInfo = info;
    const maxX = ceny[ceny.length - 1].x;
    chart.options.plugins.zoom.limits.x.max = maxX;
    chart.data.datasets[1].data = ceny;
    chart.update('none');
    statystyki(); status();
  }

  async function start() {
    try {
      const [d, ev] = await Promise.all([pobierzJson('data/btc-daily.json', 15000), pobierzJson('data/btc-events.json', 15000)]);
      meta = d.meta; metaEv = ev.meta;
      const t0 = ms(d.start);
      ceny = d.d.map((o, i) => ({ x: t0 + o * DZIEN, y: d.c[i] }));
      rp = []; d.d.forEach((o, i) => { if (d.rp[i] != null) rp.push({ x: t0 + o * DZIEN, y: d.rp[i] }); });
      liczWMA();
      zdarzenia = ev.events.map((e, i) => Object.assign({}, e, { id: i, x: ms(e.date) }));
    } catch (e) {
      $('status').className = 'blad';
      $('status').textContent = 'Nie udało się wczytać danych (' + e.message + ').';
      return;
    }
    if (typeof Chart === 'undefined') { $('status').textContent = 'Nie udało się wczytać biblioteki wykresów (CDN).'; return; }
    cykle(); stworzWykres(); sterowanie(); rysujListe(); statystyki(); tabelaZrodel(); status();
    odswiezLive();
    setInterval(odswiezLive, 5 * 60 * 1000);
  }
  start();
})();
