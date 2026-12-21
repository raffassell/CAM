import Papa from "papaparse";
export const clean = (v, n = 250) =>
  String(v ?? "")
    .trim()
    .slice(0, n);
export function adId(value) {
  let v = clean(value, 2000);
  if (!/^\d+$/.test(v)) {
    try {
      const u = new URL(v);
      if (
        !["facebook.com", "www.facebook.com", "m.facebook.com"].includes(
          u.hostname,
        ) ||
        !/^\/ads\/library\/?$/.test(u.pathname)
      )
        return "";
      v = u.searchParams.get("id");
    } catch {
      return "";
    }
  }
  return /^\d{1,30}$/.test(v) ? v : "";
}
export const link = (id) =>
  "https://www.facebook.com/ads/library/?id=" + adId(id);
// Only the opaque paging cursor is ever stored: never paging.next,
// which is a full URL carrying the access token.
export const safeCursor = (v) =>
  typeof v === "string" && /^[A-Za-z0-9._=-]{1,1000}$/.test(v.trim())
    ? v.trim()
    : "";
// ad_snapshot_url arrives with the access token in the query string:
// keep only https Facebook URLs and strip every token parameter.
export function safeSnapshot(value) {
  try {
    const u = new URL(clean(value, 2000));
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      !["facebook.com", "www.facebook.com", "m.facebook.com"].includes(
        u.hostname,
      )
    )
      return "";
    u.searchParams.delete("access_token");
    u.searchParams.delete("token");
    const s = u.toString();
    return s.length <= 2000 ? s : "";
  } catch {
    return "";
  }
}
export function params(q, cursor) {
  const p = new URLSearchParams({
    ad_type: "ALL",
    limit: "25",
    fields:
      "id,page_id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_captions,ad_creative_link_descriptions,ad_delivery_start_time,ad_delivery_stop_time,publisher_platforms,eu_total_reach,target_ages,target_gender,target_locations,languages,ad_snapshot_url",
  });
  if (
    !/^[A-Z]{2}$/.test(q.country) ||
    !clean(q.term, 100) ||
    !["ACTIVE", "INACTIVE", "ALL"].includes(q.status)
  )
    throw Error("query");
  p.set("ad_reached_countries", JSON.stringify([q.country]));
  p.set("ad_active_status", q.status);
  if (q.page) {
    if (!/^\d{1,25}$/.test(q.term)) throw Error("query");
    p.set("search_page_ids", "[" + q.term + "]");
  } else p.set("search_terms", clean(q.term, 100));
  if (q.media) p.set("media_type", clean(q.media, 10));
  if (q.platform)
    p.set("publisher_platforms", JSON.stringify([clean(q.platform, 24)]));
  if (q.from) p.set("ad_delivery_date_min", clean(q.from, 10));
  if (q.to) p.set("ad_delivery_date_max", clean(q.to, 10));
  if (q.from && q.to && q.from > q.to) throw Error("query");
  if (cursor) {
    const c = safeCursor(cursor);
    if (!c) throw Error("query");
    p.set("after", c);
  }
  return p;
}
export function normalize(r, q) {
  const joined = (v, n) =>
    Array.isArray(v)
      ? clean(
          v
            .map((x) =>
              x && typeof x === "object" ? x.name || x.value || "" : x,
            )
            .filter(Boolean)
            .join(" · "),
          n,
        )
      : clean(v, n);
  const reach = Number(r.eu_total_reach);
  return {
    id: adId(r.id),
    pageId: clean(r.page_id),
    name: clean(r.page_name) || "Pagina sconosciuta",
    body: joined(r.ad_creative_bodies, 2200),
    title: joined(r.ad_creative_link_titles, 360),
    caption: joined(r.ad_creative_link_captions, 300),
    description: joined(r.ad_creative_link_descriptions, 360),
    platform: joined(r.publisher_platforms, 140),
    reach: Number.isFinite(reach) && reach >= 0 ? Math.round(reach) : null,
    targetAges: joined(r.target_ages, 140),
    targetGender: joined(r.target_gender, 60),
    targetLocations: joined(r.target_locations, 300),
    languages: joined(r.languages, 140),
    snapshot: safeSnapshot(r.ad_snapshot_url),
    start: clean(r.ad_delivery_start_time, 10),
    end: clean(r.ad_delivery_stop_time, 10),
    country: q.country,
    media: q.media || "",
    status: q.status === "ALL" ? "" : q.status,
    source: "Meta API",
    at: Date.now(),
  };
}
// Safe, detailed Meta errors: numeric code/subcode plus a known-cause
// message. The raw Meta message is never surfaced.
export function metaError(code, subcode) {
  const c = Number(code) || 0,
    s = Number(subcode) || 0;
  const cause =
    c === 190
      ? "Token Ads Library non valido o scaduto: rigeneralo e aggiorna META_ADS_TOKEN."
      : [10, 200].includes(c)
        ? "Permessi insufficienti o identità da confermare su facebook.com/ID."
        : [429, 613].includes(c)
          ? "Limite raggiunto. Riprova più tardi."
          : c === 100
            ? "Parametri di ricerca non validi: controlla filtri e intervallo date."
            : "Controlla accesso, parametri e versione.";
  return "Meta · " + c + (s ? "/" + s : "") + " · " + cause;
}
const queryKey = (q) =>
  JSON.stringify([
    clean(q?.term, 100),
    q?.country || "",
    q?.status || "",
    q?.platform || "",
    q?.media || "",
    q?.from || "",
    q?.to || "",
    !!q?.page,
  ]);
export const sameQuery = (a, b) => !!a && !!b && queryKey(a) === queryKey(b);
export function pushHistory(history, query, at = Date.now()) {
  return [
    { query, at },
    ...(Array.isArray(history) ? history : []).filter(
      (h) => h?.query && !sameQuery(h.query, query),
    ),
  ].slice(0, 8);
}
// Group search-result variants: same page and same normalized copy.
// Representative is the highest-reach (then oldest) ad of the group.
export function variants(list) {
  const norm = (v) =>
    String(v || "")
      .toLowerCase()
      .replace(/[^a-z0-9à-ÿ]+/g, " ")
      .trim();
  const startKey = (a) => (/^\d{4}-\d{2}-\d{2}$/.test(a.start) ? a.start : "~");
  const better = (a, b) =>
    (a.reach ?? -1) !== (b.reach ?? -1)
      ? (a.reach ?? -1) > (b.reach ?? -1)
      : startKey(a) < startKey(b);
  const m = new Map();
  for (const a of list) {
    const copy = norm(a.body) + "|" + norm(a.title);
    const k =
      copy === "|"
        ? "id:" + a.id
        : (a.pageId || norm(a.name)) + "|" + copy;
    const g = m.get(k);
    if (!g) m.set(k, { rep: a, count: 1 });
    else {
      g.count++;
      if (better(a, g.rep)) g.rep = a;
    }
  }
  return [...m.values()].map(({ rep, count }) => ({
    ...rep,
    variantCount: count,
  }));
}
export const groups = (list) => {
  const m = new Map();
  for (const a of list) {
    const k = a.name.trim().toLowerCase();
    if (!m.has(k))
      m.set(k, { name: a.name, ads: [], platforms: new Set(), cta: new Set() });
    const g = m.get(k);
    g.ads.push(a);
    if (a.platform) a.platform.split(" · ").forEach((x) => g.platforms.add(x));
    if (a.cta) g.cta.add(a.cta);
  }
  return [...m.values()].sort((a, b) => b.ads.length - a.ads.length);
};
export function csvAds(list) {
  return (
    "\ufeff" +
    Papa.unparse(
      list.map((a) => ({
        Pagina: a.name,
        ID: "'" + a.id,
        Link: link(a.id),
        Titolo: a.title,
        Testo: a.body,
        Paese: a.country,
        Piattaforma: a.platform,
        "Reach UE": a.reach ?? "",
        Target: [a.targetAges, a.targetGender, a.targetLocations]
          .filter(Boolean)
          .join(" · "),
        Lingue: a.languages,
        Inizio: a.start,
        Fine: a.end,
        Raccolta: a.folder,
        Settore: a.sector,
        Cliente: a.client,
        Hook: a.hook,
        Leva: a.lever,
        Esito: a.outcome,
        Tag: a.tags,
        CTA: a.cta,
        Note: a.notes,
        Origine: a.source,
      })),
      { delimiter: ";", escapeFormulae: /^\s*[=+@-]|^[\t\r\n]/ },
    )
  );
}

// Swipe File media, zero setup: photos are compressed client-side into a
// data URL stored on the card (synced with the existing JSON); videos stay
// as Blobs in the browser IndexedDB, with a poster data URL on the card.
export const MEDIA_LIMITS = { image: 10 * 1024 * 1024, video: 100 * 1024 * 1024 };
// Cap for a photo data URL stored in the synced JSON (~900 KB of text).
export const MEDIA_DATA_MAX = 900 * 1024;
// Small GIFs keep their animation as an original data URL; larger ones are
// reduced to their first frame, compressed like a photo.
export const GIF_ORIGINAL_MAX = Math.floor(1.5 * 1024 * 1024);
const MEDIA_TYPES = {
  "image/jpeg": ["jpg", "jpeg"],
  "image/png": ["png"],
  "image/webp": ["webp"],
  "image/gif": ["gif"],
  "image/avif": ["avif"],
  "video/mp4": ["mp4"],
  "video/webm": ["webm"],
  "video/quicktime": ["mov"],
};
// Validate an upload candidate {name,type,size}. Returns {kind} or {error}.
export function checkMedia(file) {
  const type = String(file?.type || "").toLowerCase(),
    ext = String(file?.name || "").split(".").pop().toLowerCase(),
    exts = MEDIA_TYPES[type];
  if (!exts || !exts.includes(ext))
    return {
      error:
        "Formato non supportato: carica una foto (JPG, PNG, WebP, GIF, AVIF) o un video (MP4, WebM, MOV).",
    };
  const kind = type.startsWith("video/") ? "video" : "image";
  if (!(file.size > 0)) return { error: "Il file è vuoto." };
  if (file.size > MEDIA_LIMITS[kind])
    return {
      error:
        kind === "video"
          ? "Video troppo grande: massimo 100 MB per salvarlo in questo browser."
          : "Foto troppo grande: massimo 10 MB.",
    };
  return { kind };
}
// Approximate byte size of a data URL as stored in the JSON text.
export function dataUrlBytes(value) {
  const s = String(value || "");
  if (!s.startsWith("data:")) return 0;
  return s.length;
}
// How a photo is stored: "gif-original" keeps a small GIF untouched,
// everything else is redrawn/compressed to JPEG (PNG with relevant
// transparency stays PNG, decided at draw time in the UI).
export function photoPlan(file) {
  const type = String(file?.type || "").toLowerCase();
  if (type === "image/gif" && file.size <= GIF_ORIGINAL_MAX)
    return "gif-original";
  return "compress";
}
// Iterative compression attempts: shrink quality first, then dimensions,
// until the data URL fits MEDIA_DATA_MAX.
export function compressionSteps() {
  return [
    { maxSide: 1280, quality: 0.8 },
    { maxSide: 1280, quality: 0.65 },
    { maxSide: 1024, quality: 0.6 },
    { maxSide: 800, quality: 0.55 },
    { maxSide: 640, quality: 0.5 },
    { maxSide: 480, quality: 0.45 },
    { maxSide: 360, quality: 0.4 },
    { maxSide: 256, quality: 0.35 },
  ];
}
