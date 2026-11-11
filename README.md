# Courtside Video Cutter – Windows

## Download
**[Courtside-Windows.zip herunterladen](https://raw.githubusercontent.com/arc155-bot/matchday-maker/courtside-video-cutter-windows/Courtside-Windows.zip)**

## Start (Windows 10/11, 64-bit)
1. Die ZIP-Datei vollständig entpacken.
2. Im entpackten Ordner **START-Courtside.bat** doppelklicken.
3. Beim ersten Start werden fehlende Programme (**Python 3.13.17** und **FFmpeg**) automatisch heruntergeladen und lokal für das Benutzerkonto eingerichtet.
4. Schnittplan-JSON und die Original-MP4-Datei(en) auswählen, Vorschau und Zeitmarken prüfen, dann exportieren.

Das Tool legt für jeden Satz eine MP4 und den gemeinsamen `courtside-edited-video-index.json` an. Zwischen den Ballwechseln liegen 0,5 Sekunden schwarzes, stummes Bild. Die Originaldateien werden nicht verändert. Beim ersten Start ist Internet erforderlich.

Die separate GitHub-Branch enthält nur das Downloadpaket; die produktive `main`-Branch und das Matchday-Maker-Projekt bleiben unverändert.

**Hinweis:** Videoschnitt und Schwarzbild/Index wurden mit der Beispieldatei unter Linux getestet. Die automatische Einrichtung und grafische Oberfläche konnten nicht direkt auf Windows getestet werden.
