# Matchday Maker 5 · VBC Frauenfeld

Die mobile Startseite öffnet das nächste Spiel. Ein bearbeiteter Entwurf bleibt erhalten.
Auf dem Spielnamen lässt sich eine andere Begegnung auswählen. Oben rechts liegen
Spielplan, Stammdaten, Teamlogos und Datenaustausch. «Bearbeiten» führt direkt
zur gewählten Partie.

- **24 h vorher** öffnet die Ankündigung für den Vortag. Die App zeigt die empfohlene Postzeit in der Zeitzone des Spielplans. Sie veröffentlicht nichts automatisch. Die erste Szene zeigt Gegner, Logos, Spielort und Anpfiff. Unter **Kader bearbeiten** wählst du die Spieler, den Captain und den Libero für die zweite Szene aus. Das Video enthält immer beide Szenen.
- **Spieltag** zeigt die Ankündigung ohne Hinweis zur Postzeit. **Resultat** zeigt den Endstand sowie die aktualisierte Tabelle oder eine Punktebilanz.
- Die Standardvorlage **Original** verwendet die beiden Hallenbilder, das freistehende Wrapped-Wappen und die Schriften Oswald und Montserrat aus der früheren H1-Ankündigung. Der Datumsblock öffnet sich zum Kader. Die Namen stehen links, die Nummern rechts. Captain und Libero sind mit (C) und (L) markiert.
- Spitzenspiel, Revanche, Comeback und Derby bleiben als weitere Vorlagen verfügbar. Der Einstieg lässt sich überschreiben.
- Ein Spielerfoto bleibt lokal für die aktuelle Sitzung. Ein transparentes PNG lässt sich rechts platzieren. «Einfarbigen Hintergrund entfernen» entfernt ähnliche, von den Bildecken aus erreichbare Farben. Bei Hallenfotos empfiehlt sich die Hintergrundansicht.
- Die Vorschau spielt die komplette Story inklusive Musik ab. «Bild» speichert die sichtbare Szene als PNG, «Teilen» öffnet das Teilen-Menü. Nach dem Rendern lassen sich MP4s speichern oder teilen.
- Unter **Musik für dieses Spiel** kannst du neun Stücke vorhören. Direkt unter «Hallenlicht» findest du «Flutlicht», «Nachtschicht», «Satzball» und «Tie-Break». Danach folgen «Heimspiel», «Arena», «Energie» und «Spannung». Mit ▶ startest oder stoppst du die Hörprobe. Erst ein Tipp auf den Titel übernimmt ihn für die Vorschau und den Videoexport. «Ohne Musik» erstellt ein stummes Video.
- Die Auswahl gilt für alle Storys derselben Partie und bleibt auf diesem Gerät gespeichert. Neue Partien nutzen deine bisherige Musikpräferenz, sonst «Hallenlicht». Den alten Standard kannst du weiterhin bei jedem Spiel individuell ändern.
- In «Original» startet die Halle dunkel. Mit dem ersten Ton gehen die Deckenlampen Reihe für Reihe an und beide Teamlogos erscheinen. Bei einem eigenen Foto bleibt es beim Aufblenden ohne zusätzliche Lichtpunkte. Die Kamera zoomt bis zum Kaderwechsel langsam um 6,5 % in den Hintergrund. Wappen, Schrift und Logos bleiben gleich gross. Ohne Musik läuft derselbe Einstieg mit festem Timing.
- Beim Wechsel zum Kader steht die Kamera still. In der Originalhalle leuchten alle Deckenlampen gleichzeitig mit dem Blitz oben rechts auf. Danach gehen die Lampen hinter der Kaderliste aus. Die übrigen Lampen bleiben an. Der Effekt passt sich automatisch an die Höhe der Liste und an beide Spalten bei einem grossen Kader an.
- Captain (C) und Libero (L) sind violett markiert. Die Spielereinblendungen folgen dem Rhythmus des gewählten Titels. Ohne Musik erscheinen die Zeilen in gleichmässigen Abständen.
- Alle Schriften werden lokal geladen. Die weiteren Vorlagen verwenden Bricolage Grotesque und Montserrat. Open Sans dient der Bilderkennung. Lizenzen stehen neben den Schriften in `assets/fonts/`.

## Resultate

1. Im Bereich «Resultat» einen hellen mobilen Swiss-Volley-Screenshot auswählen. Die vollständige Karte mit den drei bis fünf Satzständen und beiden Teamnamen sollte sichtbar sein. Die Bilderkennung in `result-scan.js` sucht lokal nach Zahlenpaaren und gleicht die Teamzeilen mit dem Spielplan ab. Bei mehreren Partien die Karte wählen. Ein Wechsel der Partie muss bestätigt werden. Die Erkennung ist für diese Kartenansicht optimiert. Bei anderen Ansichten oder unsicheren Zahlen die editierbaren Felder nutzen.
2. Heimteam links und Auswärtsteam rechts kontrollieren. Die Sätze werden nach dem Best-of-five-Format geprüft. Erst «Resultat bestätigen» übernimmt den Entwurf und gibt den Export frei. Der Endstand wird aus den Sätzen abgeleitet. Abweichungen vom erkannten Endstand erfordern eine zusätzliche Bestätigung.
3. Für Rangänderungen unter «Tabelle vor dem Spiel» den Stand **vor** dieser Begegnung laden, aus Swiss Volley als Text einfügen oder selbst eintragen. Möglich ist auch das kompakte Format `Teamname Spiele Siege SätzePlus:SätzeMinus Punkte` pro Zeile. Der Stand nach einem älteren Spiel lässt sich als Ausgangspunkt verwenden. Andere Partien müssen vor dem Bestätigen ergänzt werden. Kein automatischer Live-Abruf. Für Rickenbach gegen Frauenfeld am 13.12.2026 ist der damalige Stand aus der Spielvorschau separat in `data/standings.json` hinterlegt. Die Zuordnung erfordert passendes Datum und identische Teams.
4. Die Berechnung verwendet Punkte, bei gleicher Spielanzahl Siege und anschliessend den Satzquotienten. Wenn erst Ballquotient oder direkter Vergleich entscheiden würden, bleibt der Rang offen. Es erscheinen bis zu fünf Teams um den eigenen Rang. Ohne Ausgangstabelle zeigt die zweite Szene Matchpunkte und Ballpunkte.
5. Bestätigte Resultate und die Ausgangstabelle werden pro Datum und Teamreihenfolge im lokalen Browser gespeichert. Eine Korrektur rechnet erneut vom Ausgangsstand aus. Später übernommene Tabellen bleiben eigenständige Momentaufnahmen. Screenshots, Musikpräferenz, Fotos und Resultate sind nicht Bestandteil des gemeinsamen Spielplanexports.

## Videoexport

Die Story dauert 13 Sekunden. Bei «Original» beginnt der Wechsel zum Kader nach 6,1 Sekunden. Beide Szenen sind jeweils mindestens fünf Sekunden vollständig lesbar.
Vor dem Speichern prüft die App alle 390 H.264-Frames, die Zeitangaben der MP4 und gegebenenfalls die AAC-Spur. Die Audiopakete liegen fertig kodiert vor. Das Rendern benötigt keinen Mikrofonzugriff und keine Echtzeitaufnahme.

Für den Export benötigt der Browser einen H.264-Encoder über WebCodecs.
Die App verwendet 1080 × 1920 Pixel oder, falls das Gerät diese Auflösung nicht
kodieren kann, 720 × 1280 Pixel. Fehlt der Encoder, zeigt die App eine Meldung.
Nach einem App-Update müssen bisherige Videos neu erstellt werden.

Mediabunny liegt mit Lizenzhinweisen unter `vendor/` und wird auch offline
bereitgehalten. Ein zusätzlicher Build-Schritt ist nicht erforderlich.
Alle Tests mit `node --test tests/*.test.cjs` ausführen.

## Netlify

Die App wird in `arc155-bot/matchday-maker` auf dem Branch `main` verwaltet.
Sie besteht aus statischem HTML, CSS und JavaScript und benötigt keinen Build-Schritt.

Für die bestehende Netlify-Site:

1. `Project configuration > Developer settings > Continuous deployment > Repository` öffnen.
2. `Link repository` wählen, GitHub verbinden und `arc155-bot/matchday-maker` auswählen.
3. Den Production Branch auf `main` setzen.
4. Build command leer lassen und Publish directory auf `.` setzen.

Für eine neue Site: `Add new project > Import an existing project > GitHub`,
dann dasselbe Repository und dieselben Einstellungen wählen.

Nach der Verknüpfung veröffentlicht Netlify Änderungen an `main` automatisch.
Die Datei `netlify.toml` enthält das Veröffentlichungsverzeichnis und Cache-Regeln.

## Lokal starten

Im Projektordner `python -m http.server 8000` ausführen und
`http://localhost:8000` öffnen.

## Spielplan, Kader und Logos

Alle elf bisherigen Logo-Dateien liegen in `assets/logos/`. Seuzach,
Felben-Wellhausen, Rickenbach und Smash verwenden die freigestellten PNGs.

`data/app-data.json` ist die gemeinsame Datendatei. Sie enthält:

- Teamname, Liga, Coach, Captain und Libero unter `team`.
- Unter „Libero“ kann „Kein Libero“ ausgewählt werden. Der leere Wert bleibt beim Speichern und Exportieren erhalten; der bisherige Libero wird dann als normaler Spieler angezeigt.
- `removedPlayers` enthält einmalig auf bestehenden Geräten zu entfernende Spielernamen. Andere lokale Kaderänderungen bleiben erhalten.
- Spielernamen, Trikotnummern und Aufgebot unter `players`.
- Die Zuordnung von Teamnamen zu Logo-Dateien unter `logos`.
- Spiele mit ID, Heimteam, Auswärtsteam, Datum, Uhrzeit, Halle und Adresse unter `matches`.
- Zeitzone und Zeitpunkt des letzten Spielplanimports unter `timezone` und `source`.

Der erste gespeicherte Spielplan enthält die 14 am 5. Oktober 2026 aus dem
bereits eingestellten VolleyManager-Feed abrufbaren Spiele. Er ist eine
Momentaufnahme; spätere Verschiebungen erscheinen erst nach einem neuen
Import und einer Aktualisierung der gemeinsamen Datei.

Die App lädt diese Datei beim Öffnen und hält sie mit dem Service Worker auch
offline bereit. Persönliche Bearbeitungen auf dem Gerät bleiben erhalten.
`Gemeinsame Daten laden` übernimmt die veröffentlichten Angaben erneut.

Zum Ändern ohne Codebearbeitung:

Unter „Heim / Auswärts“ kannst du „Heimspiel“ oder „Auswärtsspiel“ wählen.
Steht das eigene Team auf der anderen Seite, tauscht die App die beiden Teams
mit ihren zugehörigen Logos. Die Auswahl bleibt im Entwurf gespeichert und
wird mit „Spiel im Spielplan speichern“ auch in den Spielplan übernommen.
„Automatisch anhand der Teams“ verwendet wie bisher die Teamreihenfolge.
Ein anderes ausgewähltes Spiel übernimmt seine eigene Einstellung.

1. Ein Spiel auswählen oder `Neues Spiel` anklicken und die Angaben bearbeiten.
2. `Spiel im Spielplan speichern` anklicken. Spieler und Rollen wie bisher bearbeiten.
3. `Daten exportieren` lädt eine vollständige `app-data.json` herunter.
4. Diese Datei Codex geben, damit sie `data/app-data.json` im Repository ersetzt
   und auf `main` committet wird. Alternativ die Datei direkt auf GitHub ersetzen.

`Spiele laden` beziehungsweise ein ICS-Import aktualisiert den Spielplan zunächst
auf dem Gerät. Auch diese Daten können anschließend exportiert und ins
Repository übernommen werden. Der JSON-Import prüft die Angaben vor dem Übernehmen.
Ein direktes Schreiben vom Browser nach GitHub ist nicht eingerichtet.

Prüfung der Datenverarbeitung: `node --test tests/data-store.test.cjs`.

## Änderungen mit Codex

Codex soll dieses Repository und den Branch `main` verwenden. Änderungen zuerst
prüfen, dann committen und direkt nach `main` schreiben, sofern die Anfrage
keinen anderen Branch vorgibt. Die Arbeitsanweisungen stehen in `AGENTS.md`.
