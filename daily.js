import { proposal } from "./core.js";
export { proposal };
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
export function reason(l, all) {
  if(l.aura||l.booking)return "Percorso Aura o Cal.com";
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
  if (c.maps && c.mode === "scheduled") return p.ready.slice(0,scheduledRoom(d,t));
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

// Soglie cumulative in ora italiana. Gli arretrati scadono alle 18.
export function slot(t) {
  const date = rome(t);
  if ([0,6].includes(new Date(date).getUTCDay())) return null;
  const minute = clock(t)*60 + new Date(t).getUTCMinutes();
  if (minute < 555 || minute >= 1080) return null;
  const limit = minute >= 930 ? 10 : minute >= 705 ? 7 : minute >= 630 ? 5 : 3;
  return {key:date,limit};
}
export function scheduledRoom(d,t=Date.now()){
  const current=slot(t);
  if (!current) return 0;
  const attempts=d.usage?.Gmail || [];
  const today=attempts.filter(x=>rome(x)===current.key).length;
  const rolling=attempts.filter(x=>x>t-day || rome(x)===current.key).length;
  return Math.max(0,Math.min(10-rolling,current.limit-today));
}

export function writtenBatch(rows,existing,record){
  const fresh=unique(rows,existing).map(lead);
  const all=[...fresh,...existing];
  const restricted=new Set(),counts=new Map();
  for(const l of all){
    const e=address(l.email);
    counts.set(e,(counts.get(e)||0)+1);
    for(const h of l.history||[]) if(["Disiscrizione","Opposizione","Revoca"].includes(h.status))
      restricted.add(address(h.email));
  }
  const emails=new Set(rows.map(l=>address(l.email)).filter(Boolean));
  const eligible=all.filter(l=>{
    const e=address(l.email);
    return emails.has(e)&&counts.get(e)===1&&!restricted.has(e)&&!l.permission&&!l.history?.length&&
      !l.formId&&!l.hold&&!l.sent&&!l.pending&&!l.active&&!l.reply&&l.stage<2;
  });
  const date=record?.date;
  const valid=!!(record?.confirmed===true && /^\d{4}-\d\d-\d\d$/.test(date) &&
    Number.isFinite(Date.parse(date)) && new Date(date).toISOString().slice(0,10)===date && date<=rome(Date.now()));
  const selected=new Set(eligible);
  return {count:eligible.length,valid,leads:valid?all.map(l=>selected.has(l)?
    consent(l,"Consenso","Dichiarazione operatore · Aura Consulting · email commerciali · "+date+" · "+address(l.email)):l):all};
}

export function existingBatch(leads,excluded=[],confirmed=false){
  const next=leads.slice(),ids=[],skip=new Set(excluded);

  const blocked=new Set(),counts=new Map();
  for(const l of leads){
    const e=address(l.email);
    counts.set(e,(counts.get(e)||0)+1);
    for(const h of l.history||[]) if(["Disiscrizione","Opposizione","Revoca"].includes(h.status))
      blocked.add(address(h.email));
  }
  leads.forEach((l,i)=>{
    const email=address(l.email);
    if(!email||counts.get(email)!==1||blocked.has(email)||skip.has(l.id)||l.permission||
      l.history?.length||l.formId||l.authorized||l.hold||l.sent||l.pending||l.active||l.reply||l.meeting||l.stage>=2||l.mxFailed)return;
    const updated=consent(l,"Consenso","Dichiarazione operatore · Aura Consulting · email commerciali · "+email);
    // Indirizzi doppi e opposizioni sono già verificati negli indici del lotto.
    if(reason(updated,[updated]))return;
    ids.push(l.id);
    if(confirmed===true) next[i]=updated;
  });
  return {leads:next,ids};
}

export function followStep(l, all, t=Date.now()) {
  if (!l.firstOnly || !l.sent || !l.subject?.trim() || l.stage!==2 ||
      l.replyAt || l.followed || l.followStop || t-l.sent>=30*day ||
      (l.sentTo && l.sentTo!==l.email) || !slot(t)) return 0;
  // Riutilizza i controlli del primo contatto mantenendo l'identità per i duplicati.
  const candidate={...l,sent:null,stage:0};
  if (reason(candidate,all.map(x=>x===l?candidate:x))) return 0;
  if (!l.followOne) return t-l.sent>=4*day ? 1 : 0;
  if (l.followTwo) return t-l.sent>=17*day && t-l.followTwo>=4*day ? 3 : 0;
  return t-l.sent>=10*day && t-l.followOne>=4*day ? 2 : 0;
}
