import { allowed, day, valid, score, lead, consent, unique } from "./core.js";
export const defaults = {
  mode: "pause",
  limit: 10,
  city: "Ragusa",
  sector: "hotel",
  rss: false,
  form: "",
  sender: "",
  privacy: "",
  local: false,
};
export function config(d) {
  const c = { ...defaults, ...d.daily };
  return { ...c, limit: [10, 15].includes(+c.limit) ? +c.limit : 10 };
}
export const rome = (t) =>
  new Date(t).toLocaleDateString("sv-SE", { timeZone: "Europe/Rome" });
export const clock = (t) =>
  +new Date(t).toLocaleTimeString("en-GB", {
    timeZone: "Europe/Rome",
    hour: "2-digit",
    hourCycle: "h23",
  });
export const permissionText = (c) =>
  "Acconsento a ricevere via email proposte commerciali di " +
  c.sender +
  " sui servizi di marketing. Posso revocare il consenso in qualsiasi momento rispondendo STOP. Informativa " +
  c.privacy;
export function address(s) {
  const e = String(s || "")
    .trim()
    .toLowerCase();
  return valid(e) &&
    e.length <= 254 &&
    e.split("@")[0].length <= 64 &&
    !/(^\.|\.\.|\.@|@-|-\.)/.test(e) &&
    e
      .split("@")[1]
      .split(".")
      .every((x) => x.length <= 63 && !x.startsWith("-") && !x.endsWith("-"))
    ? e
    : "";
}
const clean = (s) =>
  String(s || "")
    .trim()
    .replace(/\s+/g, " ");
function safe(s) {
  return (
    /^[\p{L}\p{M}\d &'.(),’+–-]{2,75}$/u.test(s) &&
    !/\bwww\.|https?|\.\w{2,}\b/i.test(s)
  );
}
export function proposal(l) {
  const name = clean(l.name),
    sector = clean(l.sector),
    a = l.variant === "A";
  const subject = (a ? "Una proposta per " : "Un test per ") + name;
  const topic = sector ? " nel settore " + sector : "";
  const goal = /ristora|pizzeria|trattoria|bistrot|hotel|alberg|turism/i.test(
    sector,
  )
    ? "prenotazioni confermate"
    : /dent|clinica|estetic|parrucch|salone/i.test(sector)
      ? "appuntamenti confermati"
      : /commerce|retail|negozio/i.test(sector)
        ? "ordini completati"
        : "richieste qualificate";
  const offer = a
    ? "un mini-audit con tre interventi prioritari"
    : "un test di due messaggi pubblicitari per confrontare il costo per risultato";
  const body =
    "Buongiorno team " +
    name +
    ",\n\nmi occupo di campagne digitali e gestione di progetti marketing. Per " +
    name +
    " proporrei " +
    offer +
    ".\n\nPer misurare il risultato" +
    topic +
    " partirei da un dato concreto, il costo per ottenere " +
    goal +
    ". " +
    (a
      ? "Verificherei dove si interrompe il percorso tra annuncio e contatto."
      : "Confronterei i due messaggi a parità di pubblico e budget.") +
    "\n\nPosso inviarvi una breve proposta con i passaggi e le metriche da seguire?";
  return { subject, body, offer };
}
export function reason(l, all) {
  if (
    l.sent ||
    l.stage >= 2 ||
    l.pending ||
    l.reply ||
    l.active ||
    l.meeting ||
    l.hold ||
    l.formMissing
  )
    return "Esclusi o già gestiti";
  if (!address(l.email) || address(l.email) !== l.email.toLowerCase())
    return "Email mancante o non valida";
  if (
    !allowed(l, all) ||
    !l.history?.some(
      (h) =>
        h.status === "Consenso" &&
        h.email === l.authorized &&
        h.proof === l.proof &&
        h.at > 0,
    )
  )
    return "Senza consenso valido";
  if (!safe(clean(l.name)) || (l.sector && !safe(clean(l.sector))))
    return "Dati incompleti";
  if (all.some((x) => x !== l && address(x.email) === address(l.email)))
    return "Duplicati";
  if (l.mxFailed) return "Dominio da verificare";
  return "";
}
export function plan(d, t = Date.now()) {
  const c = config(d),
    all = d.leads,
    counts = {},
    ready = [];
  const used = (d.usage?.Gmail || []).filter(
    (v) => v > t - day || rome(v) === rome(t),
  ).length;
  const room = Math.max(0, c.limit - used);
  for (const l of all) {
    const why =
      l.formId && l.formId !== c.form ? "Modulo non collegato" : reason(l, all);
    if (why) {
      counts[why] = (counts[why] || 0) + 1;
      continue;
    }
    ready.push(l);
  }
  ready.sort((a, b) => score(b) - score(a) || a.created - b.created);
  return {
    counts,
    room,
    used,
    ready: ready.slice(0, room),
    total: ready.length,
  };
}
export function snapshot(l) {
  return JSON.stringify([
    l.id,
    l.email,
    l.name,
    l.sector,
    l.variant,
    l.history?.[0]?.at,
    l.proof,
    proposal(l),
  ]);
}
export function batch(d, t = Date.now()) {
  const c = config(d),
    p = plan(d, t);
  if (c.mode === "auto" && clock(t) >= 12 && clock(t) < 19) return p.ready;
  if (c.mode === "review" && d.approval?.date === rome(t))
    return d.leads
      .filter(
        (l) => d.approval.items.includes(snapshot(l)) && !reason(l, d.leads),
      )
      .slice(0, p.room);
  return [];
}
export function importForms(d, form, entries) {
  const c = config(d);
  if (
    !c.form ||
    !c.sender?.trim() ||
    !/^https:\/\/\S+$/.test(c.privacy) ||
    form.settings?.emailCollectionType !== "VERIFIED"
  )
    throw Error("modulo");
  function question(title) {
    const items = form.items.filter((i) => i.title === title);
    if (items.length !== 1 || !items[0].questionItem?.question?.questionId)
      throw Error("campi");
    return items[0].questionItem.question;
  }
  const org = question("Azienda"),
    sector = question("Settore"),
    ok = question(permissionText(c));
  if (
    ok.choiceQuestion?.type !== "CHECKBOX" ||
    ok.required ||
    ok.choiceQuestion.options.length !== 1 ||
    ok.choiceQuestion.options[0].value !== "Acconsento"
  )
    throw Error("consenso");
  let added = 0;
  const seen = new Set();
  for (const l of d.leads) if (l.formId) l.formMissing = true;
  entries = [...entries].sort(
    (a, b) => Date.parse(b.lastSubmittedTime) - Date.parse(a.lastSubmittedTime),
  );

  for (const r of entries) {
    const val = (q) =>
      r.answers?.[q.questionId]?.textAnswers?.answers?.[0]?.value;
    const email = address(r.respondentEmail),
      at = Date.parse(r.lastSubmittedTime);
    if (
      !email ||
      !r.responseId ||
      !Number.isFinite(at) ||
      at > Date.now() + 60000
    )
      continue;
    if (seen.has(email)) continue;
    seen.add(email);
    const existing = d.leads.find((l) => address(l.email) === email);
    if (val(ok) !== "Acconsento") {
      if (
        existing?.formId === c.form &&
        existing.permission === "Consenso" &&
        at >= existing.formAt
      )
        Object.assign(
          existing,
          consent(
            existing,
            "Disiscrizione",
            "Revoca dal modulo " + r.responseId,
          ),
        );
      continue;
    }
    if (
      existing?.formId === c.form &&
      existing.formResponse === r.responseId &&
      existing.proof?.startsWith(permissionText(c) + " · ")
    )
      existing.formMissing = false;
    if (
      existing?.permission ||
      existing?.history?.length ||
      existing?.sent ||
      existing?.pending ||
      existing?.reply
    )
      continue;
    const fields = { name: clean(val(org)), sector: clean(val(sector)), email };
    if (!fields.name || !fields.sector) continue;
    if (!existing && !unique([fields], d.leads).length) continue;
    const l = existing || lead(fields);
    Object.assign(
      l,
      fields,
      {
        formId: c.form,
        formAt: at,
        formResponse: r.responseId,
        formMissing: false,
      },
      { source: "Modulo verificato" },
    );
    Object.assign(
      l,
      consent(
        l,
        "Consenso",
        [
          permissionText(c),
          c.form,
          r.responseId,
          new Date(at).toISOString(),
        ].join(" · "),
      ),
    );
    if (!existing) d.leads.unshift(l);
    added++;
  }
  return added;
}
