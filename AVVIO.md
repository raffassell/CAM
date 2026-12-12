# CAM · Primo contatto giornaliero

## Aggiornamento una tantum

1. Lascia SEND=false e CLOUD=true in Settings → Secrets and variables → Actions → Variables. Scarica lo ZIP di aggiornamento dalla demo privata. Estrai e carica insieme tutti i file sciolti nella radice di raffassell/CAM, su main. Non caricare CSV, credenziali, indirizzi o dati reali. Conferma con Commit changes. Non rieseguire schema.sql. Il database già presente è compatibile.
2. L'archivio di aggiornamento esclude il workflow nascosto. Per eseguire controlli più frequenti intorno a mezzogiorno, in .github/workflows/cloud.yml sostituisci SOLO la riga del cron con la riga seguente, conservando l'indentazione.

        - cron: "23 0,6,9,10,11,12,13,16,19,22 * * *"

3. Verifica Pubblica CAM su GitHub Actions. Ricarica CAM e apri Configura. Lascia in pausa gli invii. Puoi attivare le due ricerche. Salva. Avvia una volta Automazioni CAM su main. Una volta configurato, non serve avviare GitHub ogni giorno. Le modifiche a Configura azzerano eventuali approvazioni e test pendenti.

## Collegare Gmail una volta

Usa una casella dedicata alle proposte, autorizzata per questa attività. Gmail readonly consente la lettura della casella, anche se il programma richiede soltanto il profilo e i risultati delle ricerche di risposta. Se la posta è aziendale può servire l'amministratore Workspace.

1. In https://console.cloud.google.com/ seleziona un progetto Google Cloud dedicato senza fatturazione. In API e servizi → Libreria abilita Gmail API. In Google Auth Platform imposta nome, assistenza e pubblico. Se l'app è esterna in Testing aggiungi l'account Gmail mittente agli utenti di prova. Per un'organizzazione Workspace valuta Internal con l'amministratore.
2. In Data Access autorizza https://www.googleapis.com/auth/gmail.send e https://www.googleapis.com/auth/gmail.readonly . Solo se usi Google Moduli abilita anche Google Forms API e gli scope https://www.googleapis.com/auth/forms.body.readonly e https://www.googleapis.com/auth/forms.responses.readonly .
3. In Clients crea un client OAuth applicazione web. URI di reindirizzamento autorizzato esatto https://developers.google.com/oauthplayground . In https://developers.google.com/oauthplayground apri l'ingranaggio, spunta Use your own OAuth credentials, inserisci l'ID e il segreto del tuo client, scegli Offline e consenso esplicito. Seleziona gli scope sopra, autorizza con il mittente e scegli Exchange authorization code for tokens. Copia il refresh token, distinto dall'access token.
4. In https://github.com/raffassell/CAM/settings/secrets/actions aggiungi come Repository secrets CLIENT_ID, CLIENT_SECRET, REFRESH e SIGNATURE. Per SIGNATURE usa due righe, Claudia e Aura Consulting, senza link al sito. Il worker aggiunge la firma e le istruzioni per la revoca dopo il corpo email. Conserva gli altri segreti già configurati. Non usare Variables per questi valori. In modalità Testing esterna i refresh token Gmail scadono generalmente in 7 giorni. Per un servizio continuativo usa una configurazione interna idonea oppure passa l'app OAuth in produzione nel rispetto dei requisiti Google. Verifica eventuali richieste di autorizzazione. Non attivare fatturazione.
5. Con SEND=false e modalità Pausa, premi Invia test a me. Avvia Automazioni CAM o aspetta il ciclo successivo entro 24 ore. La sola email tecnica viene inviata all'indirizzo restituito da Gmail users/me/profile. Verifica in Ricevuti, Tutti i messaggi e Posta inviata. Un ID di Gmail conferma l'accettazione, non l'arrivo in inbox. L'operazione consuma un tentativo. In caso di errore controlla Automazioni.

## Scegli una fonte per gli invii

### Modulo del sito o CRM con webhook in uscita

È sufficiente un connettore lato server che supporti POST JSON con intestazioni personalizzate. Serve una configurazione iniziale del servizio che raccoglie i contatti. L'integrazione non legge autonomamente la cronologia del CRM.

- Dopo l'aggiornamento esegui il file crm.sql in Supabase → SQL Editor nel progetto CAM. Il risultato contiene un token privato da salvare solo sul server del modulo o nel gestore dei segreti del CRM. Una nuova esecuzione ruota la credenziale. Non mostrare il risultato in screenshot. La funzione può soltanto accodare eventi e non restituisce lead. Non inserire mai il token nell'HTML del sito, nel browser, nel repository o in chat.
- Metodo POST verso https://ID-PROGETTO.supabase.co/rest/v1/rpc/cam_event . Header Content-Type application/json, apikey con la chiave sb_publishable_ del progetto, x-cam-token con il valore privato generato. Nessuna chiave amministrativa nel CRM.
- Collega marketing_email al valore booleano effettivo della casella dedicata al marketing email del mittente, non preselezionata. Attiva l'evento positivo soltanto su indirizzi confermati con prova archiviata. Una richiesta di preventivo o il consenso generico al trattamento non bastano. Il mittente deve essere quello coperto dal consenso. Esempio del corpo con dati inventati da sostituire tramite i campi dinamici del CRM.

    {"event":{"status":"consent","email":"info@example.org","company":"Studio Esempio","sector":"Design","marketing_email":true,"date":"2026-01-15","source":"Modulo campagne v2","proof":"ID della conferma e versione del testo"}}

- Collega anche ogni revoca, inclusi i cambi di indirizzo per la vecchia casella.

    {"event":{"status":"stop","email":"info@example.org","source":"CRM","proof":"ID della revoca"}}

- Controlla risposte HTTP 2xx, abilita i tentativi successivi in caso di errore temporaneo, correggi gli errori 4xx. La coda contiene al massimo 1.000 eventi tra due esecuzioni. Il worker applica i blocchi prima dei consensi e prima degli invii. Se una revoca arriva durante l'elaborazione il controllo di versione ferma la scrittura successiva. Una mail già affidata a Gmail non è richiamabile. Fai una prova di consenso e revoca con una tua seconda casella, in pausa, prima di abilitare l'invio.

### Elenco storico

In Dashboard → Importa consensi seleziona un CSV UTF-8. Colonne Azienda, Settore, Email, Stato, Data, Fonte, Prova. Stato = Consenso, Opposizione o Disiscrizione. Data = GG/MM/AAAA o AAAA-MM-GG. Prova identifica il documento o la registrazione originale. Le revoche hanno precedenza. Le righe duplicate o prive dei requisiti sono escluse. Verifica i conteggi e conferma solo se l'elenco è valido per questo mittente. L'importazione mette in pausa gli invii e annulla l'approvazione. Il normale Importa CSV continua a ignorare i consensi.

### Google Moduli opzionale

Usa un modulo nuovo con raccolta email Verificate, una risposta per persona, campi di testo Azienda e Settore. In Configura → Google Moduli inserisci ID dall'indirizzo /forms/d/ID/edit, nome del titolare e URL informativa. Copia esattamente il titolo generato nella domanda di tipo caselle di controllo con la sola opzione Acconsento, facoltativa. Non cambiare il testo di moduli che hanno già raccolto risposte. Il worker legge fino a 2.500 risposte per ciclo, sospende gli invii se la sincronizzazione fallisce e blocca le risposte cancellate. Usa lo stesso account OAuth abilitato alla lettura. Se usi il webhook puoi lasciare vuota questa sezione.

## Uso quotidiano

1. Dopo la prova Gmail seleziona Approvo ogni giorno, limite 10. Verifica le vecchie sequenze nella sezione Sequenze email prima di attivare SEND=true su GitHub. Le sequenze già autorizzate separatamente possono partire senza conferma giornaliera. La pausa globale blocca anche queste. Per un arresto operativo porta SEND a false e cancella eventuali esecuzioni in corso. Il pulsante di prova tecnica resta separato.
2. Dopo un ciclo, verso mezzogiorno apri la Dashboard. Controlla la coda e i motivi di esclusione. Puoi escludere singole bozze. Approva N email autorizza quei testi e quei destinatari fino alla mezzanotte italiana. Il worker li processa alla prima esecuzione utile, senza richiedere che il PC resti acceso. Nuovi contatti e modifiche ai testi non entrano nella stessa approvazione. Annulla coda rimuove i primi contatti ancora da spedire. Nessun recupero automatico di quelli non approvati.
3. In alternativa seleziona Automatico. Ogni giorno dalle 12 incluse alle 19 escluse, ora di Roma, CAM elabora gli indirizzi idonei anche senza accesso. Non occorre premere pulsanti. Con il cron originale il primo ciclo utile è alle 12:23 UTC, circa 13:23 in inverno o 14:23 in estate. I ritardi di GitHub, le quote e l'inattività del repository possono interrompere il servizio. Il cron aggiornato offre più tentativi. I runner standard sono gratuiti nel repository pubblico, ma le pianificazioni possono essere disabilitate dopo 60 giorni di inattività del repository. Controlla l'ultima esecuzione.
4. Il tetto di 10 o 15 tentativi vale sia per giorno italiano sia su 24 ore mobili, condiviso con i test, i solleciti e gli errori. CAM prepara le proposte con due modelli personalizzati per nome, settore e obiettivo, senza consumo Gemini. Verifica sintassi, stato, storico autorizzazioni, duplicati e record DNS MX. L'MX non prova l'esistenza della singola casella. In caso di esito incerto CAM evita di ripetere l'invio. I nuovi primi contatti non avviano solleciti automatici. Risposte mostra lo snippet per la gestione manuale in Gmail. Controlla anche Gmail per alias, rimbalzi e opposizioni successive.
5. La ricerca locale usa Wikidata, banca dati collaborativa con copertura parziale. Ragusa è il comune siciliano Q13674. Categoria iniziale hotel, modificabile. Per altre località e categorie controlla i codici restituiti oppure specifica un identificatore Q. Massimo 40 risultati per pagina giornaliera, 500 lead Wikidata, 5 siti per ciclo per ricercare caselle aziendali esplicitamente pubblicate nel dominio, senza generare indirizzi ipotetici. Alcuni siti non sono leggibili. La ricerca richieste filtra i titoli del feed pubblico Freelancer e degli eventuali FEEDS. Verifica ogni opportunità sulla piattaforma, rispettane le condizioni e contatta tramite i canali consentiti. Queste due fonti non danno consenso. La disponibilità giornaliera di contatti autorizzati dipende dal tuo modulo e dalle tue campagne.
6. Il piano gratuito non garantisce recapito, continuità o volumi. Mantieni i progetti senza fatturazione, verifica le quote reali e proteggi le credenziali. Il database del MVP resta un documento JSONB con salvataggi ottimistici. Evita elenchi massivi e verifica consumo Supabase e log Automazioni.
