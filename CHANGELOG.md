# Changelog — Alien Notes

## v1.16 — 2026-12-18

Pflege-Release: Sperre, Rückfragen und Fingerabdruck-Entsperren in Randfällen, eigene Symbole, besser lesbare Schrift und eine strengere Prüfung beim Bauen.
Die Korrekturen stammen aus internen Security-Audits der App-Familie und wurden in Alien Notes einzeln geprüft. Dateiformat und Verschlüsselung unverändert,
keine neuen Berechtigungen. Handy und Desktop lesen dieselbe Notizen-Datei und dieselben Backups wie 1.15.
- **Einmal die Passphrase nach dem Update (Android):** Die App erkennt einen Neustart des Handys jetzt zuerst an einer Kennung des Linux-Kernels. Ist das
  Fingerabdruck-Entsperren aktiv, sieht sie das Update deshalb einmal als Neustart: Sie verlangt einmal die Passphrase und danach einmal den Finger; dann
  gilt der Fingerabdruck wieder. Wer „Auch nach einem Neustart des Handys mit Fingerabdruck entsperren“ gewählt hat, merkt davon nichts.
- **Fehlversuche:** Ein Versuch mit der Passphrase zählt jetzt schon, bevor die App den Schlüssel ableitet, nicht erst danach. Eine zwischendurch verstellte
  Uhr kann die Wartezeit nicht mehr über 30 Sekunden hinaus verlängern.
- **Leeres Feld:** Bleibt die Passphrase leer (Entsperren, Fingerabdruck aktivieren, PIN einrichten, Passphrase ändern, Backup zusammenführen), sagt die App
  „Bitte die Passphrase eingeben.“; beim Entsperren zählt das nicht als Fehlversuch. Bisher leitete sie beim Entsperren auch aus einem leeren Feld einen
  Schlüssel ab und zählte einen Fehlversuch; an den anderen Stellen meldete sie eine falsche Passphrase.
- **Sperren:** Wurde die Uhr zurückgestellt, während die App im Hintergrund lag, sperrt sie beim Zurückkehren, außer beide Sperren sind aus („Sperren nach
  Inaktivität: Aus“ und „Sperren im Hintergrund nach: nie“). Auf Android misst sie die Abwesenheit zusätzlich mit einer Uhr, die sich nicht verstellen lässt.
  Verlässt du die App während des Entsperrens (am Desktop: Fenster minimiert) und kommst erst nach mehr als einer Minute zurück, sind die Notizen gesperrt,
  bei „sofort“ schon nach jedem Wechsel; nur wenn beide Sperren aus sind, nicht. Das gilt auch für das Entsperren mit der PIN am Desktop. Nach einem
  Zurückstellen der Uhr bei offener App verlängert Tippen die Sperre nach Inaktivität wieder; bisher konnte sie mitten im Tippen sperren.
- **Rückfragen:** Der bestätigende Knopf (auch per Enter) und ein Tipp neben den Dialog (Abbrechen) wirken erst 0,4 Sekunden nach dem Öffnen. So kann ein
  Doppeltipp nicht mehr versehentlich löschen. Der Knopf „Abbrechen“ und Esc wirken sofort. Im Dialog „Kategorie…“ der Mehrfachauswahl beginnt die Frist
  neu, sobald die Liste der Kategorien zugeht. Eine gehaltene Enter-Taste bestätigt keine Rückfrage mehr, ein Doppeltipp auf „Rückgängig“ in einer Meldung
  über der Rückfrage ebenso wenig.
- **„Notizen auf diesem Gerät löschen“:** Lässt sich die Notizen-Datei nicht entfernen, meldet die App „Nicht gelöscht“ und lässt alles, wie es war, auch
  Fingerabdruck, PIN und Warnungen. Bisher verwarf sie diese schon vor dem Löschen.
- **Fingerabdruck (Android):** Wurde seit dem letzten Aktivieren ein Fingerabdruck neu registriert, der letzte gelöscht oder die Bildschirmsperre entfernt,
  warnt die App jetzt bei jedem Start, bis du mit „Gelesen“ bestätigst oder den Fingerabdruck bewusst neu aktivierst. Das gilt auch, wenn du ihn vorher
  deaktiviert hattest. Wird die Neu-Einrichtung nach einem Neustart unterbrochen, holt die App sie bei der nächsten Passphrase nach, und die Einstellungen
  zeigen sie als vorgemerkt. Die Einstellungen zeigen das Entsperren auch dann als aktiv, wenn der Sensor gerade nicht bereit ist, und bieten das Deaktivieren
  an. Sperrt die App, während du den Fingerabdruck aktivierst, erscheint der Fingerabdruck-Dialog nicht mehr über dem Sperrbildschirm.
- **Symbole:** Stern, Kästchen, Warnzeichen, Pfeile, Stift, Kreuz und weitere Zeichen sind jetzt eigene, einfarbige Symbole. Manche ältere Geräte färbten einige der
  bisherigen Schriftzeichen als bunte Emojis ein. Wege stehen als „Sicherung › Backup erstellen“, die Rückfragen der Skizze nennen „Rückgängig“ statt eines Pfeils.
- **Lesbarkeit:** Graue Schrift ist in beiden Darstellungen heller, rote in der Darstellung „Soft (Marine)“, das Datum auf markierten und überfahrenen Zeilen
  ebenso. Texte und Platzhalter in leeren Feldern erreichen jetzt in beiden Darstellungen mindestens den Kontrast 4,5 : 1, auch auf Knöpfen unter dem
  Mauszeiger.
- **Bauen und Veröffentlichen:** Die Prüfung der fertigen Android-App liest die APK mit einem eigenen Leser, der die Dateinamen so auswertet wie Android, und
  weist mehrdeutige Einträge ab. Die Build- und Release-Skripte starten in einer bereinigten Umgebung, prüfen die Git-Konfiguration und nutzen für die
  Prüfung weitere Werkzeuge mit festgehaltener Prüfsumme.

## v1.15 — 2026-11-10

Pflege-Release: eigenes App-Symbol und Korrekturen aus den Sicherheitsprüfungen der Schwester-Apps Alien Pass, Alien Fitness, Ausgaben-Tracker und
BTC Steuertool und aus dem eigenen Release-Audit.
Dateiformat unverändert, keine neuen Berechtigungen. Handy und Desktop lesen dieselbe Notizen-Datei wie 1.14.
- **App-Symbol:** Das Alien im App-Symbol ist jetzt das eigene Alien-Investor-Logo (bisher eine Form nach dem Twemoji-Emoji „Alien“).
- **Teilen (Android):** Der Baustein für den Teilen-Dialog meldet beim App-Start keinen Empfänger mehr an, den jede andere App ansprechen konnte. Damit kann
  keine fremde App Alien Notes über diesen Weg zum Absturz bringen, und andere Apps können das gewählte Teilen-Ziel nicht mehr erfahren. Backup und „Als Datei“ teilen
  wie bisher.
- **Backup (Android):** Bei „Sperren im Hintergrund nach: sofort“ sperrte der Teilen-Dialog die App, bevor das Datum des Backups gespeichert war — „Letztes
  Backup“ blieb alt, die Erinnerung kam wieder. Das Datum wird jetzt gesetzt, sobald die Datei in Dokumente liegt, noch vor dem Teilen-Dialog.
- **Meldungen unten im Bild:** Liegt unter einer Meldung wie „In den Papierkorb …“ ein Eintrag einer offenen Auswahlliste (Kategorie, Einstellungen),
  wählt ein Tipp auf die Meldung diesen Eintrag. „Rückgängig“ bleibt antippbar. Alles andere unter der Meldung bleibt geschützt, damit nichts versehentlich
  ausgelöst wird.
- **Rückfragen:** Strg+Z konnte bei offener Rückfrage einen ins Feld dahinter gezogenen Text zurücknehmen. Strg+Z und Strg+Y wirken bei offener
  Rückfrage jetzt gar nicht mehr.
- **Interne Textsuche:** Passphrase, PIN, das Geheimnis des Fingerabdruck-Entsperrens und der Schlüssel der Aegis-Hürde bleiben in einigen Randfällen
  nicht mehr als letzter Treffer einer internen Textsuche in der JavaScript-Engine stehen (während der Schlüsselableitung, nach einem Schreibfehler,
  nach einer beschädigten Datei, nach „Abbrechen“ der Aegis-Hürde, beim Sperren während einer laufenden Prüfung).
- **Stärke-Anzeige:** Die Anzeige der Passphrase-Stärke wechselt mit der Sprache.
- **Desktop:** Weitere Fälle, in denen markierter Text nach der Kopier-Frist oder dem Sperren in der X11-Auswahl (Mittelklick) stehen blieb, sind behoben:
  nach einem Klick mit leichtem Zittern auf ein Kästchen, nach erneutem Markieren eines schon ganz markierten Felds, nach dem Zurückziehen der Maus bis zum
  Anfang und beim Fensterwechsel mit gehaltener Maustaste in einem Passphrase-Feld.
- **Handbuch (Desktop):** Der Abschnitt zur PIN nennt genauer, was sie verwirft: eine getauschte Notizen-Datei oder einen veränderten Schlüsselbereich;
  ist nur der Inhalt beschädigt oder die Datei nicht lesbar, meldet die App das und behält die PIN. Die Meldung zu unzulässigen Argon2-Werten spricht nicht mehr vom Import.
- **Bauen und Veröffentlichen:** Die App wird aus einem sauberen Abbild des Versionsstands gebaut, die npm-Pakete genau nach der Sperrdatei. Das
  Release-Skript prüft die Signatur der Prüfsummen mit dem Schlüssel aus dem Versions-Tag. Die Prüfung der fertigen Android-App im Bytecode ist erweitert, auch das Teilen-Plugin wird dort geprüft.

## v1.14 — 2026-10-16

Neuer Notiztyp „Skizze“: mit dem Finger zeichnen, am Desktop mit der Maus. Dazu Pflege aus den Sicherheitsprüfungen von Alien Pass 1.22 und
Sachwert-Tresor 3.11. **Die Notizen-Datei trägt jetzt die Version 2: ältere App-Versionen öffnen sie nicht mehr — Handy und Desktop gemeinsam
aktualisieren.** Keine neuen Berechtigungen.
- **Skizze:** Im Editor gibt es neben „Notiz“ und „Checkliste“ jetzt „Skizze“. Werkzeuge: Freihand, Linie, Pfeil, Rechteck, Ellipse, Dreieck und
  Sechseck (Formen zieht man vom Start- bis zum Endpunkt auf), drei Strichstärken, durchgezogen oder gestrichelt, vier Farben (Cyan, Gelb, Rot, Weiß).
  Der Radierer entfernt ganze Striche, ↶/↷ nehmen jeden Strich einzeln zurück, „Alles löschen“ fragt nach. Ein einblendbares Gitter hilft beim
  Ausrichten, auf Wunsch rasten Formen und Linien daran ein. Ein zweiter Finger bricht den laufenden Strich ab; wer mit einem Stift zeichnet, dem
  zählen Finger und Handballen nicht. Gespeichert werden Linien als Zahlen (Vektordaten) in der verschlüsselten Datei, keine Bilder; eine Skizze fasst bis zu 1000 Striche.
  Die Liste zeigt Skizzen mit ✎ und der Zahl der Striche. „Kopieren“ und „Als Datei“ gibt es für Skizzen nicht.
- **Dateiversion 2:** Damit eine ältere App-Version beim Abgleich keine Skizzen verliert, weist sie eine Datei von 1.14 ab und meldet „neuere
  App-Version“. Ältere Backups lassen sich in 1.14 weiter einspielen. Passphrase und Fingerabdruck gelten unverändert weiter. Enthält eine Datei
  Notizen mit Angaben, die erst eine spätere Version kennt, weist 1.14 sie ebenfalls ab, statt diese Angaben beim Abgleich still zu verwerfen.
- **Entsperren:** Öffnet die richtige Passphrase eine Datei, deren Inhalt ungültig oder nachträglich verändert ist, meldet die App das jetzt als solches.
  Es zählt nicht mehr als Fehlversuch, und das Entsperren per Fingerabdruck oder PIN wird dabei nicht mehr verworfen. Auch ein veränderter Dateikopf
  löscht das Entsperren per Fingerabdruck nicht mehr; die App meldet die Veränderung.
- **Rückfragen:** Wer im Dialog drückt und erst über dem Hintergrund loslässt, bricht die Rückfrage nicht mehr versehentlich ab.
- **Englische Oberfläche:** Hinweistexte und Screenreader-Namen einiger Knöpfe sind übersetzt; nach dem Wechsel Englisch → Deutsch zeigen die
  Editorfelder wieder deutsche Platzhalter.
- **Desktop:** Wird markierter Text per Ziehen-und-Ablegen bewegt (etwa der Schlüssel beim Einrichten der Aegis-Hürde), löscht die App die dabei
  entstandene Mittelklick-Auswahl jetzt ebenfalls mit der Kopier-Frist und beim Sperren; was in einem anderen Fenster abgelegt wurde, bleibt dort. Markiert man mit der Maus bis an den Rand eines Felds und lässt die Maus kurz ruhen, rollt das Feld nach;
  diese Markierung blieb bisher in der X11-Auswahl stehen, auch nach dem Sperren. Ebenso, wenn die App bei noch gedrückter Maustaste sperrte. Beides
  bestand schon vor 1.14 und ist behoben. Electron 44.7.2 mit nachgezogenen Sicherheitskorrekturen aus Chromium, V8, ANGLE und PDFium.
- **Prüfungen beim Bauen:** Die fertige Android-App wird zusätzlich im Bytecode geprüft: Bildschirmschutz beim Start und die Registrierung der vier
  eigenen Bausteine stehen an ihrem Platz, ohne Bedingung davor; der Schlüssel für das Entsperren per Fingerabdruck verlangt den Finger, und die
  Kopie in die Zwischenablage ist als vertraulich markiert. Das Release-Skript lädt nur eine APK und ein Desktop-Paket hoch, die zum Versions-Tag passen.
  Unbelegte Platzhalter in Handbuch und App-Texten stoppen den Bau.

## v1.13 — 2026-10-14

Pflege-Release: Kopieren über die Auswahlleiste von Android läuft jetzt über die App, die App bittet die Tastatur, nichts zu lernen, und die
Desktop-Fassung legt ihre Temp-Dateien sicherer an. Keine Änderung an Datei-Format, Verschlüsselung oder Berechtigungen.
- **Kopieren über die Auswahlleiste (Android):** Markierst du Text und tippst in der Leiste von Android auf „Kopieren“ oder „Ausschneiden“, übernimmt
  das jetzt die App: Die Kopie ist als sensibel markiert (Android 13+), und die App leert die Zwischenablage nach der eingestellten Zeit und beim
  Sperren, genau wie bei ihren eigenen Kopier-Knöpfen. Bisher blieb so Kopiertes in der Zwischenablage, auch nach dem Sperren. Ausschneiden lässt sich
  mit ↶ zurücknehmen. Einträge wie „Teilen“, „Websuche“ oder „Übersetzen“ in dieser Leiste geben den Text weiterhin direkt an eine andere App weiter,
  auch aus der Markdown-Ansicht; das bleibt eine benannte Grenze.
- **Tastatur (Android):** Die App bittet die Tastatur-App jetzt in jedem Eingabefeld, aus dem Getippten nichts zu lernen; Gboard zeigt dann sein
  Inkognito-Symbol. Das ist nur eine Bitte: Mitlesen kann die Tastatur trotzdem, und nicht jede Tastatur hält sich daran.
- **Desktop — Temp-Dateien:** Beim Speichern entsteht kurz eine Temp-Datei neben der Zieldatei. Ihr Name hat jetzt einen Zufallsteil, und sie wird nur
  neu angelegt, nie über eine vorhandene Datei oder Verknüpfung geschrieben. Bisher war der Name vorhersagbar: Hatte die App Dateizugriff am
  Speichern-Dialog vorbei (etwa per Flatseal) und durfte im Zielordner ein anderes Konto Dateien anlegen, etwa in einem gemeinsamen Ordner, hätte dort
  vorab eine Datei oder Verknüpfung liegen und so eine Markdown-Datei mitlesen können. Über den normalen Speichern-Dialog legt das System die
  Temp-Datei selbst an. Eine Härtung, im Alltag ohne Wirkung.
- **Handbuch:** Tipp „Drucken am Handy“ unter „Als Datei“; die Abschnitte zur Auswahlleiste und zur Tastatur sind an das neue Verhalten angepasst.

## v1.12 — 2026-10-13

Eine Notiz als Datei speichern, dazu kleine Korrekturen rund ums Sperren und am Speichern-Dialog der Desktop-Fassung. Keine Änderung an Datei-Format,
Verschlüsselung oder Berechtigungen; das Backup bleibt immer verschlüsselt.
- **Als Datei:** Der neue Knopf „Als Datei“ im Editor speichert die offene Notiz als Markdown-Datei (`.md`). Sie enthält denselben Text wie beim
  Kopieren, Checklisten als `- [ ]`/`- [x]`-Zeilen, und lässt sich in jedem Texteditor und in Obsidian öffnen. Die Datei ist **nicht verschlüsselt**,
  deshalb fragt die App vorher nach. Der vorgeschlagene Dateiname nennt nur Datum und Uhrzeit, nie den Titel, sonst stünde der Titel zum Beispiel
  in der Liste zuletzt verwendeter Dateien. Am Desktop geht es über den Speichern-Dialog; sperrt die App, während er offen ist, schreibt sie nichts
  und sagt das nach dem Entsperren. In der Android-App geht es über den Teilen-Dialog. Dort gibt die App nur die Datei weiter, nicht zusätzlich den
  Text als Nachricht. Die Kopie, die die Android-App dafür in ihrem privaten Zwischenspeicher ablegt, löscht sie beim nächsten Entsperren und beim
  nächsten Start.
- **Nach dem Sperren:** Die JavaScript-Engine hält den letzten Treffer einer internen Textsuche an einer Stelle fest, die jedes Skript der Seite
  lesen kann. Dort konnte nach dem Sperren noch eine Zeile einer Notiz stehen, etwa die Vorschauzeile aus der Liste. Andere Programme kamen nicht
  heran. Die App leert diese Stelle jetzt beim Sperren, wie schon Anzeigen und Felder, und lässt sie danach auch beim Import und beim
  Passphrasen-Wechsel nicht wieder füllen.
- **Desktop — Speichern-Dialog:** Scheitert das Speichern (Backup oder „Als Datei“), nennt die Meldung nur noch die Fehlerart, nicht mehr den vollen
  Pfad. Außerdem bittet die App den Dialog, vor dem Ersetzen einer bestehenden Datei nachzufragen.
- **Handbuch — zwei Grenzen ausdrücklich benannt:** Die Tastatur-App am Handy sieht alles, was du tippst, und viele Tastaturen lernen daraus; wer
  das nicht will, nutzt eine Tastatur ohne personalisiertes Lernen oder schaltet es dort ab. Und in der Android-App leert die App die Zwischenablage nur für ihre eigenen
  Kopier-Knöpfe: Was du markierst und über die Leiste von Android kopierst, erfasst sie nicht.

## v1.11 — 2026-10-10

Sicherheitskorrektur für die Desktop-Fassung (Linux). Keine Änderung an Datei-Format, Verschlüsselung, Berechtigungen oder Daten; auf Android
ändert sich am Verhalten nichts (nur die Versionsnummer). Das Netz war nie beteiligt, die App hat weiterhin keinen Netzzugang: Betroffen war die
Mittelklick-Auswahl, die unter X11 jedes laufende Programm lesen kann. Wer in Klipper Markierungen in den Verlauf übernehmen lässt (nicht die
Voreinstellung), sollte diesen Verlauf leeren.
- **Desktop — Strg+A außerhalb eines Feldes:** Bei entsperrter App markierte Strg+A ohne Fokus in einem Textfeld die ganze Seite, samt Titel und
  Vorschau der Notizen in der Liste, in der Markdown-Ansicht auch samt dem ganzen Text der offenen Notiz. Unter Linux landet jede Markierung in der
  Mittelklick-Auswahl, und genau diese Markierung löschte die App weder nach Ablauf der Zeit noch beim Sperren. Jetzt übernimmt die App Strg+A selbst:
  In einem gefüllten Feld markiert Strg+A wie gewohnt dessen Inhalt, in der Markdown-Ansicht nur die offene Notiz, sonst nichts, auch bei
  nicht-lateinischer Tastaturbelegung. Auch diese Markierung löscht die App nach Ablauf der Zeit und beim Sperren.
- **Desktop — Markierung mit der Maus:** Reichte eine Markierung über Knöpfe oder Felder hinweg oder enthielt sie geschützte Leerzeichen, blieb sie
  bisher ebenfalls stehen. Jetzt löscht die App auch sie nach Ablauf der Zeit und beim Sperren.

## v1.10 — 2026-10-10

Rückgängig und Wiederholen mit eigenen Knöpfen. Keine Änderung an Datei-Format, Verschlüsselung, Berechtigungen oder Daten.
- **Knöpfe ↶ und ↷:** Oben im Editor, rechts in der Zeile mit der Überschrift („Neue Notiz“, „Notiz bearbeiten“ …), nehmen sie die letzten
  Änderungen der offenen Notiz zurück und holen sie wieder. Die Zeile bleibt beim Scrollen oben stehen, auch bei langen Checklisten. Ein Tipp darauf
  lässt die Tastatur am Handy offen. Die App rollt geänderten Text ins Bild, und steht der Cursor im Editor, springt er dorthin (in der
  Markdown-Ansicht und bei Haken oder Schaltern rollt sie nicht). Verschiebt sich dabei die Kopfzeile selbst, weil sie noch nicht oben angeheftet
  ist, nimmt die App gut eine halbe Sekunde lang nur Tipps auf die Kopfzeile an — sonst träfe ein schneller zweiter Tipp auf ↶ das, was gerade unter
  den Finger gerollt ist.
- **Was ein Schritt ist:** Getipptes zählt bis zu einer Pause von einer Sekunde als ein Schritt. Ein Wechsel in ein anderes Feld, ein versetzter
  Cursor, überschriebener markierter Text und Enter im Notiztext beginnen einen neuen. Jede andere Änderung ist ein Schritt für sich: ein mit ✕
  entfernter Eintrag (er kommt samt Haken an seine Stelle zurück), ein Haken, das Teilen eines Eintrags mit Enter, Einfügen und Ausschneiden, Verschieben per Ziehen,
  „+ Zeile“, „Erledigte nach unten“, „Haken zurücksetzen“, der Wechsel zwischen Notiz und Checkliste, „Datum einfügen“, „Beispiel einfügen“, eine
  Kategorie aus der Liste und die Schalter „Oben anheften“, „Favorit“, „Keine Vorschau“ und „Markdown-Ansicht“.
- **Nur im Arbeitsspeicher, nur für die offene Notiz:** bis zu 50 Schritte, bei sehr langen Notizen weniger. Schließen, das Öffnen einer anderen
  Notiz und Sperren löschen den Verlauf. Er landet nie in der Datei oder im Backup.
- **Strg+Z, Strg+Umschalt+Z und Strg+Y** (am Desktop oder mit angesteckter Tastatur am Handy) laufen über denselben Verlauf. Damit wirkt Rückgängig
  auch nach dem Teilen, Einfügen oder „Datum einfügen“ wieder — v1.9 hatte es dort gesperrt, weil der Browser die von der App gesetzten Werte nicht kannte.
  Bei offener Rückfrage, offenem Handbuch und auf dem Sperrbildschirm nimmt Strg+Z nichts zurück.
- **Desktop:** Ein Klick auf die Zeile der gerade offenen Notiz in der Liste lässt sie offen, statt sie neu zu laden (sonst wäre ihr Verlauf weg).
- **Speichern nach dem Zurücksetzen** (Fund aus dem internen Release-Audit, im Kern schon vor v1.10): Wer eine Notiz genau auf den Stand beim Öffnen
  zurücksetzte, während die App gerade die vorige Änderung schrieb, und sie dann sofort schloss oder sperrte, behielt in der Datei den zurückgenommenen
  Stand. Jetzt wird gespeichert, was
  zu sehen ist.
- **Speichern nach einem Fehler** (zwei Funde aus dem internen Release-Audit, beide schon vor v1.10): Scheiterte bei einer neuen Notiz ein
  Speichervorgang, während schon der nächste lief (etwa bei vollem Speicher), konnte die App sie danach ein zweites Mal anlegen. Und scheiterten
  zwei Speichervorgänge, die sich überschnitten, konnte sie einen Stand für gespeichert halten, den die Datei nie erhalten hatte; wer per ↶ genau
  dorthin zurückging, verlor ihn beim Schließen. Jetzt legt sie die Notiz nur neu an, wenn sie wirklich fehlt, und schreibt nach einem Fehler beim
  nächsten Mal in jedem Fall.
- **Desktop — Markierungen** (Fund aus dem internen Release-Audit, schon seit v1.8): Die App hielt das zuletzt benutzte Eingabefeld samt Text bis zur
  nächsten Taste oder zum nächsten Mausklick im Arbeitsspeicher fest, auch über Schließen und Sperren hinaus. Jetzt lässt sie es nach jeder Meldung los.

## v1.9 — 2026-10-09

Lange Einträge in Checklisten und mehr Komfort bei der Mehrfachauswahl. Keine Änderung an Datei-Format, Verschlüsselung, Berechtigungen
oder Daten — ein Checklisten-Eintrag bleibt in der Datei eine Zeile.
- **Lange Checklisten-Einträge brechen um:** Ein Eintrag wächst beim Schreiben in die Höhe, statt in einer Zeile seitwärts zu scrollen. Kurze
  Einträge sehen aus wie bisher, Kästchen und ✕ bleiben auf Höhe der ersten Zeile.
- **Enter teilt einen Eintrag:** Am Ende legt Enter wie bisher einen neuen Eintrag darunter an. Mitten im Text teilt es den Eintrag am Cursor,
  der Rest wird ein eigener Eintrag darunter (mit demselben Haken). Ganz vorn setzt Enter einen leeren Eintrag darüber.
- **Mehrzeiliges einfügen:** Eingefügter Text mit mehreren Zeilen wird zu mehreren Einträgen. Die erste Zeile landet an der Cursor-Stelle, jede
  weitere wird ein eigener Eintrag darunter, Leerzeilen fallen weg. „- [ ]“ und „- [x]“ aus einer kopierten Checkliste werden verstanden,
  abgehakte Einträge bleiben abgehakt. Mehr als 200 Einträge fasst eine Checkliste weiterhin nicht: was nicht mehr passt, wird nicht eingefügt,
  ein Hinweis sagt es, schon Geschriebenes bleibt. Nach dem Teilen oder Einfügen wirkt Rückgängig (Strg+Z) in dieser Notiz nicht mehr, bis du sie
  verlässt: der Browser ordnete seine Schritte danach falsch zu und setzte Text an der falschen Stelle wieder ein.
- **Kategorie für mehrere Notizen:** Wer mit ☑ mehrere Notizen wählt und „Kategorie…“ tippt, sieht die vorhandenen Kategorien jetzt gleich als
  Liste, wie beim Bearbeiten einer Notiz. Ein Tipp trägt sie ein, Tippen filtert die Liste, der Pfeil ▾ rechts klappt die Liste mit allen
  Kategorien auf und zu. Eine neue Kategorie lässt sich wie bisher einfach eintippen. Am Desktop wirken im Feld jetzt auch Strg+V und Strg+A; Strg+Z bleibt
  dort bewusst ohne Wirkung, weil es sonst Getipptes in der Notiz hinter dem Dialog rückgängig machen würde.
- **Checkliste ohne Einträge:** Leere Einträge werden nie gespeichert — eine Checkliste, die nur leere Zeilen hatte, öffnete deshalb später ganz ohne
  Eintrag, und Getipptes landete im Kategoriefeld. Jetzt zeigt sie beim Öffnen gleich einen leeren ersten Eintrag, wie eine neue Checkliste.
- **Umschalten auf Checkliste und Markdown-Ansicht:** Eine Zeile mit sehr vielen Leerzeichen vor einem seltenen Trennzeichen (Zeilen- oder
  Absatztrenner, wie ihn manche Programme beim Kopieren mitgeben) konnte das Umschalten von Text auf Checkliste, den Import einer
  Standard-Notes-Checkliste und die Markdown-Ansicht sekunden- bis minutenlang hängen lassen. Das geht jetzt sofort.
- **Scrollbalken:** Der Neon-Balken gilt jetzt nur noch bei Maus oder Trackpad (Desktop). Auf Touch-Geräten gilt überall, auch in Menüs
  und Dialogen, der schmale Balken des Systems.
- **Desktop — Alles markieren und Rückgängig:** Wer bei Strg+A die Strg-Taste vor dem A loslässt, ließ die ganze markierte Notiz bisher ohne Frist in
  der Mittelklick-Auswahl liegen, auch über das Sperren hinaus. Ebenso eine Markierung, die Strg+Z in einem Eingabefeld (etwa dem Titel) zurückholt.
  Jetzt werden beide wie jede Markierung mit der Frist und beim Sperren gelöscht (Funde aus dem internen Release-Audit).
- **Rückgängig über Notizen hinweg:** Mit Strg+Z und Strg+Umschalt+Z (am Desktop oder mit angesteckter Tastatur am Handy) konnte nach dem Wechsel in eine andere Notiz Getipptes
  aus der vorigen Notiz eingesetzt werden, und das automatische Speichern hielt es fest. Jetzt wirkt Rückgängig nur noch auf die geöffnete Notiz und bleibt nach
  Werten, die die App selbst einsetzt (Datum, Kategorie aus der Liste, Typwechsel, Teilen, Einfügen), bis zum Verlassen der Notiz gesperrt (Fund aus dem
  internen Release-Audit).
- **Desktop — Electron 44.7.0** (vorher 44.5.1): mit den von Electron nachgereichten Korrekturen aus Chromium, V8 und weiteren Teilen der Browser-Engine
  (dort als Sicherheits-Backports gekennzeichnet).

## v1.8 — 2026-10-04

Kleine Korrekturen an der Zwischenablage der Linux-Desktop-Fassung, nachgezogen aus Alien Pass 1.19. Am Datei-Format, an der Verschlüsselung
und an deinen Notizen ändert sich nichts; auf Android ändert sich am Verhalten nichts (nur die Versionsnummer).
- **Desktop — kopierte Notiz per Mittelklick:** Unter KDE kann Klipper jede Kopie zusätzlich in die Auswahl für den Mittelklick spiegeln
  (Einstellung „Auswahl und Zwischenablage synchronisieren“, auf dem Testgerät der Fall). Die App löschte dort bisher nur, was man markiert hatte —
  eine kopierte Notiz blieb nach Ablauf der Zeit, nach dem Sperren und nach dem Beenden per Mittelklick einfügbar. Jetzt wird sie auch dort
  gelöscht (nur, solange sie noch von der App stammt).
- **Desktop — Markierung nach einem Klick neben ein anderes Feld:** Stand in einem anderen Feld noch eine alte Markierung (etwa im Titel, in der
  Kategorie oder in einem Passphrase-Feld), konnte ein Klick links neben oder knapp über dieses Feld die App dazu bringen, dessen Inhalt statt des
  markierten Notiztexts zu melden — der Text blieb dann in der Mittelklick-Auswahl liegen. Die Hülle merkt sich jetzt die letzten acht
  Markierungen statt nur einer.
- **Desktop — markierte Passphrase beim Fensterwechsel:** Beim Passphrase-Wechsel, beim Einrichten der PIN oder bei der Passphrase eines Backup-Imports leert der
  Wechsel in ein anderes Fenster die getippten Felder — eine dort markierte Passphrase blieb aber bis zum Ablauf der Zeit in der Mittelklick-Auswahl.
  Jetzt verschwindet sie mit. Markierter Notiztext bleibt beim Fensterwechsel wie bisher per Mittelklick einfügbar.
- **Desktop — Markierung während eines Löschens:** Markierte man genau in dem Moment, in dem die Kopier-Frist ablief, konnte die neue Markierung
  ohne Frist bleiben. Jetzt bekommt sie ihre Frist in jedem Fall.
- **Desktop — gesperrt:** Eine auf dem Sperr- oder Einrichtungsbildschirm markierte Passphrase verschwindet jetzt auch beim Wechsel in ein
  anderes Fenster sofort aus der Mittelklick-Auswahl. Wer dort mit Strg+C kopiert (etwa eine neue Passphrase zum Sichern), behält die Kopie
  jetzt mit einer Frist von 30 Sekunden (gesperrt gilt immer die Vorgabe, auch bei der Aegis-Abfrage), statt dass sie still sofort gelöscht wird;
  beim Entsperren und beim Abschluss der Einrichtung wird sie gelöscht — vorher einfügen.
- **Desktop — kleinere Härtungen:** Kopieren, Melden und Löschen laufen in der Hülle streng nacheinander, jeder Zugriff auf die Zwischenablage
  mit eigener Frist — ein hängendes fremdes Programm hält das Löschen nicht mehr auf, und was nicht sofort gelöscht werden kann, holt die Hülle
  selbst nach. Eine Kopie, die zu spät ankommt, wird gleich wieder gelöscht. Beim Beenden wird das letzte Löschen abgewartet und, falls es
  nicht alles erwischt hat, direkt nachgefasst — zusammen höchstens etwa 5 Sekunden.

## v1.7 — 2026-10-03

Kleine Verbesserungen an der Linux-Desktop-Fassung, nachgezogen aus Alien Pass 1.18. Am Datei-Format, an der Verschlüsselung und an deinen
Notizen ändert sich nichts.
- **Desktop — Tab ins Passphrase-Feld:** Springt man mit Tab in ein gefülltes Passphrase-Feld, markiert der Browser den Inhalt, und unter X11
  landet er in der Auswahl für den Mittelklick. Die App meldet das jetzt der Hülle (auch bei gehaltener Tab-Taste oder sofortigem Weitertippen),
  die die Auswahl wie bei der Maus mit der Kopier-Frist bzw. beim Sperren wieder löscht.
- **Desktop — markierte Passphrase nach einem Klick:** War eine Passphrase im Feld markiert und klickte man danach woanders hin, zum Beispiel auf
  „Einstellungen“, blieb sie in der Mittelklick-Auswahl liegen: Weder die Kopier-Frist noch das Sperren löschten sie. Jetzt wird sie wie vorgesehen
  gelöscht. Strg+C auf einer solchen Markierung läuft weiter über die geschützte Zwischenablage.
- **Desktop — lange Notizen:** Notizen über 20.000 Zeichen ließen sich am Desktop nicht kopieren, und war eine solche Notiz markiert, blieb sie
  nach dem Sperren in der Mittelklick-Auswahl. Beides geht jetzt bis zur vollen Notizlänge.
- **Desktop — Markieren und sofort sperren:** Wer etwas markierte und direkt danach „Jetzt sperren“ klickte, ließ die Markierung bis zum Ende der
  Kopier-Frist stehen. Sie wird jetzt beim Sperren gelöscht.
- **Desktop — Spendenlink:** Nach einem Zurückstellen der Systemuhr blieb der Link bis zur alten Uhrzeit wirkungslos. Die Sperre gegen eine
  Link-Flut misst jetzt mit einer Uhr, die nicht zurückspringt.

## v1.6 — 2026-10-03

Vor allem für die Linux-Desktop-Fassung. Am Datei-Format, an der Verschlüsselung und an deinen Notizen ändert sich nichts.
- **Desktop:** Die Scrollbalken sind jetzt schmal und in Neon-Farbe statt in Grau — an der Seite, im Handbuch, in der Editor-Spalte und
  in jeder anderen scrollbaren Fläche, in beiden Darstellungen.
- **Desktop, behoben:** Der Link „Energie aufladen · Spenden“ im Fuß tat in der Desktop-App nichts. Er öffnet jetzt die Spendenseite im
  Standard-Browser des Systems (auf Englisch die englische Seite). Die App öffnet nach außen nur genau diese beiden Adressen, alle anderen
  Links und Weiterleitungen bleiben gesperrt.
- **Desktop, behoben:** Ein Klick auf das Auge im Passphrase-Feld setzte den Cursor an den Anfang — wer weitertippte, schrieb an die falsche Stelle.
  Der Cursor bleibt jetzt stehen, wo er war.
- **Standard-Notes-Import, behoben:** Eine Notiz, deren Text nur aus unsichtbaren Steuerzeichen bestand, kam als leere, unsichtbare Notiz an.
  Sie wird jetzt übersprungen und in der Import-Meldung unter „sonstige Elemente“ mitgezählt. Ein Titel, vor dem viele unsichtbare Zeichen
  stehen, geht nicht mehr verloren.
- Desktop-App mit der aktuellen Browser-Engine (Electron 44.5.1).

## v1.5 — 2026-09-26

Härtung ohne Änderung an Oberfläche, Datei-Format oder Notizen, nachgezogen aus Alien Pass 1.14/1.15.
- **Behoben:** Seit 1.4 bekommt die WebView keinen Autofill-Manager mehr. Android versucht aber beim Schließen einer App, eine unterbrochene
  Autofill-Speichern-Abfrage wiederherzustellen, wenn die App mit bestimmten Zusatzdaten gestartet wurde — und rechnet dabei fest mit einem
  Manager. Jede andere App hätte Alien Notes mit diesen Zusatzdaten öffnen und beim Schließen abstürzen lassen können. Die App entfernt sie
  jetzt beim Start, bevor Android sie liest. Der Bauvorgang prüft zusätzlich an der fertigen APK, dass alle Autofill-Riegel im Programmcode stecken.
- **Import:** Wird die App gesperrt und gleich wieder entsperrt, während eine gewählte Datei noch gelesen, entpackt oder entschlüsselt wird,
  verwirft sie diesen Import, statt ihn in die neue Sitzung zu tragen. Wird sie nur gesperrt, läuft der Import wie seit 1.2 nach dem Entsperren
  weiter (jetzt auch, wenn die Sperre beim Entpacken eines Standard-Notes-ZIPs kam). Eine neu eingerichtete Notizen-Datei übernimmt keine
  vorher gewählte Datei. Handbuch: beim `.notes`-Backup folgt nach dem Entsperren die Passphrase-Abfrage der Datei.

## v1.4 — 2026-09-26

Härtung ohne Änderung an Oberfläche, Datei-Format oder Notizen, nachgezogen aus Alien Pass 1.12.
- **Neu:** Die App nimmt ihre Felder vom Android-Autofill-Framework aus. Bisher meldete die WebView jedes Passwortfeld an den systemweiten
  Autofill-Dienst — ist dort ein Passwort-Manager eingerichtet, bot er sich in den Passphrase-Feldern von Alien Notes an und konnte anbieten,
  die Passphrase zu speichern. Das Attribut `autocomplete="off"` im HTML hält das nicht auf, darum jetzt nativ: Die App gibt der WebView keinen
  Autofill-Manager mehr (Quelltext wie bisher in `patch-hardening.mjs`). Alien Notes hat weiterhin keinen eigenen Autofill-Dienst.

## v1.3 — 2026-09-26

Kleine Korrektur aus dem Alltag, nachgezogen aus Alien Pass 1.11. Am Datei-Format, an der Verschlüsselung und an deinen Notizen ändert sich nichts.
- **Behoben:** Stand „Sperren im Hintergrund“ auf „sofort“, ließ sich eine kopierte Notiz nie in eine andere App einfügen — der App-Wechsel
  sperrte Alien Notes und leerte dabei sofort die Zwischenablage. Jetzt bleibt das Kopierte bei der Sofort-Sperre bis zum Ablauf der eingestellten
  Zeit stehen (ab Werk 30 s) und wird wie bisher auch im Hintergrund gelöscht. Der Schlüssel im Speicher geht weiterhin sofort weg. Steht
  „Zwischenablage leeren“ auf „nur beim Sperren“, leert die Sperre wie bisher sofort. Handbuch entsprechend ergänzt.
- **Nachgereicht zum Import nach dem Entsperren (1.2):** Der gemerkte Dateiverweis verfällt auch dann nach fünf Minuten, wenn die Uhr zwischendurch
  zurückgestellt wurde. Eine nach der Wahl geänderte Datei meldet „Datei konnte nicht gelesen werden.“ statt still zu verschwinden.

## v1.2 — 2026-09-26

Gerätetest-Fund aus Alien Pass, hier nachgezogen: Bei „Sperren im Hintergrund: sofort“ war der Import unmöglich. Der Datei-Picker ist eine
eigene Android-Ansicht, die App sperrte beim Öffnen und verwarf die gewählte Datei still. Jetzt merkt sie sich die Datei (nur den Verweis,
gelesen wird nichts, solange die App zu ist), zeigt auf dem Sperrbildschirm „Datei gewählt — zum Importieren entsperren“ und setzt den Import
nach dem Entsperren mit genau dieser Datei fort — im Sicherung-Tab, für `.notes`-Backups (dann mit der Passphrase-Abfrage der Datei) wie für
Standard-Notes-Backups. Der Verweis verfällt nach fünf Minuten ohne Entsperren (dann sagt es ein Hinweis). Die Sperre selbst bleibt, wie sie ist: Bei „sofort“ liegt
kein Schlüssel im Speicher, während die App im Hintergrund ist.
Aus der internen Review dieser Änderung: Kam eine Sperre, während eine gerade gewählte Datei noch gelesen wurde (etwa „Jetzt sperren“), zeigte die
gesperrte App bisher das Passphrase-Feld der Datei oder ließ ein Standard-Notes-Backup still fallen — beides wird jetzt ebenfalls nach dem Entsperren nachgeholt.

## v1.1 — 2026-09-26

Rückfragen (Löschen und endgültig Löschen, Papierkorb leeren, Umwandeln, Haken zurücksetzen, schwache Passphrase, Import-Datei mit hohem
Argon2-Speicherbedarf, Pforten deaktivieren, Notizen löschen, Standard-Notes-Import) erscheinen als eigener Dialog im App-Design statt als Systemdialog. Grund: Der Android-Systemdialog erbt den
Screenshot-Schutz (FLAG_SECURE) nicht, ein Screenshot bei offener Löschnachfrage zeigte den Notiztitel. Der eigene Dialog hat je Frage
einen passenden Knopf („In den Papierkorb“, „Endgültig löschen“, „Umwandeln“ …), Escape oder ein Tipp daneben bricht ab, eine Sperre während
der Frage lässt die Antwort verfallen.

Umzug von Standard Notes: Unter „Sicherung“ liest die App ein entschlüsseltes Standard-Notes-Backup, wahlweise direkt das heruntergeladene
ZIP (entpackt wird nur die Backup-Datei darin, mit dem Entpacker des Systems, ohne Fremdcode) oder die Textdatei daraus. Klartext-, Markdown-, Code- und
Rich-Text-Notizen werden Textnotizen, Super-Notizen werden in die Markdown-Untermenge übersetzt (Tabellen als Textzeilen, Bilder als
Platzhalter), Checklisten werden Checklisten; der erste Tag wird die Kategorie, Angeheftetes bleibt angeheftet, Sterne werden Favoriten,
der Papierkorb landet im Papierkorb, soweit dort Platz ist (frische 30-Tage-Frist). Authenticator-Einträge (2FA-Geheimnisse), Spreadsheet-Notizen
und Datei-Anhänge werden nie übernommen und in der Rückfrage gezählt. Ein zweiter Import derselben Datei legt keine Dubletten an. Das Handbuch beschreibt den Weg und mahnt, das
entschlüsselte Backup danach zu löschen.

Rückgängig nach dem Löschen: Nach „In den Papierkorb“ bleibt sechs Sekunden ein Knopf „Rückgängig“ im Hinweis, der die Notiz sofort zurückholt.

Kategorie umbenennen: Kategorie-Chip antippen, dann den Stift daneben — alle Notizen der Kategorie ziehen um, auch im Papierkorb; ein vorhandener
Name legt zusammen, ein leerer Name heißt „ohne Kategorie“. Die Rückfrage dafür hat ein Eingabefeld im App-Design (kein Systemdialog).

Chip „☐ Offen“: zeigt nur Checklisten mit unerledigten Einträgen, kombinierbar mit einer Kategorie; erscheint nur, wenn es solche gibt.

„Keine Vorschau“ je Notiz: ein Kästchen im Editor lässt die Liste nur den Titel zeigen — gegen Mitleser über die Schulter. Die Suche findet
den Inhalt weiterhin. Neues Feld im Datei-Format (ältere Fassungen lesen die Datei weiter, das Feld fällt dort weg).

Schriftgröße: drei Stufen unter Einstellungen → Darstellung (Normal, Groß, Sehr groß), gilt für das Gerät wie die Darstellung selbst.

Mehrere Notizen auf einmal: der ☑-Knopf neben dem Papierkorb blendet Kästchen ein; gewählte Notizen lassen sich gemeinsam in den Papierkorb legen
(ein „Rückgängig“ für alle, höchstens 200 auf einmal — so viele fasst der Papierkorb), in eine Kategorie setzen oder als Favorit markieren.
Suche und Chips wirken dabei weiter, „Alle“ nimmt die gezeigten; bereits gewählte bleiben gewählt, auch wenn ein Filter sie ausblendet.

Behoben (Audit-Nachlauf): Auf Android konnte eine Änderung still verloren gehen, wenn sie in das Zeitfenster eines gerade laufenden Speicherns fiel
(seit 0.1; die letzte Eingabe fehlte nach dem Neustart, eine bestätigte Löschung tauchte wieder auf). „Rückgängig“ nach einer Massenlöschung hält jetzt die
Grenze von 5.000 Notizen ein (sonst ließ sich die Datei nicht mehr öffnen). Löschen direkt nach dem Tippen meldete in seltenen Fällen Erfolg, ohne zu
löschen. „Alle“ bei leerer Trefferliste wählte unsichtbare Notizen. Im Standard-Notes-Import werden Authenticator-Einträge auch bei alten Konten ohne
Typangabe erkannt (Zuordnung über die Erweiterung), „Angeheftet“ wird an beiden Stellen des Backups gelesen, und ein Backup-Eintrag unterhalb von
„Items/“ im ZIP zählt nicht mehr als Backup-Datei.

## v0.1 — 2026-09-24

Grundgerüst aus Alien Pass v1.8: Repo, App-Design-Kit, Datei-Format `AINV1` (Argon2id + AES-256-GCM, eigene Datei-Endung `.notes`),
Sanitizer für Notizen und Checklisten, Merge, Papierkorb, Format-Test.
Oberfläche: Setup und Sperre, Liste mit Suche, Kategorie- und Favoriten-Chips, angeheftete Notizen, Editor mit Autosave (Titel darf leer
bleiben), Checklisten mit Umwandlung Text ↔ Liste, Markdown-Ansicht je Notiz (eigene kleine Untermenge, Links nur als Text), Papierkorb,
Backup als `.notes` (Export/Import = Zusammenführen), Einstellungen (Sperren mit Stufe „nie“, Zwischenablage, Passphrase, Darstellung).
Pforten: Aegis-Hürde (Schlüssel/otpauth-Link kopieren, kein QR), Fingerabdruck-Entsperren mit „auch nach Neustart“ (wie Alien Pass v1.8),
Schalter für Screenshots/App-Umschalter-Vorschau (FLAG_SECURE ab Werk an, abschaltbar). Android-Build-Pipeline mit Härtung und eigenem Icon.
Linux-Desktop: Electron im Flatpak ohne Netz und Dateisystem (wie Alien Pass), Notizen als Datei, Backup über den Systemdialog, Zwischenablage
mit KDE-Hinweis, zweispaltig Liste und Notiz ab 1000 px, Strg+N/F/L, Schnell-Entsperren per PIN bis zum Beenden. Jede Sperre sichert vorher den
Editor-Stand.
Kleine Helfer im Editor: Markdown-Spickzettel mit „Beispiel einfügen“, „Datum einfügen“, „Haken zurücksetzen“, Strg+S am Desktop.
Interner Audit run-1 (24.09.2026, sieben LOW, ein INFO, alle behoben): Sperre wartet laufende Speichervorgänge ab, gleichzeitige Schreibvorgänge
gehen nicht mehr verloren, Import schließt einen offenen Editor, Öffnen ohne Änderung schreibt nichts, Markdown-Überschriften ohne
Laufzeitfalle, Typwechsel warnt vor Kürzung. Faktencheck der Texte: Sperr-Hinweis, FLAG_SECURE-Karte, Berechtigungen, Zwischenablage präzisiert.
Android speichert die Notizen-Datei im privaten App-Ordner statt im Browser-Speicher der WebView (dessen Grenze lag bei rund 5 MB); bestehende
Notizen werden beim ersten Start übernommen. Die 20-MB-Grenze gilt jetzt auch beim Speichern und Zusammenführen (vorher konnte die App eine
Datei schreiben, die sie danach nicht mehr öffnete); eine übergroße Datei lässt sich weiter öffnen und durch Löschen verkleinern. Audit-Nachlauf
über Dateispeicher und Schreibgrenze (ein Fund, behoben: die Toleranz der Grenze gilt jetzt gegenüber der Größe beim Entsperren, nicht je Schreibvorgang).
