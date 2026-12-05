// Dane: kolory fabryczne, folie zmieniające kolor, pakiety body kitu.
// Źródła każdej pozycji są podane w polach `src` / `url` (pokazywane na stronie).

// ---------- kolory fabryczne Tesla Model 3 Highland ----------
// Wartości swatchy (RGB) to kolory publikowane przez carruler.com (stan 4.12.2026) — przybliżenie, nie lakier.
// Dostępność: evproved.com (opcje wg roku), teslaoracle.com 8.05.2026, wyborkierowcow.pl (cennik PL), carruler.com.
export const FACTORY = [
  { id: 'f_pearl', label: 'Pearl White Multi-Coat', pl: 'Biały perłowy', hex: '#f0f0f0', look: { metalness: 0.12, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.03, env: 1.0 },
    avail: 'Wszystkie wersje, w Polsce bez dopłaty (wg wyborkierowcow.pl, XII 2025). Wielowarstwowy lakier perłowy.' },
  { id: 'f_black', label: 'Diamond Black', pl: 'Czarny metalik', hex: '#0b0b0d', look: { metalness: 0.4, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.02, env: 1.1 },
    avail: 'Wszystkie wersje, w Polsce +5 800 zł (wg wyborkierowcow.pl, XII 2025). Czarny z drobinkami metalicznymi.' },
  { id: 'f_grey', label: 'Stealth Grey', pl: 'Grafitowy szary', hex: '#36373f', look: { metalness: 0.6, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.03, env: 1.1 },
    avail: 'Wszystkie wersje, w Polsce +5 800 zł (wg wyborkierowcow.pl, XII 2025).' },
  { id: 'f_silver', label: 'Quicksilver', pl: 'Srebrny', hex: '#c8c8c8', look: { metalness: 0.9, roughness: 0.26, clearcoat: 1, clearcoatRoughness: 0.03, env: 1.0 },
    avail: 'Premium i Performance (nie w wersji bazowej); w Polsce +9 000 zł (wg wyborkierowcow.pl, XII 2025).' },
  { id: 'f_red', label: 'Ultra Red', pl: 'Czerwony wielowarstwowy', hex: '#a70018', look: { metalness: 0.3, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, env: 1.0 },
    avail: 'Premium i Performance (nie w wersji bazowej); w Polsce +9 000 zł (wg wyborkierowcow.pl, XII 2025).' },
  { id: 'f_marine', label: 'Marine Blue', pl: 'Granatowy', hex: '#0a2555', look: { metalness: 0.5, roughness: 0.24, clearcoat: 1, clearcoatRoughness: 0.03, env: 1.1 },
    avail: 'Od 8.05.2026 zastępuje Deep Blue Metallic. W Europie na wersjach Premium i Performance, +1 300 € (Tesla Oracle). W USA tylko Premium.' },
  { id: 'f_frost', label: 'Frost Blue Metallic', pl: 'Jasnoniebieski metalik', hex: '#9dbce2', look: { metalness: 0.7, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.03, env: 1.0 }, usOnly: true,
    avail: 'Tylko Performance i tylko USA / Portoryko / Meksyk — NIE jest oferowany w Europie ani w Polsce (Tesla Oracle, 8.05.2026).' },
];
export const FACTORY_SOURCES = [
  ['Model 3 — kolory i dostępność wg wersji (2027)', 'https://carruler.com/cars/tesla/model-3/colors/'],
  ['Opcje Tesli wg roku modelowego (USA i Niemcy, 2026)', 'https://evproved.com/knowledge/models/options-by-year'],
  ['Marine Blue / Frost Blue — premiera 8.05.2026, dostępność', 'https://www.teslaoracle.com/2026/05/08/tesla-launches-new-blue-colors-for-model-y-and-model-3-upper-trims/'],
  ['Cennik w Polsce (kolory i dopłaty, XII 2025)', 'https://www.wyborkierowcow.pl/tesla-model-3-cena-wersje-cennik/'],
];

// ---------- folie jednolite (dawne kolory) ----------
export const SOLIDS = [
  { id: 'white', label: 'Biały',        hex: '#eeeeec' },
  { id: 'black', label: 'Czarny',       hex: '#0c0c0e' },
  { id: 'nardo', label: 'Szary Nardo',  hex: '#74777b' },
  { id: 'blue',  label: 'Niebieski',    hex: '#1d46b3' },
  { id: 'red',   label: 'Czerwony',     hex: '#b0121b' },
  { id: 'green', label: 'Zielony',      hex: '#245238' },
];

// ---------- folie zmieniające kolor ----------
// colors = [pod kątem prostym (patrzymy „w” panel), pośredni, pod ostrym kątem (krawędzie, skos)].
// Barwy wzorowane na oficjalnych nazwach/opisach (np. „Blue/Red”, „Silver/Green”). To przybliżenie — nie próbki z folii.
const AV_PDF = 'https://graphics.averydennison.com/content/dam/averydennison/graphics/ap/en/product-overview/ColorFlow%20Updated%20ProOv.pdf';
const AV_LIST = 'https://www.ndgraphics.com/yav117-sw-900-colorflow-cast-colour-shifting-wrap-film.html';
const M3_SERIES = 'https://www.3m.com.pt/3M/en_GB/p/d/b5005081006/';
const GLOSSFLIP = { metalness: 0.78, roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.02, env: 1.15 };
export const WRAPS = [
  { id: 'w_psy', brand: '3M', series: '2080', name: 'Gloss Flip Psychedelic', code: '2080-GP281', finish: 'połysk, flip', colors: ['#d8d2e8', '#69c9b8', '#b04fd0'],
    spec: 'Srebrny / pryzmatyczna tęcza (wg tabeli kolorów dystrybutora)',
    desc: 'Srebrzysta folia, która w zależności od kąta patrzenia przechodzi w zielenie, błękity i fiolety — najbardziej „tęczowy” flip w serii 3M 2080.',
    url: 'https://truelineautomotive.com/vinyl-wraps/3m-2080-gloss-flip-psychedelic-vinyl-wrap-gp281', photoUrl: M3_SERIES, look: GLOSSFLIP },
  { id: 'w_deepspace', brand: '3M', series: '2080', name: 'Gloss Flip Deep Space', code: '2080-GP278', finish: 'połysk, flip', colors: ['#14307f', '#5b2a96', '#9b6b3a'],
    spec: 'Niebieski / brąz / fiolet (wg tabeli kolorów dystrybutora; opisy sklepowe wymieniają też morski turkus)',
    desc: 'Głęboki granat, który pod kątem przechodzi w fiolet i brąz — „kosmiczny” efekt jak w lakierach chroma.',
    url: 'https://truelineautomotive.com/vinyl-wraps/3m-2080-gloss-flip-deep-space-vinyl-wrap-gp278', photoUrl: M3_SERIES, look: GLOSSFLIP },
  { id: 'w_electric', brand: '3M', series: '2080', name: 'Gloss Flip Electric Wave', code: '2080-GP287', finish: 'połysk, flip', colors: ['#0b5fd6', '#1fb4ee', '#2b2fb4'],
    spec: 'Lazurowy, przechodzący przez odcienie niebieskiego (opis dystrybutora rvinyl.com)',
    desc: 'Migotliwy lazur — folia „przepływa” przez iryzujące odcienie błękitu i granatu.',
    url: 'https://www.rvinyl.com/3M-Wrap-Film-Series-2080-Gloss-Flip-Electric-Wave-Vinyl.html', photoUrl: M3_SERIES, look: GLOSSFLIP },
  { id: 'w_rising', brand: 'Avery Dennison', series: 'SW900 ColorFlow', name: 'Rising Sun', code: 'SW900-447-S (gloss)', finish: 'połysk, flip', colors: ['#b3121c', '#e0761a', '#e8b82e'],
    spec: 'Czerwony / złoty (oficjalny opis producenta)',
    desc: 'Czerwień wschodzącego słońca, która na krawędziach nabiera pomarańczu i złota.',
    url: AV_LIST, photoUrl: AV_PDF, look: GLOSSFLIP },
  { id: 'w_fresh', brand: 'Avery Dennison', series: 'SW900 ColorFlow', name: 'Fresh Spring', code: 'SW900-252-S (gloss)', finish: 'połysk, flip', colors: ['#d9b64c', '#cfc9ac', '#c5ccd2'],
    spec: 'Złoty / srebrny (oficjalny opis producenta)',
    desc: 'Szampańskie złoto przechodzące w chłodne srebro — najbardziej stonowany z flipów ColorFlow.',
    url: AV_LIST, photoUrl: AV_PDF, look: GLOSSFLIP },
  { id: 'w_lightning', brand: 'Avery Dennison', series: 'SW900 ColorFlow', name: 'Lightning Ridge', code: 'SW900-611-S (gloss)', finish: 'połysk, flip', colors: ['#1f8a4c', '#2f7a9a', '#6a2fa0'],
    spec: 'Zielony / fioletowy (oficjalny opis producenta)',
    desc: 'Intensywna zieleń, która pod kątem zmienia się w błękit i głęboki fiolet.',
    url: AV_LIST, photoUrl: AV_PDF, look: GLOSSFLIP },
  { id: 'w_urban', brand: 'Avery Dennison', series: 'SW900 ColorFlow', name: 'Urban Jungle', code: 'SW900-787-S (gloss)', finish: 'połysk, flip', colors: ['#b9bfc3', '#7fae8e', '#1f7a45'],
    spec: 'Srebrny / zielony (oficjalny opis producenta)',
    desc: 'Srebro, które na łukach nadwozia „zazielenia się” do butelkowej zieleni.',
    url: AV_LIST, photoUrl: AV_PDF, look: GLOSSFLIP },
  { id: 'w_thunder', brand: 'Avery Dennison', series: 'SW900 ColorFlow', name: 'Roaring Thunder', code: 'SW900-552-S (gloss)', finish: 'połysk, flip', colors: ['#1d3fa8', '#6b2c8a', '#b8202c'],
    spec: 'Niebieski / czerwony (oficjalny opis producenta)',
    desc: 'Niebieski przechodzący przez fiolet w czerwień — mocny kontrast, widoczny z dużej odległości.',
    url: AV_LIST, photoUrl: AV_PDF, look: GLOSSFLIP },
  { id: 'w_riptide', brand: 'Avery Dennison', series: 'SW900 ColorFlow', name: 'Rushing Riptide', code: 'SW900-674-S (gloss)', finish: 'połysk, flip', colors: ['#1fb8d0', '#5a6ad0', '#7a2fa8'],
    spec: 'Cyjan / fioletowy (oficjalny opis producenta)',
    desc: 'Morski cyjan z fioletowym połyskiem — barwy „najgłębszych wód oceanu”, jak opisuje producent.',
    url: AV_LIST, photoUrl: AV_PDF, look: GLOSSFLIP },
  { id: 'w_teck', brand: 'TeckWrap', series: 'Chameleon (seria 190)', name: 'CK892G Chameleon Metallic Gloss Purple Blue', code: 'CK892G', finish: 'połysk metalik, chameleon', colors: ['#3a30b4', '#6a2a9c', '#b58b3a'],
    spec: 'Purple-blue i purple-gold (specyfikacja producenta: „Colours: purple blue and purple gold”)',
    desc: 'Fioletowo-niebieski chameleon z domieszką złota na ostrych kątach; folia kalandrowana, kierunkowa.',
    url: 'https://teckwrap.uk/products/ck892g-colour-shift-vinyl-chameleon-metallic-gloss-purple-blue', photoUrl: 'https://teckwrap.com/collections/color-shift-vinyl-wrap', look: GLOSSFLIP },
  { id: 'w_holo', brand: 'przykład ogólny', series: 'holograficzny chrom', name: 'Holograficzny / iryzujący chrom', code: '—', finish: 'chrom, holograficzny', mode: 'rainbow', colors: ['#e24b9a', '#4bd0e2', '#e2d24b'],
    spec: 'Tęczowy efekt dyfrakcyjny; nie dotyczy konkretnego produktu — pokazany na podstawie zdjęcia z Wikimedia Commons',
    desc: 'Folia typu „rainbow chrome”: całość lustrzana, a barwy płyną po powierzchni jak na płycie CD. Brak wskazanej marki — to ogólna ilustracja efektu.',
    photo: { src: 'img/holo-chrome-wrap.jpg', alt: 'Tesla z holograficzną, iryzującą folią chrome — parking w Los Angeles',
      author: 'Cory Doctorow', license: 'CC BY-SA 4.0', licenseUrl: 'https://creativecommons.org/licenses/by-sa/4.0/',
      page: 'https://commons.wikimedia.org/wiki/File:Tesla_Model_3,_Holographic_Iridescent_Chrome_Vinyl_Wrap,_Rainbow_Effect,_Dolby_Theatre_Parking_Garage_Level_P2,_Hollywood_%26_Highland_Center,_Los_Angeles,_California,_November_2025.jpg',
      note: 'zmniejszone do 1280 px' },
    look: { metalness: 1, roughness: 0.1, clearcoat: 0, clearcoatRoughness: 0, env: 1.35 } },
];

// ---------- pakiety body kitu ----------
// parts: splitter / skirts / diffuser: { style, mat }, spoiler: { type, mat }; mirrors: karbonowe obudowy lusterek.
export const KITS = {
  none: { label: 'Brak / seryjny', desc: 'Auto bez dodatków.', parts: {}, mirrors: false, list: ['bez dodatków'] },
  factory: { label: 'Fabryczny Performance', desc: 'Wygląd seryjnej wersji Performance: karbonowy spoiler na klapie.', parts: { spoiler: { type: 'stock', mat: 'carbon' } }, mirrors: false, list: ['spoiler karbonowy (seryjny)'] },
  body: { label: 'W kolorze nadwozia', desc: 'Delikatny pakiet lakierowany w kolor auta.', parts: { splitter: { style: 'adro', mat: 'body' }, skirts: { style: 'maxton', mat: 'body' }, diffuser: { style: 'maxton', mat: 'body' }, spoiler: { type: 'stock', mat: 'body' } }, mirrors: false, list: ['splitter', 'progi', 'dyfuzor', 'spoiler', 'w kolorze auta'] },
  maxton: { label: 'W stylu Maxton Design', desc: 'Czarny połysk: splitter z winglet’ami, progi, dyfuzor z żebrami, lip.', parts: { splitter: { style: 'maxton', mat: 'gloss' }, skirts: { style: 'maxton', mat: 'gloss' }, diffuser: { style: 'maxton', mat: 'gloss' }, spoiler: { type: 'stock', mat: 'gloss' } }, mirrors: false, list: ['splitter', 'progi', 'dyfuzor', 'lip', 'czarny połysk'] },
  unplugged: { label: 'W stylu Unplugged Performance', desc: 'Pełny „aero kit” z karbonu: canardy, progi, dyfuzor i duże skrzydło.', parts: { splitter: { style: 'up', mat: 'carbon' }, skirts: { style: 'up', mat: 'carbon' }, diffuser: { style: 'up', mat: 'carbon' }, spoiler: { type: 'wing', mat: 'carbon' } }, mirrors: false, list: ['splitter z canardami', 'progi', 'dyfuzor', 'skrzydło', 'karbon'] },
  adro: { label: 'W stylu ADRO', desc: 'Karbonowy kit z masywnym splitterem, ducktailem i lusterkami z karbonu.', parts: { splitter: { style: 'adro', mat: 'carbon' }, skirts: { style: 'adro', mat: 'carbon' }, diffuser: { style: 'adro', mat: 'carbon' }, spoiler: { type: 'ducktail', mat: 'carbon' } }, mirrors: true, list: ['splitter', 'progi', 'dyfuzor', 'ducktail', 'lusterka', 'karbon'] },
  carbon: { label: 'Carbon full', desc: 'Wszystko z karbonu, w tym lusterka — maksimum karbonu.', parts: { splitter: { style: 'adro', mat: 'carbon' }, skirts: { style: 'up', mat: 'carbon' }, diffuser: { style: 'up', mat: 'carbon' }, spoiler: { type: 'ducktail', mat: 'carbon' } }, mirrors: true, list: ['splitter', 'progi', 'dyfuzor', 'ducktail', 'lusterka', 'pełny karbon'] },
};

// ---------- migracja starych zapisów (osobne przełączniki części → pakiet) ----------
export function migrate(s) {
  if (!s || typeof s !== 'object') return s;
  const o = { ...s };
  const legacy = ['splitter', 'skirts', 'diffuser', 'spoiler', 'mirrorsCarbon'].some((k) => k in o);
  if (!('kit' in o) && legacy) {
    const on = ['splitter', 'skirts', 'diffuser'].filter((k) => o[k] && o[k].on);
    if (!on.length) {
      o.kit = o.spoiler && o.spoiler.on ? ({ stock: 'factory', ducktail: 'adro', wing: 'unplugged' }[o.spoiler.type] || 'factory') : 'none';
    } else {
      const count = {};
      on.forEach((k) => { count[o[k].style] = (count[o[k].style] || 0) + 1; });
      const top = Object.entries(count).sort((a, b) => b[1] - a[1])[0][0];
      const allCarbon = on.every((k) => o[k].mat === 'carbon');
      o.kit = on.length >= 3 && allCarbon && o.mirrorsCarbon ? 'carbon' : ({ maxton: 'maxton', up: 'unplugged', adro: 'adro' }[top] || 'maxton');
      if (on.every((k) => o[k].mat === 'body')) o.kit = 'body';
    }
  }
  ['splitter', 'skirts', 'diffuser', 'spoiler', 'mirrorsCarbon', 'wheel', 'caliper'].forEach((k) => delete o[k]);
  return o;
}
export function findColor(id) {
  const f = FACTORY.find((c) => c.id === id); if (f) return { kind: 'factory', ...f };
  const w = WRAPS.find((c) => c.id === id); if (w) return { kind: 'wrap', ...w };
  if (id === 'custom') return { kind: 'custom' };
  const s = SOLIDS.find((c) => c.id === id); if (s) return { kind: 'solid', ...s };
  return null;
}
