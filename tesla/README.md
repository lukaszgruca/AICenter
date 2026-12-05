# Konfigurator Tesla Model 3 Highland Performance (3D)

Interaktywny konfigurator w przeglądarce na **realistycznym modelu 3D Tesli Model 3 Highland (2024)**:
kolory fabryczne (7 lakierów Tesli), folie jednolite (6 + własny, 5 wykończeń), folie zmieniające kolor
(„flip”/chameleon — 3M 2080, Avery Dennison SW900 ColorFlow, TeckWrap; kolor zależy od kąta patrzenia,
shader `onBeforeCompile`), galeria folii ze zdjęciem (tylko wolna licencja) lub podglądem renderowanym,
body kit wybierany jako gotowy pakiet (Brak / Fabryczny Performance / W kolorze nadwozia / styl Maxton /
Unplugged / ADRO / Carbon full) dopasowywany automatycznie do bryły, kolor felg, obniżenie, presety,
zrzut PNG, zapis konfiguracji w `localStorage` i w adresie (`#c=...`). UI po polsku, tryb ciemny.

## Uruchomienie
Aplikacja używa modułów ES (importmap), więc otwórz ją przez dowolny serwer HTTP (nie `file://`):

    cd tesla-configurator
    python3 -m http.server 8000     # potem http://localhost:8000

Wystarczy wgrać cały folder na dowolny hosting statyczny (GitHub Pages, Netlify, nginx...).
Biblioteka Three.js r160 jest dołączona lokalnie w `vendor/three/` (działa offline, bez CDN).

## Model 3D i licencje
* **Model samochodu:** „2024 Tesla Model 3” — autor **RBLXSupercars** (https://sketchfab.com/RBLXSupercars),
  licencja **CC BY 4.0** (https://creativecommons.org/licenses/by/4.0/). Strona na Sketchfab (uploader
  brandonleong28): https://sketchfab.com/3d-models/tesla-model-3-2024-36c52f3f89f6439c90310f14e8ff33f2 .
  Plik: `models/model3-highland.glb` (zmodyfikowany: kompresja meshopt, tekstury WebP; w przeglądarce
  podmieniany jest materiał lakieru i felg, dodawane są elementy kitu). Pełny opis: `models/CREDITS.md`.
* Elementy body kitu (`js/kit.js`) są generowane proceduralnie i dopasowywane do obrysu modelu
  (dolna krawędź zderzaków, progi, krawędź klapy bagażnika). Tekstura karbonu jest generowana na canvasie.
* Three.js (MIT) – `vendor/three/LICENSE`; użyte: `three.module.js`, `OrbitControls`, `RoomEnvironment`,
  `GLTFLoader`, `BufferGeometryUtils`, `meshopt_decoder` (dekoder meshopt serwowany lokalnie, bez CDN).
* **Zdjęcie w galerii folii:** `img/holo-chrome-wrap.jpg` — „Tesla Model 3, Holographic Iridescent Chrome Vinyl Wrap…”,
  autor **Cory Doctorow**, licencja **CC BY-SA 4.0**, Wikimedia Commons (link i autor widoczne pod zdjęciem; plik zmniejszony
  do 1280 px). Szczegóły: `img/CREDITS.md`. Pozostałe folie mają podgląd renderowany przez aplikację + link do zdjęć producenta
  (nie hotlinkujemy ani nie kopiujemy zdjęć producentów).
* Oświetlenie: studio generowane w kodzie (`js/env.js`, softboxy + PMREM) — brak zewnętrznych HDRI.
* Kolory fabryczne i folie: lista i źródła w `js/catalog.js` oraz na stronie (sekcje „Folie zmieniające kolor”, „Kolory fabryczne”).
  tesla.com blokuje automatyczny odczyt, więc oferta jest zweryfikowana w źródłach zewnętrznych; barwy są przybliżone.
* Nazwy „styl Maxton / Unplugged / ADRO" oznaczają wyłącznie inspirację; brak logotypów i kopii produktów.
* Projekt niezależny, niepowiązany z Tesla, Inc. Tesla i Model 3 to znaki towarowe Tesla, Inc.

## Struktura
    index.html          szkielet strony + sekcja „Najlepsze body kity" (źródła i ceny z linkami)
    css/style.css       styl (ciemny, responsywny)
    js/main.js          scena, ładowanie GLB, stan, UI, presety, zapis, PNG
    js/catalog.js       kolory fabryczne, folie (flip), pakiety body kitu, migracja starych zapisów
    js/paint.js         shader flip (kolor zależny od kąta) + podgląd kuli
    js/env.js           studyjne oświetlenie (środowisko generowane w kodzie)
    img/                zdjęcie z Wikimedia Commons + CREDITS.md
    js/kit.js           analiza bryły modelu + splitter, progi, dyfuzor, spoiler/skrzydło
    js/materials.js     materiały PBR, wykończenia, tekstura karbonu
    models/             model3-highland.glb + CREDITS.md (CC BY 4.0)
    vendor/three/       Three.js r160 (MIT)

## AICenter
Ta kopia jest podstroną serwisu AICenter (`tesla/` w katalogu strony). Adres na GitHub Pages:
https://lukaszgruca.github.io/AICenter/tesla/

Lokalnie nie otwieraj `file://` (moduły ES tego nie obsługują). Z katalogu głównego AICenter:

    python3 -m http.server 8000
    # potem http://localhost:8000/tesla/

Lewe menu i `theme.css` pochodzą z reszty serwisu; konfigurator ładuje model z `models/` względnie do `tesla/`.
