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
const sectors = [
  [/odontoiatr|dentist|studio dentale|clinica dentale/i,"nuovi pazienti","appuntamenti","il vostro studio"],
  [/medicina estetica|clinica|medico|fisioterap/i,"nuovi pazienti","prime visite","la vostra struttura"],
  [/fotovoltaic|solare/i,"nuovi impianti installati","sopralluoghi","la vostra azienda"],
  [/infissi|serrament/i,"nuove commesse","preventivi accettati","la vostra azienda"],
  [/edil|ristruttur/i,"nuovi lavori acquisiti","sopralluoghi","la vostra impresa"],
  [/immobiliar/i,"nuovi incarichi di vendita","appuntamenti con i proprietari","la vostra agenzia"],
  [/estetic|parrucch|salone/i,"nuovi clienti","trattamenti prenotati","il vostro centro"],
  [/concessionari|autosal|vendita auto/i,"auto vendute","prove su strada","la vostra concessionaria"],
  [/palestr|fitness/i,"nuovi iscritti","abbonamenti","la vostra palestra"],
  [/commercialist|avvocat|studio professional|studio legale/i,"nuovi clienti","incarichi","il vostro studio"],
  [/hotel|alberg|turism|b&b|ospitalit/i,"prenotazioni dirette","prenotazioni confermate","la vostra struttura"],
  [/ristora|pizzeria|trattoria|bistrot/i,"coperti","prenotazioni","il vostro locale"],
  [/commerce|retail|negozio/i,"ordini","acquisti","il vostro negozio"],
  [/.*/,"nuovi clienti","vendite","la vostra attività"],
];
export const auraQuestion = "Posso inviarvela nei prossimi giorni?";
function message(goal,result,business) { return `Buongiorno,

sono Claudia di Aura Consulting.

Spesso, per aumentare il numero di ${goal}, si pensa subito di dover investire di più in pubblicità. In realtà, uno dei primi aspetti che analizziamo è quante richieste di informazioni si trasformano concretamente in ${result}.

In Aura Consulting affianchiamo le aziende nella crescita del fatturato, mantenendo sempre sotto controllo i costi di acquisizione e la redditività.

Mi piacerebbe prepararvi gratuitamente una breve analisi con tre opportunità di miglioramento specifiche per ${business}.

${auraQuestion}

Se preferite, possiamo anche confrontarci direttamente per 15 minuti.

Un saluto,
Claudia
Aura Consulting`;

}
export function proposal(l) {
  const name = String(l.name || "").trim().replace(/\s+/g," ")
    .split(/\s+[-–—|]\s+(?=dentist|odontoiatr|impiantolog|studio dentistico|clinica dentale)/i)[0]
    .replace(/^studio (?:dentistico|odontoiatrico) (?=\S)/i,"Studio ")
    .replace(/\s+s\.?r\.?l\.?$/i,"").trim();
  const [,goal,result,business] = sectors.find(([re])=>re.test(l.sector || name));
  const title = !name || name.length>65 || /^studio(?: dentistico| odontoiatrico)?$/i.test(name)
    ? business : (/^studio\s/i.test(name) ? "lo " : "") + name;
  return {subject:"Un'idea per "+title,body:message(goal,result,business),
    offer:"Analisi gratuita con tre opportunità di miglioramento per "+title+" e confronto di 15 minuti."};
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
