# CAM 7 · Aura Check-Up™

## Prima prova senza invio Aura
1. Carica insieme gli altri 9 file dello ZIP e questa guida nella radice di raffassell/CAM su main. Non eliminare file. Attendi Pubblica CAM e aggiorna la pagina con Ctrl+F5.
2. Apri Aura Check-Up™ e passa dal giorno 0 al 14. La scheda con Giulia è un esempio locale. Non usare Run workflow per provare le email, perché la campagna esistente resta operativa.
3. Lascia disattivati gli invii Aura. La sezione è inizialmente vuota. Nessuna compilazione storica viene importata in automatico.

## Collegamenti una tantum
1. In Supabase, SQL Editor del progetto CAM, esegui cam7.sql. Conserva AURA_KEY come segreto. La funzione aggiunge solo eventi alla coda e non modifica le regole RLS del CRM. Una nuova esecuzione conserva la chiave.
2. In Cloudflare Workers crea un Worker separato, ad esempio cam7-bridge. Incolla cam7-cloudflare.js come modulo e pubblica. Lascia intatto aura-leads. In Settings, Variables and Secrets imposta SUPABASE_URL (origine HTTPS senza barra finale o /rest/v1), PUBLIC_KEY (publishable di Supabase), AURA_KEY, FORM_SECRET e CAL_SECRET (due valori casuali diversi di almeno 32 caratteri, generati con un gestore password), CAL_EVENT_ID (ID numerico del tipo evento da 30 minuti di Cal.com). Conserva i segreti solo lato server. Non usare la chiave service_role. Non abilitare piani a pagamento.
3. In Cal.com configura il webhook per il solo evento https://cal.com/aura-consulting-meet/30min. Usa https://NOME-WORKER.workers.dev/cal e il medesimo CAL_SECRET. Scegli prenotazione creata, riprogrammata e annullata. Sono richiesti firma HMAC SHA-256 e payload standard con eventTypeId, createdAt, uid, startTime e prima email dei partecipanti. Verifica che il tuo piano consenta il webhook. Le prenotazioni sono abbinate per email. Un indirizzo diverso richiede controllo manuale.
4. Effettua una prenotazione di prova con un tuo indirizzo. Attendi il ciclo automatico e aggiorna CAM. Verifica Appuntamenti e la voce Evento Cal.com ricevuto. Una prenotazione da sola non equivale a un Check-Up. Annullala dopo la prova. Un annullamento non riattiva le email.

## Integrazione del sito da completare
Il modulo pubblico osservato invia ad aura-leads i recapiti prima della simulazione. Occorre modificare quel backend e la pagina sorgente del calcolatore. Non sostituire aura-leads con cam7-cloudflare.js. Non inserire FORM_SECRET nella pagina pubblica.

Dal server del sito invia un POST JSON a https://NOME-WORKER.workers.dev/checkup con Authorization Bearer FORM_SECRET. Dopo il salvataggio dei recapiti invia type start, id, nome, email, studio e telefono. A fine calcolo invia type complete con lo stesso id e la stessa email verificati dal server rispetto alla registrazione. Esempio fittizio di completamento:

    {"id":"esempio-1","type":"complete","nome":"Giulia","studio":"Studio Demo","email":"demo@example.org","sector":"Odontoiatria","area":"presenze","marketing":false}

Le aree ammesse sono agenda, presenze, piani e margini. Mappa la diagnosi reale, senza inventare punteggi. score è facoltativo. Solo se documentato dal server aggiungi marketing true e proof con riferimento e data. Non accettare questi campi direttamente dal browser. Per una revoca invia type start con id, email e stop true. Non inviare dati di pazienti. HTTP 204 indica accodamento. In caso di 503 ritenta dal server. Le ripetizioni non azzerano la sequenza. CAM usa il primo completamento per indirizzo.

## Messa in funzione
Prova prima con una tua compilazione completa e invii spenti, poi prenota con la stessa email. Dopo il ciclo successivo verifica Call prenotata, Appuntamenti e assenza di doppioni. Solo dopo il collaudo attiva le email Aura. Il pulsante riguarda tutti gli idonei già presenti. Un evento Cal ricevuto non garantisce il funzionamento futuro del webhook.

Il worker usa gli stessi cicli GitHub Actions di CAM. Il primo messaggio parte al primo ciclo utile, poi dopo almeno 1, 3, 5, 7, 10 e 14 giorni dal completamento elaborato con almeno 24 ore tra due email. Possibili ritardi. Massimo 20 tentativi Aura nelle ultime 24 ore, separati dai primi contatti e dai follow-up. Gmail mantiene le proprie quote complessive. La pausa generale prevale. Nessuna chiamata Gemini aggiuntiva.

Una risposta rilevata, una prenotazione o un invio incerto fermano la sequenza. Gli eventi sono elaborati al ciclo successivo. Eventi tardivi e invii già in corso richiedono controllo. La pipeline usa la colonna In trattativa con etichetta Call prenotata. Non sono inclusi promemoria e recupero assenti.
