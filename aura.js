import { day, lead, allowed, consent, valid } from "./core.js";
export const calendar = "https://cal.com/aura-consulting-meet/30min";
export const days = [0, 1, 3, 5, 7, 10, 14];
export const areas = {
  volume: [
    "volume di nuove richieste",
    "Quante richieste in più potrebbe gestire lo studio con gli orari attuali?",
    "contare gli spazi disponibili per le prime visite prima di aumentare la spesa",
  ],
  agenda: [
    "richieste e prenotazioni",
    "Quante richieste ricevono una risposta mentre la persona sta ancora cercando una disponibilità?",
    "segnare il tempo di risposta e proporre due orari precisi",
  ],
  presenze: [
    "appuntamenti e presenze",
    "Quante persone confermano la visita ma poi non si presentano?",
    "chiedere conferma il giorno prima e rendere semplice riprogrammare",
  ],
  piani: [
    "prime visite e piani accettati",
    "Quante prime visite si chiudono con un prossimo passo chiaro per la persona?",
    "concordare quando chiarire eventuali dubbi sul piano proposto",
  ],
  margini: [
    "redditività dello studio",
    "Quanto resta di un percorso una volta sottratti i costi diretti e di acquisizione?",
    "confrontare il margine per ora di lavoro di due percorsi diversi",
  ],
};
export function mail(l, i) {
  const [topic, question, idea] = areas[l.aura.area] || areas.agenda;
  const lines = [
    [
      "Il tuo Aura Check-Up™",
      `Dal tuo Check-Up emerge un punto da approfondire per lo studio: ${topic}.\n\n${question} Durante la diagnosi gratuita partiamo da qui e scegliamo insieme un dato da monitorare.`,
    ],
    [
      "Una verifica da fare questa settimana",
      `Riprendiamo il tema del Check-Up: ${topic}. Una prova semplice è ${idea}. Ripetila per una settimana e confronta i risultati con quella precedente.`,
    ],
    [
      "Quanto vale un miglioramento per lo studio?",
      `Per stimare l’effetto economico di un cambiamento, partirei dal margine. Ad esempio, due percorsi aggiuntivi con 300 € di margine ciascuno valgono 600 € prima dei costi fissi. È un esempio. In call possiamo rifare il calcolo con i tuoi dati.`,
    ],
    [
      "Come funziona il Protocollo Aura 90™",
      `Partiamo dalla priorità emersa nel tuo Check-Up (${topic}), misuriamo il punto di partenza e scegliamo una modifica da provare. Verifichiamo poi l’effetto sui margini prima di decidere quanto investire in acquisizione.`,
    ],
    [
      "Un esempio da portare in agenda",
      `Immagina che su 20 appuntamenti si presentino 15 persone. Passare da 15 a 17 significa due visite in più a parità di prenotazioni. Quale passaggio conviene misurare nel tuo studio? Partiremo da questa domanda: ${question}`,
    ],
    [
      "Cosa serve per la diagnosi?",
      `Bastano 30 minuti e i dati aggregati del tuo Check-Up. Non occorrono nomi o cartelle dei pazienti. Sceglieremo insieme una verifica pratica su ${topic}.`,
    ],
    [
      "Un ultimo invito per il tuo Check-Up",
      `Concludo qui i messaggi dedicati al tuo Check-Up. Se vuoi confrontarti su ${topic}, puoi ancora scegliere l’orario più comodo per una diagnosi gratuita.`,
    ],
  ];
  const [subject, text] = lines[i];
  return {
    subject,
    body: `Buongiorno${l.aura.first ? " " + l.aura.first : ""},\n\nsono Claudia di Aura Consulting. ${text}\n\nPrenota la diagnosi gratuita di 30 minuti\n${calendar}\n\nUn saluto,\nClaudia\nAura Consulting\n\nPer non ricevere altri messaggi rispondi STOP.`,
  };
}
const norm = (s) =>
  String(s || "")
    .trim()
    .toLowerCase();
export function ingestAura(d, now = Date.now()) {
  for (const e of d.auraInbox || []) {
    const email = norm(e.email);
    if (!valid(email)) continue;
    let l = d.leads.find((x) => norm(x.email) === email);
    if (!l) {
      l = lead({
        name: e.studio || e.nome || email,
        email,
        source: e.type === "cal" ? "Cal.com" : "Aura Check-Up",
        phone: e.telefono || "",
        sector: e.sector || "",
      });
      d.leads.unshift(l);
    }
    l.active = false;
    l.followStop = true;
    if (e.type === "cal") {
      d.calSeen = now;
      if (l.booking?.at >= e.at) continue;
      l.booking = { at: e.at, status: e.status, uid: e.uid };
      if (e.status === "cancelled") {
        l.meeting = null;
      } else {
        l.meeting = e.start;
        if (l.stage < 3) l.stage = 3;
      }
      continue;
    }
    const a = (l.aura ??= { sent: [], created: now, first: e.nome });
    if (e.stop) {
      Object.assign(l, consent(l, "Disiscrizione", "Aura Check-Up"));
      a.stop = true;
      continue;
    }
    if (e.type !== "complete" || a.completed || !Object.hasOwn(areas, e.area))
      continue;
    Object.assign(a, {
      completed: now,
      area: e.area,
      first: e.nome || a.first,
      studio: e.studio,
      sector: e.sector,
      score: e.score,
      ref: e.id,
    });
    if (l.stage < 2) l.stage = 1;
    if (
      e.marketing === true &&
      e.proof &&
      !(l.history || []).some((h) =>
        ["Disiscrizione", "Revoca", "Opposizione"].includes(h.status),
      )
    ) {
      Object.assign(l, consent(l, "Consenso", e.proof));
      a.proof = e.proof;
    }
  }
  d.auraInbox = [];
}
export function status(l, d) {
  const a = l.aura;
  if (l.booking?.status === "cancelled") return "Call annullata";
  if (l.meeting || l.booking) return "Call prenotata";
  if (l.reply || l.replyAt) return "Risposta";
  if (a.pending || l.pending) return "Verifica invio";
  if (a.stop || l.hold || l.stage >= 3 || l.formMissing) return "Sospesa";
  if (!a.completed) return "Iniziato";
  if (a.sent.length >= days.length) return "Completata";
  if (
    !a.proof ||
    l.proof !== a.proof ||
    !allowed(l, d.leads) ||
    d.leads.some((x) => x !== l && norm(x.email) === norm(l.email))
  )
    return "Solo registrazione";
  return "In sequenza";
}
export function due(l, d, t) {
  if (status(l, d) !== "In sequenza") return false;
  const a = l.aura,
    i = a.sent.length;
  return t >= a.completed + days[i] * day && (!i || t >= a.sent[i - 1] + day);
}
