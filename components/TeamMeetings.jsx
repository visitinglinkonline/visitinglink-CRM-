'use client';
import {useEffect,useState} from 'react';
import {Button,Modal} from './ui';
import PeoplePicker from './PeoplePicker';
import {indiaDate} from '@/lib/categories';

const stamp=ms=>new Date(ms).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Kolkata'});
export default function TeamMeetings({user,posts,save,busy,people=[]}){
 const owner=user.role==='admin';
 const [all,setAll]=useState(owner),[ids,select]=useState([]);
 const others=people.filter(m=>m.id!==(user.memberId||'admin'));
 const [kind,compose]=useState(''),[now,tick]=useState(Date.now),[history,setHistory]=useState(false);
 const selectedOnly=kind==='meeting'&&!all;
 const [error,setError]=useState('');
 useEffect(()=>{const timer=setInterval(()=>tick(Date.now()),15000);return ()=>clearInterval(timer)},[]);
 const meetings=posts.filter(p=>p.kind==='meeting'&&(p.start+p.duration*60000<=now)===history).sort((a,b)=>history?b.start-a.start:a.start-b.start);
 const notes=posts.filter(p=>p.kind==='announcement');
 function open(value){setError('');compose(value);setAll(owner);select([])}
 async function publish(e){
   e.preventDefault();
   const fields=Object.fromEntries(new FormData(e.currentTarget));
   if(selectedOnly)fields.attendees=ids;
   if(await save({type:'publishPost',kind,...fields},selectedOnly?'Meeting shared with selected teammates':'Published to all logins'))open('');
   else setError('Could not publish. Check the details and try again.');
 }
 const remove=p=>owner&&<button disabled={busy} type="button" className="post-remove" onClick={()=>{if(window.confirm('Remove this post for the entire team?'))save({type:'removePost',id:p.id},'Post removed')}}>{p.kind==='meeting'&&!history?'Cancel meeting':'Remove'}</button>;
 return <section className="page active team-board">
   <div className="softwarebar"><h1>Team Meeting</h1><div className="actions">{owner&&<Button onClick={()=>open('announcement')}>Post announcement</Button>}<Button variant="primary" onClick={()=>open('meeting')}>＋ Schedule meeting</Button></div></div>
   <div className="team-columns">
    <section><header><h2>{history?'Past meetings':'Upcoming meetings'}</h2><button onClick={()=>setHistory(!history)}>{history?'Upcoming':'History'}</button></header>
     {!meetings.length&&<div className="post-empty">{history?'No past meetings.':'No meetings scheduled.'}</div>}
     {meetings.map(p=><article key={p.id}>
      <small>{!history&&now>=p.start?'In progress · ':''}{stamp(p.start)} · {p.time} IST · {p.duration} min</small>
      <h3>{p.title}</h3>{p.message&&<p>{p.message}</p>}
      <small>{p.author} · {p.attendees?people.filter(m=>p.attendees.includes(m.id)).map(m=>m.name).join(', ')||'Selected teammates':'All team'}</small>
      <footer>{!history&&<a target="_blank" rel="noopener noreferrer" href={p.link}>Join meeting ↗</a>}{remove(p)}</footer>
     </article>)}
    </section>
    <section><header><h2>Announcements</h2></header>
     {!notes.length&&<div className="post-empty">Team updates will appear here.</div>}
     {notes.map(p=><article key={p.id}><small>{p.author} · {stamp(p.createdAt)}</small><h3>{p.title}</h3><p>{p.message}</p>{remove(p)}</article>)}
    </section>
   </div>
   {kind&&<Modal title={kind==='meeting'?'Schedule meeting':'Post announcement'} subtitle={selectedOnly?'Visible to you, invited teammates and Super Admin':'Visible to everyone with an active login'} onClose={()=>open('')}>
     <form onSubmit={publish} className="correction-form">
      <label>Title<input name="title" autoFocus required maxLength={120}/></label>
      {kind==='meeting'&&<>
       {owner&&<div className="vl-tools"><button type="button" aria-pressed={all} onClick={()=>setAll(true)}>All team</button><button type="button" aria-pressed={!all} onClick={()=>setAll(false)}>Select people</button></div>}
       {selectedOnly&&<PeoplePicker label="Invite team members" people={others} value={ids} onChange={select}/>}
       <div className="help-fields"><label>Date<input type="date" min={indiaDate()} name="date" required/></label><label>Time (IST)<input type="time" name="time" required/></label></div>
       <label>Duration<select name="duration" defaultValue="30">{[15,30,45,60,90,120].map(n=><option key={n} value={n}>{n} minutes</option>)}</select></label>
       <label>Meeting link<input type="url" name="link" required placeholder="https://" maxLength={2048}/></label>
      </>}
      <label>{kind==='meeting'?'Agenda (optional)':'Message'}<textarea rows="4" name="message" maxLength={2000} required={kind==='announcement'}/></label>
      {error&&<p role="alert">{error}</p>}
      <button type="submit" className="confirm-slot" disabled={busy||(selectedOnly&&!ids.length)}>{busy?'Publishing…':selectedOnly?'Invite selected teammates':'Publish to all logins'}</button>
     </form>
   </Modal>}
 </section>
}
