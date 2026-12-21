# CAM 8 · Attivazione social

Il caricamento su GitHub aggiorna CAM e pubblica il codice del Worker, senza credenziali. Il Worker va distribuito separatamente. Non sostituire aura-leads o cam7-bridge. Non modificare la configurazione Gmail.

## WhatsApp

Apri WhatsApp nella sidebar. La coda mostra fino a 10 schede alla volta. Un numero in rubrica non garantisce che usi WhatsApp. Utilizza il collegamento solo per persone che hanno richiesto WhatsApp. Controlla l’account aperto, soprattutto se sul telefono usi anche un numero personale. Il collegamento trasmette numero e bozza a WhatsApp. Conferma l’invio nell’app e poi premi Segna inviato in CAM. Nello Storico dopo tre giorni appare un promemoria. Registra le risposte o STOP a mano. CAM sospende le email ordinarie per la scheda segnata come contattata. STOP si estende alle schede con lo stesso telefono normalizzato. Le chat e le risposte WhatsApp non vengono lette automaticamente.

## Instagram · configurazione una tantum

1. In developers.facebook.com apri Le mie app e crea o seleziona un’app aziendale. Aggiungi Instagram con configurazione API tramite accesso Instagram (Instagram Login). Collega @auraconsultingofficial, accetta l’invito di test se richiesto e abilita l’accesso ai messaggi negli strumenti collegati di Instagram. Servono instagram_business_basic, instagram_business_manage_messages e instagram_business_manage_comments. Controlla accesso, revisione e modalità richiesti da Meta per gli utenti reali. Per le prove usa solo account di test associati.
2. In Cloudflare apri Workers & Pages → Create → Worker. Crea cam8-instagram, apri Edit code, sostituisci tutto con il contenuto di instagram.js nella radice di raffassell/CAM e premi Deploy. Nessun binding D1. Usa un Worker dedicato e limita chi può modificarlo.
3. In Settings → Variables and Secrets → Production aggiungi i valori seguenti. Salva e distribuisci. Non inserirli nei file GitHub, nella chat, nelle variabili VITE o negli screenshot.

| Tipo | Nome | Valore |
|---|---|---|
| Text | SUPABASE_URL | URL base del progetto CAM senza slash finale o /rest/v1 |
| Secret | SUPABASE_SECRET | Chiave segreta Supabase dedicata al Worker, preferibilmente sb_secret_ da Project Settings → API Keys. Ha privilegi elevati e supera RLS. Mantienila solo sul server |
| Text | IG_ID | ID numerico dell’account professionale restituito da Instagram Login |
| Secret | APP_SECRET | Segreto dell’app usato da Meta per la firma dei webhook Instagram |
| Secret | VERIFY_TOKEN | Stringa casuale di almeno 32 caratteri generata da un gestore password, identica nella verifica Meta |
| Secret | IG_TOKEN | Token di accesso Instagram dell’account professionale, a lunga durata. Pianifica il rinnovo prima della scadenza |
| Text | GRAPH_VERSION | Versione Graph API attiva mostrata nella console Meta, con prefisso v e decimale |
| Text | IG_SEND | false per la prima prova |
| Secret | GEMINI_KEY | Facoltativa, solo progetto con quota gratuita e fatturazione disattivata |
| Text | MODEL | Facoltativo, nome del modello Gemini gratuito disponibile senza prefisso models/ |

4. Da Overview copia il dominio del nuovo Worker. In Meta → Instagram → Webhooks imposta come URL di callback https://DOMINIO-DEL-WORKER/instagram e come token di verifica il valore di VERIFY_TOKEN. Sottoscrivi messages e comments. Verifica anche la sottoscrizione dell’account professionale all’app nella configurazione Instagram. Se la console non la effettua, usa POST https://graph.instagram.com/VERSIONE/IG_ID/subscribed_apps con Authorization Bearer del token e campo subscribed_fields=messages,comments tramite un client API fidato. Non mettere il token nella URL. Se la verifica fallisce controlla dominio, percorso e token. Per errori 403 sui POST verifica il segreto di firma. Non disabilitare la firma.
5. Con IG_SEND impostato a false invia un DM di prova da un account abilitato. In CAM → Instagram verifica la scheda e l’orario. Un test generico della console potrebbe usare un ID diverso e venire ignorato. Se la scheda non compare verifica la sottoscrizione e gli eventi in Cloudflare → Observability → Events. Nessun messaggio parte durante questa prova.
6. Quando vuoi attivare le risposte imposta IG_SEND a true e distribuisci. Invia un nuovo DM INFO dall’account di test. Verifica sia la conversazione Instagram sia lo stato Inviato in CAM. La prova precedente non viene reinviata. Per spegnere riporta IG_SEND a false. Nessuna opzione di pagamento è richiesta dal codice.

## Comportamento

CAM registra DM testuali, risposte testuali alle storie e commenti principali ricevuti per l’ID configurato. Conserva fino a 20 eventi recenti in ingresso per scheda, più l’eventuale risposta. Gestisci la conservazione dei dati nel CRM. Non raccoglie profili estranei. Una richiesta esplicita con INFO, CHECKUP, CRESCITA, CALL o parole equivalenti può ricevere una sola risposta privata con il sito Aura e Cal.com entro 24 ore. Per i commenti viene usato il relativo ID. Nessuna sequenza successiva. Le altre conversazioni restano da leggere. Massimo cinque tentativi complessivi al giorno italiano. Errori o superamento del limite richiedono verifica manuale. Un esito incerto non genera nuovi tentativi automatici. Gestisco io e STOP interrompono le risposte automatiche per quel profilo. Rispondi manualmente nell’app Instagram.

Gemini, se configurato, riceve solo parole chiave predefinite per classificare la richiesta. In sua assenza o in caso di errore CAM usa regole locali. Il testo in uscita è fisso. Un ID Instagram non consente di identificare da solo l’email usata su Cal.com. Se la prenotazione appartiene alla stessa scheda, CAM la rispetta. Se appare su una scheda separata usa Gestisco io sul relativo profilo. Nessun collegamento per semplice somiglianza del nome.

## Google Maps

Cerca attività permette di attivare o disattivare settori e aggiungerne di nuovi. Le ricerche partono al prossimo ciclo di Automazioni CAM e possono richiedere un ciclo aggiuntivo. Il CSV dell’ultima ricerca viene sostituito al completamento della successiva. Le nuove attività restano nel database. Il massimo è 50 schede, anche senza email, nei limiti del credito Apify Free disponibile.

## Facebook e LinkedIn

In Priorità e ricavi ogni lead ha stato separato per LinkedIn e Facebook (Da contattare, Richiesta/Messaggio inviato, Risposto, Non interessato, STOP), con storico e follow-up segnalato dopo 4 giorni senza risposta. I filtri "LinkedIn/Facebook da contattare" e "Follow-up social" fanno da coda. I messaggi sono bozze modificabili per canale (nota di connessione LinkedIn max 300 caratteri): CAM copia il testo e apre il profilo, l'invio resta manuale. STOP sospende il lead come su WhatsApp. L'analisi homepage compila automaticamente i profili Facebook/LinkedIn/Instagram trovati sul sito, solo se vuoti. Nel Database lead puoi eliminare lead singoli o selezionati, con conferma e pulsante Annulla subito dopo.
