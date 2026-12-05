# Konfigurator Tesla Model 3 Highland Performance (3D)

Interaktywny konfigurator w przeglądarce: folia/lakier (6 kolorów + własny, 5 wykończeń), body kit
(splitter, progi, dyfuzor, spoiler, lusterka), felgi (4 wzory + kolory), obniżenie, presety,
zrzut PNG, zapis konfiguracji w `localStorage` i w adresie (`#c=...`). UI po polsku, tryb ciemny.

## Uruchomienie
Aplikacja używa modułów ES (importmap), więc otwórz ją przez dowolny serwer HTTP (nie `file://`):

    cd tesla-configurator
    python3 -m http.server 8000     # potem http://localhost:8000

Wystarczy wgrać cały folder na dowolny hosting statyczny (GitHub Pages, Netlify, nginx...).
Biblioteka Three.js r160 jest dołączona lokalnie w `vendor/three/` (działa offline, bez CDN).

## Model 3D i licencje
* Model samochodu jest **w 100% proceduralny** (`js/car.js`, `js/parts.js`, `js/wheels.js`): wyciągnięty
  profil nadwozia (loft przekrojów), szyby, światła, nadkola, koła, elementy body kitu — bez żadnych
  zewnętrznych plików modeli, tekstur czy zdjęć. Tekstura karbonu jest generowana na canvasie.
* Three.js (MIT) – `vendor/three/LICENSE`; użyte: `three.module.js`, `OrbitControls`, `RoomEnvironment`.
* Nazwy „styl Maxton / Unplugged / ADRO" oznaczają wyłącznie inspirację; brak logotypów i kopii produktów.
* Projekt niezależny, niepowiązany z Tesla, Inc. Tesla i Model 3 to znaki towarowe Tesla, Inc.

## Struktura
    index.html          szkielet strony + sekcja „Najlepsze body kity" (źródła i ceny z linkami)
    css/style.css       styl (ciemny, responsywny)
    js/main.js          scena, stan, UI, presety, zapis, PNG
    js/car.js           generowanie nadwozia, łatki na powierzchni, raycast
    js/parts.js         szyby/światła/linie, spoiler, splitter, progi, dyfuzor, lusterka
    js/wheels.js        opony, felgi (4 wzory), tarcze, czerwone zaciski
    js/materials.js     materiały PBR, wykończenia, tekstura karbonu
    vendor/three/       Three.js r160 (MIT)

## AICenter
Ta kopia jest podstroną serwisu AICenter (`tesla/` w katalogu strony). Adres na GitHub Pages:
https://lukaszgruca.github.io/AICenter/tesla/

Lokalnie nie otwieraj `file://` (moduły ES tego nie obsługują). Z katalogu głównego AICenter:

    python3 -m http.server 8000
    # potem http://localhost:8000/tesla/

Lewe menu i `theme.css` pochodzą z reszty serwisu; sam konfigurator (js/, vendor/three/, logika, hash `#c=`) jest bez zmian.
