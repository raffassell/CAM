import { day } from "./core.js";
import { link } from "./revenue.js";
export function phone(value) {
  const s = String(value || "")
    .replace(/[().\s-]/g, "")
    .replace(/^00/, "+");
  if (/^\+[1-9]\d{7,14}$/.test(s)) return s.slice(1);
  if (/^39[03]\d{8,9}$/.test(s)) return s;
  return /^[03]\d{8,9}$/.test(s) ? "39" + s : "";
}
export function ready(l, all) {
  const n = phone(l.phone);
  return (
    !!n &&
    !l.hold &&
    !l.aura &&
    !l.ig &&
    !l.booking &&
    !l.meeting &&
    !l.sent &&
    !l.pending &&
    !l.active &&
    !l.reply &&
    l.stage < 2 &&
    !all.some(
      (v) =>
        phone(v.phone) === n &&
        (v.wa?.status ||
          v.sent ||
          v.active ||
          v.pending ||
          v.reply ||
          v.meeting ||
          v.booking ||
          v.hold ||
          v.stage >= 2 ||
          ["Opposizione", "Disiscrizione"].includes(v.permission)),
    )
  );
}
export function draft(l) {
  const focus = /dent|odont/i.test(l.sector)
    ? "quante richieste diventano prime visite"
    : /estet|fitness|palestr/i.test(l.sector)
      ? "quante richieste diventano appuntamenti"
      : "quanti contatti si trasformano in clienti";
  return (
    "Buongiorno, sono Claudia di Aura Revenue Partners. Per " +
    l.name +
    " partirei da un dato concreto, " +
    focus +
    ". Posso inviarvi un breve check-up gratuito con tre idee per migliorare questo passaggio tenendo sotto controllo costi e margini?"
  );
}
export const socialNets = ["linkedin", "facebook"];
export const sentStatus = (net) =>
  net === "linkedin" ? "Richiesta inviata" : "Messaggio inviato";
export function socialState(l, net) {
  const s = l.social91?.[net] || {};
  return {
    status: s.status || "Da contattare",
    at: s.at || null,
    history: Array.isArray(s.history) ? s.history : [],
  };
}
export function setSocial(l, net, status, now = Date.now()) {
  const prev = socialState(l, net);
  return {
    social91: {
      ...(l.social91 || {}),
      [net]: {
        status,
        at: now,
        history: [{ status, at: now }, ...prev.history].slice(0, 20),
      },
    },
    ...(status === "STOP"
      ? { hold: true, active: false }
      : status === "Non interessato"
        ? { hold: true }
        : {}),
  };
}
export function socialStopped(l) {
  return (
    ["Opposizione", "Disiscrizione"].includes(l.permission) ||
    l.wa?.status === "STOP" ||
    l.ig?.stop ||
    socialNets.some((net) => socialState(l, net).status === "STOP")
  );
}
export function socialDue(l, net, now = Date.now()) {
  const s = socialState(l, net);
  return (
    s.status === sentStatus(net) &&
    !!s.at &&
    now - s.at >= 4 * day &&
    !socialStopped(l) &&
    !l.reply &&
    !l.meeting
  );
}
export const socialFollowUps = (l, now = Date.now()) =>
  socialNets.filter((net) => socialDue(l, net, now));
export function socialQueue(l, net) {
  return (
    !!link(net, l[net]) &&
    socialState(l, net).status === "Da contattare" &&
    !l.hold &&
    !socialStopped(l)
  );
}
function focusOf(l) {
  return /dent|odont/i.test(l.sector || "")
    ? "quante richieste diventano prime visite"
    : /estet|fitness|palestr/i.test(l.sector || "")
      ? "quante richieste diventano appuntamenti"
      : "quanti contatti si trasformano in clienti";
}
function signalOf(l) {
  const f = l.scan?.flags;
  if (!f) return "";
  if (!f.Prenotazione)
    return " Ho notato che dal sito non si prenota online: è spesso lì che si perdono richieste già pronte.";
  if (!f.CTA)
    return " Ho notato che dal sito il primo passo per contattarvi non è immediato: è spesso lì che si perdono richieste già pronte.";
  return "";
}
export function draftFor(l, net, kind = "message") {
  const name = String(l.name || "").trim(),
    where = [l.sector, l.city].filter(Boolean).join(" · "),
    focus = focusOf(l),
    signal = signalOf(l);
  if (net === "linkedin" && kind === "note") {
    const short = name.length > 42 ? name.slice(0, 42).trim() + "…" : name;
    const text =
      "Buongiorno, sono Claudia di Aura Revenue Partners. Lavoro con realtà come " +
      short +
      (l.city ? " a " + l.city : "") +
      " su un dato concreto: " +
      focus +
      ". Mi farebbe piacere collegarci e, se utile, inviarle 3 idee gratuite. Grazie!";
    return text.length <= 300 ? text : text.slice(0, 297).trim() + "…";
  }
  if (net === "linkedin")
    return (
      "Buongiorno, sono Claudia di Aura Revenue Partners" +
      (where ? " e seguo realtà " + where : "") +
      ". Per " +
      name +
      " partirei da un dato concreto: " +
      focus +
      "." +
      signal +
      "\n\nPosso inviarle un breve check-up gratuito con tre idee per migliorare questo passaggio, tenendo sotto controllo costi e margini?\n\nGrazie,\nClaudia"
    );
  return (
    "Buongiorno " +
    name +
    "! Sono Claudia di Aura Revenue Partners." +
    signal +
    "\n\nMi occupo di aiutare attività come la vostra a capire " +
    focus +
    ", senza sprecare budget in campagne che non portano clienti veri.\n\nVi va se vi mando un breve check-up gratuito con tre idee concrete per " +
    name +
    "? Nessun impegno, solo spunti utili.\n\nGrazie!\nClaudia"
  );
}
