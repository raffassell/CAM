import test from "node:test";
import assert from "node:assert/strict";
import { lead, consent, day } from "./core.js";
import {
  batch,
  plan,
  rome,
  permissionText,
  importForms,
  proposal,
  snapshot,
} from "./daily.js";
import { registry, template } from "./registry.js";
import { checkMail, mailbox, discover } from "./sources.js";
const t = Date.parse("2026-03-29T10:00:00Z");
const contact = (i) =>
  consent(
    lead({
      email: "info" + i + "@example.com",
      name: "Ristorante " + i,
      sector: "Ristorazione",
    }),
    "Consenso",
    "Prova " + i,
  );
const setup = () => ({
  leads: Array.from({ length: 18 }, (_, i) => contact(i)),
  daily: { mode: "auto" },
});
test("mezzogiorno italiano, pausa predefinita e cap 10 o 15", () => {
  const d = setup();
  assert.equal(batch(d, t - 1).length, 0);
  assert.equal(batch(d, t).length, 10);
  d.daily.limit = 15;
  d.usage = { Gmail: [t - 1000, t - day - 1000] };
  assert.equal(batch(d, t).length, 14);
  assert.equal(batch(d, t + 7 * 3600000).length, 0);
  delete d.daily;
  assert.equal(batch(d, t).length, 0);
});
test("conferma solo per le bozze scelte, scadenza, nessuna sostituzione", () => {
  const d = setup();
  d.daily.mode = "review";
  d.approval = { date: rome(t), items: d.leads.slice(0, 2).map(snapshot) };
  assert.equal(batch(d, t).length, 2);
  d.leads[0].name = "Altra attività";
  assert.equal(batch(d, t).length, 1);
  assert.equal(batch(d, t + day).length, 0);
  d.leads[1] = consent(d.leads[1], "Opposizione", "stop");
  assert.equal(batch(d, t).length, 0);
});
test("esclude pubblici, dati mancanti, revoche e doppi invii", () => {
  for (const patch of [
    { history: [] },
    { reply: "sì" },
    { hold: true },
    { pending: 1 },
    { sent: 1 },
    { active: true },
    { email: "errata" },
    { stage: 2 },
    { permission: "Disiscrizione" },
    { formMissing: true },
  ]) {
    const d = setup();
    Object.assign(d.leads[0], patch);
    assert.equal(plan(d).total, 17);
  }
  const d = setup();
  d.leads.push({ ...d.leads[0] });
  assert.equal(plan(d).total, 17);
  assert.match(proposal(d.leads[2]).body, /prenotazioni/);
});
test("registro CSV, revoca prioritaria e prova necessaria", () => {
  const a = registry(
    template +
      "\nAzienda A;Hotel;a@example.org;Consenso;02/02/2025;fiera;id1\nAzienda A;Hotel;a@example.org;Opposizione;;;\nAzienda B;Hotel;b@example.org;Consenso;02/02/2025;fiera;\nAzienda C;Hotel;c@example.org;Consenso;02/02/2025;fiera;id3",
    [],
  );
  assert.equal(a.added, 1);
  assert.equal(a.stopped, 1);
  assert.equal(a.skipped, 2);
  assert.equal(plan(a).total, 1);
});
test("Moduli, solo email verificata e consenso facoltativo specifico, cancellazione e revoca", () => {
  const d = {
    daily: {
      form: "testformid",
      sender: "Studio",
      privacy: "https://example.org/privacy",
    },
    leads: [],
  };
  const f = {
    settings: { emailCollectionType: "VERIFIED" },
    items: ["Azienda", "Settore", permissionText(d.daily)].map((title, i) => ({
      title,
      questionItem: {
        question: {
          questionId: "" + i,
          choiceQuestion: {
            type: "CHECKBOX",
            options: [{ value: "Acconsento" }],
          },
        },
      },
    })),
  };
  const r = {
    respondentEmail: "test@example.com",
    responseId: "id",
    lastSubmittedTime: "2025-01-15T12:00:00Z",
    answers: ["Prova", "Hotel", "Acconsento"].map((value) => ({
      textAnswers: { answers: [{ value }] },
    })),
  };
  assert.throws(() => importForms(d, { ...f, settings: {} }, [r]));
  assert.equal(importForms(d, f, [r]), 1);
  assert.equal(importForms(d, f, [r]), 0);
  assert.equal(plan(d).total, 1);
  importForms(d, f, []);
  assert.equal(plan(d).total, 0);
  delete r.answers[2];
  importForms(d, f, [r]);
  assert.equal(d.leads[0].permission, "Disiscrizione");
});
test("Wikidata Ragusa, niente consenso implicito, niente duplicati", async () => {
  const d = { leads: [], daily: { city: "Ragusa", sector: "Q27686" } };
  const api = async (u) => {
    assert.match(u, /Q13674/);
    return {
      results: {
        bindings: [
          {
            org: { value: "https://wikidata.org/entity/Q123" },
            orgLabel: { value: "Hotel Blu" },
            email: { value: "mailto:info@example.org" },
          },
        ],
      },
    };
  };
  assert.equal(await discover(d, api), 1);
  assert.equal(await discover(d, api), 0);
  assert.equal(plan(d).total, 0);
});
test("caselle aziendali esplicite e controlli MX", async () => {
  const html =
    '<a href="mailto:info@other.org"></a><a href="mailto:luca@example.org"></a><a href="mailto:info@example.org"></a>';
  assert.equal(mailbox(html, "https://www.example.org"), "info@example.org");
  const l = contact(3);
  assert(!(await checkMail(l, async () => [{ exchange: "." }])));
  assert(await checkMail(l, async () => [{ exchange: "mx.example.org" }]));
});
test("Aura · testo fisso per dentisti, nessun link o nota privata", async () => {
  const { drafts } = await import("./core.js");
  const l = {
    name: "Studio Aurora",
    sector: "Odontoiatria",
    variant: "A",
    notes: "riservato",
    site: "https://example.org",
  };
  const a = proposal(l),
    b = proposal({ ...l, variant: "B" });
  assert.equal(a.subject, b.subject);
  assert.equal(a.subject,"Un'idea per lo Studio Aurora");
  const old=proposal({...l,name:"Studio Dentistico Esempio - Dentista a Milano",brief:{line:"margini clinici"}});
  assert.equal(old.subject,"Un'idea per lo Studio Esempio");
  assert.equal(old.body,a.body);
  assert.ok(a.body.endsWith("Un saluto,\nClaudia\nAura Consulting"));
  assert.equal(a.body, b.body);
  assert.equal(drafts(l).body, a.body);
  for (const x of [
    "Claudia di Aura Consulting",
    "nuovi pazienti",
    "Posso inviarvela nei prossimi giorni?",
    "15 minuti",
    "redditività",
  ])
    assert(a.body.includes(x));
  assert.doesNotMatch(
    JSON.stringify(drafts(l)),
    /https?:|www\.|riservato|gestione social/i,
  );
});

import {scheduledRoom,writtenBatch} from "./daily.js";
test("Fasce italiane, estate, inverno, fine settimana e tentativi ripetuti",()=>{
 const at=s=>Date.parse(s+"Z");
 const now=at("2026-12-14T08:15");
 const d={daily:{mode:"scheduled",maps:true},leads:Array.from({length:12},(_,i)=>contact(i)),usage:{Gmail:[]}};
 assert.equal(batch(d,now).length,3);
 assert.equal(batch(d,now-1).length,0);
 assert.equal(batch(d,now+45*60000).length,3);
 assert.equal(batch(d,now-day).length,0);
 assert.equal(batch(d,at("2026-07-06T07:15")).length,3);
 for(const [stamp,n] of [["08:15",3],["09:30",2],["10:45",2],["14:30",3]]){
   const t=at("2026-12-14T"+stamp);
   assert.equal(scheduledRoom(d,t),n);
   d.usage.Gmail.push(...Array(n).fill(t));
   assert.equal(batch(d,t+1000).length,0);
 }
 assert.equal(scheduledRoom(d,now+day-1),0);
});
test("Prova comune solo CSV esatto, nessun consenso ereditato da Maps o ripristinato dopo STOP",()=>{
 const rows=["Uno","Due","Tre"].map(name=>({name,email:name.toLowerCase()+"@example.org"}));
 const old=[lead(rows[0]),consent(lead(rows[1]),"Disiscrizione","STOP"),lead({name:"Maps",email:"maps@example.org"})];
 const r={date:"2025-01-01",ref:"Registro mail",confirmed:true};
 const out=writtenBatch(rows,old,r);
 assert.equal(out.count,2);
 assert.equal(out.leads.length,4);
 assert.equal(out.leads.filter(l=>l.permission==="Consenso").length,2);
 assert.equal(out.leads.find(l=>l.name==="Due").permission,"Disiscrizione");
 assert.ok(!out.leads.find(l=>l.name==="Maps").permission);
 for(const bad of [{confirmed:false},{date:"2099-01-01"}])
 assert.ok(!writtenBatch(rows,old,{...r,...bad}).valid);
});

import {existingBatch} from "./daily.js";
test("Archivio esistente, anche Maps, senza duplicare o riattivare STOP",()=>{
 const a=lead({name:"Studio Uno",email:"uno@example.org",source:"Google Maps · Apify"});
 const b=consent(lead({name:"Studio Due",email:"due@example.org"}),"Disiscrizione","STOP");
 const all=[a,b];
 assert.equal(existingBatch(all).ids.length,1);
 assert.equal(existingBatch(all).leads[0].permission,undefined);
 assert.equal(existingBatch(all,[a.id],true).ids.length,0);
 const updated=existingBatch(all,[],true);
 assert.deepEqual(updated.ids,[a.id]);
 assert.equal(plan({leads:updated.leads}).total,1);
 assert.equal(updated.leads[1],b);
 assert.equal(existingBatch(updated.leads,[],true).ids.length,0);
});

test("14 dicembre, orari reali di GitHub, ripartenze e nessun doppione",()=>{
 const d={daily:{mode:"scheduled",maps:true},leads:Array.from({length:15},(_,i)=>contact(i)),usage:{Gmail:[]}};
 const seen=new Set();
 for(const [stamp,n] of [["02:11",0],["08:57",3],["09:47",2],["10:37",0],["11:38",2],["14:20",0],["15:29",3],["19:47",0]]){
   const t=Date.parse("2026-12-14T"+stamp+"Z");
   const q=batch(d,t);
   assert.equal(q.length,n);
   for(const l of q){
     assert.ok(!seen.has(l.id)&&batch(d,t).includes(l));
     seen.add(l.id); l.sent=t; d.usage.Gmail.push(t);
   }
   assert.equal(batch(d,t+1000).length,0);
 }
 assert.equal(seen.size,10);
});
test("Recupero parziale, tetto mobile, chiusura alle 18 estiva e invernale",()=>{
 const t=Date.parse("2026-12-15T16:59:59Z");
 const d={usage:{Gmail:[t-day+1,t-3600000,t-3600000]}};
 assert.equal(scheduledRoom(d,t),7);
 assert.equal(scheduledRoom(d,t+1),8);
 assert.equal(scheduledRoom(d,t+1000),0);
 assert.equal(scheduledRoom({},Date.parse("2026-07-06T16:00Z")),0);
 assert.equal(scheduledRoom({},Date.parse("2026-07-06T15:59Z")),10);
});
