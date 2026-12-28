// Von tools/karte/bezirke.py gebaut, nicht von Hand ändern. So ist Berlin heute aufgeteilt: Bezirk, Ortsteile mit Fläche in km² (Geoportal Berlin). Die Kieze stehen in welt.js.
export const BEZIRKE = [
  {"name": "Mitte", "teile": {"Mitte": 10.7, "Wedding": 9.2, "Moabit": 7.7, "Gesundbrunnen": 6.0, "Tiergarten": 5.2, "Hansaviertel": 0.5}},
  {"name": "Friedrichshain-Kreuzberg", "teile": {"Kreuzberg": 10.4, "Friedrichshain": 9.9}},
  {"name": "Pankow", "teile": {"Buch": 18.2, "Blankenfelde": 13.2, "Französisch Buchholz": 12.0, "Prenzlauer Berg": 11.1, "Weißensee": 7.9, "Karow": 6.6, "Niederschönhausen": 6.5, "Blankenburg": 6.0, "Stadtrandsiedlung Malchow": 5.7, "Pankow": 5.6, "Rosenthal": 4.9, "Heinersdorf": 3.8, "Wilhelmsruh": 1.4}},
  {"name": "Charlottenburg-Wilmersdorf", "teile": {"Grunewald": 22.3, "Westend": 13.5, "Charlottenburg": 10.6, "Wilmersdorf": 7.1, "Charlottenburg-Nord": 6.2, "Schmargendorf": 3.6, "Halensee": 1.3}},
  {"name": "Spandau", "teile": {"Hakenfelde": 20.3, "Kladow": 14.7, "Staaken": 10.9, "Wilhelmstadt": 10.4, "Gatow": 10.1, "Spandau": 8.2, "Falkenhagener Feld": 6.9, "Siemensstadt": 5.7, "Haselhorst": 4.5}},
  {"name": "Steglitz-Zehlendorf", "teile": {"Wannsee": 23.7, "Nikolassee": 18.2, "Lichterfelde": 18.2, "Zehlendorf": 16.1, "Dahlem": 8.4, "Lankwitz": 7.0, "Steglitz": 6.8, "Schlachtensee": 4.1}},
  {"name": "Tempelhof-Schöneberg", "teile": {"Tempelhof": 12.2, "Schöneberg": 10.6, "Lichtenrade": 10.0, "Mariendorf": 9.4, "Marienfelde": 9.1, "Friedenau": 1.7}},
  {"name": "Neukölln", "teile": {"Britz": 12.4, "Rudow": 11.8, "Neukölln": 11.7, "Buckow": 6.3, "Gropiusstadt": 2.7}},
  {"name": "Treptow-Köpenick", "teile": {"Köpenick": 34.8, "Müggelheim": 22.2, "Rahnsdorf": 21.4, "Schmöckwitz": 17.1, "Friedrichshagen": 14.0, "Grünau": 9.1, "Oberschöneweide": 8.2, "Altglienicke": 7.9, "Johannisthal": 7.0, "Bohnsdorf": 6.5, "Adlershof": 6.1, "Baumschulenweg": 4.8, "Niederschöneweide": 3.0, "Plänterwald": 3.0, "Alt-Treptow": 2.3}},
  {"name": "Marzahn-Hellersdorf", "teile": {"Marzahn": 19.5, "Mahlsdorf": 13.0, "Biesdorf": 12.4, "Kaulsdorf": 8.7, "Hellersdorf": 8.1}},
  {"name": "Lichtenberg", "teile": {"Alt-Hohenschönhausen": 9.3, "Lichtenberg": 7.2, "Wartenberg": 6.9, "Karlshorst": 6.5, "Friedrichsfelde": 5.8, "Neu-Hohenschönhausen": 5.1, "Rummelsburg": 4.4, "Falkenberg": 3.0, "Fennpfuhl": 2.1, "Malchow": 1.5}},
  {"name": "Reinickendorf", "teile": {"Tegel": 33.6, "Heiligensee": 10.7, "Reinickendorf": 10.5, "Frohnau": 7.8, "Hermsdorf": 6.0, "Wittenau": 5.9, "Lübars": 5.0, "Märkisches Viertel": 3.2, "Waidmannslust": 2.2, "Konradshöhe": 2.2, "Borsigwalde": 2.0}}
];
// Bosse (mit dem Besitzer vereinbart): je Kiez ein kleiner, je Ortsteil ein starker, je Bezirk ein Großboss, der erst kommt, wenn alle Ortsteile geschafft sind. Große Ortsteile haben mehr Kieze und damit mehr Bosse. Die Bosse selbst gibt es noch nicht.
export const bezirkVon = teil => BEZIRKE.find(b => teil in b.teile);
export const bosseImBezirk = (b, kieze) => ({ klein: kieze.filter(k => k.teil in b.teile).length, stark: Object.keys(b.teile).length, gross: 1 }); // kieze = KIEZE aus welt.js
