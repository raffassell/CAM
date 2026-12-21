import test from 'node:test'
import assert from 'node:assert/strict'
import {params,adId,csvAds,groups,normalize,safeCursor,safeSnapshot,metaError,variants,pushHistory,sameQuery,checkMedia,photoPlan,compressionSteps,dataUrlBytes,MEDIA_LIMITS,MEDIA_DATA_MAX,GIF_ORIGINAL_MAX} from './library.js'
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
 const csv=csvAds([{name:'ABC',id:'3',reach:1200,targetAges:'25-44',languages:'it',sector:'Dentale',client:'Bio Bene',hook:'Hook',lever:'Prezzo',outcome:'Testata'}])
 for(const v of ['Reach UE','Target','Lingue','Settore','Cliente','Hook','Leva','Esito','1200','Dentale','Bio Bene'])assert.ok(csv.includes(v),v)
})
test('Meta ignora snapshot e paging con token',async()=>{
 const x=await execute({query},{META_ADS_TOKEN:'privato'},async(u,o)=>{
 assert.ok(!u.includes('privato'));assert.equal(o.headers.Authorization,'Bearer privato')
 return Response.json({data:Array(2).fill({id:'55',page_name:'ABC',ad_snapshot_url:'privato'}),paging:{next:'privato'}})})
 assert.equal(x.rows.length,1);assert.ok(!JSON.stringify(x).includes('privato'))
})
test('paginazione: cursore validato, mai URL con token',async()=>{
 assert.equal(params(query,'AbC_123-xyz.=').get('after'),'AbC_123-xyz.=')
 assert.throws(()=>params(query,'https://graph.facebook.com/?access_token=privato'))
 assert.equal(safeCursor('a b&c'),'')
 assert.equal(safeCursor(42),'')
 const x=await execute({query,cursor:'cur1'},{META_ADS_TOKEN:'privato'},async(u)=>{
 assert.ok(u.includes('after=cur1'));assert.ok(!u.includes('access_token'))
 return Response.json({data:[{id:'7',page_name:'ABC'}],paging:{cursors:{after:'cur2'},next:'https://graph.facebook.com/x?access_token=privato'}})})
 assert.equal(x.cursor,'cur2');assert.ok(!JSON.stringify(x).includes('privato'))
})
test('normalize campi UE e snapshot ripulito',()=>{
 const a=normalize({id:'9',page_id:'5',page_name:'ABC',eu_total_reach:12345.6,target_ages:['25-34','35-44'],target_gender:'Women',target_locations:[{name:'Milano'},{name:'Roma'}],languages:['it'],ad_creative_link_descriptions:['Descrizione'],ad_snapshot_url:'https://www.facebook.com/ads/archive/render_ad/?id=9&access_token=privato&token=privato'},query)
 assert.equal(a.reach,12346);assert.equal(a.targetAges,'25-34 · 35-44');assert.equal(a.targetGender,'Women')
 assert.equal(a.targetLocations,'Milano · Roma');assert.equal(a.languages,'it');assert.equal(a.description,'Descrizione')
 assert.ok(a.snapshot.includes('id=9'));assert.ok(!a.snapshot.includes('privato'))
 assert.equal(normalize({id:'9',eu_total_reach:'x'},query).reach,null)
 assert.equal(safeSnapshot('https://fake.com/x?access_token=privato'),'')
 assert.equal(safeSnapshot('http://www.facebook.com/x'),'')
 assert.ok(params(query).get('fields').includes('eu_total_reach'))
})
test('varianti raggruppate per pagina e testo',()=>{
 const rows=[
  {id:'1',pageId:'5',name:'ABC',body:'Offerta  speciale!',title:'Titolo',reach:100,start:'2026-12-01'},
  {id:'2',pageId:'5',name:'ABC',body:'offerta speciale',title:'titolo',reach:900,start:'2026-12-10'},
  {id:'3',pageId:'6',name:'XYZ',body:'Offerta speciale',title:'Titolo',reach:50,start:'2026-12-01'},
  {id:'4',pageId:'5',name:'ABC',body:'',title:'',reach:null,start:''},
  {id:'5',pageId:'5',name:'ABC',body:'',title:'',reach:null,start:''}]
 const v=variants(rows)
 assert.equal(v.length,4)
 const g=v.find(a=>a.pageId==='5'&&a.variantCount===2)
 assert.equal(g.id,'2');assert.equal(g.reach,900)
})
test('errori Meta dettagliati senza messaggio grezzo',async()=>{
 assert.match(metaError(190,463),/190\/463.*scaduto/)
 assert.match(metaError(10,2332002),/identità/)
 assert.match(metaError(200),/Permessi/)
 assert.match(metaError(613),/Limite/)
 assert.match(metaError(100),/Parametri/)
 const x=await execute({query},{META_ADS_TOKEN:'x'},async()=>Response.json({error:{code:10,error_subcode:2332002,message:'privato'}}))
 assert.match(x.error,/10\/2332002/);assert.ok(!x.error.includes('privato'))
})
test('storico ricerche dedup e limite 8',()=>{
 let h=[]
 for(let i=0;i<10;i++)h=pushHistory(h,{...query,term:'t'+i},i)
 assert.equal(h.length,8);assert.equal(h[0].query.term,'t9')
 h=pushHistory(h,{...query,term:'t5'},99)
 assert.equal(h.length,8);assert.equal(h[0].at,99)
 assert.ok(sameQuery(query,{...query}));assert.ok(!sameQuery(query,{...query,term:'altro'}))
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
test('append paginazione deduplica e aggiorna cursore',async()=>{
 let row={data:{ads:{job:{state:'queued',id:'2',type:'meta',query,cursor:'cur1',append:true},latest:{rows:[{id:'1',name:'ABC'}],query,at:1,cursor:'cur1'}}},rev:1}
 const db={from(){return this},eq(){return this},single(){return {data:structuredClone(row)}},select(){if(this.next){row=this.next;this.next=null;return {data:[row]}}return this},update(v){this.next=v;return this}}
 await run(db,{META_ADS_TOKEN:'test'},async(u)=>{
  assert.ok(u.includes('after=cur1'))
  return Response.json({data:[{id:'1',page_name:'ABC'},{id:'2',page_name:'XYZ'}],paging:{cursors:{after:'cur2'},next:'privato'}})})
 assert.deepEqual(row.data.ads.latest.rows.map(a=>a.id),['1','2'])
 assert.equal(row.data.ads.latest.cursor,'cur2')
 assert.ok(!JSON.stringify(row.data.ads.latest).includes('privato'))
})

test('upload media validazione tipo dimensione estensione',()=>{
 assert.deepEqual(checkMedia({name:'foto.JPG',type:'image/jpeg',size:1000}),{kind:'image'})
 assert.deepEqual(checkMedia({name:'clip.mov',type:'video/quicktime',size:1000}),{kind:'video'})
 assert.match(checkMedia({name:'foto.exe',type:'image/jpeg',size:1000}).error,/Formato/)
 assert.match(checkMedia({name:'doc.pdf',type:'application/pdf',size:1000}).error,/Formato/)
 assert.match(checkMedia({name:'foto.png',type:'image/png',size:MEDIA_LIMITS.image+1}).error,/10 MB/)
 assert.match(checkMedia({name:'clip.mp4',type:'video/mp4',size:MEDIA_LIMITS.video+1}).error,/100 MB/)
 assert.match(checkMedia({name:'foto.png',type:'image/png',size:0}).error,/vuoto/)
})
test('upload media foto: piano compressione e budget data URL',()=>{
 assert.equal(photoPlan({type:'image/gif',size:GIF_ORIGINAL_MAX}),'gif-original')
 assert.equal(photoPlan({type:'image/gif',size:GIF_ORIGINAL_MAX+1}),'compress')
 assert.equal(photoPlan({type:'image/png',size:1000}),'compress')
 assert.equal(photoPlan({type:'image/jpeg',size:1000}),'compress')
 const steps=compressionSteps()
 assert.deepEqual(steps[0],{maxSide:1280,quality:0.8})
 for(let i=1;i<steps.length;i++){
   assert.ok(steps[i].maxSide<=steps[i-1].maxSide)
   assert.ok(steps[i].quality<steps[i-1].quality)
 }
 assert.equal(dataUrlBytes('data:image/jpeg;base64,'+'A'.repeat(100)),123)
 assert.equal(dataUrlBytes('https://example.com/a.jpg'),0)
 assert.equal(dataUrlBytes(''),0)
 assert.ok(MEDIA_DATA_MAX<=900*1024)
 assert.equal(MEDIA_LIMITS.video,100*1024*1024)
})
