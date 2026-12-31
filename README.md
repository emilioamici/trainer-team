# Trainer Team 🏋️

Web app **mobile-first (PWA)** per gestire e tracciare piani di allenamento — running, Hyrox, fitness funzionale, palestra, tennis — con ruoli **Atleta** e **Coach** e sincronizzazione su **Google Drive**. Nessun backend per i dati: tutto gira nel browser e i dati stanno nel tuo Drive. Un **Worker Cloudflare facoltativo** aggiunge l'accesso persistente e le notifiche push (vedi sotto).

Stile grafico e architettura: temi grigio chiaro e grigio antracite + automatico, Liquid Glass solo su navigazione/fogli/avvisi, sfondo vivo, logo con icona manubrio in testata.

**Stack:** React 18 · Vite · TypeScript strict · Tailwind CSS 3.4 · Framer Motion · lucide-react · vite-plugin-pwa.

## Funzioni

- **Oggi** – l'allenamento del giorno a blocchi (riscaldamento / blocco centrale / defaticamento), note del coach, "Completa & inserisci feedback".
- **Timer e superset** – dal tasto «Timer» (Oggi) o «Avvia timer» (dettaglio sessione) parte un timer guidato: serie, recuperi, esercizi a tempo (campo *Durata*) o da spuntare con «Fatto», +15 s di recupero, pausa/salta/indietro, suoni e vibrazione, schermo sempre acceso (Wake Lock); a fine allenamento il tempo precompila il feedback. «Timer rapido» in Oggi: lavoro/recupero/giri liberi. Nell'editor «Aggiungi superset» o «Unisci al precedente in superset»: gli esercizi si alternano (A1, B1, recupero, A2, B2…). Nel JSON basta lo stesso `supersetId` su blocchi consecutivi. Limite iPhone: a schermo bloccato il web non può suonare.
- **Importa con AI** (Coach, serve il Worker con `GEMINI_API_KEY`) – in Importa, «Converti un file con l'AI»: PDF/foto/CSV/Excel (.xlsx, convertito in testo sul dispositivo con `read-excel-file`, caricato solo al momento dell'uso) letti da Gemini (piano gratuito) con tetto mensile; il JSON compare per il controllo prima dell'import. Se un Excel ha più fogli, scegli da quali importare. Vedi `worker/README.md`.
- **Temi colore** – Profilo → Aspetto → Colori: 6 palette (Notte viola, Caffè bordeaux, Foresta, Rubino e blu, Oceano, Pesca e rosa) oltre al Classico, ognuna con variante chiara e scura. Si rigenerano con `node scripts/gen-palettes.mjs` (modifica i colori lì, non in `src/palettes.css`).
- **Trainer Team, mascotte e icona** – nome «Trainer Team»; tre mascotte (coach, «Ragazzo» e «Ragazza» per gli atleti, in `public/brand/mascot-*.webp`, intere e a mezzobusto; il coach sceglie quella di ogni atleta dall'icona delle impostazioni sulla scheda → Mascotte) compaiono in accesso, intestazione (avatar in base al ruolo), stati vuoti, timer, tutorial e impostazioni. L'icona è il mezzobusto del coach con la felpa su grigio antracite, con la scritta «Trainer Team» (nelle favicon solo il mezzobusto): si rigenera con `python3 scripts/gen-icons.py` (serve Pillow; la scritta è già disegnata in `scripts/icon-wordmark.png`).
- **Info sull'app** (Impostazioni): versione, «Novità» e i riferimenti dell'autore con i pulsanti per LinkedIn e Instagram (gli indirizzi sono in `src/lib/about.ts`; un pulsante compare solo se il suo indirizzo è impostato).
- **Discipline** – nel workout la disciplina si sceglie da una tendina: *Fondo Lento*, *Fondo Veloce*, *Fondo Progressivo* (il coach imposta un obiettivo di distanza/durata/passo; nel feedback l'atleta indica distanza e passo medio al km), *Corsa Intervalli* (Warm up con i suoi target, uno o più Main set con ripetute · distanza · passo · recupero, Cool down come il warm up) e *Potenziamento* (il coach indica la scheda (da 1 a 5) condivisa con quell'atleta). I piani con le vecchie discipline si convertono da soli alla lettura.
- **File .fit** – dal dettaglio di una corsa: un file per i fondi (distanza/durata e passo del target), tre per la Corsa Intervalli (Warm up, Main set con ripetizioni e recuperi, Cool down). Workout FIT scritto a mano in `src/lib/fit.ts` (nessuna dipendenza), passo come intervallo di velocità ±5 s/km; testi liberi come «800 m», «2' trotando», «4:20 /km» vengono interpretati, quelli non riconoscibili diventano step aperti.
- **Obiettivi** – il «+» del Piano chiede *Allenamento* o *Obiettivo*. Per ora l'obiettivo è la **gara** (disciplina `gara`: nome, giorno, `target` con distanza e tempo obiettivo, note): la aggiungono e la modificano sia il coach sia l'atleta (anche senza permesso di modifica del piano); il risultato si inserisce come per una corsa, anche da Strava (tutte le attività).
- **Potenziamento** (scheda per coach e atleta) – il coach ha la libreria delle schede modello (crea/modifica/elimina; sono i modelli del registro con disciplina `potenziamento`) e le condivide con un atleta come scheda da 1 a 5: l'atleta riceve una *copia* (`strengthSheets` nel suo file, uno slot per scheda) che il coach può affinare senza toccare il modello; l'atleta le legge in sola lettura. Se il coach non ha assegnato la scheda a una sessione di forza, l'atleta sceglie prima quale fare (`chosenSheet`, parte «log» della sessione) e ha esercizi e timer.
- **Riepilogo mensile** (Atleti → icona ricevuta, solo coach) – per ogni atleta le lezioni svolte nel mese (stato completata o parziale), la tariffa a lezione e il totale; «WhatsApp» / «Copia testo» preparano il messaggio con date, totale e scadenza (10 del mese dopo). La tariffa è `rate` nella voce dell'atleta del registro del coach (non nel file dell'atleta, quindi l'atleta non la vede; sulle demo resta solo sul dispositivo).
- **Excel senza AI** (Importa → «Converti un file con l’AI», `src/lib/excelPlan.ts`; template da «Scarica il template Excel», `src/lib/excelTemplate.ts`) – gli Excel con un foglio programma (colonna «Allenamento», mese + giorno o data, «Risultato», «Sensazioni»; anno dal nome del foglio o del file) e un foglio di schede «GIORNO N» (Modalità · Esercizio · Set · Reps, superset dalle celle unite) si leggono sul dispositivo; le discipline (e le gare) sono dedotte dal testo. In quel caso non parte nessuna chiamata all'AI. Gli altri fogli (es. appuntamenti) vengono segnalati e non letti.
- **Importa schede di potenziamento** (Coach, tab Potenziamento → Importa) – incolla un JSON `{"sheets":[{name, notes, blocks}]}` o converti con l'AI un PDF/foto/CSV/Excel; le schede entrano nella libreria. «Esporta» salva la libreria in un file.
- **Strava** (serve il Worker, vedi `worker/README.md`) – Profilo → Collega Strava; nel feedback di una corsa «Compila da Strava» copia distanza, durata e passo dall'attività; per le ripetute assegni i giri a Warm up, Main set e Cool down e i risultati per fase compaiono nell'allenamento.
- **Piano** – vista settimanale e mensile, aggiunta/modifica/duplica/elimina sessioni, copia della settimana precedente, **import/export JSON** (con modello di esempio), **PDF del piano completo da stampare** (Importa / Esporta → «Crea il PDF del piano»: A4, una settimana per pagina in una tabella giorno · focus · esercizi · serie × rip · target/carico · durata/rec, con i colori delle discipline, mascotte e nome del coach, volume della settimana e numeri di pagina; la libreria jsPDF si carica solo all’uso).
- **Atleti / Progressi** – *Coach*: elenco atleti, completamento settimanale, feedback recenti, inviti. *Atleta*: sessioni, ore, km, RPE medio, grafici e storico.
- **Profilo** – ruolo (Atleta/Coach, cambiabile in ogni momento), tema e lingua (italiano/inglese), Client ID, stato di sincronizzazione, collegamento a un coach, backup.
- **Il coach dell'atleta** – ogni coach entra con il proprio account Google (abilitato da chi gestisce il repository con `VITE_COACH_EMAILS`, vedi sotto). Il nome del coach è quello scelto in Impostazioni → Il mio profilo (altrimenti il nome dell'account Google) e ogni suo atleta lo vede nella schermata **Oggi** («Il tuo coach: …»); se il coach cambia nome, i piani dei suoi atleti si aggiornano.
- **Accesso**: l'atleta vede in fila le mascotte dei quattro sport, il coach quella con la felpa (`public/brand/mascot-coach[-bust].webp`, ritagliata da `design/coach-mascots.jpg` con `python3 scripts/cut-coach-mascot.py`).
- **Sport e mascotte** – ogni atleta ha uno sport nell'anagrafica: Corsa, Palestra, Hyrox o Spartan. Si sceglie alla creazione (predefinito Corsa) e si cambia da Impostazioni → Sport e mascotte, insieme a ragazzo/ragazza. L'atleta vede la mascotte del suo sport accanto al piano, nel timer e nel profilo; la scheda del coach la mostra e scrive lo sport. Le immagini sono in `public/brand/mascot-<sport>[-f][-bust].webp`, ritagliate da `design/sport-mascots.jpg` con `python3 scripts/cut-sport-mascots.py` (il viso quadrato per le miniature con `python3 scripts/gen-face-avatars.py`; bordi puliti da `scripts/mascot_edges.py`; servono Pillow, numpy e scipy).
- **Tour guidato** (è la guida iniziale): parte da solo alla prima apertura, con un benvenuto e poi evidenzia i pulsanti reali dell'app, cambiando scheda da solo, con passi diversi per coach e atleta; spiega anche come aggiungere l'app alla schermata Home (iPhone/iPad e Android). Si rivede da Impostazioni → «Tour guidato». La descrizione del sito e della PWA è «L'app ufficiale del Coach Francesco Marziali» (`index.html` e manifest in `vite.config.ts`). La **prima schermata in assoluto**, prima dell'accesso, è la scelta della lingua (italiano o inglese): compare una volta sola e si cambia da Impostazioni → Aspetto.
- **Modalità demo**: senza login l'app funziona subito con dati di esempio (Profilo → Backup e dati per nasconderli).
- **Offline-first**: copia locale in IndexedDB; sincronizzazione ogni 2 minuti, dopo ogni modifica (debounce 2 s), alla riconnessione e col pulsante "Sincronizza ora".

## Come funzionano i file su Drive

L'app chiede lo scope `https://www.googleapis.com/auth/drive.file` (vede solo i file che crea o che l'utente apre con il Google Picker) e, dalla 2.0.103, `https://www.googleapis.com/auth/spreadsheets`: serve per leggere e scrivere il Google Sheet del coach dal solo link, perché su iPhone il Picker non funziona (blocca i cookie di terze parti). Ogni atleta = **un file JSON** (`training-plan-….json`), con struttura `schemaVersion · meta · athlete · sessions · deleted`.

### Modalità A — Solo Atleta (autonomo)

1. Apri l'app, **Profilo → Collega Google**.
2. L'app crea `training-plan-personal.json` sul **tuo Drive personale** (appena il piano contiene qualcosa) e lo tiene sincronizzato.
3. Nessun coach, nessuna condivisione: i dati sono solo tuoi.

### Modalità B — Coach → Invito Atleta

1. Il coach passa a **Ruolo: Coach** e collega Google.
2. **Atleti → + Nuovo atleta**: l'app crea un file JSON **dedicato a quell'atleta sul Drive del coach** (dati e privacy di ogni atleta restano isolati) e aggiorna il *registro* `training-plan-registry.json` (l'elenco dei suoi atleti, ritrovato da qualsiasi dispositivo).
3. Dal foglio **Gestisci atleta** il coach genera l'**invito**: l'app condivide il file con l'email dell'atleta (ruolo *writer*, con email di Drive) e mostra **link** `…/#join=<fileId>` e **codice** (= ID del file) da copiare o inviare.
4. L'**atleta** accede con Google e si collega in uno di questi modi (l'app prova nell'ordine: accesso diretto → **ponte del Worker** → Picker):
   - **Invito con email**: il coach inserisce l'email Google dell'atleta e tocca *Invia*. Dopo l'accesso l'atleta trova l'invito **da solo** in *Impostazioni → Collegati a un Coach* (se è l'unico e non ha altri piani collegati, si collega automaticamente).
   - **Solo codice o link**: l'atleta incolla il codice (o apre il link `…#join=`) in *Collegati a un Coach*. Il Worker condivide il file con il suo account Google; **chi ha il codice può entrare, quindi non va pubblicato**.
   - **Picker** (ultima risorsa): con `drive.file` un file condiviso da altri si apre dal Picker di Google; serve una chiave API valida e su iPhone spesso non funziona.

   Il **ponte del Worker** (`worker/src/bridge.ts`) evita il Picker: il coach, aprendo l'app con l'accesso persistente, *registra* il file di ogni atleta; da quel momento chi è tra le condivisioni del file su Drive lo legge e lo scrive passando dal Worker, senza Picker e senza chiave API. Senza Worker restano solo l'invito con email e il Picker.
5. Da quel momento l'atleta vede il piano del coach, spunta gli allenamenti e scrive feedback **sullo stesso file**. Per impostazione predefinita non può creare/modificare allenamenti: il coach lo abilita da *Gestisci atleta → "L'atleta può modificare gli allenamenti"*.
6. Un atleta può avere **sia** un piano personale **sia** uno o più piani collegati a coach (selettore rapido in cima a Oggi/Piano/Progressi). Un coach può allenare anche sé stesso scegliendo "Il mio piano".

**Conflitti:** a ogni sincronizzazione si legge prima Drive (versione del file) e si **unisce per record** (ultimo che scrive vince, cancellazioni con "lapidi"); la parte *piano* (coach) e la parte *log* (atleta) di una sessione hanno marche temporali separate, quindi se coach e atleta lavorano insieme sulla stessa sessione non si perdono a vicenda. Una copia locale non riconciliata non sovrascrive mai Drive.

## Configurare Google Cloud (passo per passo)

1. Vai su <https://console.cloud.google.com/> e crea un **progetto** (es. "Trainer Team").
2. **API e servizi → Libreria** → abilita **Google Drive API** e **Google Picker API**.
3. **API e servizi → Schermata consenso OAuth** (Google Auth Platform): tipo *Esterno*; nome app, email di supporto; in *Accesso ai dati* aggiungi gli scope `.../auth/drive.file` (non sensibile) e `.../auth/spreadsheets` (sensibile: senza verifica Google mostra l'avviso «app non verificata», si prosegue con *Avanzate → Vai a …*, e l'app resta limitata a 100 utenti). Aggiungi come **utenti di prova** i tuoi account (e quelli di coach/atleti) finché l'app è in modalità *Testing*. **Attenzione:** in modalità *Testing* Google fa scadere il token di rinnovo dopo **7 giorni**, quindi l'accesso persistente del Worker non dura. Per la persistenza vera passa l'app in **Produzione** (*Pubblico → Pubblica app*): con lo scope `spreadsheets` l'app funziona anche senza verifica, con l'avviso «app non verificata» al primo accesso. *Non caricare un logo*: obbligherebbe alla verifica dell'app.
4. **Credenziali → Crea credenziali → ID client OAuth** → tipo **Applicazione web**. In **Origini JavaScript autorizzate** aggiungi:
   - `https://<tuo-utente>.github.io` (o il tuo dominio personalizzato): solo schema + dominio, **senza** percorso
   - `http://localhost:5173` per lo sviluppo.
   Copia il **Client ID** (è pubblico).
5. **Credenziali → Crea credenziali → Chiave API**: copiala e **limitala** (restrizione per sito web: `https://<tuo-utente>.github.io/*` e `http://localhost:5173/*`; restrizione API: *Google Picker API*).
6. Il **numero del progetto** (Console → Impostazioni progetto) è l'`APP_ID` del Picker.

> Il Picker (API key + App ID) serve **solo** se non usi il ponte del Worker. Senza, la modalità Solo Atleta e il coach funzionano comunque.

### Se il Picker dice «API key invalid»
L'errore viene da Google, non dall'app: la chiave API della build non è accettata per il Picker. Controlla, nell'ordine:
1. **Variabile giusta**: `VITE_GOOGLE_API_KEY` in GitHub → Settings → Secrets and variables → Actions → **Variables** (non Secrets), senza spazi o a capo, e il deploy rifatto dopo averla salvata. Deve essere la *chiave API* (inizia per `AIza…`), non il Client ID.
2. **Stesso progetto**: la chiave API, il Client ID e l'App ID (numero del progetto) devono essere dello **stesso** progetto Google Cloud.
3. **API abilitata**: nel progetto devono essere abilitate **Google Picker API** e **Google Drive API** (API e servizi → Libreria).
4. **Restrizioni della chiave**: *Restrizioni applicazione* → *Siti web* con `https://<tuo-utente>.github.io/*` (con `/*` finale); *Restrizioni API* → *Google Picker API* (provando, anche senza restrizioni per escludere questa causa). Dopo la modifica Google impiega qualche minuto.
5. **Cache dell'app**: dopo un nuovo deploy chiudi e riapri l'app (o aggiorna la pagina) per scaricare la versione nuova.
Con il ponte del Worker attivo non serve nulla di tutto questo.

## Worker (facoltativo): accesso persistente e notifiche

Senza Worker l'app funziona: il token Google dura 1 ora (rinnovo silenzioso o popup) e non ci sono push. Con il Worker (`worker/`, guida in [`worker/README.md`](worker/README.md)) resti collegato per mesi e ricevi le notifiche: l'**atleta** avvisa il **coach** quando completa un allenamento, il coach avvisa l'atleta quando cambia il piano. Gli avvisi partono **dopo** che i dati sono arrivati su Drive (anche se la modifica era stata fatta offline). Il Worker non vede né conserva i piani; la funzione si attiva solo se `/health` la dichiara. Il deploy del Worker è manuale (`npx wrangler deploy`).

## Variabili di configurazione

Nessun segreto nel repository: sono variabili **pubbliche** della build (hanno la precedenza su quelle inserite nel dispositivo, utili solo in sviluppo).

| Variabile | Uso |
|---|---|
| `VITE_GOOGLE_CLIENT_ID` | Client ID OAuth (tipo Web) |
| `VITE_GOOGLE_API_KEY` | Chiave API ristretta al Picker |
| `VITE_GOOGLE_APP_ID` | Numero del progetto Google Cloud |
| `VITE_COACH_EMAILS` | *(facoltativa)* email degli account Google che possono entrare come Coach, separate da virgola. Nell'app finiscono solo gli hash SHA-256, non gli indirizzi. Gli altri account restano atleti (la scelta Coach sparisce dalle impostazioni; sparisce anche a chi non ha fatto l'accesso con Google, e «Prova senza account» vale solo come atleta). Con la variabile impostata l'app è privata: l'atleta entra solo su invito del coach (nessuna demo, niente piano personale), vede solo il piano del coach e nome e disciplina li decide il coach; il coach sceglie se può modificarlo (`athleteCanEdit`). Senza variabile nessuna restrizione. Per bloccare anche l'importazione con AI imposta lo stesso indirizzo in `AI_ALLOWED_EMAILS` sul Worker |
| `VITE_PUSH_URL` | *(Worker)* indirizzo del Worker, senza `/` finale |
| `VITE_VAPID_PUBLIC_KEY` | *(Worker)* chiave pubblica VAPID per le push |

In GitHub: **Settings → Secrets and variables → Actions → Variables → New repository variable**. In locale copia `.env.example` in `.env.local`.

## Sviluppo

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # Vitest: merge, import/export, inviti, date, traduzioni, Worker
npm run build      # tsc + build di produzione (con service worker)
```

I flussi coach → invito → atleta → feedback → offline (`e2e/drive-flow.cjs`) e accesso persistente + notifiche in coda (`e2e/worker-flow.cjs`) si provano con Google/Drive/Worker simulati: `npx vite preview --port 4173 &` poi `node e2e/<file>.cjs` (serve `playwright`).

## Pubblicare su GitHub Pages

1. Su GitHub: **Settings → Pages → Build and deployment → Source: GitHub Actions**.
2. Imposta le tre variabili (sopra).
3. Fai push su `main`: `.github/workflows/deploy.yml` esegue test e build (con `BASE_PATH=/<nome-repo>/`, letto da `vite.config.ts`) e pubblica. L'indirizzo è il dominio personalizzato **`https://<tuo-utente>.github.io/`** (vedi sotto); senza dominio personalizzato sarebbe `https://<utente>.github.io/<nome-repo>/` e `BASE_PATH` andrebbe impostato a `/<nome-repo>/` nel workflow.
4. Su iPhone: Safari → Condividi → **Aggiungi alla schermata Home**.

### Dominio personalizzato (facoltativo)
1. **DNS su Register.it** (zona DNS del dominio, TTL basso): quattro record `A` su `@` → `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`; quattro `AAAA` su `@` → `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`; un `CNAME` `www` → `<utente>.github.io`. Elimina record `A`/`AAAA` preesistenti e reindirizzamenti web di Register.it.
2. **GitHub → Settings → Pages → Custom domain**: `tuodominio.it`, poi **Enforce HTTPS** quando il certificato è pronto. Con il deploy da GitHub Actions non serve il file `CNAME`.
3. **Google Cloud**: aggiungi `https://<tuo-utente>.github.io` alle *Origini JavaScript autorizzate* del client OAuth (e alle restrizioni della chiave API, se la usi). Con il Worker: `ALLOWED_ORIGINS` deve includere `https://<tuo-utente>.github.io` (poi `npx wrangler deploy`).
4. Chi aveva aggiunto l'app alla schermata Home dal vecchio indirizzo `github.io` deve rimuoverla e riaggiungerla.

## Import / export del piano

**Piano → icona ⇅**: esporta la settimana, tutto il piano (con o senza feedback) o scarica il **modello** (`public/esempio-piano.json`). Nel file ogni sessione ha `date` (`AAAA-MM-GG`) **oppure** `day` (1 = lunedì … 7 = domenica, con `week` facoltativo): all'importazione scegli il lunedì di partenza e le sessioni vengono **aggiunte** al piano. Discipline: `fondo_lento`, `fondo_veloce`, `fondo_progressivo`, `corsa_intervalli`, `potenziamento` (i vecchi nomi si convertono da soli); per i fondi `"target": {"distance","duration","pace"}`, per il potenziamento `"sheet": 1|2|3`; fasi: `warmup`, `main`, `cooldown`.

```json
{ "day": 1, "title": "Ripetute 6×800 m", "discipline": "corsa_intervalli",
  "blocks": [ { "phase": "main", "title": "Ripetute", "sets": "6", "distance": "800 m", "pace": "4:05 /km", "rest": "90'' trotando" } ] }
```

## Versioni e novità

La versione è `1.0.<numero della PR>` (fonte: `package.json`, mostrata in Impostazioni). A ogni aggiornamento l'app mostra una volta lo sheet **Novità** con le modifiche (voci in `src/lib/changelog.ts`); si riapre da Impostazioni → Novità. Una verifica automatica sulle PR controlla che versione (in `package.json` e `package-lock.json`) e voce di changelog in `src/lib/changelog.ts` siano aggiornate: a ogni PR si imposta la versione a `1.0.<numero PR>` e si aggiunge la voce in cima.

### Release e aggiornamenti automatici
- **Aggiornamento dell'app** (`src/components/AutoUpdate.tsx`, regole in `src/lib/updateGuard.ts`): nessun tasto «Aggiorna». La versione nuova si applica da sola all'apertura (prima di qualsiasi tocco) o quando l'app va in background, mai con un foglio aperto (`role="dialog"`: sheet, timer, tour…) o con un testo scritto e non salvato. Dopo il ricaricamento compare «Novità».
- **CI** (`.github/workflows/ci.yml`): su ogni PR esegue tipi, test, build, un audit delle dipendenze (solo avviso) e gli e2e nel browser.
- **Release** (`.github/workflows/release.yml`): a ogni merge su `main`, se la versione è nuova crea il tag `v<versione>` e la GitHub Release con le note del changelog (`scripts/release-notes.mjs`); se esiste già non fa nulla.
- **Dependabot** (`.github/dependabot.yml`): ogni lunedì apre una PR con gli aggiornamenti minori e patch delle dipendenze (e ogni mese quelli delle GitHub Actions); gli aggiornamenti maggiori arrivano a parte. Le sue PR non seguono la regola della versione `1.0.<PR>`.

## Privacy

Nessun server proprio, nessun analytics. I dati vivono nel Drive dell'utente (o del coach, condiviso con l'atleta) e nel browser. Dettagli in [`public/privacy.html`](public/privacy.html). I backup/export JSON contengono dati personali: non metterli in un repository pubblico.

## Struttura

```
src/
  services/googleDriveService.ts   GIS + Drive v3 (crea, leggi, aggiorna, condividi) + Picker
  services/workerService.ts        sessione persistente col Worker (/auth/*, /health)
  services/pushService.ts          iscrizione push, prova, avvisi
worker/                            Worker Cloudflare (OAuth broker + Web Push) — vedi worker/README.md
public/push-sw.js                  gestione push nel service worker (mostra sempre la notifica)
  state/engine.ts                  piani, registro coach, sincronizzazione (pull→merge→push), inviti
  lib/db.ts                        schema, parseDb, merge per record, mutazioni, statistiche
  lib/planIO.ts                    import/export JSON e modello
  lib/planPdf.ts                   PDF del piano (jsPDF, caricata a richiesta)
  pages/                           Oggi · Piano · Atleti/Progressi · Profilo
  components/                      UI (vetro, fogli, accordion…), editor allenamento, feedback
  i18n/                            italiano (chiavi) + inglese, con test-guardia
```
