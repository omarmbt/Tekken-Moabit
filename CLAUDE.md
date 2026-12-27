# Tekken-Moabit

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
Kein Festhalten (Wunsch des Besitzers, nicht aufweichen): `LOCK` in fight.js. Jeder zählt mit, was er einsteckt (`taken`, `lock`), egal von wem. Nach 4 Treffern am Stück reißt er sich los (`burst`, Ereignis `free`), stößt Angreifer weg und ist kurz geschützt (`safe`, blinkt hell), ebenso nach dem Aufstehen. Gilt auch bei 2 gegen 2 und im Gym (`shove`), nur in Tutorial und Übungen aus (`limit`). Tests „Niemand wird festgehalten“.
Block: `guard` sinkt mit jedem geblockten Treffer, bei 0 taumelt man (`broken`). Doppelsprung: `jumps`. Item (Dose): `item`, `power` und Werte in `POWER` (fight.js), abschaltbar im Menü.
Waffen: `ARMED` in moves.js ersetzt die Schläge je Waffe (`schwert_jab` usw.). Ki-Bomben und Pfeile: `SHOTS`, Zustand `shoot`, Liste `state.shots`. Fliegen: Sprung halten, Zustand `fly`, Flugkraft `fly`, Werte in `FLY`.
Figuren-Baukasten: `assets/figuren/<m|f|w>/<teil>.bin`, gebaut mit `python3 tools/figuren/modelle.py [m|f|w] [teil ...]` (braucht numpy, scikit-image, fast-simplification). `tools/schau.html` zeigt Figuren und Haltungen zum Prüfen (`?s=jab:8&looks=[...]`).
Boxer Rito: `look.figur === 'boxer'`, eigenes feines Netz statt Baukasten (`js/render/boxer.js`, `assets/figuren/boxer/`, `boxer.dat` ist mit gzip gepackt), eigene Knochenlängen in `view.len`, Haare als eigenes Netz `hairMesh`, Waffen kommen über `prepare`/`arm` in die Handschuhe. Im Editor ist sein Aussehen fest. Name und Aussehen sind freigegeben (27.12.2026).
Profil: Riko, Amal und Rito sind fest, dazu drei eigene Plätze mit Level (höchstens 10 Punkte je Wert, Wirkung bewusst klein). Liegt in localStorage, Umzug über einen Link mit `#profil=`. Eingelesene Daten immer über `cleanSlot`/`cleanLook` prüfen. Eine Online-Speicherung gibt es noch nicht, sie soll in `profile.js` andocken.
Kombos: Folgen über `chain` in MOVES (auch `jump`), Richtung + Knopf über `MOVE_FOR` (fwd/up/back, runter = wie Ducken), Eingabe-Bits `IN.UP`/`IN.DOWN` (Bild hoch/runter). Übungslisten `COMBOS` und `TURNS`; ein Test prüft, dass jede Folge mit jeder Waffe lückenlos trifft. Spezial am Ende einer Folge = `flow`, 15 % mehr.
Waffen: Regel `arms` (0 Fäuste, 1 fallen in die Arena, 2 eigene). `state.arm` = Waffe am Boden, `uses` = Treffer bis sie zerbricht (-1 = unbegrenzt), `disarm` bei Griff und Spezial. Waffen kauft man nicht.
Kampfstile: `ARTS` in poses.js, nur Optik (Haltung, Schläge, Auftritt `SIGN`), Feld `art` im Aussehen.
Einlauf: `SHOW` in fight.js (überspringbar, online nur gemeinsam), Kamera `introCam` in view.js. Revanche ohne Einlauf.
Tutorial und Training: `ui/coach.js` (erkennt, macht vor, zählt), Fortschritt in `wallet.learned`.
Online-Ablauf (Wunsch des Besitzers): Raum öffnen, Code schicken, Beitretende kommen direkt zur Kämpferwahl, „Bereit“ führt automatisch ins Box-Gym, dort sind alle Bereiten zusammen. Kein Countdown: Nur der Gastgeber startet, mit dem Start-Knopf im Gym oder im Raum (`canStart` in room.js), auch wenn noch jemand fehlt.
Symbole: Emojis stehen als `data-i` am Knopf und kommen per CSS davor (dezent, höchstens eins je Knopf). Arenen wählt man über Bilder (`placeCards` in menu.js, `assets/arenen/<id>.webp`, 320x200). Das Box-Gym (`gym`) ist Warteraum und Arena, Zuschauer nur beim Kampf (`audience`).
Gym: jeder rechnet nur seine Figur (`gym` in createState), `f[1]` ist eine Hülle (`shell`) für das nächste Ziel (Mitspieler oder Sandsack `BAG`). Orte gehen als kurze Listen (`gymSend`, `cleanPlace`), Treffer als `gymHit`/`shove`, ohne Schaden. Mitspieler zeichnet `guests` in view.js.
Kamera: folgt der eigenen Figur (`view.me`), der Gegner bleibt im Bild, Zuschauer sehen die Mitte.
Skelett-Physik: `ragdoll.js` übernimmt bei airhit/down/ko alle Gelenke (Verlet-Punkte), die Hüfte folgt der Kampflogik. Nur Optik, gilt für jede Figur.
Menü: Start, Hauptmenü mit fünf Kacheln, dann Schritt 1 Kämpfer, 2 Gegner, 3 Arena. Regel des Besitzers: übersichtlich, pro Bildschirm eine Entscheidung, Seltenes hinter „Mehr“ oder „Feinheiten“. Ergebnis zählt hoch und vergibt Punkte direkt (`tally`, `spend` in main.js).
Kampfablauf 4.0: `match` in `createState` (Werte `MATCH`), Phasen intro/fight/over/done. Perfekter Block `PARRY`, Griff `throw` (Block + Waffe), Wut `RAGE`, Strahlenduell `DUEL`. Computergegner fliegen Fliegenden nach (Test vorhanden, nicht kaputt machen).
Online: `js/net/rollback.js` (jede Seite rechnet selbst, nur Tasten werden übertragen, falsch Geratenes wird neu gerechnet), `link.js` (Transport: mehrere freie MQTT-Vermittler gleichzeitig, mit dem Raumcode verschlüsselt, dazu WebRTC als schnelle Abkürzung), `room.js` (Raum, Gastgeber leitet weiter, alles Fremde wird geprüft), `bracket.js` (Turnier). Beide Seiten brauchen dieselbe Version. Lokal testen: eigener MQTT-Vermittler über WebSocket und `?vermittler=localhost:9001` (`&umweg=1` = ohne Abkürzung). Echtes Internet: `tools/netz.html` auf zwei Geräten.
Bewegung: `motion.js` (weiche Übergänge, Füße stehen fest auf dem Boden, Federn, Blick), Schläge in `poses.js` holen aus und schwingen nach. Gesicht, Metall, Leder, Stoff, Haarsträhnen und Kampfschaden malt der Grafikchip (`model.js`, Punktart in `aHead.w`). Farbstimmung: `moody` in build.js.
Treffergefühl (nur Optik und Ton, nie Kampfwerte): `impact.js` lässt Faust und Fuß wirklich am Gegner landen (`HITS`: Ziel, Höhe, Reaktion je Schlag; neue Schläge dort eintragen), Reaktionen `REACT` in poses.js, Kamerastoß und Trefferpunkt `impact` in view.js, Funken in drei Stufen `hit` in fx.js, Tonschichten in audio.js.
Arena-Ausstattung: `decor.js` (`WET` Pfützen, `surface` Glanz und Fugen, `dress` Kleinkram, Lichtkegel, Schwebeteilchen). `eco(an)` schaltet Lichtkegel und Teilchen im Sparmodus ab.
Kampfschaden: Frauen bleiben IMMER bedeckt (unter Rissen dunkle Unterkleidung), Männer von unter der Brust bis zu den Knien. Nicht aufweichen.
Tempo: `cluster` in model.js baut sparsame Formen für Entfernung und Schatten, `detail` in fighter.js schaltet um. Zuschauer: `tools/figuren/leute.py`, eine Form je Reihe.
Freischalten, Tagesaufgaben, Arcade: `js/data/extras.js`, Taler in `wallet` (profile.js). Nur Aussehen, nie Stärke, nie echtes Geld.
Shop und Geschenke: `ui/shop.js` (Anprobe über `view.menu.look`, ohne etwas zu speichern), Waren und Preise in `EXTRAS`, neues Teil = Eintrag dort plus in `OPTIONS` (looks.js). Trefferfunken: Feld `spark` im Aussehen, Teilchen in `SPARKS` (fx.js). Taler je Kampf: `COINS` in main.js, Verlierer bekommen 40 %. Je Level ein Geschenk: `wallet.gifts` zählt in `gainXp`, `openGift` packt aus (Werte `GIFT`).
Feste Kämpfer: Stärken und Schwächen in `typ` (fighters.js), `statsOf` liefert `stats` oder `typ`. `stats` haben nur eigene Kämpfer, daran hängen Level und Erfahrung. Online geht nur der Schlüssel `typ` über die Leitung.
Kampfkraft: `js/data/power.js` (Zahl ab 100 aus den vier Werten, je 20 eine Krone, höchstens fünf, Gewichte aus Probekämpfen gemessen), gezeichnet in `js/ui/staerke.js` (Kämpferwahl, Gegner, Editor, Ergebnis). Reine Anzeige. Kronen gehören zum Kämpfer, die Rangliste der Spieler braucht ein anderes Zeichen. Ändern sich die Werte in `newFighter`, dann `GAIN` anpassen.
Arenen: `ARENAS` und `SETS` in `arena.js`. Einstellungen: `ui/settings.js`. Wiederholung und Clip: `ui/replay.js`. Musik, Ansager, Rufe: `ui/audio.js`.
Energie-Effekte: `js/render/energy.js` zeichnet zusammenhängende Strahlen (`beam`), Säulen, Kugeln, Druckwellen, Wasserwelle und Blitze; `scenes.js` ruft sie je Takt auf, was nicht mehr aufgerufen wird, verschwindet. Teilchen (`fx.js`) nur als Beiwerk. Bodenschäden: `fx.scar`, nur Optik.
Mimik: `mimic` in fighter.js setzt böse/Schmerz/Augen zu/Mund auf, gezeichnet im Material (`fighterMaterial`, Attribut `aHead`). Muskelrelief und Finger: `relief` und `hands` in `tools/figuren/figuren.py`.
2 gegen 2 (nur online): Plätze 0 und 2 sind Team Rot, 1 und 3 Team Blau (`teamOf`, `mateOf`), jeder hat ein Ziel `tg`. Ereignisse mit Opfer tragen `to`, nie `1 - who` rechnen. Trifft ein Spezialangriff und hat der Partner eine volle Stufe, wartet nur diese Szene kurz (`wait`, Ereignis `offer`), der Partner kämpft weiter; drückt er Spezial, wird daraus ein Teamangriff (`TEAM`, Ereignis `team`), Namen der 28 Mischungen in `mixName` (elements.js), Effekte des Partners über `fx2` in view.js. Treffer beider Partner zählen als eine Kombo (`assist`).
Rangliste und Freunde: `js/net/konto.js` (Daten), `js/ui/freunde.js` (Bildschirme `#m-rang`, `#m-freunde`, `#m-mitmachen`, Einladung `#ring`, Einladeknöpfe `#lfriends` im Raum). Keine Anmeldung, kein eigener Server: jeder Spieler hat einen Schlüssel (`konto` in localStorage, zieht mit dem Sicherungslink um) und legt unterschriebene Einträge auf freien Nostr-Weiterleitern ab (Art 30078, nur der neueste zählt). Erst nach „Mitmachen“ wird etwas verschickt. Freundschaft = beide haben „yes“ eingetragen (`relate`, `state`). Raumcodes gehen nur verschlüsselt an Freunde. Punkte nach Elo (`delta`), nur für Online-Kämpfe mit mindestens einem Menschen als Gegner (`foes`); jedes Gerät zählt selbst, Schummeln ist also möglich. Fremde Einträge laufen immer durch `push`/`take` (Unterschrift, Grenzen). Testen: `?weiterleiter=localhost:9002` (eigener Testbereich `tm-test`).
Freie Plätze spielt der Computer, gerechnet beim Gastgeber (`Session.own`). Geht jemand, übernimmt der Computer (`lost` in room.js, `adopt` in rollback.js). `info.p` = Liste der Kämpfer, `sides` = Team je Spieler. Mit 1 gegen 1 darf sich dabei nichts ändern.
Kein Stillstand zu viert (Wunsch des Besitzers): Szenen und Duelle laufen in `s.cines` und `s.duels` neben dem Kampf her, `s.cine` und `s.duel` gibt es nur zu zweit. Gebunden (`bound`) und unberührbar sind nur die Beteiligten, Treffer-Stopp der Szene zählt in `stop` der Szene. Immer über `sceneOf(s, i)`, `duelOf(s, i)` und `eyeOf(s, me)` fragen. Szenenkamera, Abdunkeln und großes Banner bekommt nur, wer beteiligt ist, die anderen sehen den Angriff in der Arena und lesen eine kleine Zeile (`note` mit `side`).
Zuschauer und Flaggen: `crowd.js`. Element-Wirkung: `BEATS` in elements.js (Spezial, Ki, Schläge mit Aura). Regeln: `cleanRules` in fight.js. Weglaufen kostet Ausdauer (`STAM`).
Titelbild und App-Symbole entstehen aus `tools/titel.html`. Startbildschirm: `manifest.webmanifest`.
Editor-Teile sind an bekannte Vorbilder nur angelehnt: keine fremden Zeichen, Frisuren oder kompletten Kostüme nachbauen.
Figuren: sportlich, muskulös, angezogen, nicht sexualisiert (Wunsch des Besitzers).

## Regeln
- Das Spiel heißt auf Wunsch des Besitzers „Tekken-Moabit“ (Graffiti-Schriftzug, eigenes Design). Tekken ist eine fremde Marke, er weiß Bescheid. Sonst nur eigene Figuren, Namen, Moves und Logos, nichts aus Tekken oder anderen Spielen.
- Das Repo ist öffentlich: nur Spitznamen, keine echten Fotos, vollen Namen, Passwörter oder Schlüssel.
- Freunde nur mit ihrem Einverständnis als Figur einbauen.
- Level machen Kämpfer etwas stärker (Wunsch des Besitzers), aber begrenzt. Für Online-Kämpfe einen fairen Modus ohne Werte vorsehen.

## Vor jedem Hochladen
1. `npm test`
2. Auch in Echtzeit ohne `?test` mindestens eine Minute gegen „Sehr stark“ laufen lassen (Items, Szenen, K.o.) und auf Konsolenfehler achten. Im Browser prüfen (844x390 mit Touch, dazu PC mit Tastatur). `?test` in der Adresse hält die Zeit an und stellt `window.__game` bereit.
3. `node tools/version.mjs <neue Version>`, sonst mischen Handys alte und neue Dateien. Der Knopf „Aktualisieren“ im Menü erkennt neue Stände nur an dieser Nummer.

Lokal starten: `python3 -m http.server`

## Fahrplan
1. Fertig bis 5.12 (2 gegen 2 ohne Stillstand bei Spezialangriffen), davor: 5.10 (Rangliste, Freunde, Einladungen in den Raum), davor: 5.9 (Kampfkraft), davor: 5.8 (Shop, Geschenke), davor: 5.7 (Raum mit Symbolen und Arena-Bildern, Box-Gym als Arena, Start-Knopf statt Countdown), davor: 5.6 (kein Festhalten durch Schläge), davor: 5.5 (Boxer Rito), davor: 5.4 (Treffergefühl, neue Trefferreaktionen, ausgestattete Arenen), davor: 5.3 (2 gegen 2 online mit Teamangriffen und gemischten Elementen), davor: gemeinsames Gym, Kamera folgt der eigenen Figur, Skelett-Physik, neues Menü, Tutorial, Training, Folgen, Richtungsangriffe, Kampfstile, Waffen in der Arena, Einlauf, neues Ergebnis
2. Online-Speicherung der Profile
