import { studi, ready } from "./studi.js";
import Papa from "papaparse";
export const stages = [
  "Nuovo",
  "Qualificato",
  "Contattato",
  "In trattativa",
  "Cliente",
  "Perso",
];
export const day = 86400000;
export const blank = () => ({ leads: [], log: [], requests: [] });
export const valid = (e) => /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(e);
export function score(l) {
  return (
    10 +
    (valid(l.email) ? 20 : 0) +
    (l.phone ? 10 : 0) +
    (l.site ? 10 : 0) +
    (l.sector ? 10 : 0) +
    (l.notes ? 10 : 0) +
    (l.report ? 10 : 0) +
    (l.reply ? 15 : 0) +
    (l.meeting ? 5 : 0)
  );
}
export function unique(rows, existing = []) {
  const seen = new Set(),
    out = [];
  for (const l of [...existing, ...rows]) {
    const keys = [
      l.email?.toLowerCase().trim(),
      l.phone?.replace(/\D/g, ""),
      l.site
        ?.toLowerCase()
        .replace(/^(https?:\/\/)?(www\.)?/, "")
        .split("/")[0],
      l.name?.trim().toLowerCase(),
    ]
      .map((s, i) => s && i + ":" + s)
      .filter(Boolean);
    if (!l.name?.trim() || keys.some((k) => seen.has(k))) continue;
    keys.forEach((k) => seen.add(k));
    if (!existing.includes(l)) out.push(l);
  }
  return out;
}
export function csv(s) {
  if (s.split(/\r?\n/, 1)[0].includes("Meta_Pixel_Presente")) {
    const rows = studi(s);
    if (rows) return ready(rows);
  }
  const r = Papa.parse(s, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.toLowerCase().replace(/[^a-z]/g, ""),
  });
  if (r.errors.length)
    throw Error("Controlla delimitatori, virgolette e colonne del CSV.");
  return r.data.map((row) => {
    const get = (p) =>
      row[Object.keys(row).find((k) => p.test(k))]?.trim() || "";
    const email = get(/mail|posta/),
      site = get(/sito|web|url|domain/);
    return {
      name:
        get(/azienda|ragionesociale|company|business|impresa|denominazione/) ||
        get(/nome|name/) ||
        email ||
        site,
      email,
      site,
      sector: get(/settore|nicchia|sector|industry|categor/),
      phone: get(/tel|cell|phone|whatsapp/),
      notes: get(/note|serviz|recension/),
    };
  });
}
export function lead(data) {
  return {
    id: crypto.randomUUID(),
    stage: 0,
    created: Date.now(),
    variant: Math.random() < 0.5 ? "A" : "B",
    ...data,
  };
}
export function allowed(l, all) {
  return (
    valid(l.email) &&
    l.permission === "Consenso" &&
    !!l.proof?.trim() &&
    l.authorized === l.email.toLowerCase() &&
    !all.some((x) =>
      x.history?.some(
        (h) =>
          h.email === l.authorized &&
          ["Opposizione", "Disiscrizione"].includes(h.status),
      ),
    )
  );
}
export function consent(l, status, proof) {
  const email = l.email.trim().toLowerCase();
  return {
    ...l,
    authorized: email,
    permission: status,
    proof,
    active: false,
    history: [{ email, status, proof, at: Date.now() }, ...(l.history || [])],
  };
}
export function eligible(l, all) {
  return (
    allowed(l, all) &&
    l.active &&
    !l.hold &&
    !l.pending &&
    !l.reply &&
    l.stage < 4 &&
    l.body?.trim() &&
    l.subject?.trim() &&
    l.follow?.trim() &&
    (!l.sent || (!l.followed && Date.now() - l.sent >= 4 * day))
  );
}
export function drafts(l) {
  const a = l.variant === "A",
    offer = a
      ? "Un audit del percorso di acquisizione con tre interventi prioritari"
      : "Un test di 14 giorni su due pubblici con misurazione del costo per richiesta";
  const topic = l.sector || "vostro settore";
  return {
    offer: offer + " per " + topic,
    subject: (a ? "Analisi per " : "Test di acquisizione per ") + l.name,
    body:
      "Buongiorno team " +
      l.name +
      ",\nvorrei proporvi un progetto nel settore " +
      topic +
      ". " +
      offer +
      ". Vi va di parlarne per 15 minuti?",
    follow:
      "Buongiorno " +
      l.name +
      ", avete avuto modo di valutare la proposta? Posso inviarvi un esempio per " +
      topic +
      "?",
    wa:
      "Buongiorno " +
      l.name +
      "! Possiamo confrontarci sulle campagne per " +
      topic +
      "?",
  };
}
