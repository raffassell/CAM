import Papa from "papaparse";
import { lead, consent } from "./core.js";
import { address } from "./daily.js";
export const template = "Azienda;Settore;Email;Stato;Data;Fonte;Prova";
const normalize = (s) =>
  String(s || "")
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[\s_-]/g, "");
function stamp(s) {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(s);
  const iso = m ? m[3] + "-" + m[2] + "-" + m[1] : s;
  if (!/^\d{4}-\d\d-\d\d$/.test(iso)) return false;
  const t = Date.parse(iso);
  return (
    Number.isFinite(t) &&
    new Date(t).toISOString().slice(0, 10) === iso &&
    iso <= new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" })
  );
}
export function registry(input, current) {
  const result = Papa.parse(input.replace(/^\uFEFF/, ""), {
    skipEmptyLines: "greedy",
    header: true,
    transformHeader: normalize,
  });
  if (
    result.errors.length ||
    (result.meta.renamedHeaders &&
      Object.keys(result.meta.renamedHeaders).length)
  )
    throw Error("Controlla delimitatori e intestazioni doppie.");
  const fields = result.meta.fields || [];
  const keys = [
    "azienda|ragionesociale|nomeazienda|company",
    "settore|categoria|industry",
    "email|posta",
    "stato|consensoemail|consensomarketing|consenso",
    "data|dataconsenso",
    "fonte|origine",
    "prova|riferimento|idconsenso",
  ].map((s) => fields.find((x) => s.split("|").includes(x)));
  if (keys.includes(undefined)) throw Error("Servono le colonne " + template);
  return ingest(
    result.data.map((r) => keys.map((k) => r[k].trim())),
    current,
  );
}
export function ingest(events, current) {
  const rows = events.map((row) => row.map((x) => String(x ?? "").trim()));
  let added = 0,
    stopped = 0,
    skipped = 0;
  const leads = [...current],
    seen = new Set();

  const stop = (s) =>
    [
      "no",
      "opposizione",
      "revoca",
      "revocato",
      "disiscrizione",
      "stop",
      "disiscritto",
    ].includes(normalize(s));
  rows.sort((a, b) => Number(stop(b[3])) - Number(stop(a[3])));
  for (const [name, sector, raw, status, date, source, proof] of rows) {
    const email = address(raw);
    if (!email || seen.has(email)) {
      skipped++;
      continue;
    }
    const idx = leads.findIndex((l) => address(l.email) === email);
    const old = leads[idx];
    const block = stop(status);
    if (
      !block &&
      (!["consenso", "si", "yes", "acconsento"].includes(normalize(status)) ||
        !name ||
        !sector ||
        !stamp(date) ||
        !source ||
        !proof ||
        old?.history?.length ||
        old?.permission ||
        old?.sent ||
        old?.pending ||
        old?.reply)
    ) {
      skipped++;
      continue;
    }
    seen.add(email);
    const item =
      old ||
      lead({ name: name || email, email, sector, source: "Registro consensi" });
    if (block && ["Disiscrizione", "Opposizione"].includes(item.permission)) {
      skipped++;
      continue;
    }
    const next = consent(
      item,
      block ? "Opposizione" : "Consenso",
      ["Registro email", date, source, proof].join(" · "),
    );
    if (!block) {
      next.name = name;
      next.sector = sector;
      added++;
    } else stopped++;
    if (old) leads[idx] = next;
    else leads.push(next);
  }
  return { leads, added, stopped, skipped };
}
