import React, { useState } from "react";
import { calendar, days, areas, mail, status } from "./aura.js";
export default function Aura({ data, save, E }) {
  const [filter, set] = useState(""),
    [index, select] = useState(0);
  const rows = data.leads.filter((l) => l.aura);
  const booked = rows.filter(
    (l) => l.booking?.status === "booked" && l.aura.completed,
  ).length;
  const done = rows.filter((l) => l.aura.completed).length;
  const ready =
    data.calSeen &&
    data.mailReady &&
    ["auto", "review", "scheduled"].includes(data.daily?.mode);
  const selected = rows.filter((l) => !filter || status(l, data) === filter);
  const preview = selected.find((l) => l.aura.completed) || {
    aura: { area: "agenda", first: "Giulia" },
  };
  return (
    <div className="space-y-5">
      <section className="card">
        <div className="row">
          <h2 className="mr-auto">Aura Check-Up™ · Diagnosi di 30 minuti</h2>
          <button
            className="primary"
            disabled={!data.auraEnabled && !ready}
            onClick={() => save({ auraEnabled: !data.auraEnabled })}
          >
            {data.auraEnabled ? "Pausa email Aura" : "Attiva email Aura"}
          </button>
        </div>
        <p className="my-3">
          {data.auraEnabled && ready ? "Invii attivi" : "Invii in pausa"} ·{" "}
          {data.calSeen
            ? "Evento Cal.com ricevuto"
            : "In attesa di una prenotazione di prova Cal.com"}{" "}
          · {data.auraInbox?.length || 0} eventi da elaborare
        </p>
        <a className="accent" href={calendar} target="_blank" rel="noreferrer">
          Apri calendario ↗
        </a>
      </section>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ["Contatti", rows.length],
          ["Completati", done],
          ["Call prenotate", booked],
          ["Conversione", done ? Math.round((booked / done) * 100) + "%" : "—"],
        ].map(([label, n]) => (
          <div key={label} className="card">
            <p>{label}</p>
            <strong className="text-3xl">{n}</strong>
          </div>
        ))}
      </div>
      <section className="card">
        <div className="row">
          <h2 className="mr-auto">Percorso verso la call</h2>
          <select value={filter} onChange={(e) => set(e.target.value)}>
            <option value="">Tutti gli stati</option>
            {[...new Set(rows.map((l) => status(l, data)))].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>
        {!selected.length && (
          <p className="mt-4">
            Nessun contatto in questa vista. Le compilazioni appariranno dopo la
            sincronizzazione.
          </p>
        )}
        {selected.map((l) => (
          <div key={l.id} className="row py-4 border-b border-white/10">
            <button className="mr-auto text-left" onClick={() => E(l)}>
              <b>{l.aura.studio || l.name}</b>
              <p>
                {areas[l.aura.area]?.[0] || "Risultato in attesa"}{" "}
                {l.aura.score != null ? " · " + l.aura.score + " punti" : ""}
              </p>
            </button>
            <span className="accent">{status(l, data)}</span>
            <span>{l.aura.sent.length}/7</span>
            <button
              className="btn"
              onClick={() =>
                save({
                  leads: data.leads.map((x) =>
                    x === l
                      ? { ...l, aura: { ...l.aura, stop: !l.aura.stop } }
                      : x,
                  ),
                })
              }
            >
              {l.aura.stop ? "Rimuovi pausa" : "Pausa"}
            </button>
          </div>
        ))}
      </section>
      <section className="card">
        <h2>Anteprima · {preview.name || "Esempio fittizio"}</h2>
        <div className="row my-4">
          {days.map((day, i) => (
            <button
              key={i}
              className={index === i ? "primary" : "btn"}
              onClick={() => select(i)}
            >
              Giorno {day}
            </button>
          ))}
        </div>
        <b>{mail(preview, index).subject}</b>
        <p className="whitespace-pre-line mt-3 break-words">
          {mail(preview, index).body}
        </p>
      </section>
    </div>
  );
}
