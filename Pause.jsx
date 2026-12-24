import React, { useEffect, useState } from "react";
import { PauseCircle, PlayCircle } from "lucide-react";
import { pauseChoices, makePause, pauseActive, fmtPauseEnd } from "./pause.js";

export function PauseBanner({ data, go }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(id);
  }, []);
  if (!pauseActive(data)) return null;
  return (
    <button
      className="card w-full text-left mb-5"
      style={{ borderColor: "#ffba70" }}
      onClick={() => go(18)}
    >
      <span className="row" style={{ gap: 10 }}>
        <PauseCircle color="#ffba70" />
        <b>Comunicazioni in pausa</b>
        <span>
          Nessuna mail automatica fino a {fmtPauseEnd(data.commsPause.until)}.
          Tocca per gestire o riattivare.
        </span>
      </span>
    </button>
  );
}

export default function Pause({ data, save, busy }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => tick((x) => x + 1), 30000);
    return () => clearInterval(id);
  }, []);
  const active = pauseActive(data);
  const start = (choice) =>
    save(
      { commsPause: makePause(choice) },
      "Pausa comunicazioni attiva",
    );
  return (
    <section className="card" style={active ? { borderColor: "#ffba70" } : undefined}>
      <div className="row">
        <span className="initial" style={{ "--c": "#ffba70" }}>
          <PauseCircle />
        </span>
        <h2>Pausa comunicazioni</h2>
      </div>
      {active ? (
        <>
          <p className="my-4">
            <b>⏸ Pausa attiva</b> — nessuna mail automatica (primi contatti,
            follow-up e sequenza Aura) e nessuna risposta automatica Instagram
            fino a <b>{fmtPauseEnd(data.commsPause.until)}</b> (ora italiana).
          </p>
          <p>
            I lead e le code non si perdono: gli invii restano in attesa e
            ripartono da soli alla scadenza, dentro i soliti limiti e orari di
            invio. Puoi anche prolungare la pausa scegliendo di nuovo qui sotto.
          </p>
          <button
            className="primary my-4"
            disabled={busy}
            onClick={() =>
              save({ commsPause: null }, "Comunicazioni riattivate")
            }
          >
            <PlayCircle /> Riattiva subito
          </button>
        </>
      ) : (
        <p className="my-4">
          Blocca tutte le comunicazioni automatiche in uscita per un periodo a
          scelta: utile a Natale, Capodanno, Epifania o quando non vuoi che
          partano mail. I lead restano in coda e gli invii ripartono da soli
          alla scadenza, senza raffiche: valgono i soliti limiti giornalieri e
          le fasce orarie di invio.
        </p>
      )}
      <div className="grid gap-3 my-4" style={{ gridTemplateColumns: "repeat(auto-fit,minmax(140px,1fr))" }}>
        {pauseChoices.map((c) => (
          <button
            key={String(c.id)}
            className="btn"
            disabled={busy}
            style={{ flexDirection: "column", padding: "14px 10px" }}
            onClick={() => start(c.id)}
          >
            <b>{c.label}</b>
            {c.hint && <small>{c.hint}</small>}
          </button>
        ))}
      </div>
      <p>
        La pausa blocca gli invii automatici lato automazioni, non solo questa
        schermata. Restano attivi raccolta lead, lettura risposte e
        registrazione consensi/STOP. I messaggi manuali (WhatsApp, LinkedIn,
        Facebook) li mandi tu e non sono toccati.
      </p>
    </section>
  );
}
