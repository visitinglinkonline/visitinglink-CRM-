import {Scores} from './Studio';
import {salesTabs,inGroup,selected} from '@/lib/services';
import {useEffect,useState} from 'react';
import {indiaDate} from '@/lib/categories';
import {report} from '@/lib/collections';
import {money} from '@/lib/client/business';
export default function WebDashboard({data,go}){
 const [months,M]=useState(6);
 const [shown,show]=useState(false);
 const [focus,setFocus]=useState(-1);
 useEffect(()=>{
   if(!shown)return;
   const hide=()=>show(false);
   const timer=setTimeout(hide,30000);
   window.addEventListener('blur',hide);
   document.addEventListener('visibilitychange',hide);
   return ()=>{clearTimeout(timer);window.removeEventListener('blur',hide);document.removeEventListener('visibilitychange',hide)};
 },[shown]);
 const {buckets,period,paid,due,total,undated}=report(data,months);
 const peak=Math.max(...buckets.map(b=>b.value),1);
 const ratio=paid+due?paid/(paid+due):0;
 const active=buckets[focus];
 const open=data.tasks.filter(t=>t.status!=='Completed').sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'));
 const meetings=[...data.appointments,...(data.corrections||[])].filter(a=>a.date===indiaDate()&&['Confirmed','Follow-up'].includes(a.status)).sort((a,b)=>a.time.localeCompare(b.time));
 const clients=data.leads.filter(l=>selected(l,'bought').length||l.stage?.startsWith('Converted')).length;
 return <section className="page active web-home" id="overview">
   <div className="softwarebar"><h1>Dashboard</h1><div className="actions"><select aria-label="Collection period" value={months} onChange={e=>{M(+e.target.value);setFocus(-1);show(false)}}>{[1,3,6,12].map(n=><option key={n} value={n}>{n===1?'This month':n+' months'}</option>)}</select></div></div>
   <div className="web-charts">
     <article className="trend-panel">
       <header><div><h2>Collection trend</h2><p>Payments recorded in the selected period</p></div>
       <span className="privacy-state">{shown?'Amounts visible':'Amounts hidden'}</span></header>
       <svg className="growth" viewBox="0 0 600 200" role="img" aria-label="Monthly collection trend">
       <defs><linearGradient id="shade" x2="0" y2="1"><stop stopColor="#7551db" stopOpacity=".32"/><stop offset="1" stopColor="#7551db" stopOpacity=".02"/></linearGradient></defs>
       {[24,74,124,174].map(y=><path key={y} d={'M18 '+y+'H582'} stroke="#dddbe9" strokeDasharray="4 6"/>)}
       {(()=>{const points=buckets.map((b,i)=>[18+564*i/Math.max(1,buckets.length-1),174-150*b.value/peak]);
       if(!points.length)return null;
       const line=points.reduce((d,[x,y],i)=>{if(!i)return 'M'+x+' '+y;const [a,b]=points[i-1],h=(a+x)/2;return d+' C'+h+' '+b+' '+h+' '+y+' '+x+' '+y},'');
       return <><path d={line+' L582 174 H18Z'} fill="url(#shade)"/><path d={line} stroke="#6740ce" strokeWidth="4" fill="none"/>{points.map(([x,y],i)=><circle key={i} cx={x} cy={y} r={focus===i?8:5} fill="#6842d7" stroke="white" strokeWidth="2" onClick={()=>setFocus(i)}/>)}</>})()}</svg>
       <div className="months">{buckets.map((b,i)=><button key={b.date} aria-pressed={focus===i} onClick={()=>setFocus(i)}>{b.label}</button>)}</div>
       <p>{!period?'No dated payments in this period':active?active.label+' selected · Details below':'Choose a month to review details below.'}</p>
     </article>
     <article className="balance-panel">
       <h2>Collection status</h2><p>All projects and invoices to date</p>
       <div className="balance-ring" style={{'--filled':ratio*360+'deg'}} role="img" aria-label="Collected and outstanding shares">
         <div><strong>{!paid&&!due?'No activity':!due?'Settled':!paid?'Unpaid':'Part paid'}</strong><small>All time</small></div>
       </div>
       <footer><span>Collected</span><span>Outstanding</span></footer>
     </article>
   </div>
   <div className="crm-kpis">{[['Sales contacts',data.leads.length,'sales'],['Clients',clients,'clients'],['Today’s appointments',meetings.length,'appointments'],['Open tasks',open.length,'tasks']].map(([label,count,page])=><button className="card" key={label} onClick={()=>go(page)}><span>{label}</span><strong>{count}</strong></button>)}</div>
   <div className="web-panels">
     <article><h2>Today’s appointments</h2>{meetings.slice(0,6).map(m=><button key={m.id} onClick={()=>go(m.purpose?'help':'appointments')}>{m.client||m.title}<b>{m.time}</b></button>)}{!meetings.length&&<p>No appointments today.</p>}<button onClick={()=>go('help')}>Help / Correction ↗</button></article>
     <article><h2>Upcoming work</h2>{open.slice(0,6).map(t=><button key={t.id} onClick={()=>go('tasks')}>{t.name}<b>{t.due||'No date'}</b></button>)}{!open.length&&<p>No pending tasks.</p>}</article>
     <article><h2>Sales contacts</h2>{salesTabs.slice(1).map(label=><button key={label} onClick={()=>go('sales','',label)}>{label}<b>{data.leads.filter(l=>inGroup(l,label)).length}</b></button>)}</article>
   </div>
   <Scores data={data}/><article className="amount-panel">
    <header><div><h2>Collection details</h2><p>{shown?'Amounts hide after 30 seconds or when you leave this window.':'Amounts stay hidden until you reveal them.'}</p></div>
     <button type="button" className="btn" aria-expanded={shown} onClick={()=>show(!shown)}>{shown?'Hide amounts':'Show amounts'}</button>
    </header>
    {shown&&<><div className="amount-list">
     {[[active?active.label+' collected':'Period collected',active?.value??period,'collection'],['All-time value',total,'billing'],['All-time collected',paid,'collection'],['Outstanding',due,'collection']].map(([label,value,page])=><button key={label} onClick={()=>go(page)}>{label}<strong>{money(value)}</strong></button>)}
    </div>{undated>0&&<p>{money(undated)} in earlier payments has no payment date and is included only in all-time totals.</p>}</>}
   </article>
 </section>
}
