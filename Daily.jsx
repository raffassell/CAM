import {preferences} from "./maps.js";
import { registry, template } from "./registry.js";
import React, { useState } from "react";
import { Send, Settings2, ChevronDown, CheckCircle2 } from "lucide-react";
import {
  config, existingBatch,
  plan,
  rome,
  batch,
  snapshot,
  permissionText,
  proposal,
} from "./daily.js";
export default function Daily({ data, save, db, busy, go }) {
  const [group,changeGroup]=useState(null);
  const review=group && existingBatch(data.leads);
  const selection=group && existingBatch(data.leads,group.skip,group.confirmed);
  const [file, preview] = useState(null);
  const c = config(data),
    p = plan(data),
    today = rome(Date.now());
  const [edit, set] = useState(null),
    [open, show] = useState(false),
    [skip, exclude] = useState([]);
  const chosen = p.ready.filter((l) => !skip.includes(l.id));
  const sent = data.leads.filter(
    (l) => l.sent && rome(l.sent) === today,
  ).length;
  const queued = batch(data);
  const signed = c.mode === "review" && data.approval?.date === today;
  const on =
    c.mode !== "pause" &&
    data.mailReady &&
    db &&
    Date.now() - data.run < 86400000;
  const control = (key, label, type = "text") => (
    <label
      className={type === "checkbox" ? "flex gap-2 items-center" : "grid gap-1"}
    >
      {type !== "checkbox" && label}
      <input
        type={type}
        maxLength={180}
        value={edit[key]}
        checked={type === "checkbox" ? edit[key] : undefined}
        onChange={(e) =>
          set({
            ...edit,
            [key]: type === "checkbox" ? e.target.checked : e.target.value,
          })
        }
      />
      {type === "checkbox" && label}
    </label>
  );
  return (
    <section className="card mb-5 daily">
      <div className="row">
        <span className="initial" style={{ "--c": "#48e1b4" }}>
          <Send />
        </span>
        <h2>{c.maps ? c.mode==="scheduled" ? "Google Maps · Invii programmati" : c.mode==="review" ? "Google Maps · Bozze e approvazione" : "Solo raccolta · Google Maps" : "Primi contatti di oggi"}</h2>
        {!c.maps && c.mode === "pause" && db && (
          <button
            className="btn"
            disabled={busy}
            onClick={() =>
              save(
                {
                  testRequested:
                    data.testRequested > Date.now() - 86400000
                      ? null
                      : Date.now(),
                },
                "Preferenza salvata. Prova riservata al mittente alla prossima esecuzione con Gmail.",
              )
            }
          >
            {data.testRequested > Date.now() - 86400000
              ? "Annulla test"
              : "Invia test a me"}
          </button>
        )}
        {(!c.maps || c.mode!=="pause") && <button className="accent" onClick={() => preview({})}>
          Importa consensi
        </button>}
        {c.mode==="scheduled" && <button className="btn" onClick={()=>changeGroup({confirmed:false,skip:[],original:data})}>Gestisci lotto esistente</button>}
        <button className="btn" onClick={() => set({maps:false,...c})}>
          <Settings2 />
          Configura
        </button>
      </div>
      {c.maps ? <div className="mt-4">
        <button className="accent" onClick={()=>go(11)}>Scegli settori e cerca attività</button><p>Italia · 40 città · {preferences(data).active.length} settori · fino a 15 schede al giorno</p>
        <p className="mt-2">{data.maps?.query && [data.maps.date,data.maps.query.city,data.maps.query.sector,""].join(" · ")}
        {data.maps?.message || "In attesa della prima esecuzione"}</p>
        <p>In rubrica da Google Maps · {data.leads.filter(l=>l.source==="Google Maps · Apify").length}</p>
        {c.mode!=="pause" ? <details className="my-4">
          <summary className="accent cursor-pointer">Analisi e bozze recenti · {data.leads.filter(l=>l.brief).length} preparate</summary>
          <p>Le bozze sono interne. Solo la coda con consenso permette di approvare gli invii.</p>
          {data.leads.filter(l=>l.brief).slice(0,30).map(l=><details key={l.id} className="my-3">
            <summary className="cursor-pointer">{l.name} · Modello Aura</summary>
            <p>{l.brief.status} · {l.brief.action}</p>
            {l.brief.line && <p>Nota interna Gemini · {l.brief.line}</p>}
            <p className="whitespace-pre-wrap my-2">{proposal(l).subject+"\n\n"+proposal(l).body}</p>
          </details>)}
        </details> : <p>Annunci e invii sospesi. Le email pubbliche non autorizzano contatti commerciali.</p>}
      </div> : null}
      {(!c.maps || c.mode!=="pause") && <>
      <div className="grid gap-3 grid-cols-2 md:grid-cols-4 my-4">
        {[
          ["Primi invii oggi", sent + " / " + c.limit],
          ["Con consenso e idonei", p.total],
          ["Follow-up oggi", data.leads.reduce((n,l)=>n+[l.followOne,l.followTwo,l.followed].filter(t=>t && rome(t)===today).length,0)],
          [
            "Risposte di oggi",
            data.leads.filter((l) => l.replyAt && rome(l.replyAt) === today)
              .length,
          ],
        ].map(([a, b], i) => (
          <button
            key={a}
            className="block text-left"
            onClick={() => (i === 1 ? show(!open) : go([5, 1, 5, 6][i]))}
          >
            <p>{a}</p>
            <b className="text-xl">{b}</b>
          </button>
        ))}
      </div>
      <div className="row">
        <p className="mr-auto">
          {c.mode === "pause"
            ? "Invii in pausa"
            : c.mode === "scheduled"
              ? "Lun–ven · totali progressivi · 09:15 fino a 3, 10:30 fino a 5, 11:45 fino a 7, 15:30 fino a 10 · follow-up separati dopo 4, 10 e 17 giorni · recupero prima delle 18:00 italiane"
            : c.mode === "auto"
              ? "Automatico · 12–19 ora italiana"
              : signed
                ? queued.length + " in coda · approvazione di oggi registrata"
                : "Approvazione giornaliera"}
          {!db
            ? " · Demo, nessun invio"
            : !data.mailReady
              ? " · Invio Gmail non pronto"
              : ""}
        </p>
        <button onClick={() => show(!open)}>
          Coda e motivi di esclusione <ChevronDown />
        </button>
        {c.mode === "review" &&
          (signed ? (
            <button
              className="btn"
              disabled={busy || !queued.length}
              onClick={() =>
                save({ approval: null }, "Coda giornaliera annullata")
              }
            >
              Annulla coda
            </button>
          ) : (
            <button
              className="primary"
              disabled={!on || !chosen.length || busy}
              onClick={() =>
                save(
                  {
                    approval: {
                      date: rome(Date.now()),
                      items: chosen.map(snapshot),
                    },
                  },
                  "Approvazione salvata per la prossima esecuzione di oggi",
                )
              }
            >
              <CheckCircle2 />
              Approva {chosen.length} email
            </button>
          ))}
      </div>
      {open && (
        <div className="mt-4">
          <p>
            Massimo {c.limit} tentativi in 24 ore. I follow-up hanno un limite separato di 20.
            Rimangono {p.room}. Gli invii partono alla prossima esecuzione
            utile. Ogni risposta passa a te.
          </p>
          {Object.entries(p.counts).map(([label, n]) => (
            <p key={label}>
              {label} · {n}
            </p>
          ))}
          {!p.total && (
            <p className="my-3">
              Nessun contatto idoneo. Collega un modulo con consenso oppure
              registra una prova in Consenso. I risultati pubblici restano
              separati dagli invii.
            </p>
          )}
          {(signed ? queued : p.ready).map((l) => (
            <div key={l.id} className="line">
              <details>
                <summary className="cursor-pointer">
                  {l.name} · {l.email}
                </summary>
                <p className="whitespace-pre-line my-3">
                  {proposal(l).subject + "\n\n" + proposal(l).body}
                </p>
              </details>
              {!signed && c.mode === "review" && (
                <label>
                  <input
                    type="checkbox"
                    checked={!skip.includes(l.id)}
                    onChange={(e) =>
                      exclude(
                        e.target.checked
                          ? skip.filter((id) => id !== l.id)
                          : [...skip, l.id],
                      )
                    }
                  />{" "}
                  Includi oggi
                </label>
              )}
            </div>
          ))}
          <p className="mt-3">
            Attività locali da{" "}
            <a
              className="accent"
              href="https://www.wikidata.org/"
              target="_blank"
              rel="noreferrer"
            >
              Wikidata
            </a>{" "}
            ·{" "}
            {data.discovery
              ? data.discovery.added +
                " nuove attività il " +
                data.discovery.date +
                " (" +
                data.discovery.key +
                ")"
              : "nessuna ricerca completata"}{" "}
            · Controlla Automazioni per gli errori.
          </p>
        </div>
      )}
      </>}
      {group && <div className="overlay"><form className="card editor" onSubmit={async e=>{
        e.preventDefault();
        if(!group.confirmed||group.original!==data||!selection.ids.length||busy)return;
        if(await save({leads:selection.leads},"Lotto aggiornato"))changeGroup(null);
      }}>
        <h2>Contatti già in CAM · tutte le fonti</h2>
        <p>{selection.ids.length} selezionati su {data.leads.length} contatti. Deseleziona gli indirizzi da escludere.</p>
        {review.ids.length>0 && <div style={{maxHeight:"30vh",overflowY:"auto"}}>
          {data.leads.filter(l=>review.ids.includes(l.id)).map(l=><label key={l.id} className="flex gap-2"><input type="checkbox" checked={!group.skip.includes(l.id)} onChange={e=>changeGroup({...group,confirmed:false,skip:e.target.checked?group.skip.filter(id=>id!==l.id):[...group.skip,l.id]})}/>{l.name} · {l.email}</label>)}
        </div>}
        <label><input type="checkbox" required checked={group.confirmed} onChange={e=>changeGroup({...group,confirmed:e.target.checked})}/> Confermo che gli indirizzi selezionati possono ricevere le proposte commerciali di Aura Consulting.</label>
        <p>Con Gmail attivo gli idonei entreranno nella prossima fascia programmata.</p>
        <div className="row"><button type="button" onClick={()=>changeGroup(null)}>Annulla</button>
        <button className="primary" disabled={busy||!group.confirmed||!selection.ids.length||group.original!==data}>Registra {selection.ids.length} indirizzi</button></div>
      </form></div>}
      {file && (
        <div className="overlay">
          <form
            className="card editor"
            onSubmit={async (e) => {
              e.preventDefault();
              if (file.original !== data) {
                preview({
                  error: "La lista è cambiata. Seleziona di nuovo il file.",
                });
                return;
              }
              if (
                await save(
                  {
                    leads: file.result.leads,
                    daily: { ...c, mode: "pause" },
                    approval: null,
                  },
                  "Registro importato. Invii in pausa.",
                )
              )
                preview(null);
            }}
          >
            <h2>Registro dei consensi email</h2>
            <p className="my-3">
              Esporta il tuo elenco in CSV UTF-8. Non caricare mai dati privati
              su GitHub. Colonne del file
            </p>
            <code className="break-all accent">{template}</code>
            <p className="my-3">
              Stato = Consenso, Opposizione o Disiscrizione. Data = GG/MM/AAAA.
              Prova = riferimento verificabile. Le opposizioni prevalgono.
              Importando, sospendi gli invii e annulli le approvazioni.
            </p>
            <input
              type="file"
              key={file.error || "upload"}
              accept=".csv"
              onChange={async (e) => {
                const f = e.target.files[0];
                if (!f) return;
                try {
                  preview({
                    original: data,
                    result: registry(await f.text(), data.leads),
                  });
                } catch (err) {
                  preview({ error: err.message });
                }
              }}
            />
            {file.error && <p role="alert">{file.error}</p>}
            {file.result && (
              <>
                <p className="mt-4">
                  {file.result.added} consensi · {file.result.stopped} blocchi ·{" "}
                  {file.result.skipped} righe ignorate
                </p>
                <label>
                  <input required type="checkbox" /> Confermo di avere prove
                  valide per proposte commerciali via email da questo mittente e
                  di aver incluso le revoche.
                </label>
              </>
            )}
            <div className="row mt-4">
              <button type="button" onClick={() => preview(null)}>
                Annulla
              </button>
              <button
                disabled={busy || !(file.result?.added || file.result?.stopped)}
                className="primary ml-auto"
              >
                Importa registro
              </button>
            </div>
          </form>
        </div>
      )}
      {edit && (
        <div className="overlay">
          <form
            className="card editor"
            onSubmit={async (e) => {
              e.preventDefault();
              if (
                await save(
                  {
                    daily: edit.maps ? {...edit,limit:edit.mode==="scheduled"?10:edit.limit,mode:["review","scheduled"].includes(edit.mode)?edit.mode:"pause",local:false,rss:false} : edit,
                    testRequested: null,
                    approval: null,
                    mailReady: false,
                    formReady: false,
                  },
                  "Impostazioni salvate. Verifica alla prossima esecuzione.",
                )
              )
                set(null);
            }}
          >
            <h2>Acquisizione giornaliera</h2>
            <label className="grid gap-1">Automazione
              <select value={edit.maps ? ["scheduled","review"].includes(edit.mode)?edit.mode:"collect":"other"}
                onChange={e=>set({...edit,maps:e.target.value!=="other",mode:["review","scheduled"].includes(e.target.value)?e.target.value:"pause"})}>
                <option value="collect">Solo raccolta · Google Maps</option>
                <option value="review">Google Maps + bozze e approvazione</option>
                <option value="scheduled">Google Maps + invii automatici lun–ven</option>
                <option value="other">Altre fonti e sequenze</option>
              </select>
            </label>
            {edit.maps ? <p>Una ricerca al giorno con credito Apify Free. Annunci sospesi. {edit.mode==="scheduled"?"Senza approvazione, per tutti i contatti idonei del CRM con consenso. Ora italiana 09:15 (3), 10:30 (2), 11:45 (2), 15:30 (3). Massimo 10 in 24 ore. Recupero automatico alla prima esecuzione utile prima delle 18:00.":edit.mode==="review"?"Analisi della homepage e bozze con Gemini o modello Aura. Gmail richiede consenso documentato e approvazione giornaliera.":"Invii e AI sospesi."}</p> : <>
            <label>
              Primo contatto
              <select
                value={edit.mode}
                onChange={(e) => set({ ...edit, mode: e.target.value })}
              >
                <option value="pause">Pausa invii</option>
                <option value="review">Approvo ogni giorno</option>
                <option value="auto">
                  Automatico ogni giorno dalle 12 alle 19
                </option>
              </select>
            </label>
            <label>
              Limite dei primi tentativi Gmail in 24 ore
              <select
                value={edit.limit}
                onChange={(e) => set({ ...edit, limit: +e.target.value })}
              >
                <option>10</option>
                <option>15</option>
              </select>
            </label>
            <p>
              Salvando annulli la coda approvata. La modalità automatica usa
              tutti i lead idonei con consenso, anche quelli già presenti. Le
              sequenze con follow-up separati (giorni 4, 10 e 17 in modalità programmata)
              ripartono uscendo dalla pausa.
            </p>
            {control("local", "Ricerca giornaliera su Wikidata", "checkbox")}
            {edit.local && (
              <div className="grid sm:grid-cols-2 gap-3">
                {control("city", "Comune (es. Ragusa)")}
                {control("sector", "Categoria singolare (es. ristorante)")}
              </div>
            )}
            {control(
              "rss",
              "Cerca richieste marketing su Freelancer (RSS)",
              "checkbox",
            )}
            <details>
              <summary className="cursor-pointer accent">
                Google Moduli · acquisizione consensi
              </summary>
              <p>
                Serve Gmail OAuth con i permessi di lettura di Google Moduli.
                Usa un modulo dedicato con email verificata, Azienda, Settore e
                la casella facoltativa Acconsento.
              </p>
              {control("form", "ID del modulo dalla pagina di modifica")}
              {control("sender", "Nome del titolare del trattamento")}
              {control("privacy", "Link HTTPS all’informativa", "url")}
              <p>Titolo esatto della domanda di consenso</p>
              <p className="select-all mt-2">{permissionText(edit)}</p>
            </details>
            </>}
            <div className="row mt-6">
              <button type="button" onClick={() => set(null)}>
                Annulla
              </button>
              <button
                className="primary ml-auto"
                disabled={
                  busy ||
                  (!edit.maps && edit.local && (!edit.city.trim() || !edit.sector.trim())) ||
                  (!edit.maps && edit.form &&
                    (!edit.sender.trim() ||
                      !edit.privacy.startsWith("https://") ||
                      !/^[-_a-zA-Z0-9]{10,180}$/.test(edit.form)))
                }
              >
                Salva impostazioni
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
