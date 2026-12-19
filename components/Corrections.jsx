'use client';
import {Brand} from './Studio';
import {useState,useEffect} from 'react';
import {api} from '@/lib/client/api';
import {Button,Modal} from './ui';
import ReminderBot from './ReminderBot';
const send=body=>api('/api/corrections',{method:'POST',body:JSON.stringify(body)});
const day=d=>new Date(d+'T12:00:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
const invitation=url=>`*Thank you so much for trusting us! We truly appreciate it.*

We are always open to corrections and suggestions. If anything needs to be changed or improved, please feel free to let us know without any hesitation. Our team will stay directly connected with you and assist you whenever required.

*Your satisfaction is our priority.*

Please book a convenient time for your corrections here
${url}`;

export function BookingForm({token,onDone}){
  const [days,setDays]=useState([]),[date,D]=useState(''),[time,T]=useState('');
  const [error,E]=useState(''),[busy,B]=useState(false),[done,F]=useState(null);
  async function load(){
    try{
      const list=(await api('/api/corrections?token='+encodeURIComponent(token))).days;
      setDays(list);D(list.find(d=>d.times.length)?.date||'');T('');
      if(!list.some(d=>d.times.length))E('All slots are currently full. Please contact the team.');
    }catch(e){E(e.message)}
  }
  useEffect(()=>{if(token)load();else E('Open your personal booking link to choose a slot.')},[token]);
  async function book(e){
    e.preventDefault();if(!time||busy)return;
    const values=Object.fromEntries(new FormData(e.currentTarget));
    B(true);E('');
    try{F(await send({...values,phone:values.phone.replace(/[ ()-]/g,''),action:'book',token,date,time}))}
    catch(err){E(err.message);if(err.status===409)await load()}
    finally{B(false)}
  }
  return <div className="correction-form booking-card">
    <div className="booking-brand"><Brand/><span>Correction Department</span></div>
    {done?<div role="status"><h2>Your slot is booked</h2><p>{day(done.date)} · {done.time} IST · 30 minutes</p><p>Thank you for trusting us. Your request has been saved for your designer.</p>
      {onDone&&<Button onClick={onDone}>Back to appointments</Button>}</div>:
    <form onSubmit={book}>
      <div className="booking-copy"><h2>Book a correction</h2>
        <p>Fill out this form to connect with our Correction Department. Our designers have limited availability, so please share your changes now and join your 30-minute slot on time.</p>
      </div>
      <aside className="booking-policy"><strong>Before you book</strong> If you miss your slot or fail to share your corrections on time, Visitinglink will not be responsible for delays and your project will be cancelled.</aside>
      {error&&<p role="alert">{error}</p>}
      {days.length>0&&<>
      <div className="help-fields"><label>Your name<input name="name" required maxLength={100}/></label><label>Phone number<input name="phone" type="tel" required maxLength={21}/></label></div>
      <label>What needs to change?<textarea name="purpose" required maxLength={800} rows="2" placeholder="Project name and requested changes"/></label>
      <label>Appointment date · India time (IST)<select value={date} onChange={e=>{D(e.target.value);T('')}} required>{days.map(d=><option key={d.date} disabled={!d.times.length} value={d.date}>{day(d.date)} · {d.times.length?d.times.length+' slots':'Full'}</option>)}</select></label>
      <div className="slot-pick">{days.find(d=>d.date===date)?.times.map(t=><button key={t} type="button" aria-pressed={time===t} onClick={()=>T(t)}>{t}</button>)}</div>
      <button className="confirm-slot" disabled={busy||!time}>{busy?'Booking…':time?'Confirm '+day(date)+' · '+time+' IST':'Choose a time'}</button></>}
    </form>}
  </div>
}

export function PublicBooking(){
  const [token,set]=useState(null);
  useEffect(()=>set(location.hash.slice(1)),[]);
  return <main className="public-correction">{token!==null&&<BookingForm token={token}/>}</main>;
}

export function CorrectionLink({user,data,onClose,refresh,preferred}){
  const self=user.role==='team';
  const list=(data.designers||[]).filter(d=>!self||d.id===user.memberId);
  const [host,H]=useState(list.some(m=>m.id===preferred)?preferred:self?user.memberId:'');
  const [token,F]=useState(''),[error,E]=useState(''),[busy,B]=useState(false);
  const demo=typeof window!=='undefined'&&(window.vlDemo||location.protocol==='file:');
  const url=token?(demo?'https://preview.invalid':location.origin)+'/c#'+token:'';
  async function generate(){
    B(true);E('');
    try{F((await send({action:'invite',host})).token)}catch(e){E(e.message)}finally{B(false)}
  }
  async function copy(text){
    try{await navigator.clipboard.writeText(text);E('Copied.')}catch{E('Select the message below and copy it.')}
  }
  return <Modal title="Help / Correction" subtitle="One booking per link · Link expires in 7 days" onClose={()=>{refresh();onClose()}}>

    <div className="correction-form">
      {self?<div className="host-name"><small>Correction host</small><strong>{list[0]?.name||user.name}</strong><p>Bookings will appear in your Appointments under Help / Correction.</p></div>:<label>Designer<select disabled={busy||!list.length} value={host} onChange={e=>{H(e.target.value);F('');E('')}}><option value="">Choose a designer</option>{list.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></label>}
      {!list.length&&<p>Add an active designer or developer in Team first.</p>}
      {!token?<Button variant="primary" disabled={!host||busy} onClick={generate}>Generate booking link</Button>:<>
        {demo&&<p>Sample message only. Deploy the app before sharing links with customers.</p>}
        <textarea aria-label="Booking message" rows={9} readOnly onFocus={e=>e.target.select()} value={invitation(url)}/>
        <div className="help-buttons"><Button variant="primary" onClick={()=>copy(invitation(url))}>Copy message + link</Button><Button onClick={()=>copy(url)}>Copy link</Button>
        {!demo&&<a target="_blank" rel="noopener noreferrer" href={'https://wa.me/?text='+encodeURIComponent(invitation(url))}>WhatsApp ↗</a>}</div>
      </>}
      {error&&<p role="status">{error}</p>}
    </div>
  </Modal>
}
export function HelpBookings({data,invite,update,user}){
  const [past,S]=useState(false);
  const rows=(data.corrections||[]).filter(b=>past?b.status!=='Confirmed':b.status==='Confirmed').sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  return <section className="page active"><div className="softwarebar"><h1>Help / Correction</h1><Button variant="primary" onClick={()=>invite()}>Generate link</Button></div>
    <div className="help-buttons"><Button onClick={()=>S(!past)}>{past?'Booked slots':'History'}</Button></div>
    <div className="paid-list">{rows.map(b=><article className="desk-card" key={b.id}><strong>{day(b.date)} · {b.time} IST</strong>
      <p>{b.client} · {b.phone}</p><p>{b.purpose}</p><small>{data.designers?.find(d=>d.id===b.host)?.name||'Designer'} · {b.status}</small>
      {!past&&<div className="desk-actions"> {user.role==='admin'&&<button onClick={()=>update(b,'issue')}>Generate OTP</button>}<button onClick={()=>update(b,'Completed')}>Complete &amp; close</button><button onClick={()=>{if(confirm('Cancel this booking and free the slot?'))update(b,'Cancelled')}}>Cancel slot</button></div>}
    </article>)}</div>
    {!rows.length&&<p>No {past?'past':'open'} bookings for you. Generate a link to invite a customer.</p>}
  </section>
}
export function CorrectionAlert({booking,update,open}){
  return <aside className="daily-alert correction-alert" role="alert"><ReminderBot/><strong>Correction booked · {booking.time} IST</strong>
    <p>{booking.client} · {day(booking.date)}</p><button onClick={()=>{update(booking,'seen');open()}}>View booking</button><button onClick={()=>update(booking,'seen')}>Dismiss</button></aside>
}
