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
