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
const segmenti = [
  [
    /odontoiatr|dentist|studio dentale/i,
    "Quanto può investire lo studio per acquisire un nuovo paziente?",
    "quante richieste diventano prime visite effettive e quanto costa acquisire un nuovo paziente",
    "dalla richiesta di informazioni alla prima visita",
  ],
  [
    /ristora|pizzeria|trattoria|bistrot/i,
    "Quanto rende davvero una prenotazione?",
    "quante prenotazioni si traducono in coperti effettivi e quale margine lascia ogni tavolo dopo la spesa pubblicitaria",
    "dalla ricerca di un locale alla prenotazione",
  ],
  [
    /hotel|alberg|turism|b&b|ospitalit/i,
    "Quanto margine lasciano le prenotazioni dirette?",
    "quanto costa ottenere prenotazioni dirette e quanto resta dopo i costi del soggiorno e della pubblicità",
    "dalla ricerca di una camera alla conferma del soggiorno",
  ],
  [
    /commerce|retail|negozio/i,
    "Quanto resta di ogni ordine dopo la pubblicità?",
    "quanto margine lascia ogni ordine dopo aver considerato prodotto, spedizioni, resi e pubblicità",
    "dal primo clic al pagamento",
  ],
  [
    /clinic|estetic|parrucch|salone/i,
    "Quanto costa acquisire un nuovo cliente?",
    "quante richieste si trasformano in appuntamenti effettivi e quanto costa acquisire un cliente",
    "dal primo contatto all’appuntamento",
  ],
  [
    /.*/,
    "Quanto potete investire per acquisire un cliente?",
    "quante richieste diventano vendite e quanto margine resta dopo i costi di acquisizione",
    "dalla prima richiesta alla vendita",
  ],
];
export function proposal(l) {
  const name = String(l.name || "")
    .trim()
    .replace(/\s+/g, " ");
  const [, question, metric, path] = segmenti.find(([re]) =>
    re.test(l.sector || ""),
  );
  const subject =
    l.variant === "A" ? question : "Un mini-audit gratuito per " + name;
  const offer =
    "Mini-audit gratuito per " +
    name +
    " sul percorso " +
    path +
    ", con tre interventi prioritari e una consulenza facoltativa di 15 minuti.";
  const body = [
    "Buongiorno,",
    "sono Claudia di Aura Consulting. Affianchiamo le imprese per far crescere il fatturato e l’utile. Per " +
      name +
      " vorrei capire " +
      metric +
      ".",
    l.brief?.line || "A volte una risposta più rapida o un modulo più semplice sul sito rendono più di un aumento del budget su Meta o Google.",
    "Posso prepararvi un mini-audit gratuito con tre idee concrete per migliorare il percorso " +
      path +
      "?",
    "Se vi interessa, basta rispondere “Sì”. Ve lo mando via email e, se vi fa comodo, possiamo commentarlo in una chiamata gratuita di 15 minuti.",
  ].join("\n\n");
  return { subject, body, offer };
}
export function drafts(l) {
  return {
    ...proposal(l),
    follow:
      "Buongiorno,\n\nvi scrivo per il mini-audit gratuito che vi ho proposto. Qual è la priorità per voi in questo momento: ricevere più richieste o trasformare in clienti quelle che arrivano già?\n\nSe vi va, rispondetemi anche con una sola riga. Partirò da lì per preparare le tre proposte.",
    wa:
      "Buongiorno, sono Claudia di Aura Consulting. Posso prepararvi un mini-audit gratuito per " +
      l.name +
      " con tre idee per acquisire clienti tenendo sotto controllo costi e margini? Se vi fa comodo, possiamo parlarne anche in una chiamata di 15 minuti.",
  };
}
