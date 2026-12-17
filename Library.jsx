import {age,angle} from "./revenue.js";
import React, { useState } from "react";
import {
  Star,
  Search,
  Plus,
  Download,
  ArrowUpRight,
  Bookmark,
  ChartColumn,
} from "lucide-react";
import { lead } from "./core.js";
import { adId, link, groups, csvAds, params } from "./library.js";
import "./library.css";
const def = {
  term: "",
  country: "IT",
  status: "ACTIVE",
  platform: "",
  media: "",
  from: "",
  to: "",
  page: false,
};
const date = (t) =>
  new Date(t).toLocaleString("it-IT", {
    dateStyle: "short",
    timeStyle: "short",
  });
function download(list) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([csvAds(list)], { type: "text/csv;charset=utf-8" }),
  );
  a.download = "CAM-inserzioni.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
export default function Library({ data, save, db, busy, page, go }) {
  const [min,setMin]=useState(0);
  const ads = data.ads || {},
    saved = ads.saved || [],
    last = ads.latest,
    j = ads.job;
  const [q, Q] = useState(last?.query || def),
    [edit, E] = useState(null),
    [filter, F] = useState(""),
    [folder, D] = useState(""),
    [fav, V] = useState(false),
    [chosen, C] = useState([]),
    [err, R] = useState("");
  const search = page === 14,
    compare = page === 16;
  const list = (search ? last?.rows || [] : saved).filter(
    (a) =>
      (!min || age(a)>=min) && (!folder || a.folder === folder) &&
      (!fav || a.star) &&
      [a.name, a.title, a.body, a.tags, a.cta, a.notes, a.platform, a.folder]
        .join(" ")
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  // ISO dates sort chronologically. Filter created a copy, so saved order stays intact.
  const startKey = (ad) => /^\d{4}-\d{2}-\d{2}$/.test(ad.start) ? ad.start : "~";
  list.sort((a, b) => startKey(a) < startKey(b) ? -1 : startKey(a) > startKey(b) ? 1 : 0);
  const grouped = groups(list),
    pending = ["queued", "running"].includes(j?.state);
  const persist = (patch, msg) => save({ ads: { ...ads, ...patch } }, msg);
  const enqueue = (job) =>
    persist(
      {
        job: {
          ...job,
          id: crypto.randomUUID(),
          at: Date.now(),
          state: "queued",
        },
      },
      "Richiesta in coda",
    );
  const patch = (a, k, v) => ({ ...a, [k]: v });
  const field = (k, title, values) => (
    <label>
      {title}
      {values ? (
        <select value={q[k]} onChange={(e) => Q(patch(q, k, e.target.value))}>
          {Object.entries(values).map(([v, n]) => (
            <option key={v} value={v}>
              {n}
            </option>
          ))}
        </select>
      ) : (
        <input
          type="date"
          value={q[k]}
          onChange={(e) => Q(patch(q, k, e.target.value))}
        />
      )}
    </label>
  );
  const web =
    "https://www.facebook.com/ads/library/?" +
    new URLSearchParams({
      country: q.country,
      ad_type: "all",
      active_status: q.status.toLowerCase(),
      media_type: q.media.toLowerCase() || "all",
      ...(q.page
        ? { view_all_page_id: q.term, search_type: "page" }
        : { q: q.term, search_type: "keyword_unordered" }),
    });
  function open(a = {}) {
    R("");
    E({ ...a, raw: a.id || "" });
  }
  function queue(e) {
    e.preventDefault();
    try {
      params(q);
    } catch {
      return R(
        "Controlla l’intervallo e inserisci una parola chiave o un ID pagina numerico.",
      );
    }
    R("");
    enqueue({ type: "meta", query: q });
  }
  async function store(e) {
    e.preventDefault();
    const id = adId(edit.raw);
    if (!id || !edit.name?.trim())
      return R("Indica inserzionista e ID numerico o link Facebook con ?id=…");
    if (!edit.id && saved.some((a) => a.id === id))
      return R("Inserzione già salvata. Aprila dallo Swipe File.");
    const { raw, ...rest } = edit;
    const a = {
      ...rest,
      id,
      name: edit.name.trim(),
      source: edit.source || "Manuale",
      at: edit.at || Date.now(),
    };
    if (
      await persist(
        { saved: [a, ...saved.filter((v) => v.id !== id)] },
        "Inserzione salvata",
      )
    ) {
      E(null);
      R("");
    }
  }
  const selected = grouped.filter((g) => chosen.includes(g.name));
  const sample = selected.flatMap((g) =>
    g.ads
      .slice(0, 3)
      .map((a) => ({
        nome: g.name,
        titolo: a.title,
        testo: a.body?.slice(0, 550),
      })),
  );
  return (
    <div className="lib9">
      <nav>
        {["Meta Ads Library", "Swipe File", "Confronto"].map((n, i) => (
          <button
            key={n}
            className={page === 14 + i ? "primary" : "btn"}
            onClick={() => go(14 + i)}
          >
            {n}
          </button>
        ))}
      </nav>
      {!db && (
        <p>
          Demo locale · i dati di prova si perdono al ricaricamento. Servizi
          cloud disattivati.
        </p>
      )}
      {search && (
        <form className="card" onSubmit={queue}>
          <h2>Cerca inserzioni Meta</h2>
          <div className="lf">
            <label>
              Ricerca per
              <select
                value={q.page ? "id" : "term"}
                onChange={(e) =>
                  Q({ ...q, page: e.target.value === "id", term: "" })
                }
              >
                <option value="term">Parole chiave</option>
                <option value="id">ID pagina Facebook</option>
              </select>
            </label>
            <label>
              {q.page ? "ID pagina" : "Parole chiave"}
              <input
                required
                maxLength={100}
                value={q.term}
                placeholder={
                  q.page ? "Solo numeri" : "Es. implantologia dentale"
                }
                onChange={(e) => Q({ ...q, term: e.target.value })}
              />
            </label>
            {field("country", "Paese", {
              IT: "Italia",
              FR: "Francia",
              ES: "Spagna",
              DE: "Germania",
              AT: "Austria",
              PT: "Portogallo",
              BE: "Belgio",
              NL: "Paesi Bassi",
              IE: "Irlanda",
              MT: "Malta",
            })}
            {field("status", "Stato", {
              ACTIVE: "Attive",
              INACTIVE: "Inattive",
              ALL: "Tutte",
            })}
            {field("media", "Formato", {
              "": "Tutti",
              VIDEO: "Video",
              IMAGE: "Immagine",
            })}
            {field("platform", "Piattaforma", {
              "": "Tutte",
              INSTAGRAM: "Instagram",
              FACEBOOK: "Facebook",
              MESSENGER: "Messenger",
            })}
            {field("from", "Dal")}
            {field("to", "Al")}
          </div>
          <nav>
            <button disabled={pending || busy || !db} className="primary">
              <Search />
              Cerca via API
            </button>
            <a className="btn" target="_blank" rel="noreferrer" href={web}>
              Apri su Meta <ArrowUpRight />
            </a>
          </nav>
          <p>
            Fino a 25 risultati al prossimo ciclo di CAM 9. Su Meta puoi
            completare i filtri e copiare il link di una singola inserzione
            anche senza accesso API.
          </p>
        </form>
      )}
      {j && (
        <section className="card">
          <b role="status">
            {pending
              ? j.state === "queued"
                ? "In coda"
                : "In elaborazione"
              : j.error || "Elaborazione completata"}{" "}
            · {date(j.at)}
          </b>
          {pending && (
            <nav>
              <a
                href="https://github.com/raffassell/CAM/actions/workflows/CAM9.yml"
                target="_blank"
                rel="noreferrer"
                className="accent"
              >
                Apri GitHub Actions ↗
              </a>
              <button
                disabled={busy}
                className="btn"
                onClick={() => persist({ job: null }, "Coda liberata")}
              >
                Scarta richiesta
              </button>
            </nav>
          )}
        </section>
      )}
      {!compare && (
        <nav>
          <button className="btn" onClick={() => open()}>
            <Plus />
            Salva da link
          </button>
          {search && last && (
            <p>
              Ultima ricerca · {last.query.term} · {last.query.country} ·{" "}
              {date(last.at)}
            </p>
          )}
        </nav>
      )}
      {edit && (
        <form className="card" onSubmit={store}>
          <h2>{edit.id ? "Scheda inserzione" : "Aggiungi allo Swipe File"}</h2>
          <div className="lf">
            {Object.entries({
              raw: "Link Meta o ID",
              name: "Inserzionista",
              folder: "Raccolta o cliente",
              tags: "Tag e settore",
              title: "Titolo",
              cta: "Invito all’azione",
              platform: "Piattaforma",
              start: "Inizio pubblicazione",end:"Fine, se nota",media:"Formato",
            }).map(([k, n]) => (
              <label key={k}>
                {n}
                <input
                  type={["start","end"].includes(k) ? "date" : "text"}
                  readOnly={k === "raw" && !!edit.id}
                  required={["raw", "name"].includes(k)}
                  maxLength={k === "raw" ? 2000 : 360}
                  value={edit[k] || ""}
                  onChange={(e) => E(patch(edit, k, e.target.value))}
                />
              </label>
            ))}
          </div>
          {["body", "notes"].map((k) => (
            <label key={k}>
              {k === "body" ? "Testo pubblicitario" : "Note private"}
              <textarea
                rows="3"
                maxLength={2200}
                value={edit[k] || ""}
                onChange={(e) => E(patch(edit, k, e.target.value))}
              />
            </label>
          ))}
          <nav>
            <button className="primary" disabled={busy}>
              Salva scheda
            </button>
            <button
              type="button"
              className="btn"
              onClick={() => {
                E(null);
                R("");
              }}
            >
              Annulla
            </button>
            {saved.some((a) => a.id === edit.id) && (
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  if (
                    confirm("Rimuovere questa scheda dallo Swipe File?") &&
                    (await persist(
                      { saved: saved.filter((a) => a.id !== edit.id) },
                      "Scheda rimossa",
                    ))
                  )
                    E(null);
                }}
              >
                Rimuovi
              </button>
            )}
          </nav>
        </form>
      )}
      {err && <p role="alert">{err}</p>}
      <nav>
        <input
          style={{ flex: "1 1 190px" }}
          aria-label="Filtra inserzioni"
          placeholder="Filtra per nome, testo, tag…"
          value={filter}
          onChange={(e) => F(e.target.value)}
        />
        <select aria-label="Durata minima" value={min} onChange={e=>setMin(+e.target.value)}><option value="0">Tutte le durate</option>{[30,60,90,180].map(n=><option key={n} value={n}>{n}+ giorni</option>)}</select>
        {!search && (
          <>
            <select
              aria-label="Raccolta"
              style={{ width: "auto", maxWidth: "100%" }}
              value={folder}
              onChange={(e) => D(e.target.value)}
            >
              <option value="">Tutte le raccolte</option>
              {[...new Set(saved.map((a) => a.folder).filter(Boolean))].map(
                (n) => (
                  <option key={n}>{n}</option>
                ),
              )}
            </select>
            <button className={fav ? "primary" : "btn"} onClick={() => V(!fav)}>
              <Star />
              Preferiti
            </button>
          </>
        )}
        <button
          className="btn"
          disabled={!list.length}
          onClick={() => download(list)}
        >
          <Download />
          CSV
        </button>
      </nav>
      <p>
        {list.length} inserzioni · {grouped.length} inserzionisti · Inizio pubblicazione dalla più vecchia alla più recente · Senza data in fondo
      </p>
      {!list.length && (
        <section className="card">
          <h2>
            {search ? "Nessuna inserzione da mostrare" : "Crea la tua raccolta"}
          </h2>
          <p>
            {search
              ? "Avvia una ricerca o salva il link di un annuncio Meta."
              : "Salva le inserzioni che vuoi confrontare o modifica i filtri."}
          </p>
        </section>
      )}
      {compare ? (
        <>
          <section className="card">
            <h2>Confronta fino a 4 inserzionisti</h2>
            <p>
              Il confronto usa le schede filtrate, raggruppate per nome. La
              durata non dimostra redditività.
            </p>
            <nav>
              {grouped.map((g) => (
                <button
                  key={g.name}
                  className={chosen.includes(g.name) ? "primary" : "btn"}
                  disabled={!chosen.includes(g.name) && chosen.length >= 4}
                  onClick={() =>
                    C(
                      chosen.includes(g.name)
                        ? chosen.filter((x) => x !== g.name)
                        : [...chosen, g.name],
                    )
                  }
                >
                  {g.name} · {g.ads.length}
                </button>
              ))}
            </nav>
            <button
              className="primary"
              disabled={
                !db ||
                busy ||
                pending ||
                !sample.length ||
                !sample.some((a) => a.testo || a.titolo)
              }
              onClick={() =>
                enqueue({
                  type: "ai",
                  sample,
                  names: selected.map((g) => g.name),
                })
              }
            >
              Analizza con Gemini
            </button>
            <p>
              Invia a Google nome, titolo e testo di massimo tre annunci
              pubblici per pagina. Esclude note e dati del CRM.
            </p>
          </section>
          <div className="lg9">
            {selected.map((g) => (
              <section className="card" key={g.name}>
                <ChartColumn />
                <h2>{g.name}</h2>
                <p>
                  {g.ads.length} annunci ·{" "}
                  {[...g.platforms].join(", ") || "Piattaforma assente"}
                </p>
                <p>CTA · {[...g.cta].join(" / ") || "Da annotare"}</p>
                {g.ads.map((a) => (
                  <a
                    target="_blank"
                    rel="noreferrer"
                    className="accent"
                    href={link(a.id)}
                    key={a.id}
                  >
                    {a.start || "Data assente"} ·{" "}
                    {a.title || a.body?.slice(0, 85) || a.id} ↗
                  </a>
                ))}
              </section>
            ))}
          </div>
          {ads.report && (
            <section className="card">
              <h2>Ultima analisi · {date(ads.report.at)}</h2>
              <p>{ads.report.names.join(" · ")}</p>
              <div style={{ whiteSpace: "pre-wrap" }}>{ads.report.text}</div>
            </section>
          )}
        </>
      ) : (
        <div className="lg9">
          {list.map((a) => {
            const entry = saved.find((v) => v.id === a.id);
            const exists = data.leads.some(
              (l) =>
                l.name?.trim().toLowerCase() === a.name.toLowerCase() ||
                (a.pageId && l.metaPage === a.pageId),
            );
            return (
              <section className="card" key={a.id}>
                <nav>
                  <h2>{a.name}</h2>
                  {entry && (
                    <button
                      aria-label="Preferito"
                      disabled={busy}
                      onClick={() =>
                        persist({
                          saved: saved.map((v) =>
                            v.id === a.id ? { ...v, star: !v.star } : v,
                          ),
                        })
                      }
                    >
                      <Star fill={entry.star ? "currentColor" : "none"} />
                    </button>
                  )}
                </nav>
                <p>
                  {[a.source, a.folder, a.country, a.platform, a.start, a.end]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <p className="accent">{age(a)===null?"Durata sconosciuta":age(a)+" giorni "+(a.end?"nel periodo":"dall’inizio")} · {a.media||"Formato da verificare"}</p><p>Leva possibile · {angle(a)}</p><p>Apertura · {(a.body||a.title||"").split(/[.!?]/)[0].slice(0,120)}</p><b>{a.title}</b>
                <div
                  style={{
                    whiteSpace: "pre-wrap",
                    maxHeight: 210,
                    overflow: "auto",
                  }}
                >
                  {a.body}
                </div>
                <p>
                  {[a.caption, a.cta, a.tags, a.notes]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <nav>
                  <a
                    className="accent"
                    href={link(a.id)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Vedi su Meta ↗
                  </a>
                  <button
                    className="btn"
                    onClick={() => {
                      open(entry || a);
                      window.scrollTo(0, 0);
                    }}
                  >
                    <Bookmark />
                    {entry ? "Modifica" : "Salva"}
                  </button>
                  <button
                    className="btn"
                    disabled={exists || busy || a.name === "Pagina sconosciuta"}
                    onClick={() =>
                      save(
                        {
                          leads: [
                            lead({
                              name: a.name,
                              metaPage: a.pageId || "",
                              email: "",
                              phone: "",
                              site: "",
                              sector: a.tags || "",
                              notes: link(a.id),
                              source: "Meta Ads Library",
                              hold: true,
                            }),
                            ...data.leads,
                          ],
                        },
                        "Lead salvato in pausa",
                      )
                    }
                  >
                    {exists ? "Nel CRM" : "+ Lead in pausa"}
                  </button>
                </nav>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
