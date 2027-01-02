/**
 * Novità mostrate nello sheet «Novità» quando l'app si aggiorna (come negli aggiornamenti delle app dello store).
 * REGOLA: a ogni PR la versione diventa 1.0.<numero PR> (controllata dalla CI «Controllo versione»): aggiungi QUI una voce in cima
 * (la più nuova per prima) e aggiorna "version" in package.json e package-lock.json con lo stesso numero.
 * Testi bilingui scritti qui, senza t(): non toccano il dizionario inglese.
 */
export type Bilingual = { it: string; en: string }
export type ChangelogEntry = { version: string; date: string; title: Bilingual; items: Bilingual[] }

export const CHANGELOG: ChangelogEntry[] = [
  {
    version: '2.0.114',
    date: '2027-01-02',
    title: { it: 'Avvia allenamento: i pesi della palestra', en: 'Start workout: your gym weights' },
    items: [
      { it: 'Nei giorni di palestra «Avvia timer» diventa «Avvia allenamento»: a fine serie inserisci il peso usato, l’app ti propone l’ultimo.', en: 'On gym days “Start timer” becomes “Start workout”: at the end of each set enter the weight you used, the app suggests the last one.' },
      { it: 'Con il Google Sheet del coach i pesi vanno nel foglio palestra, nelle colonne «Carichi utilizzati dal cliente» della settimana giusta.', en: 'With the coach’s Google Sheet the weights go into the gym sheet, in the “Carichi utilizzati dal cliente” column of the right week.' },
      { it: 'Le ripetizioni come «10-12» non diventano più un numero strano.', en: 'Reps such as “10-12” no longer turn into an odd number.' },
    ],
  },
  {
    version: '2.0.113',
    date: '2027-01-02',
    title: { it: 'Le schede scelte non spariscono più', en: 'Chosen sheets no longer disappear' },
    items: [
      { it: 'Con il Google Sheet del coach, le schede impostate in un giorno di potenziamento restano dopo la sincronizzazione.', en: 'With the coach’s Google Sheet, the sheets set on a strength day stay after syncing.' },
      { it: 'Le schede scelte si salvano anche sul tuo Drive, nella cartella _duoDB/training-plan: le ritrovi su tutti i tuoi dispositivi.', en: 'Chosen sheets are also saved to your Drive, in the _duoDB/training-plan folder: you find them on all your devices.' },
    ],
  },
  {
    version: '2.0.112',
    date: '2027-01-02',
    title: { it: 'Colori dell’esito anche su «Allenamento previsto»', en: 'Outcome colours on “Allenamento previsto” too' },
    items: [
      { it: 'Nel foglio del coach anche la scritta di «Allenamento previsto» prende il colore dell’esito: verde se svolto, arancione se svolto in parte, rosso se saltato. Senza esito torna del colore di prima.', en: 'In the coach’s sheet the “Allenamento previsto” text takes the outcome colour too: green if done, orange if partly done, red if skipped. With no outcome it goes back to its previous colour.' },
      { it: 'Anche per un allenamento saltato le sensazioni che scegli finiscono in «Sensazioni generali».', en: 'For a skipped workout too, the feelings you pick go into “Sensazioni generali”.' },
    ],
  },
  {
    version: '2.0.111',
    date: '2027-01-01',
    title: { it: 'Più schede nello stesso giorno di potenziamento', en: 'Several sheets on the same strength day' },
    items: [
      { it: 'Nei giorni di potenziamento puoi scegliere più schede insieme (es. Attivazione + Giorno 1 + Scarico): le vedi una sotto l’altra e il timer le fa tutte.', en: 'On strength days you can pick several sheets together (e.g. Activation + Day 1 + Cool down): they show one below the other and the timer runs them all.' },
      { it: 'Con il Google Sheet del coach la scheda scelta non sparisce più dopo la sincronizzazione, e scegliere una scheda non svuota più la riga del foglio.', en: 'With the coach’s Google Sheet the chosen sheet no longer disappears after syncing, and picking a sheet no longer clears the sheet row.' },
    ],
  },
  {
    version: '2.0.110',
    date: '2027-01-01',
    title: { it: 'Trainer Team ora si chiama Training Plan', en: 'Trainer Team is now called Training Plan' },
    items: [
      { it: 'Nuovo nome: l’app si chiama Training Plan, nel logo, nell’icona, nei PDF e nei messaggi condivisi.', en: 'New name: the app is now called Training Plan, in the logo, the icon, PDFs and shared messages.' },
      { it: 'I tuoi dati, il collegamento a Google e quello con il coach restano come prima.', en: 'Your data, your Google connection and your coach link stay as they were.' },
      { it: 'Se l’hai aggiunta alla schermata Home, il nuovo nome e la nuova icona possono comparire solo dopo qualche giorno, oppure togliendola e aggiungendola di nuovo.', en: 'If you added it to your Home Screen, the new name and icon may take a few days to show, or appear after you remove it and add it again.' },
    ],
  },
  {
    version: '2.0.109',
    date: '2027-01-01',
    title: { it: 'Impostazioni e sincronizzazione in alto a destra', en: 'Settings and sync at the top right' },
    items: [
      { it: 'In alto a destra, al posto della mascotte, c’è il pulsante a ingranaggio delle Impostazioni, come nelle altre app.', en: 'At the top right, the mascot is replaced by the gear Settings button, like in other apps.' },
      { it: 'La sincronizzazione è una sola icona: nuvola con la spunta verde quando è tutto salvato, frecce che girano mentre sincronizza, cerchio rosso se c’è un problema. Toccala per sincronizzare subito.', en: 'Sync is a single icon: a cloud with a green tick when everything is saved, spinning arrows while syncing, a red circle if there is a problem. Tap it to sync right away.' },
    ],
  },
  {
    version: '2.0.108',
    date: '2027-01-01',
    title: { it: 'Fasi degli allenamenti dal foglio del coach', en: 'Workout phases from the coach’s sheet' },
    items: [
      { it: 'Le ripetute del foglio del coach (es. «4 km fondo + 6x500 progressivi + 2 km defaticamento») si dividono da sole in Warm up, Main set e Cool down.', en: 'Intervals from the coach’s sheet (e.g. “4 km fondo + 6x500 progressivi + 2 km defaticamento”) are split into Warm up, Main set and Cool down automatically.' },
      { it: 'Con più di tre parti, quelle in mezzo diventano più main set; i «+» tra parentesi restano nella stessa parte.', en: 'With more than three parts, the middle ones become several main sets; a “+” inside brackets stays in the same part.' },
      { it: 'Vale anche per gli allenamenti già importati, alla prossima sincronizzazione.', en: 'It also applies to workouts already imported, at the next sync.' },
    ],
  },
  {
    version: '2.0.107',
    date: '2027-01-01',
    title: { it: 'Niente più allenamenti doppi', en: 'No more duplicate workouts' },
    items: [
      { it: 'Dopo aver riaperto l’app gli allenamenti del Google Sheet comparivano due volte: ora ognuno compare una volta sola e i doppioni già presenti spariscono alla prossima sincronizzazione.', en: 'After reopening the app, Google Sheet workouts appeared twice: now each one shows once and existing duplicates disappear at the next sync.' },
      { it: 'Un feedback salvato su una copia doppia non si perde: viene scritto nel foglio.', en: 'Feedback saved on a duplicate copy is not lost: it is written to the sheet.' },
    ],
  },
  {
    version: '2.0.106',
    date: '2027-01-01',
    title: { it: 'Feedback nel foglio secondo le regole del coach', en: 'Sheet feedback follows the coach’s rules' },
    items: [
      { it: 'Il foglio 2027 del coach ora viene sempre riconosciuto: le sensazioni si scrivono con le voci del menu a tendina (Molto buone … Molto negative) e non più come «Bene · RPE 3/10».', en: 'The coach’s 2027 sheet is now always recognised: feelings are written with the dropdown values (Molto buone … Molto negative), no longer as “Bene · RPE 3/10”.' },
      { it: 'Le righe già scritte nel formato sbagliato vengono corrette da sole alla prossima sincronizzazione.', en: 'Rows already written in the wrong format are fixed automatically at the next sync.' },
      { it: 'Nel foglio la scritta di «Allenamento svolto» diventa verde se l’allenamento è svolto come da programma e arancione se svolto in parte.', en: 'In the sheet, the “Allenamento svolto” text turns green when the workout was done as planned and orange when partly done.' },
    ],
  },
  {
    version: '2.0.104',
    date: '2026-12-31',
    title: { it: 'Niente selettore di Drive su iPhone', en: 'No Drive picker on iPhone' },
    items: [
      { it: 'Il riquadro «Collega il tuo Google Sheet» apre le Impostazioni, dove incolli il link del foglio: non apre più il selettore di Google, che su iPhone dava errore.', en: 'The “Connect your Google Sheet” card opens Settings, where you paste the sheet link: it no longer opens the Google picker, which failed on iPhone.' },
      { it: 'Su iPhone e iPad il pulsante «Scegli da Google Drive» non compare più: si usa solo il link.', en: 'On iPhone and iPad the “Choose from Google Drive” button is gone: only the link is used.' },
    ],
  },
  {
    version: '2.0.103',
    date: '2026-12-31',
    title: { it: 'Foglio del coach collegabile da iPhone', en: 'Coach sheet can be connected from iPhone' },
    items: [
      { it: 'Il Google Sheet del coach si collega incollando il link, senza il selettore di Google Drive che su iPhone mostrava «Can’t access your Google Account».', en: 'The coach’s Google Sheet connects by pasting its link, without the Google Drive picker that showed “Can’t access your Google Account” on iPhone.' },
      { it: 'Serve un nuovo permesso di Google sui Fogli: se l’app lo chiede, tocca «Ricollega Google» e accettalo una volta.', en: 'A new Google permission for Sheets is needed: if the app asks, tap “Reconnect Google” and allow it once.' },
    ],
  },
  {
    version: '2.0.102',
    date: '2026-12-31',
    title: { it: 'Controlli automatici più rapidi', en: 'Faster automated checks' },
    items: [
      { it: 'Il tour guidato evidenzia di nuovo la barra delle sezioni, anche su telefono.', en: 'The guided tour highlights the section bar again, on phones too.' },
      { it: 'Sistemati i controlli automatici che verificano ogni modifica prima della pubblicazione.', en: 'Fixed the automated checks that verify every change before release.' },
    ],
  },
  {
    version: '2.0.101',
    date: '2026-12-31',
    title: { it: 'Collegamento del Google Sheet più affidabile', en: 'More reliable Google Sheet connection' },
    items: [
      { it: 'Se incolli il link di un foglio che l’app non può ancora leggere, si apre il selettore di Google Drive su quel foglio: basta toccare «Seleziona».', en: 'If you paste the link of a sheet the app can’t read yet, the Google Drive picker opens on that sheet: just tap “Select”.' },
      { it: 'Niente più «Foglio collegato!» quando il foglio non si legge: ora vedi il motivo, e un avviso se non contiene allenamenti.', en: 'No more “Sheet connected!” when the sheet can’t be read: you now see why, and a warning if it has no workouts.' },
      { it: 'Con un foglio in sola lettura il programma si aggiorna lo stesso e i feedback restano nell’app.', en: 'With a read-only sheet the plan still updates and your feedback stays in the app.' },
      { it: 'Fogli 2027 del coach: «Allenamento svolto» riporta solo l’esito (Svolto, Altro, Non svolto), le sensazioni usano le voci del menu a tendina (Molto buone … Molto negative) e l’RPE finisce nelle note per il coach.', en: '2027 coach sheets: “Allenamento svolto” only holds the outcome (Svolto, Altro, Non svolto), feelings use the dropdown values (Molto buone … Molto negative) and RPE goes into the coach notes.' },
      { it: 'Gare con «10k» nel nome (es. «Valencia 10k Iberçaja (10 km)») riconosciute come gara.', en: 'Races with “10k” in the name (e.g. “Valencia 10k Iberçaja (10 km)”) are recognised as races.' },
    ],
  },
  {
    version: '2.0.100',
    date: '2026-12-30',
    title: { it: 'Pulizia e alleggerimento del codice', en: 'Code cleanup & bundle reduction' },
    items: [
      { it: 'Rimossi i componenti e i flussi non più usati della vecchia modalità coach e inviti, riducendo il codice e le traduzioni superflue.', en: 'Removed unused legacy coach and invite components and flows, reducing code size and unused translations.' },
    ],
  },
  {
    version: '2.0.99',
    date: '2026-12-30',
    title: { it: 'Correzione schermata iniziale', en: 'Welcome screen fix' },
    items: [
      { it: 'Risolta la trasparenza dello sfondo nella schermata iniziale di scelta della mascotte.', en: 'Fixed background transparency on the initial mascot selection screen.' },
    ],
  },
  {
    version: '2.0.0',
    date: '2026-12-30',
    title: { it: 'App per soli atleti, mascotte e Google Sheets', en: 'Athlete-only app, mascots & Google Sheets' },
    items: [
      { it: 'L’app ora è dedicata agli atleti: al primo accesso scegli sport e mascotte e accedi con Google.', en: 'The app is now athlete-only: on first launch, choose your sport and mascot and sign in with Google.' },
      { it: 'Il database è un foglio Google Sheets scelto dal tuo Drive: legge programma e schede palestra (senza toccare RIEPILOGO) e salva i feedback nelle colonne C:F nel formato del tuo foglio, con pre-compilazione da Strava.', en: 'Your database is a Google Sheet from your Drive: it reads your program and gym sheets (never touching RIEPILOGO) and saves feedback in columns C:F in your sheet format, with Strava pre-fill.' },
      { it: 'Nuove mascotte del coach presenti in tutte le schermate principali.', en: 'New coach mascots featured across all main screens.' },
    ],
  },
  {
    version: '1.0.97',
    date: '2026-12-30',
    title: { it: 'Nuovo stile Material Design 3', en: 'New Material Design 3 style' },
    items: [
      { it: 'L’app adotta le linee guida Material Design 3 Expressive: superfici tonali, tipografia Google Sans Flex, navigazione adattiva (barra in basso, rail o drawer) e bottoni con animazioni a molla.', en: 'The app adopts Material Design 3 Expressive guidelines: tonal surfaces, Google Sans Flex typography, adaptive navigation (bottom bar, rail or drawer) and spring-animated buttons.' },
      { it: 'Tutte le form, le impostazioni e la condivisione degli inviti usano ora campi outlined uniformi con etichetta sul bordo, switch M3 e palette colore armonizzate.', en: 'All forms, settings and invite sharing now use unified outlined fields with floating labels, M3 switches and harmonized colour palettes.' },
    ],
  },
  {
    version: '1.0.94',
    date: '2026-12-22',
    title: { it: 'Aggiornamenti automatici', en: 'Automatic updates' },
    items: [
      { it: 'L’app si aggiorna da sola, senza il tasto «Aggiorna»: appena la apri oppure mentre è in background.', en: 'The app updates itself, with no “Update” button: as soon as you open it or while it is in the background.' },
      { it: 'Non si aggiorna mai mentre hai un foglio aperto (per esempio il timer o un allenamento) o un testo scritto e non ancora salvato.', en: 'It never updates while you have a sheet open (the timer or a workout, for example) or text you have written and not saved yet.' },
    ],
  },
  {
    version: '1.0.87',
    date: '2026-12-11',
    title: { it: 'Strava: allenamenti fuori programma', en: 'Strava: unplanned workouts' },
    items: [
      { it: 'Nei giorni in cui il piano non prevede nulla, l’atleta può importare da Strava l’allenamento fatto: da «Oggi» o dal logo Strava sul giorno del piano.', en: 'On days with nothing in the plan, athletes can import the workout they did from Strava: from “Today” or from the Strava logo on the plan day.' },
      { it: 'Si sceglie l’attività del giorno, si conferma nome e disciplina e l’allenamento entra come svolto con i dati di Strava; poi si aggiungono sforzo, sensazioni e commento per il coach.', en: 'Pick the day’s activity, confirm name and discipline and the workout is saved as done with the Strava data; then add effort, feelings and a comment for the coach.' },
    ],
  },
  {
    version: '1.0.86',
    date: '2026-12-11',
    title: { it: 'Worker: deploy solo dal computer', en: 'Worker: deploy from computer only' },
    items: [
      { it: 'Il file di esempio del Worker elenca anche le voci facoltative per Strava e per il modello dell’AI.', en: 'The Worker example file also lists the optional Strava and AI model settings.' },
      { it: 'Tolto il deploy del Worker da GitHub: si pubblica con «npx wrangler deploy».', en: 'Removed the Worker deploy from GitHub: publish it with “npx wrangler deploy”.' },
    ],
  },
  {
    version: '1.0.85',
    date: '2026-12-10',
    title: { it: 'PDF: una settimana per pagina', en: 'PDF: one week per page' },
    items: [
      { it: 'Il PDF del piano è una tabella settimanale, una settimana per foglio: giorno, focus, esercizi, serie × rip, target/carico, durata/recupero. Ogni esercizio ha i suoi valori sulla stessa riga.', en: 'The plan PDF is a weekly table, one week per page: day, focus, exercises, sets × reps, target/load, duration/rest. Each exercise has its values on the same row.' },
      { it: 'Restano i colori delle discipline; in testa la mascotte del coach a mezzobusto e il suo nome, in fondo il volume della settimana (allenamenti, km previsti e, con il feedback, svolti, km, tempo e RPE medio).', en: 'Discipline colours stay; the half-length coach mascot and the coach’s name are at the top, the week’s volume at the bottom (workouts, planned km and, with feedback, done, km, time and average RPE).' },
      { it: 'Le schede di potenziamento collegate si stampano con i loro esercizi. Se la settimana è piena il testo si rimpicciolisce per stare in una pagina.', en: 'Linked strength sheets are printed with their exercises. A busy week shrinks its text to fit one page.' },
    ],
  },
  {
    version: '1.0.84',
    date: '2026-12-10',
    title: { it: 'Excel letto senza AI', en: 'Excel read without AI' },
    items: [
      { it: 'Importa: «Converti un file con l’AI» riconosce gli Excel con un foglio programma (mese, giorno, allenamento, risultato, sensazioni) e un foglio di schede «Giorno 1, 2, 3…» con i superset, e li legge sul dispositivo senza chiamare l’AI.', en: 'Import: “Convert a file with AI” recognises Excel files with a program sheet (month, day, workout, result, feelings) and a “Day 1, 2, 3…” strength sheet with supersets, and reads them on your device without calling the AI.' },
      { it: 'Importa: «Scarica il template Excel» con questa struttura, per l’anno in corso o il successivo.', en: 'Import: “Download the Excel template” with this layout, for this year or the next.' },
      { it: 'L’AI serve solo se l’Excel ha un’altra struttura. Le gare nel programma diventano obiettivi.', en: 'AI is used only if the Excel has another layout. Races in the program become goals.' },
    ],
  },
  {
    version: '1.0.83',
    date: '2026-12-09',
    title: { it: 'Obiettivi (gara) e scheda scelta prima', en: 'Goals (race) and sheet picked in advance' },
    items: [
      { it: 'Il tasto + del Piano chiede se aggiungere un allenamento o un obiettivo. Per ora l’obiettivo è la gara: nome, giorno, distanza e tempo obiettivo; coach e atleta la aggiungono e la modificano, e il risultato si compila anche da Strava.', en: 'The Plan + button asks whether to add a workout or a goal. For now the goal is a race: name, day, distance and target time; coach and athlete add and edit it, and the result can be filled from Strava.' },
      { it: 'Nelle sessioni di forza senza scheda del coach l’atleta sceglie prima quale scheda fare: vede gli esercizi e può usare il timer.', en: 'In strength sessions without a sheet from the coach, the athlete picks the sheet in advance: they see the exercises and can use the timer.' },
    ],
  },
  {
    version: '1.0.82',
    date: '2026-12-08',
    title: { it: 'Cinque schede per atleta', en: 'Five sheets per athlete' },
    items: [
      { it: 'Il coach può associare fino a 5 schede di potenziamento a ogni atleta (prima 3): condivisione, allenamenti e feedback usano i posti da 1 a 5.', en: 'The coach can attach up to 5 strength sheets to each athlete (was 3): sharing, workouts and feedback use slots 1 to 5.' },
    ],
  },
  {
    version: '1.0.81',
    date: '2026-12-08',
    title: { it: 'Badge Strava in Oggi', en: 'Strava badge in Today' },
    items: [
      { it: 'In «Oggi» le sessioni con dati importati da Strava mostrano il logo accanto allo stato, anche a scheda chiusa.', en: 'In “Today” sessions with data imported from Strava show the logo next to the status, even when the card is collapsed.' },
    ],
  },
  {
    version: '1.0.80',
    date: '2026-12-08',
    title: { it: 'Elenco attività Strava più chiaro', en: 'Clearer Strava activity list' },
    items: [
      { it: 'Nell’elenco delle attività Strava la data è nel formato della tua lingua e i titoli sono in grassetto.', en: 'In the Strava activity list the date uses your language’s format and titles are bold.' },
      { it: 'Titolo e km in verde se l’attività corrisponde (stessa data e distanza simile) a quella prevista, in giallo se la distanza corrisponde ma è un altro giorno.', en: 'Title and km are green when the activity matches (same date and similar distance) the planned one, yellow when the distance matches but it is another day.' },
    ],
  },
  {
    version: '1.0.79',
    date: '2026-12-08',
    title: { it: 'Split da Strava', en: 'Splits from Strava' },
    items: [
      { it: 'Importando una corsa da Strava, i giri entrano come split: tempo e passo di ogni ripetuta (es. tutti i 600 di una 5×600) nel dettaglio della fase, o dell’allenamento se non è a intervalli.', en: 'Importing a run from Strava, laps come in as splits: time and pace of every repeat (e.g. all the 600s of a 5×600) in the phase detail, or in the workout detail if it is not an interval session.' },
    ],
  },
  {
    version: '1.0.78',
    date: '2026-12-08',
    title: { it: 'Grafici di Progressi sistemati', en: 'Progress charts fixed' },
    items: [
      { it: 'Ore a settimana: i valori sono arrotondati a un decimale (niente 1.4833…) e le barre hanno tutte la stessa larghezza.', en: 'Hours per week: values are rounded to one decimal (no more 1.4833…) and all bars have the same width.' },
    ],
  },
  {
    version: '1.0.77',
    date: '2026-12-08',
    title: { it: 'Strava anche per palestra e altri sport', en: 'Strava for gym and other sports too' },
    items: [
      { it: 'Nel feedback di un allenamento non di corsa (potenziamento ecc.) «Compila da Strava» porta la durata dall’attività: l’elenco mostra solo le attività non di corsa. Per le corse restano solo le corse.', en: 'In the feedback of a non-running workout (strength etc.) “Fill from Strava” takes the duration from the activity: the list shows only non-running activities. For runs only runs are shown.' },
    ],
  },
  {
    version: '1.0.76',
    date: '2026-12-08',
    title: { it: 'Scheda eseguita nel feedback', en: 'Sheet done in feedback' },
    items: [
      { it: 'Se il coach non ha assegnato una scheda, l’atleta dice quale ha eseguito nel feedback e il coach lo vede nel riepilogo.', en: 'If the coach did not assign a sheet, the athlete says which one they did in the feedback and the coach sees it in the summary.' },
    ],
  },
  {
    version: '1.0.75',
    date: '2026-12-08',
    title: { it: 'Scheda nelle sessioni di potenziamento', en: 'Sheet in strength sessions' },
    items: [
      { it: 'Nell’allenamento di potenziamento il menù «Scheda» propone anche le schede della libreria: la scelta usa un posto libero (1–3) del piano e il dettaglio mostra gli esercizi.', en: 'In a strength workout the “Sheet” menu now also offers library sheets: picking one uses a free slot (1–3) of the plan and the detail shows the exercises.' },
    ],
  },
  {
    version: '1.0.74',
    date: '2026-12-08',
    title: { it: 'Strava atleta per atleta', en: 'Strava athlete by athlete' },
    items: [
      { it: 'Il coach decide per ogni atleta se può collegare Strava (interruttore nelle impostazioni dell’atleta): l’app Strava ha un numero limitato di atleti.', en: 'The coach decides for each athlete whether they can connect Strava (switch in the athlete’s settings): the Strava app has a limited number of athletes.' },
      { it: 'Chi ha un coach e non è abilitato vede il motivo nelle Impostazioni e non trova «Compila da Strava»; chi si allena da solo non cambia.', en: 'Athletes with a coach who are not enabled see why in Settings and do not get “Fill from Strava”; solo athletes are unaffected.' },
      { it: 'Nel Piano, il giorno con dati importati da Strava mostra il logo accanto allo stato.', en: 'In the Plan, a day with data imported from Strava shows the logo next to its status.' },
    ],
  },
  {
    version: '1.0.72',
    date: '2026-12-08',
    title: { it: 'Logo e badge Strava', en: 'Strava logo and badge' },
    items: [
      { it: 'La sezione Strava è sempre nelle Impostazioni, con il logo ufficiale: se il server non la supporta ancora lo spiega.', en: 'The Strava section is always in Settings, with the official logo: if the server does not support it yet, it explains why.' },
      { it: 'Distanza, durata e passo importati da Strava (e ogni fase) hanno il badge con il logo di Strava.', en: 'Distance, duration and pace imported from Strava (and each phase) carry a badge with the Strava logo.' },
    ],
  },
  {
    version: '1.0.71',
    date: '2026-12-08',
    title: { it: 'Scegli il foglio dell’Excel', en: 'Pick the Excel sheet' },
    items: [
      { it: 'Importa con AI: se l’Excel ha più fogli, scegli da quali importare (gli altri vengono ignorati). Vale per i piani e per le schede di potenziamento.', en: 'AI import: if the Excel has several sheets, pick which ones to import (the others are ignored). Works for plans and strength sheets.' },
    ],
  },
  {
    version: '1.0.70',
    date: '2026-12-08',
    title: { it: 'Collega Strava', en: 'Connect Strava' },
    items: [
      { it: 'Profilo → Strava: collega il tuo account. Nel feedback di una corsa, «Compila da Strava» porta distanza, durata e passo dall’attività.', en: 'Profile → Strava: connect your account. In a run’s feedback, “Fill in from Strava” brings distance, duration and pace from the activity.' },
      { it: 'Nelle ripetute assegni i giri a Warm up, Main set e Cool down: i risultati di ogni fase compaiono nell’allenamento.', en: 'For intervals you assign laps to Warm up, Main set and Cool down: each phase’s results show in the workout.' },
      { it: 'Se hai registrato le fasi come attività separate, colleghi un’attività a ogni fase.', en: 'If you recorded the phases as separate activities, you link one activity to each phase.' },
    ],
  },
  {
    version: '1.0.69',
    date: '2026-12-08',
    title: { it: 'Excel letto come lo vedi', en: 'Excel read as you see it' },
    items: [
      { it: 'Importa con AI: un «6-8» scritto in una cella (ripetizioni) non diventa più la data 6 agosto: le date senza anno tornano «giorno-mese», quelle con l’anno restano AAAA-MM-GG.', en: 'AI import: a “6-8” typed in a cell (reps) no longer becomes the date 6 August: dates without a year go back to “day-month”, dates with a year stay YYYY-MM-DD.' },
    ],
  },
  {
    version: '1.0.68',
    date: '2026-12-08',
    title: { it: 'Schede comprimibili', en: 'Collapsible sheets' },
    items: [
      { it: 'Potenziamento: le schede (modelli e assegnate agli atleti) si aprono e si chiudono toccando il titolo, con il numero di esercizi.', en: 'Strength: sheets (templates and those assigned to athletes) open and close by tapping the title, showing the exercise count.' },
    ],
  },
  {
    version: '1.0.67',
    date: '2026-12-08',
    title: { it: 'Piani e schede nello stesso Excel', en: 'Plans and sheets in the same Excel' },
    items: [
      { it: 'Importa con AI: i fogli con le schede di palestra non diventano più giorni del piano. Se nel file ci sono, compare «Importa anche le schede nella libreria».', en: 'AI import: tabs with gym sheets no longer become days of the plan. If the file has them, “Also import the sheets into the library” appears.' },
    ],
  },
  {
    version: '1.0.66',
    date: '2026-12-08',
    title: { it: 'Importa con AI: meno errori da sovraccarico', en: 'AI import: fewer overload errors' },
    items: [
      { it: 'Se Gemini risponde «alta richiesta» (503), l’importazione riprova da sola qualche volta prima di arrendersi.', en: 'If Gemini answers “high demand” (503), the import retries a few times on its own before giving up.' },
    ],
  },
  {
    version: '1.0.65',
    date: '2026-12-08',
    title: { it: 'Importa con AI: anni di allenamenti', en: 'AI import: years of workouts' },
    items: [
      { it: 'Gli Excel e i CSV lunghi vengono divisi in blocchi di righe e letti uno alla volta, poi uniti: così importa tutte le sessioni e non solo le prime. Conta come una sola importazione AI.', en: 'Long Excel and CSV files are split into blocks of rows, read one at a time and merged: all sessions are imported, not just the first ones. It counts as a single AI import.' },
    ],
  },
  {
    version: '1.0.64',
    date: '2026-12-08',
    title: { it: 'Importa con AI: file lunghi', en: 'AI import: long files' },
    items: [
      { it: 'L’AI ora può produrre risposte più lunghe, utili per molti allenamenti. Se la risposta viene comunque tagliata, l’app te lo dice e suggerisce di importare un periodo più breve.', en: 'The AI can now produce longer replies, useful for many workouts. If the reply is still cut off, the app tells you and suggests importing a shorter period.' },
    ],
  },
  {
    version: '1.0.63',
    date: '2026-12-07',
    title: { it: 'Importa con AI: nuovo modello', en: 'AI import: new model' },
    items: [
      { it: 'Google ha ritirato il modello Gemini usato finora per i nuovi account: l’importazione con AI usa ora gemini-3.5-flash-lite.', en: 'Google retired the Gemini model used so far for new accounts: AI import now uses gemini-3.5-flash-lite.' },
    ],
  },
  {
    version: '1.0.62',
    date: '2026-12-07',
    title: { it: 'Deploy del Worker da GitHub', en: 'Worker deploy from GitHub' },
    items: [
      { it: 'Nuovo workflow per pubblicare il Worker da GitHub, anche dal cellulare (istruzioni in worker/README.md).', en: 'New workflow to publish the Worker from GitHub, even from a phone (see worker/README.md).' },
    ],
  },
  {
    version: '1.0.60',
    date: '2026-12-07',
    title: { it: 'Errori dell’AI più chiari', en: 'Clearer AI errors' },
    items: [
      { it: 'Se Gemini rifiuta una richiesta, l’app ora mostra il motivo (per esempio chiave o modello non validi) invece di un errore generico.', en: 'When Gemini rejects a request the app now shows the reason (for example an invalid key or model) instead of a generic error.' },
    ],
  },
  {
    version: '1.0.59',
    date: '2026-12-07',
    title: { it: 'Importa le schede di potenziamento', en: 'Import strength sheets' },
    items: [
      { it: 'Potenziamento → Importa: porta nella libreria tante schede in un colpo solo, incollando un JSON o convertendo con l’AI un PDF, una foto, un CSV o un Excel.', en: 'Strength → Import: bring many sheets into your library at once, by pasting JSON or converting a PDF, photo, CSV or Excel file with AI.' },
      { it: 'Puoi anche esportare tutta la libreria in un file e riusarla altrove.', en: 'You can also export the whole library to a file and reuse it elsewhere.' },
    ],
  },
  {
    version: '1.0.58',
    date: '2026-12-07',
    title: { it: 'Importa da Excel', en: 'Import from Excel' },
    items: [
      { it: 'Importa con AI ora legge anche i file Excel (.xlsx): il foglio diventa testo sul tuo dispositivo e a Gemini arriva solo quel testo. I vecchi .xls vanno salvati come .xlsx o esportati in CSV.', en: 'AI import now reads Excel files (.xlsx) too: the sheet is turned into text on your device and only that text goes to Gemini. Old .xls files must be saved as .xlsx or exported to CSV.' },
    ],
  },
  {
    version: '1.0.54',
    date: '2026-12-05',
    title: { it: 'Cartella dei dati su Drive', en: 'Data folder on Drive' },
    items: [
      { it: 'I nuovi file dei piani si salvano nella cartella _duoDB/trainer-plans del tuo Drive. I file già creati restano dove sono e continuano a funzionare.', en: 'New plan files are saved in the _duoDB/trainer-plans folder of your Drive. Files already created stay where they are and keep working.' },
    ],
  },
  {
    version: '1.0.53',
    date: '2026-12-05',
    title: { it: 'Riepilogo mensile', en: 'Monthly summary' },
    items: [
      { it: 'Atleti → Riepilogo mensile: per ogni atleta le lezioni svolte nel mese (completate o parziali), la tariffa a lezione e il totale.', en: 'Athletes → Monthly summary: for each athlete the lessons held in the month (completed or partial), the rate per lesson and the total.' },
      { it: 'Con un tocco mandi il riepilogo all’atleta su WhatsApp o lo copi, con le date, il totale e la scadenza (entro il 10 del mese dopo).', en: 'One tap sends the summary to the athlete on WhatsApp or copies it, with dates, total and due date (by the 10th of the next month).' },
      { it: 'Le tariffe stanno solo nel registro privato del coach: l’atleta non le vede.', en: 'Rates live only in the coach’s private registry: athletes can’t see them.' },
    ],
  },
  {
    version: '1.0.52',
    date: '2026-12-05',
    title: { it: 'Corse: .fit e Condividi', en: 'Runs: .fit and Share' },
    items: [
      { it: 'Nella corsa a intervalli l’icona di download del file .fit sta al posto del timer in Warm up, Main set e Cool down; per i fondi c’è un tasto dedicato.', en: 'In interval runs the .fit download icon replaces the timer in Warm up, Main set and Cool down; steady runs get a dedicated button.' },
      { it: 'Nelle corse un solo tasto Condividi (WhatsApp, copia testo, PDF) al posto del timer; WhatsApp ha il suo logo.', en: 'Runs have a single Share button (WhatsApp, copy text, PDF) in place of the timer; WhatsApp shows its own logo.' },
    ],
  },
  {
    version: '1.0.51',
    date: '2026-12-05',
    title: { it: 'Discipline di corsa e sezione Potenziamento', en: 'Running disciplines and Strength section' },
    items: [
      { it: 'La disciplina si sceglie da una tendina: Fondo Lento, Fondo Veloce, Fondo Progressivo, Corsa Intervalli, Potenziamento.', en: 'The discipline is picked from a dropdown: Easy Run, Fast Run, Progressive Run, Interval Run, Strength.' },
      { it: 'Fondi: il coach imposta un obiettivo (distanza, durata, passo) e l’atleta registra distanza e passo medio al km.', en: 'Steady runs: the coach sets a target (distance, duration, pace) and the athlete logs distance and average pace per km.' },
      { it: 'Corsa Intervalli: Warm up, uno o più Main set (ripetute, distanza, passo, recupero) e Cool down.', en: 'Interval Run: Warm up, one or more Main sets (repeats, distance, pace, recovery) and Cool down.' },
      { it: 'Nuova sezione Potenziamento: il coach ha la libreria delle schede e le condivide con gli atleti come scheda 1, 2 o 3 (e le può affinare per ognuno); l’atleta le trova lì.', en: 'New Strength section: the coach keeps a library of sheets and shares them with athletes as sheet 1, 2 or 3 (and can refine each copy); athletes find them there.' },
      { it: 'File .fit per l’orologio: dal dettaglio di una corsa si scarica quello del fondo, oppure uno per Warm up, Main set e Cool down.', en: 'Watch .fit files: from a run’s detail you can download the steady-run file, or one each for Warm up, Main set and Cool down.' },
      { it: 'Le vecchie discipline si convertono da sole nelle nuove.', en: 'Old disciplines are converted automatically to the new ones.' },
      { it: 'Nelle schede degli atleti e nell’intestazione la mascotte ora è centrata sul viso.', en: 'In athlete cards and in the header the mascot is now centered on the face.' },
    ],
  },
  {
    version: '1.0.50',
    date: '2026-12-05',
    title: { it: 'Mascotte più pulite', en: 'Cleaner mascots' },
    items: [
      { it: 'Sistemati i bordi di tutte le mascotte: niente più aloni bianchi sugli sfondi scuri, e le fasce bianche tornano piene.', en: 'Fixed the edges of all mascots: no more white halos on dark backgrounds, and the white headbands are solid again.' },
    ],
  },
  {
    version: '1.0.49',
    date: '2026-12-04',
    title: { it: 'Nuove mascotte', en: 'New mascots' },
    items: [
      { it: 'Nella schermata d’accesso l’atleta vede le mascotte dei quattro sport (Corsa, Palestra, Hyrox, Spartan).', en: 'On the sign-in screen athletes see the four sport mascots (Running, Gym, Hyrox, Spartan).' },
      { it: 'Il coach ha una mascotte nuova, con la felpa, in tutta l’app: accesso, intestazione, tour e icona.', en: 'Coaches have a new mascot, in a hoodie, across the app: sign-in, header, tour and icon.' },
    ],
  },
  {
    version: '1.0.48',
    date: '2026-12-04',
    title: { it: 'Aggiornamenti tecnici', en: 'Technical updates' },
    items: [
      { it: 'Aggiornate le librerie di base dell’app (React 19, Vite 8, TypeScript 7): nessun cambiamento visibile.', en: 'Updated the app’s core libraries (React 19, Vite 8, TypeScript 7): no visible changes.' },
    ],
  },
  {
    version: '1.0.47',
    date: '2026-12-04',
    title: { it: 'Più semplice: solo atleti', en: 'Simpler: athletes only' },
    items: [
      { it: 'Il coach ora ha una sola scheda, «Atleti»: la gestione dei gruppi e le presenze sono state tolte.', en: 'Coaches now have a single tab, "Athletes": group management and attendance are gone.' },
      { it: 'Ogni atleta ha uno sport (Corsa, Palestra, Hyrox, Spartan) con la sua mascotte.', en: 'Every athlete has a sport (Running, Gym, Hyrox, Spartan) with its own mascot.' },
      { it: 'Tolti la Modalità Nostalgia e il tema Junior Tennis Perugia.', en: 'Nostalgia Mode and the Junior Tennis Perugia theme have been removed.' },
    ],
  },
  {
    version: '1.0.33',
    date: '2026-12-04',
    title: { it: 'Importa senza doppioni', en: 'Import without duplicates' },
    items: [
      { it: 'Nell’importazione c’è il nuovo interruttore «Sovrascrivi il piano esistente»: se è acceso, gli allenamenti già presenti negli stessi giorni del file vengono sostituiti.', en: 'Import has a new “Overwrite the existing plan” switch: when on, workouts already on the same days as the file are replaced.' },
      { it: 'Così puoi modificare un file e reimportarlo senza ritrovarti gli allenamenti doppi. Spento, tutto funziona come prima.', en: 'So you can edit a file and re-import it without ending up with duplicate workouts. When off, everything works as before.' },
    ],
  },
  {
    version: '1.0.32',
    date: '2026-12-04',
    title: { it: 'Oggi più compatta', en: 'A more compact Today' },
    items: [
      { it: 'Il pulsante «Timer rapido» passa accanto al titolo «Oggi»: la pagina guadagna spazio e si vedono più esercizi.', en: 'The “Quick timer” button moves next to the “Today” title: the page gains space and shows more exercises.' },
      { it: 'Gli allenamenti di «Oggi» si possono comprimere con la freccia: resta il titolo e il numero di esercizi, e l’app ricorda la scelta.', en: 'Workouts in “Today” can be collapsed with the arrow: the title and exercise count stay, and the app remembers your choice.' },
    ],
  },
  {
    version: '1.0.31',
    date: '2026-12-04',
    title: { it: 'Dati in ordine su Google Drive', en: 'Tidy data on Google Drive' },
    items: [
      { it: 'I nuovi piani non finiscono più sparsi nel tuo Drive: vengono salvati nella cartella _duoDB/fmcoach, creata in automatico.', en: 'New plans no longer end up scattered in your Drive: they are saved in the _duoDB/fmcoach folder, created automatically.' },
      { it: 'I piani già esistenti restano dove sono e continuano a funzionare.', en: 'Existing plans stay where they are and keep working.' },
    ],
  },
  {
    version: '1.0.30',
    date: '2026-12-04',
    title: { it: 'Nuovo look «Liquid Glass»', en: 'New “Liquid Glass” look' },
    items: [
      { it: 'Schede, pulsanti, barra in basso e fogli ora sono di vetro traslucido, con riflessi di luce e bordi luminosi, come nelle app più recenti di iPhone.', en: 'Cards, buttons, the bottom bar and sheets are now translucent glass with light reflections and glowing edges, like the latest iPhone apps.' },
      { it: 'Dimensioni e disposizione restano identiche: cambia solo l’aspetto, in chiaro e in scuro.', en: 'Sizes and layout stay exactly the same: only the look changes, in light and dark.' },
      { it: 'Se su iPhone hai attivato «Riduci trasparenza», l’app torna a superfici piene.', en: 'If you turned on “Reduce Transparency” on iPhone, the app switches back to solid surfaces.' },
    ],
  },
  {
    version: '1.0.29',
    date: '2026-12-03',
    title: { it: 'Barra in alto più pulita su iPhone', en: 'Cleaner top bar on iPhone' },
    items: [
      { it: 'Su iPhone la zona sopra l’intestazione (orologio e batteria) si fonde con lo sfondo, senza più la fascia sfocata.', en: 'On iPhone the area above the header (clock and battery) now blends with the background, with no more blurred band.' },
    ],
  },
  {
    version: '1.0.28',
    date: '2026-12-03',
    title: { it: 'Esci dall’account', en: 'Sign out' },
    items: [
      { it: 'Nelle Impostazioni c’è ora il pulsante «Esci» per scollegare il tuo account Google da questo dispositivo.', en: 'Settings now has a “Sign out” button to disconnect your Google account from this device.' },
      { it: 'Prima di uscire ti chiediamo conferma, così non lo fai per errore.', en: 'We ask for confirmation first, so you can’t do it by accident.' },
    ],
  },
  {
    version: '1.0.27',
    date: '2026-12-03',
    title: { it: 'Gli atleti entrano solo su invito', en: 'Athletes join by invitation only' },
    items: [
      { it: 'Gli atleti entrano solo su invito del coach: senza invito compare una schermata d’attesa con l’account Google da far invitare.', en: 'Athletes join by their coach’s invitation only: without one, a waiting screen shows the Google account to be invited.' },
      { it: 'L’atleta vede solo il piano assegnato dal coach: niente piano personale e niente dati demo. Il coach decide se può modificarlo.', en: 'Athletes see only the plan their coach assigned: no personal plan and no demo data. The coach decides whether it can be edited.' },
      { it: 'Nome e disciplina dell’atleta li decide il coach: nel profilo si leggono ma non si cambiano.', en: 'The athlete’s name and discipline are set by the coach: they can be read in the profile but not changed.' },
    ],
  },
  {
    version: '1.0.26',
    date: '2026-12-03',
    title: { it: 'Il ruolo Coach resta del coach', en: 'The Coach role stays with the coach' },
    items: [
      { it: 'Chi entra come atleta, o prova l’app senza account, non può più passare a «Coach» dalle impostazioni: la scelta compare solo per gli account del coach.', en: 'Anyone who enters as an athlete, or tries the app without an account, can no longer switch to “Coach” in Settings: the choice only appears for the coach’s accounts.' },
      { it: 'Il coach la ritrova dopo aver fatto l’accesso con Google, anche offline.', en: 'The coach gets it back after signing in with Google, even offline.' },
    ],
  },
  {
    version: '1.0.25',
    date: '2026-12-03',
    title: { it: 'Orari dei gruppi: più liberi e più ordinati', en: 'Group times: freer and tidier' },
    items: [
      { it: 'Ogni giorno può avere più orari: «Aggiungi orario» sotto il giorno.', en: 'Each day can have several times: “Add time” under the day.' },
      { it: 'Gli orari sono pillole strette, come i giorni.', en: 'Times are slim pills, like the days.' },
      { it: 'Corretto un errore: se il gruppo aveva un orario scritto a mano (es. «Lun - Mer - Ven 16:30 - 18:00») restava come riga in più anche dopo aver scelto i giorni; ora diventa un orario per ciascun giorno.', en: 'Fixed a bug: if a group had a hand-written time (e.g. “Mon - Wed - Fri 16:30 - 18:00”) it stayed as an extra row even after choosing the days; it now becomes one time per day.' },
    ],
  },
  {
    version: '1.0.24',
    date: '2026-12-03',
    title: { it: 'Etichetta del gruppo ordinata', en: 'Tidier group label' },
    items: [
      { it: 'Il nome del gruppo o dell’atleta può andare su due righe invece di essere tagliato.', en: 'The group or athlete name can wrap onto two lines instead of being cut off.' },
      { it: 'Nelle schede dei gruppi l’etichetta «Gruppo (6)» sta su una sola riga, senza andare a capo.', en: 'On group cards the “Group (6)” label now stays on a single line instead of wrapping.' },
    ],
  },
  {
    version: '1.0.23',
    date: '2026-12-03',
    title: { it: 'Intestazione più pulita', en: 'A cleaner header' },
    items: [
      { it: 'In alto a sinistra la mascotte del coach ora è libera, senza cornice.', en: 'At the top left the coach mascot is now free-standing, without a frame.' },
      { it: 'Sull’iPhone, con l’app installata, la striscia sotto la barra di stato ha lo stesso colore dello sfondo, così non risulta più sfocata.', en: 'On iPhone, with the app installed, the strip under the status bar now matches the background colour, so it no longer looks blurred.' },
    ],
  },
  {
    version: '1.0.22',
    date: '2026-12-03',
    title: { it: 'Piano a giorni comprimibili e nuova intestazione', en: 'Collapsible plan days and a new header' },
    items: [
      { it: 'Nel Piano ogni giorno si può chiudere o aprire con la freccia. I giorni passati partono chiusi.', en: 'In the Plan every day can be closed or opened with the arrow. Past days start closed.' },
      { it: 'Accanto a ogni giorno un’etichetta dice a che punto sei: verde «Completato» (o «2/3 completati»), gialla «Da fare», rossa se il giorno è passato e manca qualcosa.', en: 'Next to each day a badge tells you where you stand: green “Completed” (or “2/3 completed”), yellow “To do”, red if the day has passed and something is missing.' },
      { it: 'La barra in basso su telefono ora è solo icone: la sezione attiva si allarga in una pillola colorata.', en: 'On phones the bottom bar is now icons only: the active section widens into a coloured pill.' },
      { it: 'In alto ora c’è la mascotte del coach con il nome del coach. L’atleta vede l’iniziale del proprio nome al posto della mascotte, e quella del coach è un po’ più piccola.', en: 'The top bar now shows the coach mascot with “Coach”. Athletes see the initial of their name instead of the mascot, and the coach’s avatar is a little smaller.' },
    ],
  },
  {
    version: '1.0.21',
    date: '2026-12-03',
    title: { it: 'Anche i feedback si comprimono', en: 'Feedback collapses too' },
    items: [
      { it: 'Tocca «Ultimi feedback» per chiudere o riaprire la lista; l’app ricorda la tua scelta.', en: 'Tap “Latest feedback” to close or reopen the list; the app remembers your choice.' },
    ],
  },
  {
    version: '1.0.20',
    date: '2026-12-03',
    title: { it: 'Gruppi e atleti comprimibili', en: 'Collapsible groups and athletes' },
    items: [
      { it: 'Nelle schede Gruppi e Atleti ogni scheda si può comprimere con la freccia: resta solo il nome e la barra della settimana. L’app ricorda cosa hai chiuso.', en: 'In the Groups and Athletes tabs every card can be collapsed with the arrow: only the name and the week bar stay. The app remembers what you closed.' },
      { it: 'Gli «Ultimi feedback» sono più compatti: una lista unica con righe sottili, come gli esercizi.', en: 'The “Latest feedback” list is tighter: a single list with slim rows, like the exercises.' },
    ],
  },
  {
    version: '1.0.19',
    date: '2026-12-02',
    title: { it: 'Schermate più raccolte', en: 'Tighter screens' },
    items: [
      { it: 'Il Piano è più compatto: la settimana è un’unica lista, con una fascia per ogni giorno e gli allenamenti in righe sottili. Ne vedi molti di più senza scorrere.', en: 'The Plan is tighter: the week is a single list, with a band for each day and workouts in slim rows. You see a lot more without scrolling.' },
      { it: 'Anche «Oggi» occupa meno spazio: scheda dell’allenamento, esercizi e striscia della settimana più raccolti.', en: '“Today” also takes less room: the workout card, exercises and week strip are more compact.' },
    ],
  },
  {
    version: '1.0.18',
    date: '2026-12-02',
    title: { it: 'Il Piano mostra il periodo', en: 'The Plan shows the period' },
    items: [
      { it: 'Nel Piano, al posto di «Oggi», il pulsante al centro mostra la settimana o il mese che stai guardando.', en: 'In the Plan, instead of “Today”, the middle button shows the week or month you are looking at.' },
      { it: 'Toccalo per scegliere un’altra settimana (calendario a righe) o un mese (con l’anno); lì dentro c’è anche «Oggi».', en: 'Tap it to pick another week (calendar rows) or a month (with the year); “Today” is in there too.' },
      { it: 'Il selettore «Settimana / Mese» in alto non serve più e non c’è più.', en: 'The “Week / Month” switch at the top is no longer needed and is gone.' },
    ],
  },
  {
    version: '1.0.12',
    date: '2026-12-02',
    title: { it: 'Più solida e molto più utile', en: 'Sturdier and a lot more useful' },
    items: [
      { it: 'Nelle schede degli atleti «Individual Athlete» ora si legge «Atleta individuale».', en: 'On athlete cards, “Individual Athlete” now reads “Individual athlete” in your language.' },
      { it: 'Se l’app incontra un errore imprevisto non resta più la pagina bianca: compare una schermata con il tasto «Ricarica l’app».', en: 'If the app hits an unexpected error you no longer get a blank page: a screen with a “Reload the app” button appears.' },
      { it: 'Su Android e iPhone l’app ti propone di aggiungerla alla schermata Home (con il tasto «Installa» o le istruzioni passo passo), anche da Impostazioni.', en: 'On Android and iPhone the app suggests adding itself to your Home Screen (with an “Install” button or step-by-step instructions), also from Settings.' },
      { it: 'Più PDF da stampare: il piano completo o la sola settimana, con o senza feedback e RPE degli atleti; il registro presenze dei gruppi; il singolo allenamento.', en: 'More PDFs to print: the whole plan or just one week, with or without athletes’ feedback and RPE; the attendance register for groups; a single workout.' },
      { it: 'Dal dettaglio di un allenamento puoi mandarlo su WhatsApp (o copiarne il testo) con un tocco.', en: 'From a workout’s detail you can send it on WhatsApp (or copy its text) with one tap.' },
      { it: 'Modelli di allenamento: dal dettaglio di un allenamento «Salva come modello», poi «Da modello» quando ne crei uno nuovo. I modelli ti seguono su tutti i tuoi dispositivi.', en: 'Workout templates: from a workout’s detail choose “Save as template”, then “From template” when you create a new one. Templates follow you across all your devices.' },
      { it: 'Test fisici e misurazioni: salto, sprint, massimali, peso o misure tue, con ultimo valore, variazione, record e grafico. Il coach li registra nella scheda dell’atleta; l’atleta li vede in Progressi.', en: 'Physical tests and measurements: jump, sprint, maximal lifts, body weight or your own measures, with the latest value, change, best and a chart. The coach logs them in the athlete’s card; the athlete sees them in Progress.' },
      { it: 'Quando esce una versione nuova compare l’avviso «Nuova versione disponibile»: aggiorni tu, quando vuoi, anche dopo un allenamento.', en: 'When a new version comes out you see “New version available”: you update when you want, even after a workout.' },
    ],
  },
  {
    version: '1.0.11',
    date: '2026-12-02',
    title: { it: 'Rifiniture a «Info sull’app»', en: 'Polish for “About the app”' },
    items: [
      { it: 'Aprendo «Novità» le Impostazioni restano aperte dietro, e ci torni subito dopo averle chiuse.', en: 'Opening “What’s new” keeps Settings open behind it, so you are right back there when you close it.' },
      { it: '«Novità» ha una nuova icona, diversa da quella dell’importazione con l’AI.', en: '“What’s new” has a new icon, different from the AI import one.' },
      { it: 'In «Info sull’app» restano i collegamenti a LinkedIn e Instagram dell’autore.', en: 'The author’s LinkedIn and Instagram links stay in “About the app”.' },
    ],
  },
  {
    version: '1.0.10',
    date: '2026-12-02',
    title: { it: 'Info sull’app', en: 'About the app' },
    items: [
      { it: 'In Impostazioni c’è la nuova sezione «Info sull’app»: versione, novità e i riferimenti di chi l’ha creata.', en: 'Settings now has a new “About the app” section: version, what’s new and details about its creator.' },
      { it: 'Da lì puoi aprire il profilo dell’autore e la pagina GitHub del progetto.', en: 'From there you can open the author’s profile and the project’s GitHub page.' },
    ],
  },
  {
    version: '1.0.9',
    date: '2026-12-02',
    title: { it: 'Piano in PDF e mascotte Ragazzo e Ragazza', en: 'Plan as a PDF, and Boy and Girl mascots' },
    items: [
      { it: 'Nuovo: da Importa / Esporta puoi creare un PDF del piano completo, ordinato per settimane e pronto da stampare.', en: 'New: from Import / Export you can create a PDF of the whole plan, organised by week and ready to print.' },
      { it: 'Nella scelta della mascotte dell’atleta le due voci ora si chiamano «Ragazzo» e «Ragazza».', en: 'When choosing the athlete’s mascot, the two options are now called “Boy” and “Girl”.' },
    ],
  },
  {
    version: '1.0.8',
    date: '2026-12-02',
    title: { it: 'Scegli la tua lingua', en: 'Choose your language' },
    items: [
      { it: 'La prima cosa che vedi, prima ancora dell’accesso, è la scelta della lingua: italiano o inglese.', en: 'The very first thing you see, even before signing in, is the choice of language: Italian or English.' },
      { it: 'Puoi cambiarla quando vuoi da Impostazioni → Aspetto.', en: 'You can change it any time from Settings → Appearance.' },
      { it: 'La descrizione dell’app ora è «L’app ufficiale del Coach».', en: 'The app description is now “The official app of Coach”.' },
    ],
  },
  {
    version: '1.0.6',
    date: '2026-12-02',
    title: { it: 'Nuove mascotte per gli atleti', en: 'New mascots for athletes' },
    items: [
      { it: 'Le mascotte degli atleti sono due tennisti con la fascia e la racchetta: un tennista e una tennista.', en: 'The athletes’ mascots are now two tennis players with a headband and a racket: a man and a woman.' },
      { it: 'Il coach può scegliere la mascotte di ogni atleta e di ogni gruppo: dall’icona delle impostazioni sulla scheda, alla voce Mascotte.', en: 'The coach can choose the mascot of each athlete and group: use the settings icon on the card, under Mascot.' },
      { it: 'Il messaggio di benvenuto del tour guidato ora è dedicato al coach.', en: 'The welcome message of the guided tour is now dedicated to the coach.' },
    ],
  },
  {
    version: '1.0.5',
    date: '2026-12-02',
    title: { it: 'Una nuova icona', en: 'A new icon' },
    items: [
      { it: 'L’icona di Trainer Team ora è il mezzobusto del coach con il cappellino, su sfondo grigio scuro, con la scritta Trainer Team.', en: 'The Trainer Team icon is now the coach’s bust with the cap on a dark grey background, with the Trainer Team name underneath.' },
      { it: 'Per vederla sulla schermata Home, aggiungi di nuovo l’app: le icone già installate si aggiornano da sole solo in parte.', en: 'To see it on your Home Screen, add the app again: icons that are already installed only partly update on their own.' },
    ],
  },
  {
    version: '1.0.4',
    date: '2026-12-01',
    title: { it: 'Una guida sola, e la Home a portata di mano', en: 'One guide, and the Home Screen at hand' },
    items: [
      { it: 'Il tour guidato ora spiega come aggiungere Trainer Team alla schermata Home, con istruzioni separate per iPhone/iPad e Android.', en: 'The guided tour now explains how to add Trainer Team to your Home Screen, with separate instructions for iPhone/iPad and Android.' },
      { it: 'Così si apre a schermo intero, anche senza connessione, e su iPhone puoi ricevere le notifiche.', en: 'This way it opens full screen, even offline, and on iPhone you can receive notifications.' },
      { it: 'Il tutorial iniziale non c’è più: la guida di benvenuto è il tour guidato, che parte da solo alla prima apertura e si rivede da Impostazioni.', en: 'The initial tutorial is gone: the welcome guide is now the guided tour, which starts on its own the first time you open the app and can be replayed from Settings.' },
    ],
  },
  {
    version: '1.0.3',
    date: '2026-12-01',
    title: { it: 'Rifiniture', en: 'Polish' },
    items: [
      { it: 'Piccoli aggiustamenti interni per tenere l’app in ordine.', en: 'Small internal tweaks to keep the app tidy.' },
    ],
  },
  {
    version: '1.0.2',
    date: '2026-12-01',
    title: { it: 'Sempre aggiornato', en: 'Always up to date' },
    items: [
      { it: 'Da ora, a ogni aggiornamento, qui trovi cosa è cambiato.', en: 'From now on, every update will tell you here what changed.' },
      { it: 'La versione dell’app si vede in fondo alle Impostazioni.', en: 'The app version is shown at the bottom of Settings.' },
      { it: 'Il logo ora dice Trainer Team in ogni schermata.', en: 'The logo now reads Trainer Team on every screen.' },
    ],
  },
  {
    version: '1.0.1',
    date: '2026-12-01',
    title: { it: 'Nasce Trainer Team', en: 'Meet Trainer Team' },
    items: [
      { it: 'Nuovo nome e nuova identità: l’app si chiama Trainer Team.', en: 'New name and identity: the app is now called Trainer Team.' },
    ],
  },
]
