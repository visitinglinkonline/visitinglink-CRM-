import {documentTotals,received,leadValue,normaliseStage} from './client/business.js';
import {indiaDate} from './categories.js';
import {selected} from './services.js';
const amount=v=>Number.isFinite(+v)?Math.round(+v*100)/100:0;

// Linked invoices update the lead's paid field. Count that payment only once.
export function accounts(data){
 const rows=new Map(),leads=new Map(data.leads.map(l=>[l.id,l]));
 for(const d of data.documents){
   if(!['invoice','sales_invoice'].includes(d.kind)||d.status==='cancelled')continue;
   const key=leads.has(d.leadId)?'lead:'+d.leadId:'bill:'+d.id;
   const a=rows.get(key)||{total:0,paid:0};
   a.total+=amount(documentTotals(d).grand);a.paid+=amount(d.paid);
   rows.set(key,a);
 }
 for(const l of data.leads){
   const key='lead:'+l.id,a=rows.get(key);
   const sold=normaliseStage(l.stage)==='Converted / Payment Done'||selected(l,'bought').length;
   if(!a&&!sold&&!received(l))continue;
   rows.set(key,{total:Math.max(a?.total||0,amount(sold?leadValue(l):l.deal)),paid:Math.max(a?.paid||0,amount(received(l)))});
 }
 return rows;
}

// Store changes by India date. A correction reduces the newest entries first.
// Historical balances without receipt dates never appear as today's receipts.
export function recordCollections(before,after,date=indiaDate()){
 const old=accounts(before),events=new Map();
 for(const [key,a] of accounts(after)){
   const entries=(before.receiptDays?.[key]||[]).map(e=>({...e}));
   let delta=amount(a.paid-(old.get(key)?.paid||0));
   if(delta>0){
     if(entries.at(-1)?.date===date)entries.at(-1).value=amount(entries.at(-1).value+delta);
     else entries.push({date,value:delta});
   }
   while(delta<0&&entries.length){
     const last=entries.at(-1),cut=Math.min(last.value,-delta);
     delta=amount(delta+cut);last.value=amount(last.value-cut);
     if(!last.value)entries.pop();
   }
   if(entries.length)events.set(key,entries);
 }
 after.receiptDays=Object.fromEntries(events);
}

export function report(data,months,today=indiaDate()){
 const current=new Date(today+'T00:00:00Z');
 const buckets=Array.from({length:months===1?Math.ceil(current.getUTCDate()/7):months},(_,i)=>{
   const d=new Date(Date.UTC(current.getUTCFullYear(),current.getUTCMonth()+(months===1?0:i-months+1),months===1?1+i*7:1));
   return {date:d.toISOString().slice(0,10),label:months===1?'Week '+(i+1):d.toLocaleDateString('en-IN',{month:'short',timeZone:'UTC'}),value:0};
 });
 let total=0,paid=0,due=0,undated=0;
 for(const [key,a] of accounts(data)){
   total+=a.total;paid+=a.paid;due+=Math.max(0,a.total-a.paid);
   let tracked=0;
   for(const e of data.receiptDays?.[key]||[]){
     if(e.date>today)continue;
     tracked+=e.value;
     const b=buckets.findLast(b=>b.date<=e.date);
     if(b)b.value+=e.value;
   }
   undated+=Math.max(0,amount(a.paid-tracked));
 }
 return {buckets,total,paid,due,undated,period:buckets.reduce((sum,b)=>sum+b.value,0)};
}
