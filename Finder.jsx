import React, { useState } from "react";
import Papa from "papaparse";
import { preferences } from "./maps.js";
function download(last) {
  const csv = Papa.unparse(
    last.list.map((l) => ({
      Attività: l.name,
      Settore: l.sector,
      Città: l.city,
      Indirizzo: l.street,
      Telefono: l.phone,
      Email: l.email,
      Sito: l.site,
      Stato: l.existing ? "Già presente" : "Nuovo",
    })),
    { delimiter: ";", escapeFormulae: /^\s*[=+@-]|^[\t\r\n]/ },
  );
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(["\ufeff", csv], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "CAM-" + last.query.city + "-" + last.query.sector + ".csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function Finder({ data, save, db, busy }) {
  const { active, off } = preferences(data),
    [term, T] = useState(""),
    [city, C] = useState(""),
    [choice, S] = useState("");
  const sector = active.includes(choice) ? choice : active[0],
    job = data.search,
    last = data.lastSearch;
  const toggle = (x) =>
    save(
      {
        mapPrefs: {
          active: active.includes(x)
            ? active.filter((v) => v !== x)
            : [...active, x],
          off: active.includes(x) ? [...off, x] : off.filter((v) => v !== x),
        },
      },
      "Settori aggiornati",
    );
  const x = term.trim().replace(/\s+/g, " ").toLowerCase();
  return (
    <div
      className="grid gap-5"
      style={{ gridTemplateColumns: "minmax(0,1fr)" }}
    >
      <section className="card">
        <h2>Settori commerciali · {active.length} attivi</h2>
        <p className="my-3">
          Le scelte si salvano subito per la rotazione quotidiana e le ricerche
          manuali. Le schede che riportano un termine escluso nel nome o nelle
          categorie vengono scartate.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[...active, ...off]
            .sort((a, b) => a.localeCompare(b, "it"))
            .map((v) => (
              <label
                key={v}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  color: active.includes(v) ? "var(--green)" : "var(--muted)",
                  overflowWrap: "anywhere",
                }}
              >
                <input
                  type="checkbox"
                  style={{ width: 18, height: 18, accentColor: "var(--green)" }}
                  checked={active.includes(v)}
                  disabled={busy}
                  onChange={() => toggle(v)}
                />
                {v}
              </label>
            ))}
        </div>
        <form
          className="flex flex-wrap gap-3 mt-5"
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              x &&
              !active.includes(x) &&
              !off.includes(x) &&
              (await toggle(x))
            )
              T("");
          }}
        >
          <input
            style={{ flex: "1 1 190px", minWidth: 0 }}
            aria-label="Nuovo settore"
            placeholder="Es. clinica veterinaria"
            maxLength={70}
            value={term}
            onChange={(e) => T(e.target.value)}
          />
          <button
            className="btn"
            disabled={busy || !x || [...active, ...off].includes(x)}
          >
            Aggiungi settore
          </button>
        </form>
        {!active.length && (
          <p role="status">Raccolta sospesa. Seleziona almeno un settore.</p>
        )}
      </section>
      <section className="card">
        <h2>Google Maps · Italia</h2>
        <p className="my-3">
          Fino a 50 schede al prossimo ciclo di Automazioni CAM. Limite di 0,50
          USD sul credito gratuito Apify condiviso con la raccolta quotidiana.
        </p>
        <form
          className="grid gap-3 sm:grid-cols-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (db && sector && city.trim())
              save(
                {
                  search: {
                    queued: true,
                    query: { city: city.trim(), sector },
                    message: "In coda",
                  },
                },
                "Ricerca in coda",
              );
          }}
        >
          <label>
            Attività
            <select value={sector || ""} onChange={(e) => S(e.target.value)}>
              {active.map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Città
            <input
              placeholder="Ragusa"
              value={city}
              maxLength={90}
              onChange={(e) => C(e.target.value)}
            />
          </label>
          <button
            className="primary"
            disabled={
              !db ||
              busy ||
              !city.trim() ||
              !sector ||
              !!job?.queued ||
              !!job?.pending
            }
          >
            Avvia ricerca
          </button>
        </form>
        {!db && <p>Ricerca disattivata in demo.</p>}
        {job && (
          <p role="status" className="mt-4">
            {job.query.sector} · {job.query.city} · {job.message}
          </p>
        )}
      </section>
      {last && (
        <section className="card">
          <h2>
            Ultima ricerca completata · {last.query.sector} · {last.query.city}
          </h2>
          <p className="my-3">
            {last.list.length} risultati · {last.added} nuovi ·{" "}
            {last.list.length - last.added} già presenti
          </p>
          <button
            className="btn"
            disabled={!last.list.length}
            onClick={() => download(last)}
          >
            Scarica CSV
          </button>
          {last.list.map((l, i) => (
            <div
              className="py-3"
              style={{
                borderBottom: "1px solid var(--line)",
                overflowWrap: "anywhere",
              }}
              key={i}
            >
              <b>{l.name}</b> · {l.existing ? "Già presente" : "Importato"}
              <p>{[l.city, l.email, l.phone].filter(Boolean).join(" · ")}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
