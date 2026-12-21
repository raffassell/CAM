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
export function points(l){
const f=l.scan?.flags
return {Recapiti:(valid(l.email)?15:0)+(l.phone?10:0),Settore:l.sector?10:0,Recensioni:(l.rating>=4?8:0)+(l.reviews>=20?7:0),Social:l.facebook||l.linkedin||l.instagram||l.ig?10:0,Sito:l.site?5:0,Opportunità:f?(!f.CTA?6:0)+(!f.Prenotazione?4:0)+(l.scan.speed<60?5:0):0,Interesse:/^interesse/i.test(l.classification||'')||l.meeting?20:0}
}
export function score(l){return Object.values(points(l)).reduce((a,b)=>a+b,0)}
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
export function consentRisk(l) {
  return !!(
    l.history?.length ||
    ["Opposizione", "Disiscrizione"].includes(l.permission) ||
    l.wa?.status === "STOP" ||
    l.ig?.stop ||
    Object.values(l.social91 || {}).some((s) => s?.status === "STOP")
  );
}
export function removeLeads(leads, ids) {
  const drop = new Set(ids),
    removed = [];
  const kept = leads.filter((l, index) => {
    if (!drop.has(l.id)) return true;
    removed.push({ lead: l, index });
    return false;
  });
  return { kept, removed };
}
export function restoreLeads(leads, removed) {
  const out = [...leads],
    present = new Set(out.map((l) => l.id));
  for (const { lead: l, index } of [...removed].sort(
    (a, b) => a.index - b.index,
  )) {
    if (present.has(l.id)) continue;
    out.splice(Math.min(index, out.length), 0, l);
    present.add(l.id);
  }
  return out;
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

${goal==="nuovi pazienti" ? `Quando uno studio vuole acquisire nuovi pazienti, la prima domanda che faccio è questa. Delle ultime dieci richieste, quante si sono trasformate in ${result} e quante hanno portato a un piano di cura accettato?

Con Aura Check-Up™, il primo passo del Protocollo Aura 90™, analizziamo dove si interrompe questo percorso e quanto incide sulla redditività dello studio, prima di aumentare la spesa pubblicitaria.` : `Per aumentare il numero di ${goal}, partirei da un dato semplice. Quante delle ultime dieci richieste si sono trasformate in ${result}?

In Aura Consulting analizziamo il costo di acquisizione e il margine che resta su ogni vendita, prima di suggerire di investire di più in pubblicità.`}

Vorrei prepararvi gratuitamente una scheda con tre verifiche pratiche per ${business}.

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
    offer:"Scheda gratuita con tre verifiche pratiche per "+title+" e confronto di 15 minuti."};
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


export function reminder(l,step) {
  const [,goal,result]=sectors.find(([re])=>re.test(l.sector || l.name || ""));
  const medical=goal==="nuovi pazienti";
  const texts=[
    null,
    medical ? "Un esempio delle verifiche che vi proponevo. Prendete le ultime dieci richieste e distinguete chi non ha prenotato da chi ha prenotato ma non si è presentato. Nel primo caso guarderei come viene gestita la richiesta, nel secondo come viene confermata la visita." : `Un esempio delle verifiche che vi proponevo. Tra le richieste che non si sono trasformate in ${result}, quante si sono fermate prima del primo contatto e quante dopo la proposta? La risposta aiuta a capire dove intervenire.`,
    medical ? "Due mesi con lo stesso numero di prime visite possono dare risultati molto diversi. Per capirne il motivo, nel nostro Aura Check-Up™ confrontiamo anche i piani di cura accettati e il margine che rimane dopo i costi dello studio." : "Due campagne possono generare lo stesso numero di richieste e lasciare margini molto diversi. Per confrontarle, partirei da quanto resta di ogni vendita dopo i costi diretti e la spesa per acquisire il cliente.",
    "Vi scrivo un’ultima volta. Se più avanti vorrete rivedere il percorso dalla prima richiesta "+(medical?"alla visita":"alla vendita")+", vi basterà rispondere a questa email. Vi preparerò volentieri la scheda gratuita."
  ];
  const question=["","Vi sarebbe utile ricevere la scheda con le altre due verifiche?","Se preferite parlarne, possiamo dedicare 15 minuti a un esempio concreto. Vi interessa?",""];
  return ["Buongiorno,",texts[step],question[step],"Un saluto,\nClaudia\nAura Consulting"].filter(Boolean).join("\n\n");
}
