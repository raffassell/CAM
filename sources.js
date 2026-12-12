import { lead, unique, day } from "./core.js";
import { address, config, importForms, rome } from "./daily.js";
import { resolveMx } from "node:dns/promises";
import { load } from "cheerio";
import { read } from "./public.js";
const headers = { "User-Agent": "CAM/2.0 (https://github.com/raffassell/CAM)" };
async function entity(term, api) {
  if (/^Q[1-9]\d*$/.test(term)) return term;
  const search = await api(
    "https://www.wikidata.org/w/api.php?" +
      new URLSearchParams({
        action: "wbsearchentities",
        language: "it",
        format: "json",
        limit: 1,
        search: term,
      }),
    { headers },
  );
  const id = search.search?.[0]?.id;
  if (!/^Q[1-9]\d*$/.test(id)) throw Error("termine");
  return id;
}
export async function discover(d, api) {
  const c = config(d);
  const city = /^ragusa(,? sicilia)?$/i.test(c.city.trim())
      ? "Q13674"
      : await entity(c.city.trim(), api),
    sector = await entity(c.sector.trim(), api);
  const key = city + "-" + sector,
    offset = d.discovery?.key === key ? d.discovery.next : 0;
  const query =
    "SELECT DISTINCT ?org ?orgLabel ?site ?email WHERE { VALUES ?place { wd:" +
    city +
    " } { ?org wdt:P131 ?place } UNION { ?org wdt:P159 ?place } UNION { ?org wdt:P276 ?place } ?org wdt:P31/wdt:P279* wd:" +
    sector +
    '. FILTER NOT EXISTS { ?org wdt:P576 ?end } OPTIONAL { ?org wdt:P856 ?site } OPTIONAL { ?org wdt:P968 ?email } SERVICE wikibase:label { bd:serviceParam wikibase:language "it,en". } } ORDER BY ?org LIMIT 40 OFFSET ' +
    offset;
  const rows = (
    await api(
      "https://query.wikidata.org/sparql?" +
        new URLSearchParams({ format: "json", query }),
      { headers },
    )
  ).results.bindings;
  const prospects = rows
    .map(({ org, orgLabel, site, email }) => ({
      name: orgLabel?.value?.slice(0, 120),
      sector: c.sector,
      site: /^https?:\/\//i.test(site?.value)
        ? site.value.replace(/^http:/, "https:")
        : "",
      email: address(email?.value?.replace(/^mailto:/i, "")),
      source: "Wikidata",
      notes: c.city + " · " + org.value,
      ref: org.value,
    }))
    .filter(
      (l) =>
        l.name &&
        !/^Q\d+$/.test(l.name) &&
        !d.leads.some((x) => x.ref === l.ref),
    );
  const incoming = unique(prospects, d.leads)
    .slice(
      0,
      Math.max(0, 500 - d.leads.filter((l) => l.source === "Wikidata").length),
    )
    .map(lead);
  d.leads.unshift(...incoming);
  d.discovery = {
    key,
    city,
    sector,
    next: rows.length === 40 ? offset + 40 : 0,
    date: rome(Date.now()),
    added: incoming.length,
  };
  return incoming.length;
}
export function mailbox(html, site) {
  const domain = new URL(site).hostname.replace(/^www\./, "");
  const $ = load(html);
  const emails = $('a[href^="mailto:"]')
    .map((_, el) => address($(el).attr("href").slice(7).split("?")[0]))
    .get()
    .filter(
      (e) =>
        e.endsWith("@" + domain) &&
        /^(info|contatti|office|contact|hello|commerciale|segreteria|prenotazioni|booking|marketing)@/.test(
          e,
        ),
    );
  return emails[0] || "";
}
export async function enrich(d, get = read) {
  let found = 0;
  const items = d.leads
    .filter(
      (l) =>
        l.source === "Wikidata" &&
        l.site &&
        !l.email &&
        !l.checked &&
        !l.history?.length &&
        !l.pending &&
        !l.sent &&
        !l.active &&
        !l.hold,
    )
    .slice(0, 5);
  for (const l of items) {
    l.checked = Date.now();
    try {
      const e = mailbox(await get(l.site), l.site);
      if (e && !d.leads.some((x) => address(x.email) === e)) {
        l.email = e;
        found++;
      }
    } catch {
      l.missed = true;
    }
  }
  return { found, checked: items.length };
}
export async function syncForm(d, api, token) {
  const c = config(d);
  if (!token || !/^[-_a-zA-Z0-9]{10,180}$/.test(c.form))
    throw Error("configurazione");
  const base = "https://forms.googleapis.com/v1/forms/" + c.form;
  const opts = { headers: { Authorization: "Bearer " + token } };
  const form = await api(base, opts);
  const entries = [];
  let page = "";
  do {
    const q = new URLSearchParams({ pageSize: 500 });
    if (page) q.set("pageToken", page);
    const r = await api(base + "/responses?" + q, opts);
    entries.push(...(r.responses || []));
    page = r.nextPageToken;
    if (page && entries.length >= 2500) throw Error("volume");
  } while (page);
  return importForms(
    d,
    form,
    entries.sort(
      (a, b) =>
        Date.parse(b.lastSubmittedTime) - Date.parse(a.lastSubmittedTime),
    ),
  );
}
export async function checkMail(l, mx = resolveMx) {
  try {
    const servers = await mx(l.email.split("@")[1]);
    if (servers.some((s) => s.exchange && s.exchange !== ".")) {
      delete l.mxFailed;
      return true;
    }
  } catch {}
  l.mxFailed = Date.now();
  return false;
}
