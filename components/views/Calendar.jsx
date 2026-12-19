'use client';
import Invitation from '../Invitation';
import PeoplePicker from '../PeoplePicker';
import {useState} from 'react';
import {Modal,Field,Button,Avatar} from '../ui';

export const indiaDay=()=>new Intl.DateTimeFormat('sv-SE',{timeZone:'Asia/Kolkata'}).format(new Date());
export const plus=(date,n)=>new Date(Date.parse(date)+n*86400000).toISOString().slice(0,10);
const fmt=(date,options)=>new Date(date+'T12:00:00').toLocaleDateString('en-IN',options);
const hosts=data=>data.hosts||[{id:'admin',name:'Super Admin'},...data.team];
const editable=(item,user)=>!item.id||['admin','subadmin','teamlead'].includes(user.role)||[item.host,item.createdBy].includes(user.memberId);
export function Join({item}) {
  return /^https:\/\//i.test(item.link||'')?<a className="meet-join" href={item.link} target="_blank" rel="noopener noreferrer" onClick={e=>e.stopPropagation()}>Join ↗</a>:null;
}
export const clock=t=>t?((Number(t.slice(0,2))%12)||12)+t.slice(2)+(Number(t.slice(0,2))>=12?' PM':' AM'):'';
export function QuickTime({date,time,set,optional=false}){
  const now=indiaDay();
  return <div className="quick-time field-wide">
    <div><label>Date<input required={!optional} type="date" value={date} onChange={e=>set('date',e.target.value)}/></label>
      <div>{['Today','Tomorrow','+2 days','+7 days'].map((label,i)=><button type="button" key={label} aria-pressed={date===plus(now,i===3?7:i)} onClick={()=>set('date',plus(now,i===3?7:i))}>{label}</button>)}</div></div>
    <div><label>Time · IST {clock(time)}<input required={!optional} type="time" value={time} onChange={e=>set('time',e.target.value)}/></label>
      <div>{['10:00','12:00','15:00','17:00'].map(t=><button type="button" key={t} aria-pressed={time===t} onClick={()=>set('time',t)}>{clock(t)}</button>)}</div></div>
  </div>
}
export function MeetingEditor({data,orders=[],user,item,onClose,save,busy,open,phoneAction}){
  const team=hosts(data);
  const [form,F]=useState(()=>{
    const initial={host:user.memberId||'admin',date:indiaDay(),time:'10:00',duration:30,status:'Confirmed',...item};
    return {...initial,attendees:team.filter(m=>m.id!==initial.host&&initial.attendees?.includes(m.id)).map(m=>m.id)};
  });
  const set=(key,val)=>F(old=>({...old,[key]:val,...(key==='host'?{attendees:old.attendees.filter(id=>id!==val)}:{})}));
  const can=editable(item,user),follow=item.status==='Follow-up';
  const lead=data.leads.find(l=>l.id===form.leadId);
  const active=item.id&&['Follow-up','Confirmed'].includes(item.status);
  const [answer,A]=useState('');
  const choose=(result,status)=>{
    A(result);
    F(v=>({...v,status,result,...(status==='Follow-up'||(follow&&status==='Confirmed')?{date:plus(indiaDay(),1)}:{})}));
  };
  function select(key,label,rows,blank){
    return <Field label={label}><select aria-label={label} value={form[key]||''} onChange={e=>{const value=e.target.value;set(key,value);if(key==='leadId'&&value){const l=data.leads.find(x=>x.id===value);if(l){set('client',l.name||l.company||'');if(!form.title)set('title',l.service||'Sales call')}}}}>
      {blank&&<option value="">None</option>}{rows.map(([id,name])=><option key={id} value={id}>{name}</option>)}
    </select></Field>;
  }
  const dirty=['title','date','time','duration','status','host','client','link','place','leadId','contactOrderId','taskId','attendees'].some(key=>String(form[key]??'')!==String(item[key]??''));
  const finished=['Cancelled','Completed'].includes(form.status);
  return <Modal title={item.id?item.client||item.title:'New appointment'} subtitle="Team calendar · India time" onClose={onClose}>
    <form className="meeting-form" onSubmit={e=>{e.preventDefault();if(can&&!busy)save(form)}}>
      <div className="quick-link"><label>Meeting link<input aria-label="Meeting link" readOnly={!can} type="url" pattern="https://.+" placeholder="Paste a Meet, Zoom or Teams link" value={form.link||''} onChange={e=>set('link',e.target.value)}/></label><Join item={form}/></div>
      {!item.contactPrivate&&<Invitation details dirty={dirty} data={data} orders={orders} item={form} host={hosts(data).find(h=>h.id===form.host)}/>}
      {can&&!item.contactPrivate&&!item.leadId&&!item.contactOrderId&&<label className="recipient-picker">Registered contact
        <select aria-label="Registered contact" value={form.leadId?'l'+form.leadId:form.contactOrderId?'o'+form.contactOrderId:''} onChange={e=>{
          const [prefix,...chars]=e.target.value,id=chars.join('');
          const person=(prefix==='l'?data.leads:orders).find(p=>p.id===id);
          F(old=>({...old,leadId:prefix==='l'?id:'',contactOrderId:prefix==='o'?id:'',client:person?.name||person?.company||old.client,title:old.title||person?.service||'Appointment'}));
        }}>
          <option value="">Choose a client or use the linked task</option>
          <optgroup label="Sales & clients">{data.leads.map(l=><option key={l.id} value={'l'+l.id}>{l.name||l.company||'Client'}{l.service?' · '+l.service:''}</option>)}</optgroup>
        </select>
      </label>}
      {active&&can&&<div className="result-box">
        <strong>{follow?'Follow-up '+((item.followCount||0)+1)+' · Did you reach the client?':'Did this meeting take place?'}</strong>
        <div className="decision">
          {follow?<><button type="button" aria-pressed={answer==='Picked'} onClick={()=>choose('Picked','Follow-up')}>Yes · Re-follow-up</button>
            <button type="button" aria-pressed={answer==='No answer'} onClick={()=>choose('No answer','Follow-up')}>No answer · Retry</button>
            <button type="button" aria-pressed={answer==='Confirmed'} onClick={()=>choose('Confirmed','Confirmed')}>Confirm meeting</button></>:
            <><button type="button" aria-pressed={answer==='Held'} onClick={()=>choose('Held','Completed')}>Yes · Complete</button>
            <button type="button" aria-pressed={answer==='Missed'} onClick={()=>choose('Missed','Follow-up')}>No · Follow up</button></>}
          {lead&&['admin','subadmin','sales'].includes(user.role)&&!['Converted','Converted / Payment Done'].includes(lead.stage)&&<button type="button" aria-pressed={answer==='Not interested'} onClick={()=>choose('Not interested','Cancelled')}>Not interested · Archive</button>}
        </div>
        {answer&&<small>{finished?(answer==='Held'?'Mark this meeting complete.':answer==='Cancelled'?'Cancel this appointment.':'Move this lead to Archive.'):form.status==='Confirmed'?'Choose a confirmed meeting time.':'Choose the next follow-up time.'}</small>}
      </div>}
      <fieldset className="form form-grid meeting-fields" disabled={!can}>
        {!item.id&&<div className="decision field-wide">{['Confirmed','Follow-up'].map(status=><button type="button" key={status} aria-pressed={form.status===status} onClick={()=>set('status',status)}>{status}</button>)}</div>}
        {!finished&&<QuickTime date={form.date} time={form.time} set={set}/>}
        <Field label="Meeting title"><input required value={form.title||''} onChange={e=>set('title',e.target.value)} maxLength={180}/></Field>
        <Field label="Client / guest"><input value={form.client||''} onChange={e=>set('client',e.target.value)} maxLength={180}/></Field>
        {select('host','Meeting host',team.map(m=>[m.id,m.name]))}
        <Field label="Minutes"><input required type="number" min="5" max="720" value={form.duration} onChange={e=>set('duration',e.target.value)}/></Field>
        {can?<PeoplePicker label="Invite team members" people={team.filter(m=>m.id!==form.host)} value={form.attendees} onChange={ids=>set('attendees',ids)} hint="Selected teammates will see the appointment and join link in their calendar."/>:
          <p className="field-wide">Invited · {team.filter(m=>form.attendees.includes(m.id)).map(m=>m.name).join(', ')||'Host only'}</p>}
        <details className="field-wide meeting-more"><summary>Location & task</summary>
          <Field label="Location"><input value={form.place||''} onChange={e=>set('place',e.target.value)}/></Field>
          {data.tasks.length>0&&select('taskId','Task',data.tasks.map(t=>[t.id,t.name]),true)}
          {active&&!answer&&<button type="button" onClick={()=>choose('Cancelled','Cancelled')}>Cancel appointment</button>}
        </details>
      </fieldset>
      <div className="desk-toolbar">{can&&<button type="submit" className="btn dark" disabled={busy}>{finished?'Save outcome':form.status==='Follow-up'?'Schedule follow-up':'Save appointment'}</button>}
      {item.id&&can&&<button type="button" className="btn" onClick={()=>open({title:item.title,client:item.client,host:item.host,attendees:form.attendees,date:plus(indiaDay(),1),time:item.time,duration:item.duration,leadId:item.leadId,contactOrderId:item.contactOrderId,taskId:item.taskId,status:active?'Confirmed':'Follow-up'})}>＋ New slot</button>}</div>
      {!!item.outcomes?.length&&<details><summary>History · {item.outcomes.length}</summary>{item.outcomes.map((x,i)=><p key={i}>{x.date} · {x.time} · {x.result} · {x.by}</p>)}</details>}
    </form>
  </Modal>
}
export default function Calendar({initialDay,onDay,data,orders=[],user,open,save,busy}){
  const [day,setDay]=useState(initialDay||indiaDay),[filter,H]=useState(''),[drag,G]=useState(''),[hover,T]=useState('');
  function D(value){setDay(value);onDay?.(value)}
  const [kind,K]=useState('All');
  const today=indiaDay(),days=[0,1,2].map(i=>plus(today,i));
  const rows=data.appointments.filter(v=>(!filter||v.host===filter||v.attendees?.includes(filter))&&(kind==='All'?v.status!=='Cancelled':kind===v.status)).sort((a,b)=>a.time.localeCompare(b.time));
  const jobs=rows.filter(v=>v.date===day);
  const clear=()=>{G('');T('')};
  const team=hosts(data);
  const add=date=>open({date,status:kind==='Follow-up'?'Follow-up':'Confirmed',host:filter||user.memberId||'admin'});
  return <section className="page active" id="appointments">
    <div className="softwarebar"><div className="v68-page-heading"><h1>Appointments</h1></div><Button variant="primary" onClick={()=>add(day)}>Add appointment</Button></div>
    <div className="mua">
      <header className="boardtop desk-toolbar">
        <div className="day-switch" role="group" aria-label="Appointment day">
          {days.map((d,i)=><button key={d} className="slot-day" aria-pressed={day===d} data-landing={hover===d}
            onClick={()=>D(d)}
            onDragOver={e=>{if(drag&&!busy){e.preventDefault();T(d);e.dataTransfer.dropEffect='move'}}}
            onDragLeave={e=>{if(!e.currentTarget.contains(e.relatedTarget))T('')}}
            onDrop={e=>{e.preventDefault();const v=jobs.find(x=>x.id===drag);clear();if(v&&!busy&&v.date!==d)save({...v,date:d})}}>
            <span>{['Today','Tomorrow','Day after tomorrow'][i]}</span>
            <small>{fmt(d,{day:'numeric',month:'short'})} · {rows.filter(x=>x.date===d).length}</small>
          </button>)}
        </div>
        <select aria-label="Team member" value={filter} onChange={e=>H(e.target.value)}><option value="">All team</option>{team.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}</select>
        <input aria-label="Appointment date" type="date" value={day} onChange={e=>e.target.value&&D(e.target.value)}/>
      </header>
      <div className="desk-toolbar"><div className="desk-tabs">{['All','Follow-up','Confirmed','Completed','Cancelled'].map(k=><button key={k} aria-pressed={kind===k} onClick={()=>K(k)}>{k==='Follow-up'?'Follow-up only':k}</button>)}</div><small>{fmt(day,{day:'numeric',month:'long'})} · {jobs.length} {jobs.length===1?'meeting':'meetings'} · IST</small></div>
      <div className="joblist compact-jobs" data-date={day} aria-live="polite">{jobs.map(v=>{
            const m=team.find(x=>x.id===v.host);
            const move=!busy&&editable(v,user)&&['Confirmed','Follow-up'].includes(v.status);
            return <article key={v.id} draggable={move} className={'job '+(drag===v.id?'moving':'')}
              onDragStart={e=>{G(v.id);e.dataTransfer.setData('text/plain',v.id);e.dataTransfer.effectAllowed='move'}}
              onDragEnd={clear} onClick={()=>open(v)}>
              <header><b>{v.time}</b><span className={'tag '+v.status}>{v.status}{v.status==='Follow-up'?' '+((v.followCount||0)+1):''}</span>{move&&<span className="handle">⠿</span>}</header>
              <h3><button type="button" onClick={e=>{e.stopPropagation();open(v)}}>{v.client||v.title}</button></h3>
              <span>{v.client?v.title+' · ':''}{v.duration} min</span>
              {v.place&&v.place.toLowerCase()!=='online'&&<small>{v.place}</small>}
              {!v.contactPrivate&&<Invitation data={data} orders={orders} item={v} host={m}/>}
              {!!v.attendees?.length&&<small className="vl-invites">{v.attendees.includes(user.memberId||'admin')?'You’re invited · ':''}{team.filter(p=>v.attendees.includes(p.id)).map(p=>p.name).join(', ')}</small>}
              <div className="jobfoot"><Avatar name={m?.name} src={m?.avatar}/><span className="grow">{m?.name||'Former member'}</span><Join item={v}/></div>
            </article>})}
            {!jobs.length&&<button className="vacant" onClick={()=>add(day)}>＋ Add meeting</button>}
          </div>

    </div>
  </section>
}
export function ProtectedAction({request,submit,onClose,busy}){
  const [password,P]=useState('');
  return <Modal title={'Confirm deletion'} subtitle={request.label} onClose={onClose}>
    <form onSubmit={e=>{e.preventDefault();submit(password);P('')}}>
      <Field label="Deletion password"><input autoFocus required type="password" autoComplete="current-password" value={password} onChange={e=>P(e.target.value)}/></Field>
      <div className="desk-toolbar"><Button type="button" onClick={onClose}>Cancel</Button><button className="btn dark" disabled={busy} type="submit">{'Confirm deletion'}</button></div>
    </form>
  </Modal>
}
