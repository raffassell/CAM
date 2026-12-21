# CAM — Client Acquisition Machine

CRM personale in italiano per browser desktop e mobile. React, Vite, Tailwind, Supabase e due workflow GitHub Actions. Il sito statico funziona dal browser. Il processo pianificato funziona anche a PC spento dopo il collegamento dei servizi.

## Aggiornamento giornaliero

Segui [AVVIO.md](AVVIO.md) per configurare il nuovo pannello, il test Gmail, il CRM e le modalità di invio. Le istruzioni aggiornate in AVVIO.md prevalgono per frequenza, limiti e automazioni. Il sistema parte in pausa.

## Prima apertura

La demo contiene 284 aziende inventate in memoria. Il ricaricamento azzera tutto. Usa solo dati inventati. In demo puoi importare CSV, creare lead, spostarli nella pipeline, programmare appuntamenti, produrre bozze, registrare risposte e consensi e consultare gli indicatori. Tutte le operazioni esterne sono spente. La build Pages richiede invece Supabase e non pubblica la demo.

## Configurazione da browser

### 1. Verifica hosting e repository

GitHub Free permette [Pages da repository pubblici](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Il codice e la pagina di accesso saranno visibili. L'accesso ai dati è vincolato al singolo account Supabase. Pages non rende privato il sito e limita l'hosting di attività online orientate a transazioni commerciali o SaaS commerciale. GitHub sconsiglia le transazioni sensibili, incluse le password. Verifica l'idoneità dell'uso come strumento interno personale prima di pubblicare. Se occorre nascondere anche la pagina di accesso o se l'uso ricade nei divieti, evita il deploy su Pages Free.

Crea su GitHub un repository dedicato CAM con branch principale main. Puoi usare l'editor web github.dev da un repository inizializzato con README. Estrai lo ZIP e trasferisci i sorgenti nella radice, inclusa .github/workflows (cartella nascosta). Non caricare l'archivio come unico file. In alternativa collega il repository cloud a un remoto GitHub vuoto e invia main con Git. Evita CSV, file .env, dump, dati reali, token e password anche nei commit precedenti. Proteggi account e branch, verifica le modifiche a workflow e dipendenze, non concedere scrittura a terzi. Configura i valori prima del deploy o rilancialo manualmente dopo la configurazione.

### 2. Database e accesso

1. Crea un progetto dedicato [Supabase Free](https://supabase.com/pricing), preferibilmente nella tua regione. Conserva la password del database in un gestore sicuro.
2. In Authentication → Users crea il tuo unico utente email con password univoca lunga e conferma l'email. Copia il suo UUID. Disabilita nuove registrazioni, accessi anonimi e provider inutilizzati. Imposta il Site URL all'indirizzo finale di Pages.
3. Copia schema.sql nell'editor SQL di Supabase, sostituisci SOSTITUISCI-CON-UUID soltanto nell'editor e avvia una volta. Controlla che la tabella cam abbia una riga e RLS attiva. In caso di errore esegui rollback prima di riprovare. Gli utenti autenticati non proprietari non vedono righe. Solo il proprietario può aggiornare data e rev dal client.
4. In Project Settings recupera URL del progetto e chiave **publishable** (sb_publishable_…). Sono gli unici parametri Supabase visibili nel bundle. La chiave privata sb_secret_… con accesso privilegiato serve esclusivamente al worker. Non inserirla mai in una variabile VITE_, nel codice o in screenshot.
5. La sessione vive in memoria e richiede un nuovo accesso al refresh. Per ripristinare l'accesso gestisci l'utente originale in Supabase, senza cambiare UUID. Verifica l'accesso da finestra privata prima di caricare dati reali.

### Media dello Swipe File (foto e video)

Nessuna configurazione aggiuntiva: nella scheda Swipe File usa **Carica foto o video**. Le foto (max 10 MB) vengono compresse nel browser (max 1280px, circa 900 KB) e salvate nella scheda, quindi si sincronizzano con gli altri dati CAM e si vedono su ogni dispositivo; le GIF piccole restano animate, i PNG con trasparenza restano PNG. I video (max 100 MB) restano invece nel browser del dispositivo da cui li carichi (IndexedDB), perché sono troppo pesanti per la sincronizzazione: nella scheda viaggia solo la copertina, così sugli altri dispositivi vedi la copertina e puoi ricaricare il video da lì per guardarlo. Se cancelli i dati del browser, i video locali vanno ricaricati.

### 3. GitHub Actions e Pages

In Settings → Secrets and variables → Actions crea le seguenti **Variables** di repository.

| Nome | Valore |
|---|---|
| SUPABASE_URL | URL https del progetto |
| SUPABASE_PUBLISHABLE | Chiave pubblicabile |
| CLOUD | false inizialmente, true per consentire il worker |
| SEND | false fino alla verifica della posta |
| MODEL | Facoltativo, predefinito gemini-3.5-flash-lite |

Nella scheda **Secrets** aggiungi SUPABASE_SECRET. Gli altri segreti sono facoltativi e descritti sotto. Nessun segreto del worker è necessario al deploy.

In Settings → Pages scegli GitHub Actions come Source. Abilita Actions. Esegui Pubblica CAM da Actions → Run workflow su main o esegui un push su main. La pipeline installa con lockfile, esegue i test, controlla le variabili e pubblica solo dist con percorsi relativi. Apri https://NOME.github.io/CAM/ adattando nome e percorso. Un aggiornamento delle variabili del frontend richiede un nuovo deploy.

Porta CLOUD a true lasciando SEND a false. Esegui Automazioni CAM manualmente su main. In CAM → Automazioni verifica la data di esecuzione dopo circa 30 secondi o rientra nell'app. Pianificazione secondo .github/workflows/cloud.yml al minuto 23. Gli orari sono indicativi. I [runner Linux standard](https://docs.github.com/en/billing/concepts/product-billing/github-actions) sono gratuiti nei repository pubblici. I [workflow pianificati](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) possono subire ritardi o disattivarsi dopo 60 giorni di inattività del repository pubblico. Controlla periodicamente Actions e riabilita se necessario.

### 4. Ricerca e analisi

- FEEDS è un segreto contenente fino a cinque URL HTTPS diretti di feed pubblici RSS o Atom separati da spazi, per esempio bacheche di incarichi che autorizzano l'aggregazione. KEYWORDS è una regex facoltativa sui titoli, per esempio cerco.*(marketing|ads)|media buyer. Senza feed non viene raccolto nulla. In Richieste pubbliche controlla l'annuncio originale e crea il lead. Restano gli ultimi 100 link univoci raccolti. La pubblicazione non concede permesso promozionale.
- Nella scheda Analisi richiedi il controllo e salva. Il worker esamina fino a cinque home page per ciclo, solo HTTPS diretto su IPv4 pubblico, senza redirect né esecuzione JavaScript. Usa il dominio finale. Analizza segnali di Meta Pixel, Google, contatti, titoli e recensioni presenti sul sito. Non certifica che i tag funzionino e non consulta recensioni Google Maps. Per siti dinamici aggiungi note manuali. Rispetta condizioni dei siti e autorizzazioni.
- Per i mini-audit crea una chiave in [Google AI Studio](https://aistudio.google.com/apikey) in un progetto senza fatturazione, limita l'uso alla Generative Language API e salvala come GEMINI_KEY. Verifica disponibilità del modello nella tua regione e [prezzi](https://ai.google.dev/gemini-api/docs/pricing). La pagina riporta input e output gratuiti per Gemini 3.5 Flash-Lite entro quota. Se indisponibile scegli in MODEL un modello generateContent con piano gratuito verificato. Nessun passaggio automatico a un piano a pagamento.
- Una richiesta AI salvata resta in attesa se manca la chiave. Controlla la coda prima di collegarla. Per classificare una risposta verifica e anonimizza il testo nella scheda Messaggi, seleziona la casella e salva. Settore, note, estratti del sito o testo della risposta possono essere trasferiti a Google. Controlla i [termini Gemini](https://ai.google.dev/gemini-api/terms), inclusa la sezione geografica applicabile. Evita dati identificativi, riservati o sensibili. Valuta sempre gli output. La classificazione non autorizza invii.

### 5. Gmail personale e consensi

1. Crea un progetto Google Cloud dedicato senza attivare la fatturazione. Abilita Gmail API. In Google Auth Platform configura nome, email di supporto, pubblico esterno e il tuo solo indirizzo di prova. Richiedi i permessi https://www.googleapis.com/auth/gmail.send e https://www.googleapis.com/auth/gmail.readonly. Il secondo permette lettura della casella, quindi preferisci un account dedicato.
2. Crea un client OAuth per applicazione web con URI di reindirizzamento autorizzato https://developers.google.com/oauthplayground . Nel [Playground](https://developers.google.com/oauthplayground) seleziona Use your own OAuth credentials, inserisci ID e secret, scegli accesso offline e consenso esplicito, autorizza i due scope con il tuo account e scambia il codice per i token.
3. Salva CLIENT_ID, CLIENT_SECRET e REFRESH (refresh token) come Secrets. Chiudi la sessione del Playground. In modalità Testing i token Gmail esterni scadono generalmente in sette giorni. Per esecuzioni continuative valuta la pubblicazione OAuth in produzione per uso personale secondo le [regole Google](https://developers.google.com/identity/protocols/oauth2/production-readiness/sensitive-scope-verification) oppure rinnova il token. Non rendere pubblico il token. Verifica sempre le richieste di autorizzazione.
4. Salva SIGNATURE come Secret con nome del mittente, recapito e informativa pertinente. Esegui il worker con SEND disabilitato e controlla che Gmail risulti collegato. Questa verifica conferma lo scambio del token, non la consegna.
5. Prima prova esclusivamente con un tuo indirizzo di test distinto dal mittente. Registra nella scheda Consenso la prova specifica per marketing via email, con fonte, data e riferimento. Premi Consenso e Salva lead. Le modifiche nella finestra sono provvisorie fino al salvataggio. Un indirizzo con storico rimane bloccato per le modifiche. Un'opposizione o disiscrizione confermata prevale sui consensi successivi. Non autorizzare indirizzi pubblici o importati in assenza dei requisiti legali. La validità delle prove è responsabilità del titolare.
6. In Messaggi genera e controlla le bozze. L'offerta è un campo di lavoro. Rivedi separatamente email e sollecito, che sono i testi effettivi. Abilita la sequenza, salva, verifica tutte le code poi attiva SEND=true. Per le sequenze manuali esci dalla pausa come indicato in AVVIO.md. Esegui il workflow. Ogni messaggio include firma e istruzione per rispondere STOP. In caso di dubbi disattiva SEND e cancella eventuali esecuzioni già avviate.
7. Il worker cerca messaggi provenienti dall'indirizzo dopo il primo invio, anche in spam e cestino. Qualunque risposta rilevata ferma la sequenza. Verifica lo snippet in Risposte e la conversazione completa in Gmail. Le espressioni di revoca riconosciute registrano una disiscrizione. Registra manualmente le altre opposizioni anche da indirizzi diversi. Il controllo si ferma dopo la prima risposta o dopo 30 giorni dall'ultimo invio per sequenze inattive. Alias, ritardi di indicizzazione, richieste tardive e modifiche durante un invio richiedono controllo umano. Non è un sistema di disiscrizione one-click.
8. Nelle sequenze manuali, se non emerge una risposta è previsto un solo sollecito dopo almeno 96 ore. Un errore di lettura impedisce il sollecito in quel ciclo. Un invio incerto resta bloccato con pending. Confronta la posta inviata prima di qualsiasi correzione manuale della riga in Supabase, fermando il worker e incrementando rev. Non cancellare lo storico dei consensi.
9. WhatsApp produce solo una bozza da revisionare. Non sono collegati WhatsApp Business né invii automatici WhatsApp. Verifica separatamente le autorizzazioni del canale.

## Uso e limiti del MVP

Esempio CSV UTF-8 con intestazioni italiane o inglesi e delimitatore automatico.

    Azienda;Settore;Email;Telefono;Sito;Note
    Studio Esempio;Design;info@example.org;;;Richiede un preventivo

La deduplicazione conservativa esclude anche aziende con uguale nome o dominio. Controlla l'anteprima. Nessun consenso è importato. Il punteggio da 10 a 100 pesa email valida 20, telefono 10, sito 10, settore 10, note 10, report 10, risposta 15 e appuntamento 5. Indica completezza e interazione, senza stimare la probabilità di vendita. I qualificati comprendono gli stati da Qualificato a Cliente. Le serie raggruppano per creazione e stato attuale. Gli appuntamenti sono nel CRM in ora locale, senza sincronizzazione calendario. Su mobile cambia stato aprendo la scheda.

Le varianti A e B sono assegnate casualmente, modificabili prima del primo invio. Confrontano due oggetti a parità di corpo email per le nuove bozze Aura. Le risposte storiche includono eventuali bozze precedenti. Il tasso è risposte su destinatari con primo invio, inclusi i rifiuti. Non è un test di significatività statistica.

Il monitor conta tentativi di invio Gmail e richieste Gemini nelle ultime 24 ore con massimi interni 10 o 15 e 8. Non legge i saldi dei provider, le letture Gmail o i consumi di altri strumenti. Verifica [limiti Gmail](https://support.google.com/mail/answer/22839), [quote API](https://developers.google.com/workspace/gmail/api/reference/quota), [limiti AI](https://ai.google.dev/gemini-api/docs/rate-limits) e Supabase Usage. Il piano Free Supabase indica 500 MB database e 5 GB di egress, con possibile pausa per inattività. Il worker conserva gli ultimi 100 eventi. Errori prima della connessione sono visibili solo in Actions. HTTP 429 richiede attesa e verifica delle quote. Nessuna garanzia di continuità dei piani gratuiti.

Il database MVP salva un documento JSONB con controllo di revisione ottimistico. Per piccoli volumi personali. Le scritture sostituiscono il documento e il polling controlla revisioni più recenti. In conflitto ricarica e riapplica la modifica. Per grandi importazioni pianifica tabelle normalizzate. Lo storico è modificabile dal titolare e non costituisce un registro certificato. Gestisci backup cifrati, retention, rettifiche e cancellazioni da Supabase con il worker fermo. Per incidenti revoca e ruota i segreti esposti.

## Sviluppo e verifica

In un ambiente cloud Node 24, esegui npm ci --ignore-scripts, npm test e npm run build. Per la demo npm run dev. Con Chromium disponibile in /usr/bin/chromium e Vite attivo sulla porta 5173 esegui node smoke.js in una seconda sessione. Per bloccare la demo in ambiente privato imposta VITE_PRIVATE=true insieme a VITE_SUPABASE_URL e VITE_SUPABASE_KEY. La pipeline Pages lo fa automaticamente. Non usare il server di sviluppo per la produzione.

I test coprono CSV, consenso, scoring, estrazione HTML e RSS, blocco URL, worker con HTTP simulato e SQL con PGlite e identità simulate. La prova reale di OAuth, RLS su Supabase gestito, chiamate Gemini e deploy richiede gli account del titolare.

## Solo raccolta da Google Maps tramite Apify

1. Usa un account Apify Free. Controlla piano e credito su https://console.apify.com/billing e verifica le condizioni della fonte prima della raccolta. L'attore https://apify.com/compass/crawler-google-places consuma credito anche per estrarre le email dai siti. Non attivare piani a pagamento.
2. In https://console.apify.com/settings/integrations crea un token dedicato. Occorre poter leggere piano e limiti, avviare l'attore, leggere esecuzioni e dataset. In GitHub apri Settings → Secrets and variables → Actions → Secrets → New repository secret. Salvalo come APIFY_TOKEN. Non usare Variables o VITE_ e non incollare il valore nel codice.
3. Per aggiornamenti manuali del repository esistente, nel file .github/workflows/cloud.yml aggiungi la riga seguente sotto GEMINI_KEY, mantenendo lo stesso rientro.

```yaml
          APIFY_TOKEN: ${{ secrets.APIFY_TOKEN }}
```

4. Lascia SEND su false, CLOUD su true. In CAM apri Dashboard → Configura, seleziona Solo raccolta e salva. Il worker sospende annunci, Gmail, Google Moduli e AI. Disattivando la raccolta gli invii rimangono in pausa. Prima di riattivarli verifica risposte, revoche e consensi.
5. In GitHub vai in Actions → Automazioni CAM → Run workflow su main. Controlla la dashboard. Se Apify sta ancora lavorando, il prossimo ciclo recupera i risultati. Puoi rieseguire il workflow per recuperarli prima. In caso di risposta persa all'avvio controlla Runs su Apify. Per evitare doppi consumi CAM non ripete l'avvio lo stesso giorno italiano.

Rotazione di 40 città in 20 regioni e 10 settori. Una ricerca al giorno, fino a 15 schede, tetto per esecuzione dell'attore di 0,50 USD sul credito Free. Se piano o credito disponibile non sono verificabili la ricerca resta sospesa. I consumi di altre app e le modifiche tariffarie possono ridurre il credito disponibile. Verifica le quote effettive su Apify. CAM importa una sola email pubblicata per attività, esclude duplicati e categorie di ristorazione riconoscibili e non attribuisce consensi. La classificazione e le email dipendono dalla fonte, la consegna non è verificata.

## Google Maps + bozze e approvazione

In Dashboard → Configura scegli Google Maps + bozze e approvazione e salva. Il salvataggio annulla la coda precedente. Per provare senza spedire, lascia SEND su false. Avvia Automazioni CAM su main o attendi il ciclo ogni sei ore. Ricarica la dashboard e apri Analisi e bozze recenti per le ultime 30 schede preparate. Il worker esamina al massimo 15 schede per ciclo, iniziando dai contatti idonei e includendo anche quelli già raccolti da Maps. Legge la homepage HTTPS quando accessibile. Gli indicatori tecnici sono indizi e le opportunità sono ipotesi da verificare.

Per tutti i primi contatti la dashboard usa il modello di Claudia, adattando obiettivo, risultato e appellativo al settore. Con GEMINI_KEY e quota disponibile, Gemini suggerisce solo una nota interna. Le bozze automatiche in dashboard vengono ricalcolate anche per le schede esistenti. I messaggi già salvati nelle sequenze manuali restano invariati.

Per spedire, verifica prima Gmail, SIGNATURE, consensi, eventuale modulo collegato e opposizioni. Solo quando vuoi abilitare Gmail imposta SEND su true nelle variabili Actions. Dopo un ciclo riuscito controlla Coda e motivi di esclusione. La coda considera tutti i contatti idonei del CRM. Approva solo i testi e destinatari verificati. La conferma vale fino alla fine della giornata italiana e viene elaborata al ciclo successivo. Il workflow è programmato alle 00, 06, 12 e 18 UTC al minuto 23, con possibili ritardi. In questa modalità annunci e follow-up automatici sono sospesi. Le email pubbliche da sole non consentono invii.

## Invii automatici lun–ven

Per aggiornare una versione già pubblicata, carica Daily.jsx, daily.js, daily.test.js, main.jsx, worker.js e README.md nella radice di main. In .github/workflows/cloud.yml mantieni la riga cron esistente e aggiungi sotto, con lo stesso rientro:

```yaml
    - cron: "15 7,8 * * 1-5"
    - cron: "30 8,9,13,14 * * 1-5"
    - cron: "45 9,10 * * 1-5"
```

1. Lascia SEND su false durante la configurazione. Attendi Pubblica CAM e ricarica la dashboard.
2. In Importa CSV puoi selezionare la registrazione delle autorizzazioni scritte. Usa un CSV con Azienda, Email e Settore. Sono accettate anche email già presenti. Per ogni lotto omogeneo indica la data effettiva comune e un riferimento che consenta di ritrovare la prova per ogni indirizzo. Conferma solo se le autorizzazioni coprono le offerte via email di Aura Consulting. Per date diverse usa Importa consensi con il modello disponibile, poi riattiva la modalità desiderata. Le schede Maps non ereditano autorizzazioni. Disiscrizioni e opposizioni restano escluse.
3. In Configura scegli Google Maps + invii automatici lun–ven. Controlla la coda e il numero di idonei. Sono inclusi tutti i contatti autorizzati idonei del CRM. Quando vuoi attivare gli invii imposta la variabile Actions SEND su true. Servono CLOUD true, Gmail configurato e SIGNATURE. Per fermare gli invii imposta SEND su false e seleziona Solo raccolta. Gli invii già avviati possono completarsi.
4. Prime email automatiche in ora italiana alle 09:15 (3), 10:30 (2), 11:45 (2), 15:30 (3). Il worker controlla il fuso Europe/Rome anche nei cambi d’ora. GitHub può ritardare o saltare esecuzioni. Le soglie cumulative sono 3, 5, 7 e 10. Ogni esecuzione utile recupera i tentativi mancanti prima delle 18 italiane. Nessun arretrato passa al giorno dopo. Il limite mobile può ridurre il recupero se gli invii precedenti sono avvenuti tardi. Anche gli avvii manuali in fascia possono inviare. Per i primi contatti sono previsti dieci tentativi massimi nelle ultime 24 ore e nel giorno italiano, compresi eventuali test. Il numero effettivo può essere inferiore.


## Follow-up automatici di Aura

Con Google Maps e modalità programmata il worker gestisce anche i primi invii CAM precedenti contrassegnati con firstOnly, da meno di 30 giorni e ancora in fase 2. Primo follow-up dopo almeno 96 ore, secondo dopo almeno 10 giorni dal primo contatto e 4 dal primo follow-up. Stessa finestra feriale italiana, alla prima esecuzione utile. Terzo e ultimo dopo almeno 17 giorni dal primo contatto e 4 dal secondo sollecito. I testi per settore sono in core.js. I solleciti manuali e automatici hanno un contatore comune separato di 20 tentativi nelle 24 ore. Restano valide le quote complessive del mittente Gmail.

In Messaggi seleziona Sospendi i follow-up automatici e salva per escludere un contatto. Risposta rilevata, appuntamento, opposizione o invio incerto impediscono il seguito automatico. Se Gmail non è leggibile CAM rinvia il controllo. In Automazioni verifica i due contatori dopo il primo ciclo. Non serve cambiare lo schema Supabase.
