import React, { useState } from "react";
import { phone, ready, draft } from "./social.js";
const date = (t) => new Date(t).toLocaleString("it-IT");
export default function Social({ data, save, db, busy, page }) {
  const [q, Q] = useState(""),
    [view, V] = useState("Coda");
  const all = data.leads,
    ig = page === 13;
  const seen = new Set();
  const rows = all.filter((l) => {
    if (
      ![l.name, l.sector, l.phone]
        .join(" ")
        .toLowerCase()
        .includes(q.toLowerCase())
    )
      return false;
    if (ig) return !!l.ig;
    if (view === "Storico") return !!l.wa?.status;
    const n = phone(l.phone);
    if (!ready(l, all) || seen.has(n)) return false;
    seen.add(n);
    return true;
  });
  const mark = (l, status) =>
    save(
      {
        leads: all.map((v) =>
          v.id === l.id ||
          (!ig &&
            status === "STOP" &&
            phone(l.phone) &&
            phone(v.phone) === phone(l.phone))
            ? {
                ...v,
                hold: true,
                active: false,
                followStop: true,
                ...(ig
                  ? {
                      ig: {
                        ...v.ig,
                        manual: true,
                        stop: status === "STOP" || v.ig.stop,
                      },
                    }
                  : {
                      stage: Math.max(v.stage, 2),
                      wa: {
                        status,
                        at: Date.now(),
                        history: [
                          { status, at: Date.now() },
                          ...(v.wa?.history || []),
                        ],
                      },
                    }),
              }
            : v,
        ),
      },
      "Stato aggiornato",
    );
  return (
    <div
      className="grid gap-4"
      style={{ gridTemplateColumns: "minmax(0,1fr)" }}
    >
      <section className="card">
        <h2>{ig ? "@auraconsultingofficial" : "WhatsApp · Invio assistito"}</h2>
        <p className="my-3">
          {ig
            ? data.igLast
              ? "Ultimo evento ricevuto il " + date(data.igLast)
              : "Nessun evento ricevuto. Verifica il collegamento Meta con un DM di prova."
            : "Apri la chat solo per chi ha richiesto il contatto su WhatsApp. Controlla il destinatario, invia e registra l’esito. Controlla la cronologia dopo 3 giorni."}
        </p>
        <div className="flex flex-wrap gap-2">
          {!ig &&
            ["Coda", "Storico"].map((v) => (
              <button
                className={view === v ? "primary" : "btn"}
                key={v}
                onClick={() => V(v)}
              >
                {v}
              </button>
            ))}
          <input
            style={{ flex: "1 1 190px", minWidth: 0 }}
            placeholder="Cerca per attività o numero"
            value={q}
            onChange={(e) => Q(e.target.value)}
          />
        </div>
        <p className="mt-3">
          {rows.length} contatti{" "}
          {!ig && view === "Coda" ? "· primi 10 disponibili" : ""}
        </p>
      </section>
      {rows.slice(0, !ig && view === "Coda" ? 10 : undefined).map((l) => (
        <section
          key={l.id}
          className="card"
          style={{ overflowWrap: "anywhere" }}
        >
          <h2>{l.name}</h2>
          {ig ? (
            <>
              <p>
                {l.ig.stop
                  ? "STOP"
                  : l.ig.manual
                    ? "In gestione"
                    : l.ig.status || "Da leggere"}{" "}
                · {l.ig.tag}
              </p>
              {l.ig.history.map((h, i) => (
                <div className="my-3" key={i}>
                  <small>
                    {date(h.at)} · {h.kind}
                  </small>
                  <div>{h.text}</div>
                </div>
              ))}
            </>
          ) : l.wa?.status ? (
            <>
              <p>
                {l.phone} ·{" "}
                {l.wa.status === "Inviato" && Date.now() - l.wa.at >= 259200000
                  ? "Verifica se ha risposto"
                  : ""}
              </p>
              {l.wa.history.map((h) => (
                <p key={h.at}>
                  {date(h.at)} · {h.status}
                </p>
              ))}
            </>
          ) : (
            <>
              <p>
                {l.phone} · {l.sector}
              </p>
              <div className="my-3">{draft(l)}</div>
            </>
          )}
          <div className="flex flex-wrap gap-2 mt-3">
            {!ig && !l.wa?.status && db && (
              <a
                className="primary btn"
                target="_blank"
                rel="noreferrer"
                href={
                  "https://wa.me/" +
                  phone(l.phone) +
                  "?text=" +
                  encodeURIComponent(draft(l))
                }
              >
                Apri WhatsApp
              </a>
            )}
            {!(l.ig?.stop || l.wa?.status === "STOP") && (
              <>
                <button
                  disabled={busy}
                  className="btn"
                  onClick={() =>
                    mark(
                      l,
                      ig ? "Manuale" : l.wa?.status ? "Risposta" : "Inviato",
                    )
                  }
                >
                  {ig
                    ? "Gestisco io"
                    : l.wa?.status
                      ? "Risposta ricevuta"
                      : "Segna inviato"}
                </button>
                <button
                  disabled={busy}
                  className="btn"
                  onClick={() => mark(l, "STOP")}
                >
                  STOP
                </button>
              </>
            )}
          </div>
        </section>
      ))}
    </div>
  );
}
