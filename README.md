# Groove Partner Studio

Een kleine studio in de browser. Upload je opnames (bijvoorbeeld je Behringer RD-8 en je Nord Wave 2 als losse WAV-bestanden uit Logic Pro) en de studio:

- meet **tempo**, **tel 1**, **toonsoort en toonladder**, **akkoorden per maat**, **swing**, **kick- en hat-patroon** en **energie**;
- kiest de best passende **stijl** uit de 18 stijlen van Groove Partner v2;
- zoekt de **Akkoorden-variant** die jouw akkoordverloop het dichtst benadert;
- geeft per nieuw spoor de **exacte Scripter-instellingen** voor Groove Partner v2;
- laat die sporen **meteen meespelen** met je opnames (dezelfde generator als in Logic);
- maakt een **arrangement-voorstel** en een **mixcheck** (tempo, tel 1, niveaus, clipping, laag);
- exporteert **MIDI** voor Logic en een **instellingen-bestand**.

Alle analyse draait in je browser. Er wordt geen audio geüpload naar een server.

## Studio-modus
Klik bovenaan op **Studio** voor een kleine DAW in de browser:
- tijdlijn met audio- en instrumentsporen, regio's slepen, inkorten en dupliceren (Cmd+D), loop via de liniaal, undo (Cmd+Z);
- pianorol met toonladder-markering, en een RD-8-achtige stepsequencer voor drums;
- ingebouwde instrumenten: 909/808-drums, bas-synths (analoog, sub, acid 303, dub), poly-synths (pad, dub stab, Detroit strings, pluck, lead) en keys (housepiano, M1-orgel, elektrische piano);
- mixer met filter, delay, reverb, pan en meters;
- Groove Partner ingebouwd: genereer een spoor of een complete band in één klik;
- opnemen via je audio-interface (bijv. UMC404HD), spelen met een MIDI-keyboard of je computertoetsenbord, en sporen via MIDI op je RD-8 of Nord laten spelen (Chrome);
- automatisering per spoor (volume, filter, pan, delay) met de A-knop;
- effecten per spoor: 3-bands EQ, drive en compressor, met presets;
- knippen (Cmd+T), regio's dempen (M), kopiëren/plakken, markers en tap-tempo;
- met één klik een volledig arrangement (intro, opbouw, groove, break, drop, outro);
- inteller en kwantiseren bij opnemen, velocity-balk in de pianorol;
- meerdere projecten, automatisch bewaard in de browser;
- exporteren als WAV-mix of MIDI.

Vanuit de analyse zet **Open alles in de Studio** je opnames (uitgelijnd op tel 1) en de aanbevolen sporen meteen klaar.

## Lokaal openen
Dubbelklik op `index.html`. Werkt in Chrome en Safari.

## Op GitHub Pages zetten
1. Maak op github.com een nieuwe repository `groove-partner-studio`.
2. Zet de inhoud van deze map erin (of push met git).
3. Ga naar **Settings → Pages**, kies **Deploy from a branch**, branch `main`, map `/ (root)`.
4. Na een minuut staat de site op `https://<jouw-gebruikersnaam>.github.io/groove-partner-studio/`.

## Bestanden
- `index.html` – de studio
- `css/style.css` – vormgeving
- `js/gp-core.js` – generator (kopie uit de Groove Partner v2 Scripter)
- `js/dsp.js` – audio-analyse
- `js/recommend.js` – van analyse naar instellingen
- `js/engine.js` – afspelen en MIDI-export
- `js/app.js` – interface van de analyse
- `js/studio-engine.js` – geluid, afspelen, opnemen en renderen van de Studio
- `js/studio.js` – interface van de Studio
- `css/studio.css` – vormgeving van de Studio
- `downloads/` – het Scripter-script
