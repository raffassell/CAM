import {read,analyze} from "./public.js";
import {plan,batch} from "./daily.js";
import {target} from "./maps.js";

const sectors = new Set(Array.from({length:10},(_,i)=>target(i).sector));
export async function prepare(d, generate, get=read){
  const approved=new Set(batch(d));
  const pending=[...new Set([...plan(d).ready,...d.leads.filter(l=>l.source==="Google Maps · Apify")])]
    .filter(l=>!approved.has(l)&&!l.sent&&!l.pending&&!l.hold&&!l.reply&&!l.active&&!l.brief)
    .slice(0,15);
  if(!pending.length)return "";
  const inputs=[];
  for(const l of pending){
    let report="";
    if(l.site)try{report=analyze(await get(l.site));}catch{}
    const form=report.includes("Modulo o contatto — rilevato");
    const tracking=report.includes("Meta Pixel — rilevato")||report.includes("Google Analytics / Tag Manager — rilevato");
    const action=form?"Misurare quante richieste diventano appuntamenti e quanto margine generano.":"Verificare quanto è semplice richiedere un appuntamento dal telefono.";
    l.brief={status:report?"Homepage letta":l.site?"Homepage non leggibile":"Sito non disponibile",action};
    if(report&&!l.report)l.report=report;
    inputs.push({settore:sectors.has(l.sector)?l.sector:"servizi",paginaLetta:!!report,indizioContatto:form,indizioTracciamento:tracking});
  }
  let count=0;
  const custom=pending;
  if(generate && custom.length)try{
    const raw=await generate("Restituisci solo un array JSON nello stesso ordine, un testo italiano per voce. Scrivi una frase da 50 a 170 caratteri per una nota interna di Aura Consulting, iniziando con Proporrei di oppure Vorrei. Suggerisci un test specifico per il settore su acquisizione e margini. Gli indizi tecnici sono incerti. Niente diagnosi, promesse, link, numeri o saluti.",JSON.stringify(inputs));
    const lines=JSON.parse(raw.replace(/^```(?:json)?\s*|\s*```$/gi,""));
    if(Array.isArray(lines)&&lines.length===custom.length)lines.forEach((s,i)=>{
      if(typeof s==="string"&&/^(Proporrei di |Vorrei )[\p{L}\p{M} ’',-]{38,160}[.?]$/u.test(s)){
        custom[i].brief.line=s;
        count++;
      }
    });
  }catch{ /* La bozza locale resta disponibile. */ }
  return "Bozze preparate · "+pending.length+" · modello Aura · note Gemini "+count;
}
