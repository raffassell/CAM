import {age,angle} from "./revenue.js";
import React, { useEffect, useRef, useState } from "react";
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
import {
  adId,
  link,
  groups,
  csvAds,
  params,
  variants,
  pushHistory,
  sameQuery,
  checkMedia,
  photoPlan,
  compressionSteps,
  dataUrlBytes,
  MEDIA_DATA_MAX,
} from "./library.js";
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
const validImage = (v) => {
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !u.username && !u.password ? v : "";
  } catch {
    return "";
  }
};
// Zero-setup Swipe media: photos become compressed data URLs on the card
// (synced with the existing JSON); videos are Blobs in IndexedDB on this
// device, with a poster data URL on the card for other devices.
const IDB_NAME = "cam-media",
  IDB_STORE = "videos";
function idb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(IDB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(IDB_STORE);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function idbOp(mode, run) {
  const db = await idb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE, mode),
      req = run(tx.objectStore(IDB_STORE));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
    tx.oncomplete = () => db.close();
  });
}
const videoGet = (key) => idbOp("readonly", (st) => st.get(key));
const videoPut = (key, blob) => idbOp("readwrite", (st) => st.put(blob, key));
const videoDelete = (key) => idbOp("readwrite", (st) => st.delete(key));
const readDataUrl = (file) =>
  new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = () => reject(r.error);
    r.readAsDataURL(file);
  });
// Draw a bitmap/video frame at maxSide and encode it, stepping quality and
// size down until the data URL fits the JSON budget. PNG keeps transparency
// only when it is actually present; otherwise JPEG.
function encodeFrame(source, width, height, { png = false, cap = MEDIA_DATA_MAX } = {}) {
  let best = "";
  for (const { maxSide, quality } of compressionSteps()) {
    const scale = Math.min(1, maxSide / Math.max(width, height)),
      canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const ctx = canvas.getContext("2d");
    if (!png) {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    }
    ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
    best = canvas.toDataURL(png ? "image/png" : "image/jpeg", quality);
    if (dataUrlBytes(best) <= cap) return best;
  }
  return best;
}
async function photoDataUrl(file) {
  if (photoPlan(file) === "gif-original") return readDataUrl(file);
  const bmp = await createImageBitmap(file);
  let png = false;
  if (file.type === "image/png") {
    // Relevant transparency (>1% sampled pixels not fully opaque) stays PNG.
    const probe = document.createElement("canvas"),
      scale = Math.min(1, 128 / Math.max(bmp.width, bmp.height));
    probe.width = Math.max(1, Math.round(bmp.width * scale));
    probe.height = Math.max(1, Math.round(bmp.height * scale));
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(bmp, 0, 0, probe.width, probe.height);
    const px = ctx.getImageData(0, 0, probe.width, probe.height).data;
    let clear = 0;
    for (let i = 3; i < px.length; i += 4) if (px[i] < 250) clear++;
    png = clear > px.length / 400;
  }
  const out = encodeFrame(bmp, bmp.width, bmp.height, { png });
  // A transparent PNG that cannot fit falls back to JPEG on white.
  return png && dataUrlBytes(out) > MEDIA_DATA_MAX
    ? encodeFrame(bmp, bmp.width, bmp.height)
    : out;
}
// Poster frame (~0.75s) as a small JPEG data URL synced on the card.
async function videoPoster(file) {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement("video");
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;
    await new Promise((resolve, reject) => {
      v.onloadedmetadata = resolve;
      v.onerror = reject;
      setTimeout(reject, 10000);
    });
    const at = Math.min(0.75, (v.duration || 1) / 2);
    await new Promise((resolve) => {
      v.onseeked = resolve;
      setTimeout(resolve, 5000);
      try { v.currentTime = at; } catch { resolve(); }
    });
    if (!v.videoWidth) return "";
    return encodeFrame(v, v.videoWidth, v.videoHeight, { cap: 350 * 1024 });
  } catch {
    return "";
  } finally {
    URL.revokeObjectURL(url);
  }
}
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
    searches = ads.searches || [],
    history = ads.history || [],
    last = ads.latest,
    j = ads.job;
  const [q, Q] = useState(last?.query || def),
    [edit, E] = useState(null),
    [filter, F] = useState(""),
    [folder, D] = useState(""),
    [fav, V] = useState(false),
    [sort, S] = useState("oldest"),
    [searchName, SN] = useState(""),
    [chosen, C] = useState([]),
    [videoUrls, VU] = useState({}),
    videoChecked = useRef(new Set()),
    [uploading, UP] = useState(false),
    [err, R] = useState("");
  const search = page === 14,
    compare = page === 16;
  const filtered = (search ? last?.rows || [] : saved).filter(
    (a) =>
      (!min || age(a)>=min) && (!folder || a.folder === folder) &&
      (!fav || a.star) &&
      [
        a.name, a.title, a.body, a.description, a.tags, a.cta, a.notes,
        a.platform, a.folder, a.sector, a.client, a.hook, a.lever,
        a.outcome, a.targetLocations, a.languages,
      ]
        .join(" ")
        .toLowerCase()
        .includes(filter.trim().toLowerCase()),
  );
  // Variants are grouped only among search results, never in the Swipe File.
  const list = search ? variants(filtered) : filtered;
  // ISO dates sort chronologically. Filter created a copy, so saved order stays intact.
  const startKey = (ad) => /^\d{4}-\d{2}-\d{2}$/.test(ad.start) ? ad.start : "~";
  const oldest = (a, b) =>
    startKey(a) < startKey(b) ? -1 : startKey(a) > startKey(b) ? 1 : 0;
  list.sort(
    sort === "age"
      ? (a, b) => (age(b) ?? -1) - (age(a) ?? -1) || oldest(a, b)
      : sort === "reach"
        ? (a, b) => (b.reach ?? -1) - (a.reach ?? -1) || oldest(a, b)
        : oldest,
  );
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
        ...(job.type === "meta" && !job.append
          ? { history: pushHistory(history, job.query) }
          : {}),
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
  // Load local video Blobs from IndexedDB for saved cards (and the card
  // being edited). A missing Blob means the video lives on another device:
  // the synced poster is shown with an explanation instead.
  const videoIds = [
    ...new Set(
      [...saved, ...(edit ? [edit] : [])]
        .filter((a) => a.mediaType === "video" && a.mediaLocal && a.id)
        .map((a) => a.id),
    ),
  ];
  const videoKey = videoIds.join("|");
  useEffect(() => {
    if (!videoKey) return;
    let live = true;
    (async () => {
      for (const id of videoKey.split("|")) {
        if (videoChecked.current.has(id)) continue;
        videoChecked.current.add(id);
        let url = "";
        try {
          const blob = await videoGet(id);
          if (blob) url = URL.createObjectURL(blob);
        } catch {
          url = "";
        }
        if (!live) return;
        VU((prev) => ({ ...prev, [id]: url }));
      }
    })();
    return () => {
      live = false;
    };
  }, [videoKey]);
  const preview = (a) => {
    if (a._previewUrl && a.mediaType === "video")
      return (
        <>
          <video className="thumb" src={a._previewUrl} poster={a.mediaPoster || undefined} controls preload="metadata" playsInline />
          <small>Video su questo dispositivo</small>
        </>
      );
    if (a.mediaType === "image" && a.mediaData)
      return <img className="thumb" src={a.mediaData} alt="" loading="lazy" />;
    if (a.mediaType === "video" && a.mediaLocal) {
      const url = a.id ? videoUrls[a.id] : undefined;
      if (url)
        return (
          <>
            <video className="thumb" src={url} poster={a.mediaPoster || undefined} controls preload="metadata" playsInline />
            <small>Video su questo dispositivo</small>
          </>
        );
      return (
        <>
          {a.mediaPoster && (
            <img className="thumb" src={a.mediaPoster} alt="" loading="lazy" />
          )}
          <small>
            {url === undefined
              ? "Caricamento video…"
              : "Video salvato su un altro dispositivo: ricaricalo da qui per guardarlo."}
          </small>
        </>
      );
    }
    if (validImage(a.image))
      return <img className="thumb" src={a.image} alt="" loading="lazy" />;
    return null;
  };
  async function uploadMedia(file) {
    if (!file) return;
    const check = checkMedia(file);
    if (check.error) return R(check.error);
    R("");
    UP(true);
    try {
      if (edit._pendingVideoKey) {
        await videoDelete(edit._pendingVideoKey).catch(() => {});
      }
      if (edit._previewUrl) URL.revokeObjectURL(edit._previewUrl);
      if (check.kind === "image") {
        const mediaData = await photoDataUrl(file);
        if (dataUrlBytes(mediaData) > MEDIA_DATA_MAX * 1.2)
          return R("Foto troppo dettagliata da salvare nella scheda: prova una versione più piccola.");
        E({
          ...edit,
          mediaType: "image",
          mediaData,
          mediaPoster: "",
          mediaLocal: false,
          _pendingVideoKey: "",
          _previewUrl: "",
          _removeMedia: false,
        });
        return;
      }
      // Video: Blob under a temporary key until the card is saved, so
      // cancelling never destroys the previously saved video.
      const tmpKey = "tmp:" + crypto.randomUUID();
      try {
        await videoPut(tmpKey, file);
      } catch {
        return R("Spazio insufficiente in questo browser per salvare il video.");
      }
      const mediaPoster = await videoPoster(file);
      E({
        ...edit,
        mediaType: "video",
        mediaData: "",
        mediaPoster,
        mediaLocal: true,
        _pendingVideoKey: tmpKey,
        _previewUrl: URL.createObjectURL(file),
        _removeMedia: false,
      });
    } catch {
      R("Caricamento non riuscito: riprova con un altro file.");
    } finally {
      UP(false);
    }
  }
  async function removeMedia() {
    // Deleting the saved local video is deferred until the card is saved,
    // so cancelling the edit restores everything.
    if (edit._pendingVideoKey)
      await videoDelete(edit._pendingVideoKey).catch(() => {});
    if (edit._previewUrl) URL.revokeObjectURL(edit._previewUrl);
    E({
      ...edit,
      mediaType: "",
      mediaData: "",
      mediaPoster: "",
      mediaLocal: false,
      _pendingVideoKey: "",
      _previewUrl: "",
      _removeMedia: true,
    });
  }
  async function cancelEdit() {
    if (edit._pendingVideoKey)
      await videoDelete(edit._pendingVideoKey).catch(() => {});
    if (edit._previewUrl) URL.revokeObjectURL(edit._previewUrl);
    E(null);
    R("");
  }
  function open(a = {}) {
    R("");
    const fromSearch = a.id && !saved.some((v) => v.id === a.id);
    E({
      ...a,
      raw: a.id || "",
      ...(fromSearch
        ? {
            hook:
              a.hook ||
              (a.body || "").split(/[.!?]/)[0].trim().slice(0, 120),
            lever: a.lever || angle(a),
          }
        : {}),
    });
  }
  function queueFrom(query) {
    try {
      params(query);
    } catch {
      return R(
        "Controlla l’intervallo e inserisci una parola chiave o un ID pagina numerico.",
      );
    }
    R("");
    Q(query);
    enqueue({ type: "meta", query });
  }
  function queue(e) {
    e.preventDefault();
    queueFrom(q);
  }
  function saveSearch() {
    try {
      params(q);
    } catch {
      return R(
        "Controlla l’intervallo e inserisci una parola chiave o un ID pagina numerico.",
      );
    }
    R("");
    persist(
      {
        searches: [
          {
            id: crypto.randomUUID(),
            name: searchName.trim() || q.term,
            query: q,
            at: Date.now(),
          },
          ...searches.filter((s) => !sameQuery(s.query, q)),
        ].slice(0, 20),
      },
      "Ricerca salvata",
    );
    SN("");
  }
  async function store(e) {
    e.preventDefault();
    const id = adId(edit.raw);
    if (!id || !edit.name?.trim())
      return R("Indica inserzionista e ID numerico o link Facebook con ?id=…");
    if (!edit.id && saved.some((a) => a.id === id))
      return R("Inserzione già salvata. Aprila dallo Swipe File.");
    if (edit.image?.trim() && !validImage(edit.image.trim()))
      return R("URL immagine non valido: usa un link https.");
    const {
      raw, variantCount, _pendingVideoKey, _previewUrl, _removeMedia,
      mediaPath, _localMedia, ...rest
    } = edit;
    const entry = saved.find((v) => v.id === id),
      a = {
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
      // Local video bookkeeping only after the card itself is saved:
      // move a pending upload onto the card key, or drop the old Blob
      // when the media was removed or replaced by a photo.
      try {
        if (_pendingVideoKey) {
          const blob = await videoGet(_pendingVideoKey);
          if (blob) await videoPut(id, blob);
          await videoDelete(_pendingVideoKey);
          videoChecked.current.add(id);
          VU((prev) => ({
            ...prev,
            [id]: blob ? URL.createObjectURL(blob) : "",
          }));
        } else if (
          (_removeMedia || a.mediaType !== "video") &&
          entry?.mediaLocal
        ) {
          await videoDelete(id);
          videoChecked.current.add(id);
          VU((prev) => ({ ...prev, [id]: "" }));
        }
      } catch {
        R("Scheda salvata, ma il video locale non è stato aggiornato: ricaricalo se serve.");
      }
      if (_previewUrl) URL.revokeObjectURL(_previewUrl);
      E(null);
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
            <input
              aria-label="Nome ricerca salvata"
              placeholder="Nome ricerca (opzionale)"
              maxLength={80}
              value={searchName}
              onChange={(e) => SN(e.target.value)}
            />
            <button
              type="button"
              className="btn"
              disabled={busy || !db}
              onClick={saveSearch}
            >
              <Bookmark />
              Salva ricerca
            </button>
          </nav>
          <p>
            25 risultati per pagina al prossimo ciclo di CAM 9, poi usa
            “Carica altri”. Su Meta puoi completare i filtri e copiare il
            link di una singola inserzione anche senza accesso API.
          </p>
          {!!searches.length && (
            <>
              <b>Ricerche salvate</b>
              <nav>
                {searches.map((s) => (
                  <span key={s.id}>
                    <button
                      type="button"
                      className="btn"
                      disabled={pending || busy || !db}
                      onClick={() => queueFrom(s.query)}
                    >
                      {s.name} · {s.query.country}
                    </button>
                    <button
                      type="button"
                      className="btn"
                      aria-label={"Elimina ricerca " + s.name}
                      disabled={busy}
                      onClick={() =>
                        persist(
                          { searches: searches.filter((x) => x.id !== s.id) },
                          "Ricerca eliminata",
                        )
                      }
                    >
                      ×
                    </button>
                  </span>
                ))}
              </nav>
            </>
          )}
          {!!history.length && (
            <>
              <b>Recenti</b>
              <nav>
                {history.map((h, i) => (
                  <button
                    key={i}
                    type="button"
                    className="btn"
                    disabled={pending || busy || !db}
                    onClick={() => queueFrom(h.query)}
                  >
                    {h.query.term} · {h.query.country} · {date(h.at)}
                  </button>
                ))}
              </nav>
            </>
          )}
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
              {date(last.at)} · {last.rows?.length || 0} risultati caricati
            </p>
          )}
          {search && last?.cursor && (
            <button
              className="btn"
              disabled={pending || busy || !db}
              onClick={() =>
                enqueue({
                  type: "meta",
                  query: last.query,
                  cursor: last.cursor,
                  append: true,
                })
              }
            >
              Carica altri
            </button>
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
              folder: "Raccolta",
              sector: "Settore",
              client: "Cliente",
              hook: "Hook",
              lever: "Leva",
              outcome: "Esito",
              image: "URL immagine",
              tags: "Tag",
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
                  maxLength={["raw", "image"].includes(k) ? 2000 : 360}
                  value={edit[k] || ""}
                  onChange={(e) => E(patch(edit, k, e.target.value))}
                />
              </label>
            ))}
          </div>
          <div className="media-box">
            <b>Foto o video della creativa</b>
            {preview(edit)}
            <nav>
              <label className="btn">
                {uploading ? "Caricamento…" : "Carica foto o video"}
                <input
                  type="file"
                  accept="image/*,video/mp4,video/webm,video/quicktime"
                  hidden
                  disabled={busy || uploading}
                  onChange={(e) => {
                    uploadMedia(e.target.files?.[0]);
                    e.target.value = "";
                  }}
                />
              </label>
              {(edit.mediaType || edit._previewUrl) && (
                <button
                  type="button"
                  className="btn"
                  disabled={busy || uploading}
                  onClick={removeMedia}
                >
                  Rimuovi media
                </button>
              )}
            </nav>
            <small>
              Foto max 10 MB, compresse e sincronizzate nella scheda.
              Video max 100 MB, salvato in questo browser con copertina
              sincronizzata: sugli altri dispositivi vedi la copertina e
              puoi ricaricarlo.
            </small>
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
            <button className="primary" disabled={busy || uploading}>
              Salva scheda
            </button>
            <button type="button" className="btn" onClick={cancelEdit}>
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
                  ) {
                    await videoDelete(edit.id).catch(() => {});
                    if (edit._pendingVideoKey)
                      await videoDelete(edit._pendingVideoKey).catch(() => {});
                    videoChecked.current.delete(edit.id);
                    E(null);
                  }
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
        <select
          aria-label="Ordinamento"
          value={sort}
          onChange={(e) => S(e.target.value)}
        >
          <option value="oldest">Più vecchie</option>
          <option value="age">Durata maggiore</option>
          <option value="reach">Reach maggiore</option>
        </select>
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
        {list.length} inserzioni · {grouped.length} inserzionisti ·{" "}
        {sort === "age"
          ? "Durata maggiore prima"
          : sort === "reach"
            ? "Reach UE maggiore prima"
            : "Inizio pubblicazione dalla più vecchia alla più recente · Senza data in fondo"}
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
                {preview(a)}
                <nav>
                  <h2>{a.name}</h2>
                  {a.variantCount > 1 && (
                    <span className="accent">×{a.variantCount} varianti</span>
                  )}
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
                <p className="accent">{age(a)===null?"Durata sconosciuta":age(a)+" giorni "+(a.end?"nel periodo":"dall’inizio")} · {a.media||"Formato da verificare"}{a.reach != null && " · Reach UE " + a.reach.toLocaleString("it-IT")}</p>
                {(a.targetAges || a.targetGender || a.targetLocations) && (
                  <p>
                    Target ·{" "}
                    {[a.targetAges, a.targetGender, a.targetLocations]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                {a.languages && <p>Lingue · {a.languages}</p>}
                {(a.sector || a.client || a.hook || a.lever || a.outcome) && (
                  <p>
                    {[
                      a.sector && "Settore: " + a.sector,
                      a.client && "Cliente: " + a.client,
                      a.hook && "Hook: " + a.hook,
                      a.lever && "Leva: " + a.lever,
                      a.outcome && "Esito: " + a.outcome,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                )}
                <p>Leva possibile · {angle(a)}</p><p>Apertura · {(a.body||a.title||"").split(/[.!?]/)[0].slice(0,120)}</p><b>{a.title}</b>
                {a.description && <p>{a.description}</p>}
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
                  {a.snapshot && (
                    <a
                      className="accent"
                      href={a.snapshot}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Vedi creativa ↗
                    </a>
                  )}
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
                              sector: a.sector || a.tags || "",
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
