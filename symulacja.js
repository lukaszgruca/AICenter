// Symulacja – klocek 1: agenci z portfelem, dochodem i wydatkami. Nic więcej.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  const zl = v => Math.round(v).toLocaleString('pl-PL') + ' zł';
  const KOLOR = { plus: '#3ddc84', minus: '#ff6b6b', zero: '#ffd166', dlug: '#ff3b3b' };

  let agenci = [], miesiac = 0, horyzont = 120, tempo = 1, gra = false, akumulator = 0, ostatni = 0, wybrany = null;
  let p = null;

  function los(a, b) { return Math.round((a + Math.random() * (b - a)) / 100) * 100; }

  function czytajParametry() {
    const v = id => Number($(id).value);
    const q = { n: v('pN'), portfel: v('pPortfel'), dMin: v('pDochMin'), dMax: v('pDochMax'), wMin: v('pWydMin'), wMax: v('pWydMax') };
    let blad = '';
    if (!(q.n >= 50 && q.n <= 500)) blad = 'Liczba agentów musi być w zakresie 50–500.';
    else if (![q.portfel, q.dMin, q.dMax, q.wMin, q.wMax].every(x => Number.isFinite(x) && x >= 0)) blad = 'Kwoty muszą być liczbami ≥ 0.';
    else if (q.dMin > q.dMax) blad = 'Dochód: min nie może być większy niż max.';
    else if (q.wMin > q.wMax) blad = 'Wydatki: min nie może być większe niż max.';
    $('bladp').textContent = blad;
    if (blad) return null;
    q.n = Math.round(q.n);
    return q;
  }

  function nowaPopulacja() {
    const q = czytajParametry();
    if (!q) return false;
    p = q;
    agenci = [];
    for (let i = 0; i < p.n; i++) {
      const kat = Math.random() * Math.PI * 2, szyb = 0.004 + Math.random() * 0.006;
      agenci.push({ id: i + 1, portfel: p.portfel, dochod: los(p.dMin, p.dMax), wydatki: los(p.wMin, p.wMax),
        x: 0.03 + Math.random() * 0.94, y: 0.04 + Math.random() * 0.92, vx: Math.cos(kat) * szyb, vy: Math.sin(kat) * szyb });
    }
    miesiac = 0; wybrany = null; $('dymek').hidden = true;
    historia.length = 0; zapiszHistorie();
    ustawGre(false);
    odswiez();
    return true;
  }

  function krok() {
    if (miesiac >= horyzont) return;
    for (const a of agenci) a.portfel += a.dochod - a.wydatki;
    miesiac++;
    zapiszHistorie();
    if (miesiac >= horyzont) ustawGre(false);
  }

  // ---------- historia i wykres ----------
  const historia = [];
  function zapiszHistorie() {
    let suma = 0, pow = 0;
    for (const a of agenci) { suma += a.portfel; if (a.portfel > 0) pow++; }
    historia.push({ m: miesiac, sredni: agenci.length ? suma / agenci.length : 0, pow, niepow: agenci.length - pow });
  }
  const etykieta = m => m === 0 ? 'start' : (m % 12 === 0 ? 'rok ' + (m / 12) : 'r' + (Math.floor(m / 12) + 1) + ' m' + (m % 12));
  let wykres = null;
  function stworzWykres() {
    if (!window.Chart) return;
    Chart.defaults.color = '#a9b6c3'; Chart.defaults.borderColor = '#243041';
    wykres = new Chart($('wykres'), {
      type: 'line',
      data: { labels: [], datasets: [
        { label: 'Średni portfel', data: [], yAxisID: 'y', borderColor: '#8fc1ff', backgroundColor: '#8fc1ff', borderWidth: 2.5, pointRadius: 0, tension: 0.15 },
        { label: 'Agenci z portfelem > 0', data: [], yAxisID: 'y1', borderColor: '#3ddc84', backgroundColor: '#3ddc84', borderWidth: 2, pointRadius: 0, stepped: true },
        { label: 'Agenci z portfelem ≤ 0', data: [], yAxisID: 'y1', borderColor: '#ff6b6b', backgroundColor: '#ff6b6b', borderWidth: 2, pointRadius: 0, stepped: true }
      ] },
      options: {
        animation: false, responsive: true, maintainAspectRatio: false, interaction: { mode: 'index', intersect: false },
        plugins: { legend: { labels: { boxWidth: 12, usePointStyle: true } },
          tooltip: { callbacks: { label: c => c.datasetIndex === 0 ? ' Średni portfel: ' + zl(c.parsed.y) : ' ' + c.dataset.label + ': ' + c.parsed.y } } },
        scales: {
          x: { ticks: { maxTicksLimit: 16, autoSkip: true, maxRotation: 0 }, grid: { color: '#1d2733' } },
          y: { position: 'left', title: { display: window.innerWidth > 600, text: 'Średni portfel (zł)' }, ticks: { callback: v => Number(v).toLocaleString('pl-PL') }, grid: { color: '#1d2733' } },
          y1: { position: 'right', min: 0, title: { display: window.innerWidth > 600, text: 'Liczba agentów' }, grid: { drawOnChartArea: false } }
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
    wykres.data.datasets[0].data = d0; wykres.data.datasets[1].data = d1; wykres.data.datasets[2].data = d2;
    wykres.options.scales.y1.max = Math.max(agenci.length, 1);
    wykres.update('none');
  }

  // ---------- odczyty ----------
  function odswiez() {
    let plus = 0, minus = 0, zero = 0, suma = 0;
    for (const a of agenci) { const b = a.dochod - a.wydatki; if (b > 0) plus++; else if (b < 0) minus++; if (a.portfel <= 0) zero++; suma += a.portfel; }
    const lata = Math.floor(miesiac / 12), mies = miesiac % 12;
    $('kCzas').textContent = miesiac < 12 ? miesiac + ' mies.' : lata + ' l. ' + mies + ' mies.';
    $('kPlus').textContent = plus; $('kMinus').textContent = minus; $('kZero').textContent = zero;
    $('kSredni').textContent = zl(agenci.length ? suma / agenci.length : 0);
    const rok = miesiac === 0 ? 1 : (mies === 0 ? lata : lata + 1);
    $('zegar').textContent = 'Rok ' + rok + ', Miesiąc ' + (miesiac === 0 ? 0 : (mies === 0 ? 12 : mies));
    $('pasek').style.width = (100 * miesiac / horyzont) + '%';
    $('postep').textContent = miesiac + ' / ' + horyzont + ' mies.';
    $('bKrok').disabled = miesiac >= horyzont;
    $('bStart').disabled = miesiac >= horyzont;
    odswiezWykres();
    if (wybrany) pokazDymek(wybrany);
  }

  function ustawGre(v) {
    gra = v && miesiac < horyzont;
    $('bStart').textContent = gra ? '⏸ Pauza' : '▶ Start';
    akumulator = 0;
  }

  // ---------- piaskownica ----------
  const plotno = $('plotno'), ctx = plotno.getContext('2d');
  let W = 0, H = 0;
  function rozmiar() {
    const r = plotno.getBoundingClientRect(), dpr = window.devicePixelRatio || 1;
    W = r.width; H = r.height;
    plotno.width = Math.round(W * dpr); plotno.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  function promien(a, maks) {
    if (a.portfel <= 0) return 5;
    return 3.5 + 7.5 * Math.sqrt(Math.min(a.portfel / maks, 1));
  }
  function rysuj() {
    ctx.clearRect(0, 0, W, H);
    let maks = 1; for (const a of agenci) if (a.portfel > maks) maks = a.portfel;
    for (const a of agenci) {
      const b = a.dochod - a.wydatki, x = a.x * W, y = a.y * H, r = promien(a, maks);
      a._r = r;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      if (a.portfel <= 0) { ctx.lineWidth = 2; ctx.strokeStyle = KOLOR.dlug; ctx.stroke(); }
      else { ctx.fillStyle = b > 0 ? KOLOR.plus : b < 0 ? KOLOR.minus : KOLOR.zero; ctx.globalAlpha = 0.9; ctx.fill(); ctx.globalAlpha = 1; }
      if (a === wybrany) { ctx.beginPath(); ctx.arc(x, y, r + 4, 0, Math.PI * 2); ctx.lineWidth = 2; ctx.strokeStyle = '#ffffff'; ctx.stroke(); }
    }
  }
  function ruch() {
    for (const a of agenci) {
      a.x += a.vx * 0.12; a.y += a.vy * 0.12;
      if (a.x < 0.02 || a.x > 0.98) { a.vx = -a.vx; a.x = Math.min(0.98, Math.max(0.02, a.x)); }
      if (a.y < 0.03 || a.y > 0.97) { a.vy = -a.vy; a.y = Math.min(0.97, Math.max(0.03, a.y)); }
    }
  }

  function znajdz(ev) {
    const r = plotno.getBoundingClientRect(), mx = ev.clientX - r.left, my = ev.clientY - r.top;
    let naj = null, d = Infinity;
    for (const a of agenci) { const dd = Math.hypot(a.x * W - mx, a.y * H - my); if (dd < d) { d = dd; naj = a; } }
    return d <= Math.max(14, (naj && naj._r || 0) + 6) ? naj : null;
  }
  function pokazDymek(a) {
    const t = $('dymek'), b = a.dochod - a.wydatki;
    t.innerHTML = '<b>Agent #' + a.id + '</b><br>Portfel: ' + zl(a.portfel) + '<br>Dochód/mies.: ' + zl(a.dochod) +
      '<br>Wydatki/mies.: ' + zl(a.wydatki) + '<br>Bilans/mies.: <span class="' + (b > 0 ? 'zielony' : b < 0 ? 'czerwony' : '') + '">' + (b > 0 ? '+' : '') + zl(b) + '</span>';
    t.hidden = false;
    const x = a.x * W, y = a.y * H, tw = t.offsetWidth, th = t.offsetHeight;
    t.style.left = Math.max(6, Math.min(W - tw - 6, x + 14)) + 'px';
    t.style.top = Math.max(6, Math.min(H - th - 6, y - th - 10 < 6 ? y + 14 : y - th - 10)) + 'px';
  }
  let najechany = null;
  plotno.addEventListener('mousemove', ev => { najechany = znajdz(ev); const a = najechany || wybrany; if (a) pokazDymek(a); else $('dymek').hidden = true; });
  plotno.addEventListener('mouseleave', () => { najechany = null; if (wybrany) pokazDymek(wybrany); else $('dymek').hidden = true; });
  plotno.addEventListener('click', ev => { const a = znajdz(ev); wybrany = (a && a !== wybrany) ? a : (a ? null : null); if (wybrany) pokazDymek(wybrany); else $('dymek').hidden = true; });

  function petla(t) {
    const dt = ostatni ? Math.min(0.25, (t - ostatni) / 1000) : 0; ostatni = t;
    if (gra) {
      akumulator += dt * tempo;
      let zm = false;
      while (akumulator >= 1 && miesiac < horyzont) { akumulator -= 1; krok(); zm = true; }
      if (zm) odswiez();
    }
    ruch(); rysuj();
    const a = najechany || wybrany; if (a && !$('dymek').hidden) pokazDymek(a);
    requestAnimationFrame(petla);
  }

  // ---------- sterowanie ----------
  $('bStart').addEventListener('click', () => { ustawGre(!gra); if (gra) akumulator = 1; });
  $('bKrok').addEventListener('click', () => { ustawGre(false); krok(); odswiez(); });
  $('bReset').addEventListener('click', () => nowaPopulacja());
  function przelacznik(id, fn) {
    $(id).addEventListener('click', ev => {
      const b = ev.target.closest('button'); if (!b) return;
      for (const x of $(id).querySelectorAll('button')) x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      fn(Number(b.dataset.v));
    });
  }
  przelacznik('tempo', v => { tempo = v; });
  przelacznik('horyzont', v => {
    horyzont = v;
    if (miesiac > horyzont) nowaPopulacja();
    else { if (miesiac >= horyzont) ustawGre(false); odswiez(); }
  });
  for (const id of ['pN', 'pPortfel', 'pDochMin', 'pDochMax', 'pWydMin', 'pWydMax']) $(id).addEventListener('change', () => nowaPopulacja());

  window.addEventListener('resize', () => { rozmiar(); rysuj(); });
  rozmiar();
  stworzWykres();
  nowaPopulacja();
  requestAnimationFrame(petla);
  window.__sym = { stan: () => ({ miesiac, horyzont, tempo, gra, n: agenci.length, agenci: agenci.slice(0, 3).map(a => ({ id: a.id, portfel: a.portfel, dochod: a.dochod, wydatki: a.wydatki })) }) };
})();
