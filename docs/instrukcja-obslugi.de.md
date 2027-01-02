# Bedienungsanleitung — IR Pilot / IR Studio

Die Anwendung dient zur Steuerung von Infrarotgeräten (TV, Audio, Receiver,
Klimaanlage) über ein oder mehrere ESP8266-Module.

## 1. Zwei Betriebsmodi

- **IR Pilot** (einfache Ansicht für das Handy) — Registerkarten: Fernbedienung, IR-Lernen,
  Einstellungen.
- **IR Studio** (vollständige Ansicht) — zusätzlich AP-Modus, ESP8266-Code (`.ino`-
  Generator) und PWA-Simulator.

Den Umschalter zwischen den Modi finden Sie in **Einstellungen / AP-Modus**
(Ansicht wechseln: Nur Fernbedienung / Erweiterten Modus öffnen). Das Mond-/Sonnen-Symbol
in der oberen Leiste schaltet den Nachtmodus um.

## 2. Erster Start und Verbindung mit dem ESP8266

1. Konfigurieren Sie in der Registerkarte **ESP8266-Code** (im Studio-Modus) die Pins und erzeugen Sie
   eine fertige `.ino`-Datei, und laden Sie diese anschließend auf das ESP8266-Modul hoch.
2. Klicken Sie auf die Schaltfläche **Mit ESP verbinden** (rechte obere Ecke).
3. Wählen Sie einen Modus:
   - **Vorschau / Simulator** — Testen des Layouts ohne Hardware.
   - **Hardware** — geben Sie die Standardadresse des ESP8266 ein (z. B. `http://192.168.4.1`,
     `http://ir-pilot.local` oder die Adresse von Ihrem Heimrouter
     `http://192.168.x.x`), testen Sie sie und speichern Sie sie.

Die Firmware auf der Platine können Sie ohne USB-Kabel über die Adresse
`/update` im lokalen Netzwerk aktualisieren (OTA).

> **Wichtig:** Ein über `https://` geöffneter Browser kann Verbindungen
> zu lokalen Adressen `http://192.168.x.x` blockieren. Verwenden Sie für die echte Steuerung
> die APK-Anwendung oder eine lokale HTTP-Adresse.

## 3. Räume (mehrere ESP8266-Module)

Jeder Raum hat sein eigenes ESP8266-Modul und eine gemeinsame IP-Adresse für alle
Fernbedienungen in diesem Raum (z. B. nutzen TV, Receiver und Heimkino im Wohnzimmer
denselben ESP8266).

- **Wo verwalten:** Klicken Sie auf **Räume / Räume / ESP** über der Liste der Fernbedienungen
  oder gehen Sie zu **Einstellungen / AP-Modus → Räume und ESP8266-Module**.
- **Raum bearbeiten** (Bleistift-Symbol): Sie können den Namen ändern (er wird automatisch
  auf allen Fernbedienungen in diesem Raum aktualisiert) und eine eigene IP-/mDNS-Adresse
  eingeben. Ein leeres Feld bedeutet, dass die Standardadresse verwendet wird.
- **Schaltfläche Testen:** sendet eine echte HTTP-Anfrage an den ESP8266 im jeweiligen
  Raum (funktioniert im Simulator allein ohne angeschlossene Platine nicht).
- **Hinzufügen / Entfernen:** Unterhalb der Liste fügen Sie einen neuen Raum hinzu; das Entfernen eines
  Raumeintrags entfernt nicht die Fernbedienungen selbst.

## 4. Fernbedienungen verwalten und Layout bearbeiten

- **Fernbedienung in einen anderen Raum verschieben:** Fernbedienung auswählen → **Bearbeiten** →
  **Name und Beschreibung** → Feld **Raum** ändern (z. B. von Import auf Schlafzimmer 2) →
  **Speichern** → **Fertig**.
- **Neue Fernbedienung:** Schaltfläche **Hinzufügen / Neu hinzufügen** (Auswahl einer Vorlage für TV, Audio,
  Receiver, Klimaanlage oder leer).
- **Schaltflächen bearbeiten:** Klicken Sie auf **Bearbeiten** am Gehäuse der Fernbedienung — Sie können
  Namen, Farben, Größen, Reihenfolge, IR-Protokolle/-Codes ändern, Schaltflächen hinzufügen
  und entfernen, die Fernbedienung duplizieren oder das Standardlayout zurücksetzen.
- **Reihenfolge der Fernbedienungen:** die Pfeile neben der Schaltfläche Bearbeiten / in der Liste der Fernbedienungen
  in Studio.
- **Bearbeitungssperre (Modus für Haushaltsmitglieder):** Aktivieren Sie in den Einstellungen die **Bearbeitungs-
  sperre**, um die Schaltflächen Bearbeiten/IR-Lernen auszublenden. Auf der Fernbedienung erscheint eine
  Schaltfläche **Gesperrt**, mit der die Bearbeitung vorübergehend entsperrt werden kann.
- **Favoriten (Schnellzugriffsleiste):** Markieren Sie im Bearbeitungsmodus wichtige
  Schaltflächen mit einem Stern — sie erscheinen in der oberen Leiste unabhängig von der ausgewählten
  Fernbedienung.
- **Tastaturkürzel (am Computer):**

  | Taste | Aktion |
  |---|---|
  | Pfeiltasten | Navigation |
  | Eingabe / Leertaste | OK / Wiedergabe |
  | `+` / `-` | Lautstärke |
  | `M` | Stummschaltung |
  | Esc / Rücktaste | Zurück |
  | `P` | Power |

## 5. IR-Codes von der Originalfernbedienung lernen

Das funktioniert auf zwei Arten (im Hardware-Modus mit einem Empfänger TSOP4838 / VS1838B
am ESP8266):

- **Direkt auf der Fernbedienung:** Klicken Sie auf **IR-Lernen** am Gehäuse der Fernbedienung →
  richten Sie die Originalfernbedienung auf den ESP8266-Empfänger und drücken Sie eine Taste → nach
  dem Empfang des Codes klicken Sie auf eine Schaltfläche auf dem Bildschirm, um deren Signal zu überschreiben.
- **Registerkarte IR-Lernen:**
  1. Wählen Sie das Zielgerät aus (das Zuhören startet automatisch auf
     dem ESP8266 aus dem Raum dieses Geräts).
  2. Klicken Sie auf **Zuhören starten** oder fügen Sie einen fertigen Pronto-HEX-Code ein
     und klicken Sie auf **Pronto HEX dekodieren**.
  3. Sie sehen das Protokoll, den HEX-Code, das RAW-Impulsdiagramm und die Bewertung der
     Rahmenstabilität.
  4. Speichern Sie den Code als neue Schaltfläche oder überschreiben Sie eine bestehende.

## 6. Makros und Sleep-Timer

Unterhalb des Gehäuses der Fernbedienung finden Sie die Schaltflächen:

- **Makros** — Erstellen von Abfolgen mehrerer Schaltflächen (sogar von verschiedenen Fernbedienungen)
  mit einstellbarer Verzögerung zwischen den Schritten. Wenn sich alle Schritte im
  selben Raum befinden, wird das Makro mit einer einzigen Anfrage auf dem ESP8266 ausgeführt. Ein Makro kann
  als Schaltfläche auf der Fernbedienung angeheftet werden.
- **Sleep-Timer** — zählt auf der Seite des ESP8266 herunter (funktioniert auch nach
  dem Schließen des Handys) und sendet das ausgewählte Signal (z. B. Ausschalten des TVs). Sie können
  eine fertige Schaltfläche **Schlaf X Min.** sowie **Schlaf abbrechen** auf der Fernbedienung anheften.

## 7. Import, Export und Online-Datenbanken für Fernbedienungen

- **Import aus einer Online-Datenbank (Flipper-IRDB / GitHub):** Klicken Sie auf **Datenbank** neben
  der Schaltfläche Import (oder **Aus Online-Datenbank herunterladen** in den Einstellungen). Sie können
  nach Fernbedienungen suchen, Kategorien filtern, einzelne IR-Codes in der Vorschau anzeigen
  und wählen:
  - Import als neue Fernbedienung oder
  - Anhängen der ausgewählten Codes an die aktuell ausgewählte Fernbedienung.
- **Eigene Datenbankadressen:** In **Einstellungen / AP-Modus → IR-Fernbedienungsdatenbanken
  (online)** fügen Sie eigene Links zu GitHub-Repositories (einschließlich bestimmter
  Unterordner) oder direkten `.ir`- / `.json`-Dateien hinzu. Das Limit
  der nicht angemeldeten GitHub-API beträgt ca. 60 Anfragen/Std.; Dateilisten werden
  10 Minuten lang im Speicher abgelegt.
- **Lokale Dateien und Sicherungskopie:** In den Einstellungen exportieren/
  importieren Sie eine einzelne Fernbedienung (JSON oder Flipper Zero `.ir`), eine vollständige
  Sicherungskopie (Fernbedienungen, Räume, Makros, Favoriten, Datenbanken, Einstellungen) oder
  eine eigenständige Offline-Fernbedienungsdatei (HTML).

## 8. Nützliche Optionen in den Einstellungen

- **Vibrationen (Haptik)** — Vibration beim Senden und Empfangen eines IR-Codes
  (mit einer Schaltfläche Testen).
- **Nachtmodus (Dark Mode)** — dunkles Design.
- **Bearbeitungssperre** — Schutz vor versehentlicher Änderung des Layouts.
- **Bildschirm aktiv halten (Wake Lock)** — der Bildschirm schaltet sich während der Nutzung
  der Fernbedienung nicht aus (wenn der Browser dies unterstützt).

- **Oberflächensprachen (8)** — Polnisch, Englisch (EN), Deutsch (DE),
  Französisch (FR), Ukrainisch (UKR), Spanisch (ES), Portugiesisch (PT)
  und Italienisch (IT). Die Sprache wird automatisch erkannt und kann in
  den Einstellungen auch manuell gewählt werden. Kommentare, das AP-Panel
  und Meldungen im generierten Arduino-Code sind ebenfalls übersetzt.
- **App-Updates** — in den Einstellungen vergleicht die Schaltfläche
  **Nach Updates suchen** unter der Sprachauswahl die App-Version mit der
  neuesten Version in den GitHub Releases des Repositorys
  jarobochen-lgtm/pilot-ir-esp8266. Ist eine neuere Version verfügbar,
  siehst du die Änderungsbeschreibung sowie die Schaltflächen
  **APK herunterladen** und **Auf GitHub öffnen**.
- **Web-Fernbedienung im ESP8266-Speicher (HTML / JSON)** — Panel in den
  Einstellungen zum Hochladen von Fernbedienungen in den Modulspeicher:
  Format **Vollständiges HTML** nach `/pilot.html` (Module mit 4 MB Flash,
  z. B. NodeMCU/D1 Mini) oder **Leichtes JSON** nach `/remotes.json`
  (ESP-01 1 MB Flash). Du wählst die Fernbedienungen (alle oder
  ausgewählte), in HTML kannst du Makros einbeziehen; das Panel zeigt eine
  Vorschau von Größe und LittleFS-Belegung, erlaubt das Löschen von
  Dateien vom ESP und bietet Schnelllinks zu `/pilot` und `/config`. Eine
  ins Modul hochgeladene Fernbedienung funktioniert auch ohne App.
  **Hinweis:** Auf einem vorhandenen Modul muss einmalig die neu generierte
  Firmware (`.ino`) hochgeladen werden, um die Upload-Unterstützung zu
  aktivieren.
- **Validierung und mDNS-Name im Konfigurator** — der Konfigurator prüft
  IP-Adressen und mDNS-Namen (Hinweise und Blockieren ungültiger Werte).
  Du kannst auch einen eigenen mDNS- / OTA-Hostnamen festlegen (Feld ohne
  `.local`, max. 32 Zeichen, mit Vorschau `http://<Name>.local`), nützlich
  bei mehreren Modulen, z. B. ein eigener Name für jeden Raum.
