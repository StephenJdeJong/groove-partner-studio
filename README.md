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

## Nieuw in versie 5

- **Gereedschap** (toetsen 1 t/m 5): pijl, potlood, schaar, gum en demper. Met het potlood klik je in een instrumentspoor voor een nieuwe regio en sleep je voor de lengte.
- **Regio's maken**: met de **+** bij elk spoor, door te dubbelklikken in een lege rij, met het potlood, of via het rechtermuismenu.
- **Bibliotheek** (B): patronen per stijl en rol om te beluisteren en in een spoor te slepen, alle klanken, en sjablonen om een project mee te beginnen.
- **Rechtermuismenu** op regio, spoor en lege plek: knippen, herhalen, loop op regio, kwantiseren, transponeren, loop uitschrijven, bounce naar audio, omkeren, normaliseren.
- **Meerdere regio's kiezen** met Shift-klik of een kader. Alt-slepen maakt een kopie. De linker- en rechterrand maken een regio korter of langer.
- **Pianorol**:
  - tekenen of kiezen met een kader;
  - toonladder-slot en akkoord-potlood (drieklank, septiem, negen);
  - humanize, legato, ×2 en ÷2;
  - verschuiven met de pijltjestoetsen;
  - velocity per selectie;
  - meelopende afspeelkop.
- **Stepsequencer**:
  - patroon verschuiven;
  - variatie en Groove Partner-beat;
  - rij vullen via rechtsklik;
  - meelopende stap.
- **Venster voor een nieuw spoor**, met de optie om meteen een lege regio of een Groove Partner-patroon te maken.
- **Opslaan en exporteren**:
  - ongedaan maken en opnieuw doen (Shift+Cmd+Z);
  - stems exporteren (elk spoor als WAV vanaf maat 1);
  - projectbestand (.gps, met audio) opslaan en openen.
- **Bedienen**:
  - audiobestanden vanuit de Finder direct in een spoor slepen;
  - zoomen met Cmd+scrollen, spoorhoogte instellen, afspeelkop volgen.
- **Extra klanken**: Reese bas, Electro bas, Orgelbas, Supersaw, Hoover, Belletjes, Ambient drone, Brass stab, Donkere Rhodes, Lo-fi piano, Korg-orgel, en 909-kits "Diep & lang" en "808 electro".

## Nieuw in versie 6: Logic-indeling

- **Bedieningsbalk zoals in Logic**:
  - knoppen voor Bibliotheek (Y), Inspector (I), Editor (E) en Mixer (X);
  - transport met maat terug en vooruit (, en .), naar begin, afspelen, opnemen en cycle;
  - LCD-display met maat/tel/deel, tijd, tempo, maatsoort en toonsoort (klik op de positie om naar een maat te gaan);
  - metronoom, inteller en toetsenbord-piano;
  - niveaumeter van de master.
- **Inspector links**:
  - regio-instellingen die de noten zelf niet veranderen: kwantiseren, Q-swing, transponeren, velocity en vertraging; voor audio: gain, fade in, fade out en begin in het bestand;
  - spoorinstellingen;
  - twee kanaalstrips: het gekozen spoor en de Stereo Out.
- **Kanaalstrips zoals in Logic**: EQ-plaatje, instrumentslot, Audio-FX-slots, sends naar Bus 1 (delay) en Bus 2 (reverb) met draaiknoppen, pan-knop, fader in dB met schaal, meter en piekwaarde, M/S/R en gekleurde naam.
- **Mixer (X)** met een strip voor elk spoor plus Stereo Out.
- **Menubalk boven de sporen**: Wijzig, Functies, Spoor en Weergave, met onder andere knippen (Cmd+X), samenvoegen (Cmd+J), cycle op selectie (Cmd+U), alles na de afspeelkop kiezen (Shift+F), verschuiven (Alt+← →), vast kwantiseren, transponeren, bounce van een selectie, en inzoomen, uitzoomen of alles passend tonen (Z).
- **Versleepbare editor**: sleep de balk boven de editor om hem hoger of lager te maken (dubbelklik klapt hem in of uit). De hoogte wordt bewaard.
- **Pianorol**: noten gekleurd naar velocity zoals in Logic, met nootnamen.
- **Sporen**: spoornummer en instrumenticoon. Fades zijn zichtbaar op audioregio's.

## Nieuw in versie 7

- **Eigen vensters in de huisstijl**: de browser-popups voor bevestigen (verwijderen, vervangen, nieuw project) zijn vervangen door een eigen venster. Enter bevestigt en Esc annuleert. De meldingen onderin hebben dezelfde stijl gekregen.
- **70 klanken in 11 categorieën**:
  - Drums & percussie
  - Bas
  - Piano & keys
  - Orgels
  - Synth-pads
  - Synth-leads
  - Stabs & akkoorden
  - Plucks & arps
  - Bells & mallets
  - Orkest & blazers
  - FX & texturen
- **Nieuwe klankbronnen**:
  - echte FM-synthese (DX-piano, FM-bel, FM-bas);
  - clavinet, Wurli, vibrafoon met tremolo, marimba, glockenspiel, harp, pizzicato en kerkorgel;
  - synths met vibrato, sub-oscillator, ruis, banddoorlaatfilter (koor), pitch-envelope (808-bas, laser) en unisono (supersaw, strijkers).
- **Klank kiezen**:
  - in het venster voor een nieuw spoor per categorie, met ▶ om te luisteren (dubbelklik maakt het spoor meteen);
  - in de Inspector en het Instrument-tabblad in een keuzelijst die per categorie gegroepeerd is, met ◀ ▶ om door de klanken te bladeren;
  - in de bibliotheek per categorie.

## Nieuw in versie 8 (fase 1)

- **Sidechain-pomp** (tabblad Effecten): een spoor duikt weg op de kick van een bronspoor. Presets: Subtiel (−4 dB), Klassiek house (−8 dB) en Hard pompen (−18 dB). De bron kan een drumspoor zijn (kick-noten) of een audiospoor zoals je RD-8-opname; daarin zoekt de Studio de kicks zelf.
- **Master-keten op Stereo Out**:
  - bus-compressor (glue) en Drive;
  - limiter met plafond, met een veiligheidsclipper zodat het plafond niet wordt overschreden;
  - live LUFS (momentary en short-term);
  - "Meet LUFS": rendert de mix en geeft de geïntegreerde LUFS, de piek en advies voor streaming of club.
- **Sampler** (categorie Samplers & drum rack):
  - laad een WAV of kies een audioregio, of via rechtsklik op een audioregio: "Nieuwe sampler van deze regio";
  - begin, lengte, grondtoon, stemmen, attack, release, filter, loop en one-shot, met een golfvorm.
- **Drum rack**:
  - 13 pads op dezelfde noten als je RD-8; sleep per pad een WAV erop, met toon, volume en decay per pad;
  - een leeg pad speelt de 909- of 808-klank;
  - "Slice naar pads": hakt een audioregio op de transienten in stukjes en maakt een MIDI-regio die de loop terugspeelt.
- **Audio warpen**:
  - nieuwe audioregio's volgen het projecttempo met behoud van toonhoogte (WSOLA-tijdrekking), of varispeed;
  - in de Inspector stel je het origineel tempo in, of meet je het met "Meet".
- **MIDI-klok** (knop SYNC): stuurt start, stop, positie en 24 klokpulsen per tel naar je RD-8 en Nord, met instelbare vertraging.
- **LFO's** (2 per spoor):
  - op volume, kanaalfilter, pan, delay, reverb, synth-cutoff en -resonantie;
  - synchroon met de maat (1/16 tot 16 maten), in 5 vormen.
- **Automatisering** nu ook op reverb-send, synth-cutoff en -resonantie.

## Nieuw in versie 9 (fase 2)

- **Session View** (Tab, of de knop Session):
  - clips in een raster van sporen × scènes, zoals Live Loops en Ableton;
  - clips en hele scènes starten op de volgende maat, met stopknoppen per spoor en voor alles;
  - "⤓ Uit arrangement" maakt scènes van je markers (Intro, Groove, Drop …);
  - "● Naar arrangement" neemt je live-performance op in het arrangement, en overschrijft wat daar stond.
- **Plug-in-vensters**: versleepbare vensters met draaiknoppen en een grafisch display, voor Channel EQ, Compressor & Drive, het kanaalfilter en het synth-instrument (ADSR).
- **6 nieuwe effecten** via "＋ effect" in de kanaalstrip: Chorus, Phaser, Tape Delay (synchroon met het tempo), Bitcrusher, Auto Filter en Saturator. Elk effect kun je aan- en uitzetten en verwijderen.
- **Stepsequencer**:
  - modi Aan/uit, Velocity, Kans (100/75/50/25 %) en Ratchet (×2 tot ×4);
  - melodische sporen krijgen rijen met tonen uit de toonladder in plaats van drumklanken;
  - de keuze tussen stappen en pianorol wordt apart onthouden voor drums en voor melodie.
- **MIDI FX**:
  - Chord Trigger met 11 akkoordtypes, waaronder diatonisch uit de toonladder; werkt ook live;
  - Arpeggiator: omhoog, omlaag, op en neer of willekeurig, 1/32 tot 1/4, 1 tot 3 octaven, instelbare gate.
- **Track stacks en bussen**:
  - Shift-klik op spoornamen en dan ⇧Cmd+D, of Spoor › Maak track stack;
  - stacks klap je in en uit;
  - in de Inspector kies je per spoor de uitgang (Stereo Out of een bus).
- **Punch-in** (knop PUNCH): neemt alleen op binnen het cycle-bereik, met 1 maat aanloop.
- **Take-mappen**: opnieuw opnemen over een regio maakt een nieuwe take. Wissel via rechtsklik of de Inspector.

## Nieuw in versie 10 (fase 3): de slimme functies uit Logic 12

- **Akkoordspoor** (boven de sporen): klik op een maat voor een akkoord uit je toonladder. Het ⋯-menu biedt Chord ID, de Groove Partner-progressie, Session Players en wissen.
- **Chord ID**: herkent per maat de akkoorden in een audioregio, zoals je Nord-opname, en zet ze op het akkoordspoor. Drumsporen worden overgeslagen.
- **Session Players** (als de AI Session Players van Logic 12):
  - Drummer, Bassist, Keyboardspeler, Padspeler, Arpeggiator en Leadspeler;
  - een groot XY-vlak: eenvoudig ↔ complex, zacht ↔ luid;
  - instelbaar karakter (18 stijlen), fills en varianten;
  - ze volgen automatisch het akkoordspoor, de regiolengte en de toonsoort;
  - "Zet om naar MIDI-regio" om de noten zelf te bewerken;
  - "＋ Session Players" maakt in één klik een drummer, bassist en keys die je akkoorden volgen.
- **Mastering Assistant** (slot op de Stereo Out):
  - rendert en analyseert je hele mix: spectrum tegen een house/techno-doelcurve en stereobreedte;
  - stelt EQ in op 4 banden (laag, modder, presence, lucht), plus breedte, compressie en luidheid;
  - de luidheid wordt afgesteld op het gekozen doel (−14 tot −7 LUFS);
  - karakters: Clean, Warm, Punch en Transparant;
  - A/B-vergelijken met loudness-compensatie, en alle knoppen zijn daarna zelf bij te stellen.

## Versie 11 – hardware-look en grotere bibliotheek

- **Bibliotheek**: 160 klanken in 18 categorieën (Piano, Elektrische piano, Orgels, Synth-pads, Leads, Stabs, Plucks, Bells & mallets, Strijkers, Blazers, Gitaar, Koor & stem, Wereld, FX …) en 10 drummodellen (909, 808, 707, 606, CR-78, Linn, akoestisch, techno, industrial, lo-fi).
- **Zoeken** in de bibliotheek en in *Nieuw spoor*; categorieën klap je in en uit.
- **Mijn klanken**: ★ *Bewaar als eigen klank* bewaart je instellingen als preset (in deze browser).
- **Instrument, Effecten, Groove Partner en Opnemen & MIDI** zijn nu apparaten in een rack, zoals in Logic en Ableton: draaiknoppen met waardering, LED-schakelaars, keuzeknoppen, displays, ADSR-, filter-, LFO- en sidechaincurves.
- Synth-apparaat met oscillatoren (2 golfvormen), filter (LP/BP/HP), versterker en modulatie; drumcomputer met model, toonhoogte, uitsterven en pads om te beluisteren.
- Insert-effecten direct in het rack: aan/uit, verwijderen, ＋ Effect.
- **Schermtoetsenbord** (2 octaven) om klanken te spelen zonder Nord.

## Versie 12 – MIDI FX, Scripter en ✦ AI-producer

- **MIDI FX** (zoals in Logic): klik in een kanaalstrip op **＋ MIDI FX** of gebruik het ＋ MIDI FX-apparaat bij Instrument.
  Keten met Scripter, Arpeggiator, Chord Trigger, Transposer, Toonladder-kwantiser, Velocity Processor, Randomizer, Notenlengte, Note Repeater en Kans-poort. Aan/uit, volgorde (◀ ▶) en verwijderen per apparaat.
- **Scripter**: eigen JavaScript met de Logic-API: `HandleMIDI(event)`, `NoteOn`/`NoteOff`, `event.send()`, `sendAfterMilliseconds`, `sendAfterBeats`, `sendAtBeat`, `Trace`, `GetTimingInfo`, `PluginParameters` (lin, menu, checkbox) en `GetParameter`. Parameters worden draaiknoppen. Voorbeeldscripts: humanize, octaaf erbij, strum, accent, velocity-golf, kans per noot, MIDI-echo en open/dichte hats. ⌘/Ctrl+Enter voert uit. `ProcessMIDI` (noten genereren zonder input) wordt nog niet ondersteund.
- **✦ AI-producer** (tab of ⇧A): analyseert tempo, toonsoort, akkoorden (Chord ID op je audio, of herkend in je MIDI) en welke rollen er al zijn. Beschrijf in gewone taal wat je wilt ("donkere techno met 303-bas en arp, zonder lead", "maak er een volledig nummer van"). Je krijgt een plan met sporen en klanken dat je kunt aanpassen, beluisteren en in één keer toevoegen (⌘Z maakt het ongedaan). De nieuwe sporen zijn Session Players die je akkoordspoor volgen.
  - **Lokaal**: gratis en offline, begrijpt stijlen, artiesten, instrumenten, "zonder …", energie, toonsoort, BPM en aantal maten.
  - **Claude**: met je eigen Anthropic API-sleutel (alleen in je browser bewaard). Alleen de analyse en je wens worden verstuurd, niet je audio.
