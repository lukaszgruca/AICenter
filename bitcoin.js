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

  // ================= PROGNOZY (osobna warstwa; dane historyczne bez zmian) =================
  let fc = null;            // data/btc-forecasts.json
  let progOn = true;        // przełącznik „Prognozy”
  const KOL_FC = '#ffd166';
  const FC_MARGINES = 30 * DZIEN;

  function fcKoniec() { return fc && progOn ? ms(fc.fan.dates[fc.fan.dates.length - 1]) + FC_MARGINES : ceny[ceny.length - 1].x; }
  function usdK(v) {
    if (v == null || !isFinite(v)) return '–';
    if (v >= 1e5) return nfInt.format(Math.round(v / 1000)) + ' tys. $';
    if (v >= 1000) return nf1.format(v / 1000) + ' tys. $';
    return nfInt.format(Math.round(v)) + ' $';
  }
  function pct(p) { if (p == null) return '–'; if (p < 0.005) return '<1%'; if (p > 0.995) return '>99%'; return Math.round(p * 100) + '%'; }
  function fcNaglowek(h) { return h.label + ' (' + dataPl(ms(h.date)) + ')'; }
  function zmianaPct(v) { return proc((v / fc.meta.anchor_price - 1) * 100); }
  function fcDatasets() {
    const S0 = fc.meta.anchor_price, x0 = ms(fc.meta.anchor_date), F = fc.fan;
    const sciezka = (k) => [{ x: x0, y: S0, i: -1 }].concat(F.days.map((d, i) => ({ x: ms(F.dates[i]), y: F['q' + k][i], i })));
    const bazowe = { type: 'line', parsing: false, normalized: true, pointRadius: 0, pointHitRadius: 0, hidden: !progOn };
    const band = (k, kolor) => Object.assign({}, bazowe, { fc: 'fan', data: sciezka(k), borderWidth: 0, backgroundColor: kolor, tension: 0.15 });
    const sc = (nazwa, klucz, kol) => Object.assign({}, bazowe, {
      fc: 'scen', fcKlucz: klucz, fcNazwa: nazwa, label: 'Scenariusz ' + nazwa,
      data: [{ x: x0, y: S0, h: -1 }].concat(fc.horizons.map((h, i) => ({ x: ms(h.date), y: h.scenario[klucz], h: i }))),
      borderColor: kol, borderDash: [7, 5], borderWidth: 1.8, pointRadius: (c) => (c.dataIndex === 0 ? 0 : 3.5), pointHoverRadius: 6, pointHitRadius: 0,
      pointBackgroundColor: kol, pointBorderColor: 'rgba(15,20,26,0.9)', order: 1
    });
    return [
      Object.assign(band('0.1'), { label: 'p10' , order: 7, fcRola: 'q10' }),
      Object.assign(band('0.9', 'rgba(255,209,102,0.10)'), { label: 'Przedział 80%', fill: '-1', order: 7, fcRola: 'q90' }),
      Object.assign(band('0.25'), { label: 'p25', order: 6, fcRola: 'q25' }),
      Object.assign(band('0.75', 'rgba(255,209,102,0.20)'), { label: 'Przedział 50%', fill: '-1', order: 6, fcRola: 'q75' }),
      Object.assign({}, bazowe, { fc: 'med', label: 'Mediana modelu', data: sciezka('0.5'), borderColor: 'rgba(255,209,102,0.75)', borderWidth: 1.2, tension: 0.15, order: 5, pointHitRadius: 0 }),
      sc('bear', 'bear', '#ff7b7b'), sc('base', 'base', KOL_FC), sc('bull', 'bull', '#4fe08f'),
      {
        type: 'scatter', fc: 'analyst', label: 'Cele analityków', parsing: false, hidden: !progOn, order: 0,
        data: fc.analysts.map((a, i) => ({ x: ms(a.target_date), y: a.target, a: i })),
        pointStyle: 'rectRot', pointRadius: 6.5, pointHoverRadius: 9, pointBackgroundColor: '#fff3c9', pointBorderColor: '#b8862b', pointBorderWidth: 2
      }
    ];
  }
  function fcTablice() { // punkty widoczne w dopasowaniu osi Y
    if (!fc || !progOn) return [];
    return chart.data.datasets.filter((d) => d.fc && d.fc !== 'med').map((d) => d.data);
  }
  function fcZaznaczProgn(wlacz) {
    progOn = wlacz;
    $('pok-prog').checked = wlacz;
    chart.data.datasets.forEach((d) => { if (d.fc) d.hidden = !wlacz; });
    $('baner-prog').hidden = !wlacz; $('leg-prog').hidden = !wlacz;
    chart.options.plugins.zoom.limits.x.max = fcKoniec();
    const sx = chart.scales.x; const maxHist = ceny[ceny.length - 1].x;
    const wszystko = $('zakres').querySelector('[data-v="all"]').getAttribute('aria-pressed') === 'true';
    if (wlacz && wszystko) ustawZakres(ceny[0].x, fcKoniec());
    else if (!wlacz && sx.max > maxHist) ustawZakres(sx.min, maxHist);
    else dopasujY();
    chart.update('none');
  }
  function fcTooltipTytul(it) {
    const r = it.raw, d = it.dataset;
    if (d.fc === 'analyst') { const a = fc.analysts[r.a]; return 'Cel: ' + a.who; }
    if (d.fc === 'scen') return r.h < 0 ? 'Punkt wyjścia prognoz · ' + dataPl(r.x) : 'Prognoza modelu · ' + fcNaglowek(fc.horizons[r.h]);
    return dataPl(r.x) + ' · prognoza modelu (nie fakt)';
  }
  function fcTooltipLinie(it) {
    const r = it.raw, d = it.dataset;
    if (d.fc === 'analyst') {
      const a = fc.analysts[r.a]; let host = ''; try { host = new URL(a.url).hostname.replace(/^www\./, ''); } catch (e) { host = a.url; }
      return ['Cel: ' + a.label, 'Opublikowano: ' + dataPl(ms(a.date)) + ' · horyzont ' + a.horizon + ' (do ' + dataPl(ms(a.target_date)) + ')',
        'Szansa wg modelu na ≥ cel: ' + pct(a.model_p_ge_target) + ' (' + a.ratio_to_spot.toFixed(1).replace('.', ',') + '× obecna cena)',
        'Przed spadkiem do ~43 tys. $? ' + a.predates_drop, 'Źródło: ' + host + ' (kliknij, aby otworzyć)'];
    }
    if (d.fc === 'scen') {
      if (r.h < 0) return ['Cena: ' + usd(r.y)];
      const h = fc.horizons[r.h];
      return [d.fcNazwa.toUpperCase() + ': ' + usdK(r.y) + ' (' + zmianaPct(r.y) + ')',
        d.fcKlucz === 'base' ? 'Base = mediana modelu' : (d.fcKlucz === 'bear' ? 'Bear = 10. percentyl modelu' : 'Bull = 90. percentyl modelu'),
        'Przedział 50%: ' + usdK(h.model.q['0.25']) + ' – ' + usdK(h.model.q['0.75']),
        'Pewność: ' + h.confidence.label, 'Prognoza modelu – nie fakt'];
    }
    const i = r.i, F = fc.fan, S0 = fc.meta.anchor_price;
    const g = (k) => (i < 0 ? S0 : F['q' + k][i]);
    return ['Percentyle modelu (rozkład, nie pewnik):', 'p90: ' + usdK(g('0.9')), 'p75: ' + usdK(g('0.75')), 'mediana: ' + usdK(g('0.5')), 'p25: ' + usdK(g('0.25')), 'p10: ' + usdK(g('0.1'))];
  }

  const pluginProgn = {
    id: 'prognoza',
    beforeDatasetsDraw(c) {
      if (!fc || !progOn) return;
      const { ctx, chartArea: a, scales: { x } } = c;
      const px = x.getPixelForValue(ms(fc.meta.anchor_date));
      if (px > a.right) return;
      ctx.save();
      ctx.beginPath(); ctx.rect(a.left, a.top, a.right - a.left, a.bottom - a.top); ctx.clip();
      const l = Math.max(px, a.left);
      ctx.fillStyle = 'rgba(255,209,102,0.045)'; ctx.fillRect(l, a.top, a.right - l, a.bottom - a.top);
      if (px >= a.left) { ctx.strokeStyle = 'rgba(255,209,102,0.55)'; ctx.setLineDash([3, 4]); ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(px, a.top); ctx.lineTo(px, a.bottom); ctx.stroke(); }
      ctx.setLineDash([]);
      ctx.fillStyle = 'rgba(255,209,102,0.85)'; ctx.font = '600 11px system-ui, sans-serif'; ctx.textBaseline = 'top';
      const t = 'PROGNOZA – nie fakt';
      const tw = ctx.measureText(t).width;
      if (a.right - l > tw + 14) ctx.fillText(t, l + 7, a.top + 6);
      ctx.restore();
    },
    afterDatasetsDraw(c) { // słupki zakresów (np. CoinShares 60–90 tys. $)
      if (!fc || !progOn) return;
      const idx = c.data.datasets.findIndex((d) => d.fc === 'analyst'); if (idx < 0) return;
      const { ctx, chartArea: a, scales: { x, y } } = c;
      ctx.save(); ctx.beginPath(); ctx.rect(a.left, a.top, a.right - a.left, a.bottom - a.top); ctx.clip();
      ctx.strokeStyle = '#b8862b'; ctx.lineWidth = 2;
      fc.analysts.forEach((an) => {
        if (an.low == null || an.high == null) return;
        const px = x.getPixelForValue(ms(an.target_date));
        ctx.beginPath(); ctx.moveTo(px, y.getPixelForValue(an.low)); ctx.lineTo(px, y.getPixelForValue(an.high)); ctx.stroke();
        [an.low, an.high].forEach((v) => { const py = y.getPixelForValue(v); ctx.beginPath(); ctx.moveTo(px - 4, py); ctx.lineTo(px + 4, py); ctx.stroke(); });
      });
      ctx.restore();
    }
  };

  // ---------- sekcja z tabelami ----------
  function link(u, t) { return '<a href="' + escapeHtml(u) + '" target="_blank" rel="noopener">' + escapeHtml(t) + '</a>'; }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } }
  function rysujPrognozy() {
    const M = fc.meta, H = fc.horizons;
    $('prognozy').hidden = false; $('lab-prog').hidden = false; $('btn-prog').hidden = false; $('baner-prog').hidden = !progOn; $('leg-prog').hidden = !progOn;
    $('prog-uwaga').innerHTML = '<b>Prognozy, nie fakty – i nie porada inwestycyjna.</b> Prawdopodobieństwa pochodzą z modelu opartego na historii cen i mogą się mocno mylić. Przedziały pokazują rozrzut możliwych cen, a nie to, gdzie cena „będzie”. Cele analityków to cudze opinie, w dużej części sprzed obecnego spadku.';
    $('prog-wstep').innerHTML = 'Punkt wyjścia: <b>' + usd(M.anchor_price) + '</b> (' + dataPl(ms(M.anchor_date)) + ', ostatnie zamknięcie dzienne z danych na wykresie). Dane prognoz wyliczono i zebrano <b>' + dataPl(ms(M.generated.slice(0, 10))) + '</b> – nie odświeżają się same; wykres pokazuje je jako osobną warstwę na prawo od ostatniej ceny (przełącznik „Prognozy” i przycisk „Prognoza” nad wykresem). To o ' + nf1.format((1 - M.anchor_price / M.ath_close) * 100) + '% mniej niż rekord zamknięcia (' + usd(M.ath_close) + ').';
    $('tab-prog').innerHTML = H.map((h) => {
      const q = h.model.q, b = h.model.backtest, an = h.analysts;
      const ak = an && an.median ? '<b>' + usdK(an.median) + '</b><small>' + (an.n > 1 ? 'n=' + an.n + ', ' + usdK(an.min) + '–' + usdK(an.max) : 'n=1') + '</small>' : '<span style="color:var(--tekst-slaby)">brak wiarygodnych celów</span>';
      const klasa = h.confidence.label.replace(' ', '-');
      const prob = 'P(wyżej niż dziś) ' + pct(h.model.p_up) + '<br>P(> 100 tys. $) ' + pct(h.model.p_gt_100k) + '<br>P(< 30 tys. $) ' + pct(h.model.p_lt_30k);
      return '<tr><td data-l="Horyzont"><b>' + escapeHtml(h.label) + '</b><br><small style="color:var(--tekst-slaby)">' + dataPl(ms(h.date)) + '</small></td>' +
        '<td class="n bear" data-l="Bear (p10)">' + usdK(q['0.1']) + '<small>' + zmianaPct(q['0.1']) + '</small></td>' +
        '<td class="n base" data-l="Base (mediana)">' + usdK(q['0.5']) + '<small>' + zmianaPct(q['0.5']) + '</small></td>' +
        '<td class="n bull" data-l="Bull (p90)">' + usdK(q['0.9']) + '<small>' + zmianaPct(q['0.9']) + '</small></td>' +
        '<td class="n" data-l="Przedział 50%">' + usdK(q['0.25']) + ' – ' + usdK(q['0.75']) + '</td>' +
        '<td class="n" data-l="Przedział 80%">' + usdK(q['0.1']) + ' – ' + usdK(q['0.9']) + '</td>' +
        '<td class="n" data-l="Analitycy">' + ak + '</td>' +
        '<td class="pew" data-l="Pewność"><span class="pewnosc ' + klasa + '">' + escapeHtml(h.confidence.label) + '</span><div class="male" style="margin-top:4px">' + prob + '<br>backtest: przedział 80% trafiał w ' + pct(b.cov80) + ' przypadków</div></td>' +
        '<td class="tekst-kol" data-l="Uzasadnienie">' + escapeHtml(h.justification) + '</td></tr>';
    }).join('');
    $('prog-regula').innerHTML = '<b>Reguła scenariuszy:</b> ' + escapeHtml(M.rule_scenarios) + '<br><b>Pewność:</b> ' + escapeHtml(M.confidence_rule);
    // analitycy
    $('tab-analitycy').innerHTML = fc.analysts.map((a) =>
      '<tr><td data-l="Kto"><b>' + escapeHtml(a.who) + '</b></td><td data-l="Data publikacji">' + dataPl(ms(a.date)) + '</td>' +
      '<td class="n" data-l="Cel">' + (a.low != null ? usdK(a.low) + '–' + usdK(a.high) + ' (środek ' + usdK(a.target) + ')' : usdK(a.target)) + '<small>' + escapeHtml(a.label) + '</small></td>' +
      '<td data-l="Horyzont">' + a.horizon + '<br><small style="color:var(--tekst-slaby)">do ' + dataPl(ms(a.target_date)) + '</small></td>' +
      '<td class="n" data-l="Szansa wg modelu">' + pct(a.model_p_ge_target) + '<small>≥ cel, ' + a.ratio_to_spot.toFixed(1).replace('.', ',') + '× cena</small></td>' +
      '<td class="tekst-kol" data-l="Uwagi"><small>Przed spadkiem do ~43 tys. $: ' + escapeHtml(a.predates_drop) + '. ' + escapeHtml(a.note) + '</small></td>' +
      '<td data-l="Źródło">' + link(a.url, host(a.url) + ' ↗') + (a.alt_url ? '<br>' + link(a.alt_url, host(a.alt_url) + ' ↗') : '') + '</td></tr>').join('');
    // odniesienia
    const PM = M.polymarket, KS = M.kalshi;
    $('tab-ref').innerHTML = H.map((h) => {
      const o = h.ref_options, ca = h.ref_cycle && h.ref_cycle.halving_aligned, pl = h.ref_power_law;
      const opt = o ? usdK(o.q['0.25']) + ' – ' + usdK(o.q['0.75']) + '<small>zmienność ATM ok. ' + Math.round(o.atm_iv * 100) + '%</small>' : '<span style="color:var(--tekst-slaby)">brak opcji na ten horyzont</span>';
      let rynek = '<span style="color:var(--tekst-slaby)">–</span>';
      if (h.id === '1M' && h.ref_kalshi) {
        const k = h.ref_kalshi.q;
        rynek = 'Kalshi (1.01.2027): mediana ' + usdK(k['0.5']) + ', 25–75%: ' + usdK(k['0.25']) + '–' + usdK(k['0.75']) + ', 10%: ' + usdK(k['0.1']) + '<small>Polymarket: ' + pct(PM.touch_2026.low_35k) + ' szans na dotknięcie 35 tys. $ do końca 2026 (model: ' + pct(PM.model_touch_2026.low_35k) + ')</small>';
      } else if (h.id === '3M') rynek = 'Polymarket: ' + pct(PM.hit_150k['by_2027-03-31']) + ' szans na dotknięcie 150 tys. $ do 31.03.2027<small>mała płynność</small>';
      else if (h.id === '6M') rynek = 'Polymarket: ' + pct(PM.hit_150k['by_2027-06-30']) + ' szans na dotknięcie 150 tys. $ do 30.06.2027<small>mała płynność</small>';
      else if (h.id === '1Y') rynek = 'Polymarket: ' + pct(PM.hit_150k['by_2027-12-31']) + ' szans na dotknięcie 150 tys. $ do 31.12.2027<small>mała płynność; model: ' + pct(PM.model_hit_150k['by_2027-12-31']) + '</small>';
      const fh = h.model.q_fullhist;
      const cyc = ca ? '×' + ca.min_ratio.toFixed(1).replace('.', ',') + ' – ×' + ca.max_ratio.toFixed(1).replace('.', ',') + '<small>→ ' + usdK(ca.price_min) + ' – ' + usdK(ca.price_max) + '</small>' : '–';
      return '<tr><td data-l="Horyzont"><b>' + escapeHtml(h.label) + '</b></td><td class="n" data-l="Opcje Deribit">' + opt + '</td><td class="n" data-l="Rynek predykcji" style="white-space:normal">' + rynek + '</td>' +
        '<td class="n" data-l="Model: cała historia">' + usdK(fh['0.1']) + ' – ' + usdK(fh['0.9']) + '<small>mediana ' + usdK(fh['0.5']) + '</small></td>' +
        '<td class="n" data-l="Analogi cykli">' + cyc + '</td>' +
        '<td class="n" data-l="Power law">' + usdK(pl.fair) + '<small>pasmo 10–90%: ' + usdK(pl.q10) + '–' + usdK(pl.q90) + '</small></td></tr>';
    }).join('');
    rysujMetody();
  }
  function rysujMetody() {
    const M = fc.meta, mo = M.model, v = mo.vol_annualized, bt = mo.backtest['4y'];
    const wiersze = ['1M', '3M', '6M', '1Y', '2Y', '3Y'].map((k) => '<tr><td>' + k + '</td><td>' + bt[k].n + '</td><td>' + pct(bt[k].cov50) + '</td><td>' + pct(bt[k].cov80) + '</td><td>' + bt[k].std.toFixed(2).replace('.', ',') + '</td></tr>').join('');
    const alt = Object.entries(mo.alt_models_rejected).map(([k, t]) => '<li><b>' + escapeHtml(k) + ':</b> ' + escapeHtml(t) + '</li>').join('');
    const PL = M.power_law, CY = M.cycle_analogue, OP = M.options;
    const kontekst = fc.context.map((c) => '<li><b>' + escapeHtml(c.who) + '</b> (' + dataPl(ms(c.date)) + '): ' + escapeHtml(c.text) + ' ' + link(c.url, host(c.url) + ' ↗') + (c.alt_url ? ' ' + link(c.alt_url, host(c.alt_url) + ' ↗') : '') + '</li>').join('');
    const onchain = fc.onchain.map((c) => '<li><b>' + escapeHtml(c.name) + ':</b> ' + escapeHtml(c.text) + ' (' + dataPl(ms(c.date)) + ') ' + link(c.url, host(c.url) + ' ↗') + '</li>').join('');
    const odrz = fc.dropped.map((c) => '<li><b>' + escapeHtml(c.who) + ':</b> ' + escapeHtml(c.why) + (c.url ? ' ' + link(c.url, host(c.url) + ' ↗') : '') + '</li>').join('');
    const nied = fc.unreachable.map((c) => '<li>' + escapeHtml(c) + '</li>').join('');
    $('prog-metody').innerHTML =
      '<h3>Metodologia i źródła prognoz</h3>' +
      '<details open><summary>1. Model statystyczny (podstawa scenariuszy)</summary><ul>' +
      '<li><b>' + escapeHtml(mo.name) + '</b>: ' + nfInt.format(mo.paths) + ' ścieżek, średni blok ' + mo.mean_block_days + ' dni (zachowuje grupowanie zmienności), okno: ' + escapeHtml(mo.window) + ', dryf: ' + escapeHtml(mo.drift) + '. Zmienność roczna: 4 lata ' + Math.round(v['4y'] * 100) + '%, 1 rok ' + Math.round(v['1y'] * 100) + '%, 90 dni ' + Math.round(v['90d'] * 100) + '%, 30 dni ' + Math.round(v['30d'] * 100) + '%, od 2012 r. ' + Math.round(v['full_2012+'] * 100) + '%.</li>' +
      '<li><b>Dlaczego 4 lata:</b> ' + escapeHtml(mo.why_4y) + ' Wariant z całej historii jest w tabeli odniesień.</li>' +
      '<li><b>Dlaczego dryf 0:</b> nie zakładamy ani średniego wzrostu, ani spadku – mediana modelu to cena dzisiejsza. Wzrost, który BTC historycznie notował, jest w przedziałach (prawy ogon), ale nie w „bazie”.</li>' +
      '<li><b>Ograniczenie:</b> ' + escapeHtml(mo.caveat) + '</li></ul>' +
      '<div class="tabela"><table><thead><tr><th>Horyzont</th><th>Liczba testów</th><th>Trafienia w przedział 50%</th><th>Trafienia w przedział 80%</th><th>Odch. std. znormalizowanych wyników (ideał 1,0)</th></tr></thead><tbody>' + wiersze + '</tbody></table></div>' +
      '<p class="male">Backtest (uproszczony, lognormalny, z tą samą zmiennością z ostatnich 4 lat i dryfem 0): co 5 dni od 2016 r. liczono przedział z danych dostępnych wtedy i sprawdzano, czy realna cena po horyzoncie się w nim zmieściła. Idealny wynik: 50% i 80%. Testy nakładają się na siebie, a dla 2–3 lat obejmują tylko 1–2 cykle, więc kalibracja na tych horyzontach jest słabo potwierdzona. Dodatkowo przy modelu bootstrap (kroki co 30 dni od 2016 r.) przedział 80% trafiał w 87% / 80% / 76% / 74% przypadków dla 1M / 3M / 6M / 1Y.</p>' +
      '<ul>' + alt + '</ul></details>' +
      '<details><summary>2. Scenariusze, prawdopodobieństwa i pewność</summary><ul><li>' + escapeHtml(M.rule_scenarios) + '</li><li>' + escapeHtml(M.confidence_rule) + '</li><li>Prawdopodobieństwa w tabeli (np. P(wyżej niż dziś)) pochodzą z modelu, a nie z opinii; „szansa wg modelu” przy celach analityków to P(cena ≥ cel) na najbliższym horyzoncie.</li></ul></details>' +
      '<details><summary>3. Punkty odniesienia</summary><ul>' +
      '<li><b>Opcje Deribit:</b> ' + escapeHtml(OP.method) + ' Dane: indeks ' + usd(OP.index_price) + ', DVOL ' + nf1.format(OP.dvol_close_latest) + ' (tydzień temu ' + nf1.format(OP.dvol_close_7d_ago) + ').</li>' +
      '<li><b>Kalshi</b> – ' + escapeHtml(M.kalshi.what) + ' (zdarzenie ' + escapeHtml(M.kalshi.event) + ', publiczne API Kalshi, środek spreadu bid/ask; suma prawdopodobieństw przedziałów ' + M.kalshi.prob_sum_raw.toFixed(3).replace('.', ',') + ' – znormalizowano do 1). <b>Polymarket</b> – ' + link(M.polymarket.url_touch, 'dotknięcie progów do końca 2026') + ', ' + link(M.polymarket.url_150k, '150 tys. $') + '. Rynki predykcji mają premię za „loteryjne” ogony i bywają mało płynne.</li>' +
      '<li><b>Power law</b> (log10 ceny vs log10 dni od 3.01.2009, dopasowanie od ' + dataPl(ms(PL.fit_start)) + '): nachylenie ' + PL.slope.toFixed(2).replace('.', ',') + ', odch. std. reszt ' + PL.resid_std_log10.toFixed(2).replace('.', ',') + ' (log10). Dziś cena leży na ok. ' + pct(PL.pct_resid_now) + ' percentylu reszt. ' + escapeHtml(PL.note) + ' To wzór dopasowany do przeszłości (in-sample) – nie bierzemy go za podstawę.</li>' +
      '<li><b>Analogi cykli po halvingu:</b> dziś mija ' + CY.days_since_halving + ' dni od halvingu (kwiecień 2024) i ' + CY.days_since_peak + ' dni od szczytu zamknięcia. Dla trzech poprzednich cykli (' + CY.halving_aligned.map((c) => dataPl(ms(c.aligned_date))).join(', ') + ' – odpowiadające dni po halvingu) policzono, o ile wzrosła cena po 1M…3Y. ' + escapeHtml(CY.note) + '</li>' +
      '<li><b>Stock-to-flow (PlanB):</b> model S2F wskazywał cenę modelową ok. 1,62 mln $ wobec ok. 59,8 tys. $ w listopadzie (wg TokenPost) – uchodzi za obalony, więc <b>nie jest używany</b> w prognozach. PlanB nie podaje obecnie celu liczbowego (opis w sekcji 4).</li></ul></details>' +
      '<details><summary>4. Analitycy – źródła i kontekst rynkowy</summary><ul>' + kontekst + '</ul><p class="male">Kontekst on-chain:</p><ul>' + onchain + '</ul></details>' +
      '<details><summary>5. Pominięte źródła i niedostępne linki</summary><ul>' + odrz + '</ul><p class="male">Linki, które mogą nie otworzyć się automatycznie:</p><ul>' + nied + '</ul></details>';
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
    for (const t of fcTablice()) zbiory.push(t);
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
    if (fc && progOn) {
      let bf = null, bfd = 14 * 14;
      c.data.datasets.forEach((d, di) => {
        if (d.fc !== 'analyst' && d.fc !== 'scen') return;
        c.getDatasetMeta(di).data.forEach((el, i) => {
          if (d.fc === 'scen' && i === 0) return;
          const dx = el.x - pos.x, dy = el.y - pos.y, dd = dx * dx + dy * dy; if (dd < bfd) { bfd = dd; bf = { element: el, datasetIndex: di, index: i }; }
        });
      });
      if (bf) return [bf];
    }
    const xv = c.scales.x.getValueForPixel(pos.x);
    if (fc && progOn && xv > ceny[ceny.length - 1].x) {
      const mi = c.data.datasets.findIndex((d) => d.fc === 'med');
      const mm = c.getDatasetMeta(mi); const dd = c.data.datasets[mi].data;
      let bi = 0, bd2 = Infinity;
      dd.forEach((p, i) => { const d2 = Math.abs(p.x - xv); if (d2 < bd2) { bd2 = d2; bi = i; } });
      return mm.data[bi] ? [{ element: mm.data[bi], datasetIndex: mi, index: bi }] : [];
    }
    const i = szukaj(ceny, xv);
    if (i < 0) return [];
    const m1 = c.getDatasetMeta(1);
    return m1.data[i] ? [{ element: m1.data[i], datasetIndex: 1, index: i }] : [];
  };

  function zdarzenieZ(item) { return zdarzenia[item.raw.id]; }

  // ================= FEAR & GREED na głównym wykresie (dane z btc-fng.js, zdarzenie 'fng-dane') =================
  let fngDane = [];   // [{x, v, c}]
  const FNG_PASMA = [
    { od: 0, do: 26, k: '#e5484d' }, { od: 26, do: 47, k: '#f28c28' }, { od: 47, do: 55, k: '#e8c547' },
    { od: 55, do: 76, k: '#8bc34a' }, { od: 76, do: 100, k: '#2ecc71' }
  ];
  const FNG_PL = { 'Extreme Fear': 'skrajny strach', 'Fear': 'strach', 'Neutral': 'neutralny', 'Greed': 'chciwość', 'Extreme Greed': 'skrajna chciwość' };
  function fngKolor(v) { for (const p of FNG_PASMA) if (v < p.do) return p.k; return FNG_PASMA[4].k; }
  function fngIdx() { return chart ? chart.data.datasets.findIndex((d) => d.fng) : -1; }
  function fngWidoczny() { const cb = $('pok-fng'); return !!(cb && cb.checked && fngDane.length); }
  function fngDataset() {
    return {
      type: 'line', fng: true, label: 'Fear & Greed', yAxisID: 'yf', parsing: false, normalized: true,
      data: fngDane.map((p) => ({ x: p.x, y: p.v, c: p.c })),
      borderColor: '#a9b6c3', borderWidth: 1.3, pointRadius: 0, pointHitRadius: 0, pointHoverRadius: 0,
      segment: { borderColor: (c) => fngKolor(c.p1.parsed.y) }, tension: 0, order: 1, hidden: !fngWidoczny()
    };
  }
  function fngWDniu(x) { // wpis indeksu z tego samego dnia UTC (bez przenoszenia starszych wartości)
    const i = szukaj(fngDane, x);
    return i >= 0 && fngDane[i].x === Math.floor(x / DZIEN) * DZIEN ? fngDane[i] : null;
  }
  function fngLinia(x) {
    if (!fngWidoczny()) return null;
    const p = fngWDniu(x);
    if (!p) return x < (fngDane[0] ? fngDane[0].x : Infinity) ? 'Fear & Greed: brak danych (indeks od ' + dataPl(fngDane[0].x) + ')' : null;
    return 'Fear & Greed: ' + p.v + ' – ' + p.c + (FNG_PL[p.c] ? ' (' + FNG_PL[p.c] + ')' : '');
  }
  function ustawFngWidocznosc() {
    if (!chart) return;
    const d = fngIdx(); const on = fngWidoczny();
    if (d >= 0) chart.data.datasets[d].hidden = !on;
    chart.options.scales.yf.display = on;
    chart.update('none');
  }
  const fngPasma = {
    id: 'fngPasmaGlowny',
    beforeDatasetsDraw(c) {
      const yf = c.scales.yf, a = c.chartArea;
      if (!yf || !a || !fngWidoczny()) return;
      const ctx = c.ctx;
      ctx.save();
      ctx.beginPath(); ctx.rect(a.left, a.top, a.right - a.left, a.bottom - a.top); ctx.clip();
      for (const p of FNG_PASMA) {
        const y1 = yf.getPixelForValue(p.do), y2 = yf.getPixelForValue(p.od);
        ctx.fillStyle = p.k + '12'; // ok. 7% krycia – kurs pozostaje czytelny
        ctx.fillRect(a.left, y1, a.right - a.left, y2 - y1);
      }
      ctx.restore();
    }
  };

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
        ].concat(fc ? fcDatasets() : []).concat([fngDataset()])
      },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        interaction: { mode: 'btc', intersect: false },
        layout: { padding: { right: 6 } },
        scales: {
          x: {
            type: 'time', min: minX, max: fc ? fcKoniec() : maxX,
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
          },
          yf: {
            type: 'linear', position: 'left', min: 0, max: 100, display: fngWidoczny(),
            afterFit: (sc) => { sc.width = Math.max(sc.width, 34); },
            ticks: { stepSize: 25, color: (c) => fngKolor(c.tick.value >= 100 ? 99 : c.tick.value), font: { size: 11 } },
            grid: { drawOnChartArea: false },
            title: { display: true, text: 'Fear & Greed', color: kTekst, font: { size: 11 } }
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
                if (it.dataset.fc) return fcTooltipTytul(it);
                if (it.datasetIndex === 0) { const e = zdarzenieZ(it); return dataPl(e.x) + ' · ' + e.title; }
                return dataPl(it.raw.x);
              },
              label: (it) => {
                if (it.dataset.fc) return fcTooltipLinie(it);
                if (it.datasetIndex === 0) {
                  const e = zdarzenieZ(it);
                  const lines = ['Kategoria: ' + KAT[e.category].n, 'Cena (zamknięcie): ' + usd(e.price)];
                  const fe = fngLinia(e.x); if (fe) lines.push(fe);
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
                const fl = fngLinia(it.raw.x); if (fl) lines.push(fl);
                return lines;
              },
              labelTextColor: (it) => (it.dataset.fc ? '#ffe9b0' : it.datasetIndex === 0 ? '#c3ced9' : '#e4e9ef')
            }
          },
          zoom: {
            limits: { x: { min: minX, max: fc ? fcKoniec() : maxX, minRange: 14 * DZIEN } },
            pan: { enabled: true, mode: 'x', onPanComplete: () => { odznaczZakres(); dopasujY(); } },
            zoom: { wheel: { enabled: true, speed: 0.12 }, pinch: { enabled: true }, mode: 'x', onZoomComplete: () => { odznaczZakres(); dopasujY(); } }
          }
        },
        onHover: (evt, els) => {
          const el = els.find((x) => x.datasetIndex === 0);
          const id = el ? chart.data.datasets[0].data[el.index].id : null;
          const afh = els.some((x) => chart.data.datasets[x.datasetIndex].fc === 'analyst');
          evt.native && (evt.native.target.style.cursor = (el || afh) ? 'pointer' : 'default');
          if (id !== najechanyId) { najechanyId = id; podswietlListe(id, id != null); chart.update('none'); }
        },
        onClick: (evt, els) => {
          const af = els.find((x) => chart.data.datasets[x.datasetIndex].fc === 'analyst');
          if (af) { const a = fc.analysts[chart.data.datasets[af.datasetIndex].data[af.index].a]; window.open(a.url, '_blank', 'noopener'); return; }
          const el = els.find((x) => x.datasetIndex === 0);
          if (el) ustawAktywny(chart.data.datasets[0].data[el.index].id, true);
        }
      },
      plugins: [fngPasma, pionowe, pluginProgn]
    });
    dopasujY();
  }

  function odznaczZakres() {
    document.querySelectorAll('#zakres button').forEach((b) => b.setAttribute('aria-pressed', 'false'));
    $('cykl').classList.remove('wybrany');
  }
  function ustawZakres(min, max) {
    const minX = ceny[0].x, maxX = fcKoniec();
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
      if (b.dataset.v === 'all') ustawZakres(ceny[0].x, fcKoniec());
      else if (b.dataset.v === 'prog') { if (!progOn) fcZaznaczProgn(true); ustawZakres(maxX - 400 * DZIEN, fcKoniec()); }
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
      ustawZakres(ceny[0].x, fcKoniec());
    });
    $('pok-prog').addEventListener('change', () => fcZaznaczProgn($('pok-prog').checked));
    $('pok-wma').addEventListener('change', () => { chart.data.datasets[2].hidden = !$('pok-wma').checked; dopasujY(); });
    $('pok-rp').addEventListener('change', () => { chart.data.datasets[3].hidden = !$('pok-rp').checked; dopasujY(); });
    $('pok-fng').addEventListener('change', ustawFngWidocznosc);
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
    chart.options.plugins.zoom.limits.x.max = fcKoniec();
    chart.data.datasets[1].data = ceny;
    chart.update('none');
    statystyki(); status();
  }

  document.addEventListener('fng-dane', (ev) => {
    const arr = ev.detail && ev.detail.fng;
    if (!Array.isArray(arr) || !arr.length) return;
    fngDane = arr;
    if (!chart) return;
    const d = fngIdx(); if (d < 0) return;
    chart.data.datasets[d].data = fngDane.map((p) => ({ x: p.x, y: p.v, c: p.c }));
    ustawFngWidocznosc();
  });

  async function start() {
    try {
      const [d, ev, fcd] = await Promise.all([pobierzJson('data/btc-daily.json', 15000), pobierzJson('data/btc-events.json', 15000), pobierzJson('data/btc-forecasts.json', 15000).catch(() => null)]);
      fc = fcd && fcd.horizons && fcd.fan ? fcd : null;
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
    if (fc) { rysujPrognozy(); ustawZakres(ceny[0].x, fcKoniec()); }
    odswiezLive();
    setInterval(odswiezLive, 5 * 60 * 1000);
  }
  start();
})();
