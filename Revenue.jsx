import React, { useState as state, useEffect } from "react";
import { createPortal } from "react-dom";
import { score, points, day, stages } from "./core.js";
import { rome } from "./daily.js";
import { ready, draft, phone } from "./social.js";
import { calendar } from "./aura.js";
import { stats, link, ideas } from "./revenue.js";
import "./rev.css";
const stopped = (l) =>
  ["Opposizione", "Disiscrizione"].includes(l.permission) ||
  l.wa?.status === "STOP" ||
  l.ig?.stop;
const due = (l) =>
  l.wa?.status === "Inviato" &&
  l.waDone91 !== l.wa.at &&
  Date.now() - l.wa.at >= 3 * day &&
  !stopped(l) &&
  !l.meeting &&
  !l.reply &&
  l.stage === 2;
export function Brief({ data, go }) {
  const [now, N] = state(Date.now());
  useEffect(() => {
    const id = setInterval(() => N(Date.now()), 60000);
    return () => clearInterval(id);
  }, []);
  const all = data.leads,
    t = rome(now),
    s = stats(all, t, t);
  const nums = new Set(
    all.filter((l) => ready(l, all)).map((l) => phone(l.phone)),
  );
  return (
    <section className="card rev">
      <div className="bar">
        <h2>
          Briefing ·{" "}
          {new Date(now).toLocaleDateString("it-IT", {
            timeZone: "Europe/Rome",
          })}
        </h2>
        <button className="primary" onClick={() => go(17)}>
          Apri priorità →
        </button>
      </div>
      <p>
        {s["Nuovi lead"]} nuovi lead · {s["Prime email"]} prime email ·{" "}
        {s["Follow-up"]} follow-up · {s["Call in agenda"]} call oggi
      </p>
      <div className="bar">
        {[
          [
            6,
            all.filter((l) => l.reply && !l.done91 && !stopped(l)).length +
              " risposte da gestire",
          ],
          [12, nums.size + " bozze WhatsApp"],
          [17, all.filter(due).length + " promemoria WhatsApp"],
          [
            17,
            all.filter(
              (l) => score(l) >= 60 && l.stage < 2 && !l.hold && !stopped(l),
            ).length + " priorità alte",
          ],
        ].map(([i, v]) => (
          <button key={v} className="btn" onClick={() => go(i)}>
            {v}
          </button>
        ))}
      </div>
    </section>
  );
}
function Audit({ l }) {
  const f = l.scan?.flags;
  return (
    <div className="audit91">
      <small>▲ AURA REVENUE PARTNERS　 /　 CHECK-UP</small>
      <h1>{l.name}</h1>
      <p>{[l.sector, l.city, rome(Date.now())].filter(Boolean).join(" · ")}</p>
      <h2>Dal primo contatto alla vendita</h2>
      <p>
        Per {l.name} partirei da una domanda. Quante richieste diventano{" "}
        {/dent|odont/i.test(l.sector)
          ? "prime visite"
          : "appuntamenti confermati"}{" "}
        e quale margine rimane dopo i costi di acquisizione?
      </p>
      {f ? (
        <>
          <h2>Homepage · {rome(l.scan.at)}</h2>
          <p>
            {l.scan.site} · PageSpeed mobile{" "}
            {l.scan.speed == null ? "da verificare" : l.scan.speed + "/100"}
          </p>
          {[true, false].map((v) => (
            <p key={String(v)}>
              {v ? "Rilevati" : "Da verificare"} ·{" "}
              {Object.keys(f)
                .filter((k) => f[k] === v)
                .join(", ") || "—"}
            </p>
          ))}
          <p>
            I segnali provengono dal codice della homepage. Alcuni strumenti
            possono attivarsi solo dopo un’interazione.
          </p>
        </>
      ) : (
        <p>
          Homepage non analizzata. Le proposte sono ipotesi da validare insieme.
        </p>
      )}
      <h2>Tre interventi da testare</h2>
      {ideas(l).map((v, i) => (
        <p key={v}>
          <b>0{i + 1}　</b>
          {v}
        </p>
      ))}
      <h2>Strategia di acquisizione</h2>
      <p>
        Partiamo da una singola offerta, confrontiamo le richieste da Meta Ads
        con quelle da ricerca Google e seguiamo ogni contatto fino alla vendita.
        Spostiamo il budget solo dopo aver confrontato i margini.
      </p>
      <a href={calendar}>Prenota una call gratuita di 30 minuti →</a>
      <p>Claudia Paci · Aura Revenue Partners</p>
    </div>
  );
}
function Detail({ l, update, busy }) {
  const [net, S] = state("linkedin"),
    [error, X] = state("");
  const url = link(net, l[net]),
    history = l.touch91 || [];
  const msg = draft(l);
  return (
    <div className="card rev" key={l.id}>
      <h2>
        {l.name} · {score(l)}/100
      </h2>
      <p>
        {Object.entries(points(l))
          .map(([k, v]) => k + " +" + v)
          .join(" · ")}
      </p>
      <div className="bar">
        <button
          className="btn"
          disabled={busy || !l.site || l.scanRequest}
          onClick={() => update({ scanRequest: true })}
        >
          {l.scanRequest
            ? "Analisi in coda"
            : l.site
              ? "Analizza homepage"
              : "Sito mancante"}
        </button>
        {l.scan?.error && <p>Homepage non leggibile</p>}
        <button className="primary" onClick={() => window.print()}>
          Stampa / Salva PDF
        </button>
        {l.reply && (
          <button
            className="btn"
            disabled={busy}
            onClick={() => update({ done91: !l.done91 })}
          >
            {l.done91 ? "Riapri risposta" : "Segna risposta gestita"}
          </button>
        )}
      </div>
      {l.reply && (
        <p>
          {l.classification} · {l.reply}
        </p>
      )}
      {due(l) && (
        <div className="bar">
          <a
            target="_blank"
            rel="noreferrer"
            href={
              "https://wa.me/" +
              phone(l.phone) +
              "?text=" +
              encodeURIComponent(
                "Buongiorno, sono Claudia di Aura Revenue Partners. Vi sarebbe utile ricevere le tre idee per " +
                  l.name +
                  "?",
              )
            }
          >
            Apri promemoria WhatsApp ↗
          </a>
          <button
            className="btn"
            disabled={busy}
            onClick={() => update({ waDone91: l.wa.at })}
          >
            Chiudi promemoria
          </button>
        </div>
      )}
      {l.reply && !stopped(l) && (
        <button
          className="btn"
          disabled={busy}
          onClick={() =>
            update({
              classification: "Interesse",
              scanRequest: !!l.site && !l.scan,
            })
          }
        >
          Segna interesse e prepara check-up
        </button>
      )}
      <details open={/^interesse/i.test(l.classification || "")}>
        <summary>Anteprima mini-audit</summary>
        <Audit l={l} />
      </details>
      {createPortal(
        <div className="print91">
          <Audit l={l} />
        </div>,
        document.body,
      )}
      <form
        key={l.id + l.stage}
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.target);
          const stage = +f.get("stage");
          update({
            stage,
            amount: +f.get("amount"),
            valueAt: Date.now(),
            wonAt: stage === 4 ? l.wonAt || Date.now() : null,
            active: stage >= 4 ? false : l.active,
          });
        }}
      >
        <h2>Valore commerciale</h2>
        <div className="bar">
          <select name="stage" defaultValue={l.stage}>
            {stages.map((s, i) => (
              <option key={s} value={i}>
                {s}
              </option>
            ))}
          </select>
          <label>
            Euro{" "}
            <input
              type="number"
              name="amount"
              min="0"
              step="0.01"
              required
              defaultValue={l.amount || 0}
            />
          </label>
          <button className="btn" disabled={busy}>
            Registra
          </button>
        </div>
      </form>
      <h2>Facebook e LinkedIn</h2>
      <div className="bar">
        {["linkedin", "facebook"].map((n) => (
          <button
            key={n}
            className={net === n ? "primary" : "btn"}
            onClick={() => {
              X("");
              S(n);
            }}
          >
            {n === "linkedin" ? "LinkedIn" : "Facebook"}
          </button>
        ))}
        <a
          target="_blank"
          rel="noreferrer"
          href={
            "https://www.google.com/search?q=" +
            encodeURIComponent(
              "site:" + net + ".com " + l.name + " " + (l.city || ""),
            )
          }
        >
          Cerca profilo ↗
        </a>
        {url && (
          <a target="_blank" rel="noreferrer" href={url}>
            Apri profilo ↗
          </a>
        )}
      </div>
      <form
        key={net}
        className="bar"
        onSubmit={(e) => {
          e.preventDefault();
          const v = new FormData(e.target).get("url").trim(),
            u = link(net, v);
          if (v && !u) return X("Controlla il dominio del profilo HTTPS");
          X("");
          update({ [net]: u });
        }}
      >
        <input
          name="url"
          aria-label="Profilo"
          placeholder={"https://www." + net + ".com/…"}
          defaultValue={url}
        />
        <button className="btn" disabled={busy}>
          Salva profilo
        </button>
      </form>
      {!stopped(l) && (
        <>
          <p>{msg}</p>
          <button
            className="btn"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(msg);
                X("Copiato");
              } catch {
                X("Seleziona e copia il testo sopra");
              }
            }}
          >
            Copia messaggio
          </button>
        </>
      )}
      {error && <p>{error}</p>}
      <form
        className="bar"
        onSubmit={(e) => {
          e.preventDefault();
          const note = new FormData(e.target).get("note").trim();
          if (note) {
            update({
              touch91: [{ net, note, at: Date.now() }, ...history].slice(0, 50),
            });
            e.target.reset();
          }
        }}
      >
        <input
          name="note"
          required
          maxLength={500}
          placeholder="Nota sulla conversazione"
        />
        <button className="btn" disabled={busy}>
          Registra nota
        </button>
      </form>
      {history.map((h) => (
        <p key={h.at}>
          {rome(h.at)} · {h.net} · {h.note}
        </p>
      ))}
    </div>
  );
}
export default function Revenue({ data, save, busy, go }) {
  const [q, Q] = state(""),
    [filters, F] = state({}),
    [id, I] = state(""),
    [from, A] = state(rome(Date.now() - 29 * day)),
    [to, B] = state(rome(Date.now())),
    [mode, M] = state("");
  const all = data.leads,
    rows = all.filter((l) =>
      Object.entries(filters).every(([k, v]) => !v || l[k] === v),
    );
  const list = rows
    .filter(
      (l) =>
        (!q ||
          [l.name, l.email, l.city]
            .join(" ")
            .toLowerCase()
            .includes(q.toLowerCase())) &&
        (!mode ||
          (mode === "wa"
            ? due(l)
            : mode === "reply"
              ? l.reply && !l.done91 && !stopped(l)
              : mode === "hot"
                ? score(l) >= 60 && l.stage < 2 && !l.hold && !stopped(l)
                : /^interesse/i.test(l.classification || ""))),
    )
    .sort((a, b) => score(b) - score(a));
  const l = list.find((v) => v.id === id) || list[0];
  return (
    <div className="rev">
      <div className="card rev">
        <div className="bar">
          <label>
            Dal{" "}
            <input
              type="date"
              value={from}
              max={to}
              onChange={(e) => A(e.target.value)}
            />
          </label>
          <label>
            Al{" "}
            <input
              type="date"
              min={from}
              value={to}
              onChange={(e) => B(e.target.value)}
            />
          </label>
          {Object.entries({
            city: "Città",
            sector: "Settore",
            source: "Canale di origine",
          }).map(([k, n]) => (
            <select
              aria-label={n}
              key={k}
              onChange={(e) => F({ ...filters, [k]: e.target.value })}
            >
              <option value="">{n} · tutti</option>
              {[...new Set(all.map((l) => l[k]).filter(Boolean))]
                .sort()
                .map((v) => (
                  <option key={v}>{v}</option>
                ))}
            </select>
          ))}
        </div>
        <div className="stats91">
          {Object.entries(stats(rows, from, to)).map(([k, v]) => (
            <div key={k}>
              {k}
              <strong>{v.toLocaleString("it-IT")}</strong>
            </div>
          ))}
        </div>
        <p>
          Date riferite ai singoli eventi disponibili. Valori per trattative e
          clienti attuali alla data di registrazione dell’importo. Le risposte
          positive richiedono la classificazione Interesse.
        </p>
        <label>
          <input
            type="checkbox"
            disabled={busy}
            checked={!!data.autoScan}
            onChange={(e) => save({ autoScan: e.target.checked })}
          />{" "}
          Analisi automatica · fino a due homepage per ciclo di Automazioni CAM.
          Il dominio pubblico viene inviato a Google PageSpeed.
        </label>
      </div>
      <div className="bar">
        <input
          type="search"
          placeholder="Cerca attività"
          onChange={(e) => Q(e.target.value)}
        />
        <select onChange={(e) => M(e.target.value)}>
          <option value="">Tutti i lead</option>
          <option value="hot">Priorità 60+</option>
          <option value="wa">WhatsApp dopo 3 giorni</option>
          <option value="reply">Risposte aperte</option>
          <option value="yes">Interesse</option>
        </select>
        <button className="btn" onClick={() => go(12)}>
          Vai a WhatsApp
        </button>
      </div>
      <div className="pair91">
        <div className="rank91">
          {list.map((v) => (
            <button
              className={v === l ? "sel" : ""}
              key={v.id}
              onClick={() => I(v.id)}
            >
              <b>{score(v)}</b> {v.name}
              <p>
                {v.city} · {v.sector}
              </p>
            </button>
          ))}
        </div>
        {l ? (
          <Detail
            key={l.id}
            l={l}
            busy={busy}
            update={(patch) =>
              save({
                leads: all.map((v) => (v === l ? { ...l, ...patch } : v)),
              })
            }
          />
        ) : (
          <p>Nessun risultato</p>
        )}
      </div>
    </div>
  );
}
