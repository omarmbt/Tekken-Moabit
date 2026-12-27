# Kiezkampf Moabit

3D-Kampfspiel im Browser (Comic-Look, Handy-Querformat) für den Besitzer und seine Freunde. Er ist kein Programmierer: auf Deutsch und einfach erklären.
Live: https://omarmbt.github.io/Tekken-Moabit/ (GitHub Pages, Branch `main`, Ordner `/`). Kein Build-Schritt, nur relative Pfade, keine CDNs.

## Aufbau
- `js/data/` Moves und Kämpfer als reine Daten
- `js/sim/fight.js` Kampflogik: 60 Schritte/s, deterministisch, JSON-fähiger Zustand. Kein DOM, kein Three.js, kein `Math.random`/`Date`/`Math.sin`.
- `js/sim/controllers.js` Wer steuert einen Kämpfer (Mensch, Trainingspuppe, später Computer und Online)
- `js/render/` Three.js: `poses.js` Haltungen, `fighter.js` Figur, `arena.js` Straße, `fx.js` Effekte, `view.js` Kamera
- `js/ui/` Eingabe, Ton (im Browser erzeugt), Anzeige
- `vendor/three/` Three.js 0.188, verkleinert

Spezialangriffe: Energie gibt es nur über Treffer (lange Kombos geben mehr). Bei vollem Balken löst ein Treffer eine Szene aus: Ablauf in `CINES` (moves.js) und `cineStep` (fight.js), Haltungen `CINE_A`/`CINE_D` (poses.js), Kamera und Feuer in `cinema` (view.js).

## Regeln
- Nur eigene Figuren, Namen, Moves und Logos. Nichts aus Tekken oder anderen Spielen.
- Das Repo ist öffentlich: nur Spitznamen, keine echten Fotos, vollen Namen, Passwörter oder Schlüssel.
- Freunde nur mit ihrem Einverständnis als Figur einbauen.
- Fortschritt schaltet vor allem Moves und Outfits frei, nicht einfach mehr Schaden.

## Vor jedem Hochladen
1. `npm test`
2. Im Browser prüfen (844x390 mit Touch, dazu PC mit Tastatur). `?test` in der Adresse hält die Zeit an und stellt `window.__game` bereit.
3. `node tools/version.mjs <neue Version>`, sonst mischen Handys alte und neue Dateien.

Lokal starten: `python3 -m http.server`

## Fahrplan
1. Training gegen stillstehenden Gegner (fertig in 1.0)
2. Feinschliff nach Feedback (1.1: Energie über Kombos, Feuer-Szene). Geplant: eigene Spezialszene je Figur nach Wünschen des Besitzers
3. Figurenauswahl, Editor, Speichern
4. Computergegner
5. Online 1 gegen 1 per Einladungslink
6. Turnier mit Zuschauen
