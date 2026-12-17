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
export function params(q) {
  const p = new URLSearchParams({
    ad_type: "ALL",
    limit: "25",
    fields:
      "id,page_id,page_name,ad_creative_bodies,ad_creative_link_titles,ad_creative_link_captions,ad_delivery_start_time,ad_delivery_stop_time,publisher_platforms",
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
  return p;
}
export function normalize(r, q) {
  const joined = (v, n) => (Array.isArray(v) ? clean(v.join(" · "), n) : "");
  return {
    id: adId(r.id),
    pageId: clean(r.page_id),
    name: clean(r.page_name) || "Pagina sconosciuta",
    body: joined(r.ad_creative_bodies, 2200),
    title: joined(r.ad_creative_link_titles, 360),
    caption: joined(r.ad_creative_link_captions, 300),
    platform: joined(r.publisher_platforms, 140),
    start: clean(r.ad_delivery_start_time, 10),
    end: clean(r.ad_delivery_stop_time, 10),
    country: q.country,
    media: q.media || "",
    status: q.status === "ALL" ? "" : q.status,
    source: "Meta API",
    at: Date.now(),
  };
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
        Inizio: a.start,
        Fine: a.end,
        Raccolta: a.folder,
        Tag: a.tags,
        CTA: a.cta,
        Note: a.notes,
        Origine: a.source,
      })),
      { delimiter: ";", escapeFormulae: /^\s*[=+@-]|^[\t\r\n]/ },
    )
  );
}
