# Manuale utente — IR Pilot / IR Studio

L'applicazione serve a controllare dispositivi a infrarossi (TV, audio,
decoder, climatizzatore) tramite uno o più moduli ESP8266.

## 1. Due modalità di lavoro

- **IR Pilot** (vista semplice per il telefono) — schede: Telecomando,
  Apprendimento IR, Impostazioni.
- **IR Studio** (vista completa) — in più Modalità AP, Codice ESP8266
  (generatore `.ino`) e Simulatore PWA.

L'interruttore tra le modalità si trova in **Impostazioni / Modalità AP**
(Cambia vista: Solo telecomando / Apri modalità avanzata). L'icona
luna/sole nella barra superiore attiva la modalità notturna.

## 2. Primo avvio e collegamento all'ESP8266

1. Nella scheda **Codice ESP8266** (in modalità Studio) configura i pin
   e genera il file `.ino` pronto, poi caricalo sul modulo ESP8266.
2. Premi il pulsante **Collega a ESP** (angolo in alto a destra).
3. Scegli la modalità:
   - **Anteprima / simulatore** — provare il layout senza hardware.
   - **Hardware** — inserisci l'indirizzo predefinito dell'ESP8266
     (ad es. `http://192.168.4.1`, `http://ir-pilot.local` o l'indirizzo
     del router domestico `http://192.168.x.x`), provalo e salvalo.

L'aggiornamento del firmware della scheda senza cavo USB si fa tramite
l'indirizzo `/update` nella rete locale (OTA).

> **Importante:** un browser aperto tramite `https://` può bloccare le
> connessioni verso indirizzi locali `http://192.168.x.x`. Per il controllo
> reale usa l'applicazione APK o un indirizzo HTTP locale.

## 3. Stanze (più moduli ESP8266)

Ogni stanza ha il proprio modulo ESP8266 e un indirizzo IP comune per
tutti i telecomandi di quella stanza (ad es. TV, decoder e home theatre
del Soggiorno usano lo stesso ESP8266).

- **Dove gestirle:** premi **Stanze / Stanze / ESP** sopra l'elenco dei
  telecomandi oppure vai in **Impostazioni / Modalità AP → Stanze e moduli
  ESP8266**.
- **Modifica di una stanza** (icona matita): puoi cambiare il nome (si
  aggiorna automaticamente su tutti i telecomandi di quella stanza)
  e inserire il tuo indirizzo IP / mDNS. Il campo vuoto significa usare
  l'indirizzo predefinito.
- **Pulsante Test:** invia una vera richiesta HTTP all'ESP8266 di quella
  stanza (non funziona nel simulatore senza una scheda collegata).
- **Aggiunta / rimozione:** sotto l'elenco aggiungi una stanza nuova;
  rimuovere la voce di una stanza non rimuove i telecomandi stessi.

## 4. Gestione dei telecomandi e modifica del layout

- **Spostare un telecomando in un'altra stanza:** scegli il telecomando
  → **Modifica** → **Nome e descrizione** → cambia il campo **Stanza**
  (ad es. da Importa a Camera 2) → **Salva** → **Fatto**.
- **Nuovo telecomando:** pulsante **Aggiungi / Aggiungi nuovo** (scelta di
  modello TV, audio, decoder, climatizzatore o vuoto).
- **Modifica dei pulsanti:** premi **Modifica** sul corpo del telecomando
  — puoi cambiare nomi, colori, dimensioni, ordine, protocolli/codici IR,
  aggiungere e rimuovere pulsanti, duplicare il telecomando o ripristinare
  il layout predefinito.
- **Ordine dei telecomandi:** frecce accanto al pulsante di modifica /
  nell'elenco dei telecomandi in Studio.
- **Blocco modifica (modalità familiare):** nelle Impostazioni attiva
  **Blocco modifica** per nascondere i pulsanti Modifica/Apprendimento IR.
  Sul telecomando apparirà un pulsante **Blocc.** con cui sbloccare
  temporaneamente la modifica.
- **Preferiti (barra di accesso rapido):** in modalità di modifica segna
  i pulsanti importanti con una stella — appariranno nella barra superiore
  indipendentemente dal telecomando selezionato.
- **Scorciatoie da tastiera (al computer):**

  | Tasto | Azione |
  |---|---|
  | Frecce | Navigazione |
  | Invio / Spazio | OK / Play |
  | `+` / `-` | Volume |
  | `M` | Muto |
  | Esc / Backspace | Indietro |
  | `P` | Power |

## 5. Apprendere i codici IR dal telecomando originale

Funziona in due modi (in modalità hardware con ricevitore TSOP4838 /
VS1838B sull'ESP8266):

- **Direttamente sul telecomando:** premi **Apprendimento IR** sul corpo
  del telecomando → punta il telecomando originale verso il ricevitore
  dell'ESP8266 e premi un pulsante → dopo la ricezione del codice, premi
  il pulsante sullo schermo per sovrascrivere il suo segnale.
- **Scheda Apprendimento IR:**
  1. Scegli il dispositivo di destinazione (l'ascolto si avvierà
     automaticamente sull'ESP8266 della stanza di quel dispositivo).
  2. Premi **Avvia ascolto** oppure incolla un codice Pronto HEX pronto
     e premi **Decodifica Pronto HEX**.
  3. Vedrai il protocollo, il codice HEX, il grafico degli impulsi RAW
     e la valutazione di stabilità della trama.
  4. Salva il codice come nuovo pulsante o sovrascrivi uno esistente.

## 6. Macro e timer di spegnimento

Sotto il corpo del telecomando troverai i pulsanti:

- **Macro** — creare sequenze di più pulsanti (anche di telecomandi
  diversi) con ritardo regolabile tra i passi. Se tutti i passi sono
  nella stessa stanza, la macro si esegue con una sola richiesta
  sull'ESP8266. La macro si può fissare come pulsante sul telecomando.
- **Timer di spegnimento** — conta il tempo sull'ESP8266 (funziona anche
  dopo la chiusura del telefono) e invia il segnale scelto (ad es.
  spegnimento della TV). Puoi fissare sul telecomando un pulsante pronto
  **Sonno X min** e **Annulla sonno**.

## 7. Importazione, esportazione e database di telecomandi online

- **Importazione da un database online (Flipper-IRDB / GitHub):** premi
  **Database** accanto al pulsante di importazione (oppure **Scarica dal
  database online** nelle Impostazioni). Puoi cercare telecomandi,
  filtrare le categorie, visualizzare in anteprima singoli codici IR
  e scegliere:
  - importare come nuovo telecomando, oppure
  - aggiungere i codici selezionati al telecomando attualmente scelto.
- **Indirizzi propri dei database:** in **Impostazioni / Modalità AP →
  Database di telecomandi IR (online)** aggiungi i tuoi link a repository
  GitHub (incluse sottocartelle specifiche) o a file diretti `.ir`
  / `.json`. Il limite dell'API GitHub senza accesso è di circa
  60 richieste/h; gli elenchi dei file vengono salvati in memoria per
  10 minuti.
- **File locali e copia di backup:** nelle Impostazioni esporti/importi
  un singolo telecomando (JSON o Flipper Zero `.ir`), una copia di backup
  completa (telecomandi, stanze, macro, preferiti, database, impostazioni)
  oppure un file autonomo di telecomando offline (HTML).

## 8. Opzioni utili nelle Impostazioni

- **Vibrazione (aptica)** — vibrazione all'invio e alla ricezione di un
  codice IR (con pulsante Prova).
- **Modalità notturna (Dark Mode)** — tema scuro.
- **Blocco modifica** — protezione da modifiche accidentali del layout.
- **Mantenimento dello schermo (Wake Lock)** — lo schermo non si spegne
  mentre usi il telecomando (quando il browser lo supporta).

- **Lingue dell'interfaccia (8)** — polacco, inglese (EN), tedesco (DE),
  francese (FR), ucraino (UKR), spagnolo (ES), portoghese (PT) e italiano
  (IT). La lingua viene rilevata automaticamente e può anche essere scelta
  manualmente nelle Impostazioni. Anche commenti, pannello AP e messaggi
  nel codice Arduino generato sono tradotti.
- **Aggiornamenti dell'applicazione** — nelle Impostazioni, sotto la
  scelta della lingua, il pulsante **Verifica aggiornamenti** confronta la
  versione dell'app con l'ultima release su GitHub Releases del repository
  jarobochen-lgtm/pilot-ir-esp8266. Se c'è una versione più recente, vedrai
  la descrizione delle modifiche e i pulsanti **Scarica APK** e **Apri su
  GitHub**.
- **Telecomando WWW nella memoria dell'ESP8266 (HTML / JSON)** — pannello
  nelle Impostazioni per caricare i telecomandi nella memoria del modulo:
  formato **HTML completo** in `/pilot.html` (moduli da 4 MB Flash, ad es.
  NodeMCU/D1 Mini) oppure **JSON leggero** in `/remotes.json` (ESP-01 1 MB
  Flash). Scegli i telecomandi (tutti o quelli selezionati), in HTML puoi
  includere le macro; il pannello mostra l'anteprima delle dimensioni e
  dell'occupazione LittleFS, permette di eliminare file dall'ESP e offre
  link rapidi a `/pilot` e `/config`. Il telecomando caricato nel modulo
  funziona anche senza l'app. **Nota:** su un modulo esistente occorre
  caricare una volta il firmware appena generato (`.ino`) per attivare il
  supporto al caricamento.
- **Validazione e nome mDNS nel configuratore** — il configuratore
  controlla indirizzi IP e nomi mDNS (suggerimenti e blocco dei valori non
  validi). Puoi anche impostare il tuo nome mDNS / host OTA (campo senza
  `.local`, max 32 caratteri, con anteprima `http://<nome>.local`), utile
  con più moduli, ad es. un nome diverso per ogni stanza.
