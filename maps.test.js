import test from "node:test";
import assert from "node:assert/strict";
import { target, maps, collect } from "./maps.js";
const db = () => ({leads:[],run:Date.now()});
const user = {isPaying:false,plan:{id:"Free",monthlyBasePriceUsd:0,monthlyUsageCreditsUsd:5}};
const limits = {current:{monthlyUsageUsd:1},limits:{maxMonthlyUsageUsd:5}};
const row = {title:"Studio Uno",countryCode:"IT",emails:["info@studio.example"]};
test("400 combinazioni, nessun ristorante, esclusi duplicati e schede senza email",()=>{
  const all=Array.from({length:400},(_,i)=>JSON.stringify(target(i)));
  assert.equal(new Set(all).size,400);
  assert.doesNotMatch(all.join(""),/ristorant/i);
  const d=db();
  assert.equal(collect([{...row,categoryName:"Ristorante"},{...row,countryCode:"FR"},{...row,emails:["x"]}],d,target(0)),0);
  assert.equal(collect([row,row],d,target(0)),1);
  assert.equal(collect([row],d,target(0)),0);
  assert.ok(!d.leads[0].permission);
});
test("nessun avvio se il piano o il credito non sono verificati",async()=>{
  for (const info of [{...user,isPaying:true},user,{}]) {
    const res=await maps(db(),"mock",async u=>({data:u.endsWith("/me")?info:{...limits,current:{monthlyUsageUsd:4.7}}}),()=>assert.fail());
    assert.match(res,/sospesa/);
  }
});
test("una sola ricerca al giorno anche con recupero differito",async()=>{
  const d=db();
  let starts=0;
  const api=async(u,o)=>{
    if(u.endsWith("/me"))return {data:user};
    if(u.endsWith("/limits"))return {data:limits};
    if(o.method==="POST"){
      starts++;
      assert.equal(JSON.parse(o.body).scrapeContacts,true);
      assert.match(u,/maxTotalChargeUsd=0.50/);
      return {data:{status:"RUNNING",id:"run1234"}};
    }
    if(u.includes("actor-runs/"))return {data:{status:"SUCCEEDED",defaultDatasetId:"dataset1234"}};
    return [row];
  };
  for(let i=0;i<3;i++)await maps(d,"mock",api,async()=>{});
  assert.equal(starts,1);
  assert.equal(d.leads.length,1);
  assert.equal(d.maps.index,1);
});

import {prepare} from "./prepare.js";
import {proposal} from "./core.js";
import {plan} from "./daily.js";
test("Analisi Maps senza dati identificativi a Gemini e nessun consenso implicito",async()=>{
 const d=db();
 collect([{...row,website:"https://studio.example"}],d,target(1));
 let input;
 const line="Proporrei di misurare il margine per ogni prima visita prenotata.";
 await prepare(d,async(_,v)=>{input=v;return JSON.stringify([line])},async()=>"<form></form>");
 assert.doesNotMatch(input,/studio.example|Studio Uno|@/);
 assert.equal(d.leads[0].brief.line,line);
 assert.ok(!proposal(d.leads[0]).body.includes(line));
 assert.equal(plan(d).total,0);
 assert.equal(await prepare(d,null),"");
});
test("Sito e AI indisponibili, bozza Aura",async()=>{
 const d=db();
 collect([row],d,target(0));
 await prepare(d,async()=>{throw Error()});
 assert.equal(d.leads[0].brief.status,"Sito non disponibile");
 assert.match(proposal(d.leads[0]).body,/Aura Consulting/);
});
test("Modello Aura per tutta la rotazione e settore libero",()=>{
 const results=["appuntamenti","prime visite","sopralluoghi","preventivi accettati","sopralluoghi","appuntamenti con i proprietari","trattamenti prenotati","prove su strada","abbonamenti","incarichi","vendite"];
 results.forEach((result,i)=>{
   const p=proposal({name:"Aurora",sector:i===10?"altro":target(i).sector,brief:{line:"nota privata"}});
   assert.equal(p.subject,"Un'idea per Aurora");
   assert.ok(p.body.includes("concretamente in "+result+"."));
   assert.ok(p.body.endsWith("Un saluto,\nClaudia\nAura Consulting"));
   assert.doesNotMatch(p.body,/nota privata/);
 });
});
