# Kiezkampf Moabit

3D-Kampfspiel im Browser (Comic-Look, Handy-Querformat) für den Besitzer und seine Freunde. Er ist kein Programmierer: auf Deutsch und einfach erklären.
Live: https://omarmbt.github.io/Tekken-Moabit/ (GitHub Pages, Branch `main`, Ordner `/`). Kein Build-Schritt, nur relative Pfade, keine CDNs.

## Aufbau
- `js/data/` Moves und Szenen-Wege (`moves.js`), Kämpfer und Vorlagen (`fighters.js`), Baukasten-Auswahl (`looks.js`), Profil mit Leveln (`profile.js`), Elemente (`elements.js`) als reine Daten
- `js/sim/fight.js` Kampflogik: 60 Schritte/s, deterministisch, JSON-fähiger Zustand, Bewegung in x und z. Kein DOM, kein Three.js, kein `Math.random`/`Date`. Eingabe = Tasten-Bits plus Laufrichtung in Weltkoordinaten (`dirBits`).
- `js/sim/controllers.js` Wer steuert einen Kämpfer: Mensch oder Computergegner (`LEVELS`), später Online
- `js/render/` Three.js: `poses.js` Haltungen (Waffen: `WP`, `ARMS`), `model.js` setzt Figuren aus Teilen zusammen und formt den Körper, `fighter.js` bewegt sie, `arena.js` Bolzplatz, `fx.js` Teilchen, `scenes.js` Element-Szenen, `view.js` Kamera
- `js/ui/` Eingabe, Ton (im Browser erzeugt), Anzeige, Menü (Auswahl in localStorage)
- `vendor/three/` Three.js 0.188, verkleinert

Spezialangriffe: Energie gibt es nur über Treffer (lange Kombos geben mehr). Drei Stufen zu je 100, der Spezialangriff nutzt die höchste volle Stufe. Stufe 1 und 3: gemeinsamer Ablauf `QUICK`/`ULTRA` (moves.js, poses.js, scenes.js) mit Teilchen je Element (`LOOK`). Stufe 2: eigene Szene je Element: Wege in `CINES` (moves.js), Haltungen in `SCENES` (poses.js), Effekte in `SCENE_FX` (scenes.js), Name und Farbe in `elements.js`. Alle Elemente machen gleich viel Schaden.
Kombo-Grenze: ab dem 4. Treffer kürzere Starre (`stunFor`), der 8. wirft um (`COMBO_MAX`). Hammer: `armor` hält einen leichten Treffer aus. Nach Änderungen an Waffenwerten Computergegner gegeneinander antreten lassen, Ziel 40 bis 60 % Siege je Waffe.
Block: `guard` sinkt mit jedem geblockten Treffer, bei 0 taumelt man (`broken`). Doppelsprung: `jumps`. Item (Dose): `item`, `power` und Werte in `POWER` (fight.js), abschaltbar im Menü.
Waffen: `ARMED` in moves.js ersetzt die Schläge je Waffe (`schwert_jab` usw.). Ki-Bomben und Pfeile: `SHOTS`, Zustand `shoot`, Liste `state.shots`. Fliegen: Sprung halten, Zustand `fly`, Flugkraft `fly`, Werte in `FLY`.
Figuren-Baukasten: `assets/figuren/<m|f|w>/<teil>.bin`, gebaut mit `python3 tools/figuren/modelle.py [m|f|w] [teil ...]` (braucht numpy, scikit-image, fast-simplification). `tools/schau.html` zeigt Figuren und Haltungen zum Prüfen (`?s=jab:8&looks=[...]`).
Profil: Riko und Amal sind fest, dazu drei eigene Plätze mit Level (höchstens 10 Punkte je Wert, Wirkung bewusst klein). Liegt in localStorage, Umzug über einen Link mit `#profil=`. Eingelesene Daten immer über `cleanSlot`/`cleanLook` prüfen. Eine Online-Speicherung gibt es noch nicht, sie soll in `profile.js` andocken.
Kampfablauf 4.0: `match` in `createState` (Werte `MATCH`), Phasen intro/fight/over/done. Perfekter Block `PARRY`, Griff `throw` (Block + Waffe), Wut `RAGE`, Strahlenduell `DUEL`. Computergegner fliegen Fliegenden nach (Test vorhanden, nicht kaputt machen).
Online: `js/net/rollback.js` (jede Seite rechnet selbst, nur Tasten werden übertragen, falsch Geratenes wird neu gerechnet), `room.js` (Raum über PeerJS, Gastgeber leitet weiter, alles Fremde wird geprüft), `bracket.js` (Turnier). Beide Seiten brauchen dieselbe Version. Lokal testen: eigener PeerServer und `?vermittler=localhost:9000`.
Freischalten, Tagesaufgaben, Arcade: `js/data/extras.js`, Taler in `wallet` (profile.js). Nur Aussehen, nie Stärke, nie echtes Geld.
Arenen: `ARENAS` und `SETS` in `arena.js`. Einstellungen: `ui/settings.js`. Wiederholung und Clip: `ui/replay.js`. Musik, Ansager, Rufe: `ui/audio.js`.
Editor-Teile sind an bekannte Vorbilder nur angelehnt: keine fremden Zeichen, Frisuren oder kompletten Kostüme nachbauen.
Figuren: sportlich, muskulös, angezogen, nicht sexualisiert (Wunsch des Besitzers).

## Regeln
- Nur eigene Figuren, Namen, Moves und Logos. Nichts aus Tekken oder anderen Spielen.
- Das Repo ist öffentlich: nur Spitznamen, keine echten Fotos, vollen Namen, Passwörter oder Schlüssel.
- Freunde nur mit ihrem Einverständnis als Figur einbauen.
- Level machen Kämpfer etwas stärker (Wunsch des Besitzers), aber begrenzt. Für Online-Kämpfe einen fairen Modus ohne Werte vorsehen.

## Vor jedem Hochladen
1. `npm test`
2. Auch in Echtzeit ohne `?test` mindestens eine Minute gegen „Sehr stark“ laufen lassen (Items, Szenen, K.o.) und auf Konsolenfehler achten. Im Browser prüfen (844x390 mit Touch, dazu PC mit Tastatur). `?test` in der Adresse hält die Zeit an und stellt `window.__game` bereit.
3. `node tools/version.mjs <neue Version>`, sonst mischen Handys alte und neue Dateien. Der Knopf „Aktualisieren“ im Menü erkennt neue Stände nur an dieser Nummer.

Lokal starten: `python3 -m http.server`

## Fahrplan
1. Fertig bis 4.0: dazu Runden, Ergebnis, Wiederholung, Arcade, Online 1 gegen 1 und Turnier, vier Arenen, Musik, Aufgaben
2. Aussehen: Muskeln, Finger, Gesichter mit Mimik, Editor mit Drehen und Zoom, Spezialangriffe als zusammenhängende Strahlen/Wellen/Blitze/Nebel, Aura in Schlägen
3. Mehr Bewegungsfreiheit, Zuschauer mit Flaggen, U-Bahnhof Birkenstraße, Arena-Schaden (nur Optik)
4. Element-Stärken: Wasser>Feuer,Erde; Feuer>Dunkelheit,Geist; Erde>Blitz,Feuer; Luft>Geist,Erde; Blitz>Wasser,Luft; Dunkelheit>Blitz,Luft; Geist>Wasser,Dunkelheit
5. Kampfstile nach echten Kampfsportarten, Tutorial, besondere Tastenfolgen, Runden/Zeit/Leben einstellbar, einfache Steuerung
6. Online: Warteraum im Box-Gym mit Bereit-Knopf, 2 gegen 2 mit Teamangriffen
7. Online-Speicherung der Profile
