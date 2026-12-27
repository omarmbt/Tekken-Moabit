# Kiezkampf Moabit

3D-Kampfspiel im Browser (Comic-Look, Handy-Querformat) für den Besitzer und seine Freunde. Er ist kein Programmierer: auf Deutsch und einfach erklären.
Live: https://omarmbt.github.io/Tekken-Moabit/ (GitHub Pages, Branch `main`, Ordner `/`). Kein Build-Schritt, nur relative Pfade, keine CDNs.

## Aufbau
- `js/data/` Moves und Szenen-Wege (`moves.js`), Kämpfer (`fighters.js`), Elemente (`elements.js`) als reine Daten
- `js/sim/fight.js` Kampflogik: 60 Schritte/s, deterministisch, JSON-fähiger Zustand, Bewegung in x und z. Kein DOM, kein Three.js, kein `Math.random`/`Date`. Eingabe = Tasten-Bits plus Laufrichtung in Weltkoordinaten (`dirBits`).
- `js/sim/controllers.js` Wer steuert einen Kämpfer: Mensch oder Computergegner (`LEVELS`), später Online
- `js/render/` Three.js: `poses.js` Haltungen, `fighter.js` Figuren (Körperbau `BUILD`), `arena.js` Bolzplatz, `fx.js` Teilchen, `scenes.js` Element-Szenen, `view.js` Kamera
- `js/ui/` Eingabe, Ton (im Browser erzeugt), Anzeige, Menü (Auswahl in localStorage)
- `vendor/three/` Three.js 0.188, verkleinert

Spezialangriffe: Energie gibt es nur über Treffer (lange Kombos geben mehr). Drei Stufen zu je 100, der Spezialangriff nutzt die höchste volle Stufe. Stufe 1 und 3: gemeinsamer Ablauf `QUICK`/`ULTRA` (moves.js, poses.js, scenes.js) mit Teilchen je Element (`LOOK`). Stufe 2: eigene Szene je Element: Wege in `CINES` (moves.js), Haltungen in `SCENES` (poses.js), Effekte in `SCENE_FX` (scenes.js), Name und Farbe in `elements.js`. Alle Elemente machen gleich viel Schaden.
Block: `guard` sinkt mit jedem geblockten Treffer, bei 0 taumelt man (`broken`). Doppelsprung: `jumps`. Item (Dose): `item`, `power` und Werte in `POWER` (fight.js), abschaltbar im Menü.
Figuren: sportlich, muskulös, angezogen, nicht sexualisiert (Wunsch des Besitzers).

## Regeln
- Nur eigene Figuren, Namen, Moves und Logos. Nichts aus Tekken oder anderen Spielen.
- Das Repo ist öffentlich: nur Spitznamen, keine echten Fotos, vollen Namen, Passwörter oder Schlüssel.
- Freunde nur mit ihrem Einverständnis als Figur einbauen.
- Fortschritt schaltet vor allem Moves und Outfits frei, nicht einfach mehr Schaden.

## Vor jedem Hochladen
1. `npm test`
2. Auch in Echtzeit ohne `?test` mindestens eine Minute gegen „Sehr stark“ laufen lassen (Items, Szenen, K.o.) und auf Konsolenfehler achten. Im Browser prüfen (844x390 mit Touch, dazu PC mit Tastatur). `?test` in der Adresse hält die Zeit an und stellt `window.__game` bereit.
3. `node tools/version.mjs <neue Version>`, sonst mischen Handys alte und neue Dateien. Der Knopf „Aktualisieren“ im Menü erkennt neue Stände nur an dieser Nummer.

Lokal starten: `python3 -m http.server`

## Fahrplan
1. Training, Energie, Feuer-Szene (1.0, 1.1)
2. Freie Bewegung auf dem Bolzplatz, 6 Kämpfer, 7 Elemente, Gegner in 5 Stufen (2.0)
3. Feinschliff nach Feedback, Figuren nach Vorbild der Freunde (mit Einverständnis)
4. Charakter-Editor und Fortschritt
5. Online 1 gegen 1 per Einladungslink
6. Turnier mit Zuschauen
