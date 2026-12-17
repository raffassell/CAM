import test from 'node:test'
import assert from 'node:assert/strict'
import {params,adId,csvAds,groups} from './library.js'
import {execute,run} from './library-worker.js'
const query={country:'IT',status:'ACTIVE',term:'dentista',platform:'INSTAGRAM',media:'VIDEO'}
test('Meta filtri e ID grandi',()=>{
 assert.equal(params(query).get('search_terms'),'dentista')
 assert.equal(params({...query,page:true,term:'12345678901234567'}).get('search_page_ids'),'[12345678901234567]')
 assert.throws(()=>params({...query,page:true}))
 assert.equal(adId('https://www.facebook.com/ads/library/?id=123&token=secret'),'123')
 assert.equal(adId('https://fake.com/ads/library/?id=123'),'')
})
test('CSV e confronto',()=>{
 const rows=[{name:'=pericolo',id:'1'},{name:'=PERICOLO',id:'2'}]
 assert.equal(groups(rows).length,1)
 assert.match(csvAds(rows),/'=pericolo/)
})
test('Meta ignora snapshot e paging con token',async()=>{
 const x=await execute({query},{META_ADS_TOKEN:'privato'},async(u,o)=>{
 assert.ok(!u.includes('privato'));assert.equal(o.headers.Authorization,'Bearer privato')
 return Response.json({data:Array(2).fill({id:'55',page_name:'ABC',ad_snapshot_url:'privato'}),paging:{next:'privato'}})})
 assert.equal(x.rows.length,1);assert.ok(!JSON.stringify(x).includes('privato'))
})
test('servizi mancanti ed errori senza dati privati',async()=>{
 assert.match((await execute({query},{})).error,/TOKEN/)
 assert.match((await execute({query},{META_ADS_TOKEN:'x'},async()=>Response.json({error:{code:190,message:'privato'}}))).error,/190/)
})
test('salvataggio preserva modifiche simultanee e non ripete chiamate',async()=>{
 let row={data:{ads:{job:{state:'queued',id:'1',query}}},rev:1},calls=0
 const db={from(){return this},eq(){return this},single(){return {data:structuredClone(row)}},select(){if(this.next){row=this.next;this.next=null;return {data:[row]}}return this},update(v){this.next=v;return this}}
 for(let i=0;i<2;i++)await run(db,{META_ADS_TOKEN:'test'},async()=>{calls++;row.rev++;row.data.leads=['nuovo'];return Response.json({data:[]})})
 assert.equal(calls,1);assert.equal(row.data.leads[0],'nuovo');assert.equal(row.data.ads.job.state,'done')
})
