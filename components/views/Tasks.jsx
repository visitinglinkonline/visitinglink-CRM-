'use client';

import {category,categories} from '@/lib/categories';
import PeoplePicker from '../PeoplePicker';
import { useMemo, useState } from 'react';
import { initials, shortDate, today, uid } from '@/lib/client/business';
import { Board, Person, Tabs } from '../Board';
import { Avatar, Button, Empty, Field, Modal } from '../ui';

const BLANK_TASK = { name: '', client: '', type: 'Company Profile', assignees: [], due: today(), time: '18:00', priority: 'Medium', status: 'Pending', notes: '', checklist: [] };

export function TaskEditor({ task, data, user, onClose, onSave, onDelete }) {
  const [form, setForm] = useState({ ...BLANK_TASK, ...(task || {}),type:category(task||BLANK_TASK),category:category(task||BLANK_TASK), assignees: task?.assignees?.length ? task.assignees : task?.assignee ? [task.assignee] : [], checklist: task?.checklist || [] });
  const [step, setStep] = useState('');
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const canSave=!!form.name.trim()&&form.assignees.length>0;
  function addStep() { if (!step.trim() || form.checklist.length >= 12) return; set('checklist', [...form.checklist, { id: uid('step'), text: step.trim(), done: false }]); setStep(''); }
  function submit(event) { event.preventDefault(); if (!canSave) return; onSave({ ...form, id: form.id || uid('task'), name: form.name.trim(), assignee: form.assignees[0], createdAt: form.createdAt || new Date().toISOString(), completedAt: form.status === 'Completed' ? (form.completedAt || new Date().toISOString()) : '' }); }
  return (
    <Modal title={task?.id ? 'Edit task' : 'Create task'} subtitle="Assign one task to one or more people" onClose={onClose} wide footer={<><div>{task?.id && onDelete && <Button variant="danger" onClick={() => onDelete(task)}>Delete</Button>}</div><div><Button onClick={onClose}>Cancel</Button><Button variant="primary" disabled={!canSave} onClick={submit}>Save task</Button></div></>}>
      <form className="form form-grid" onSubmit={submit}>
        <Field label="Task title" wide><input value={form.name} onChange={event => set('name', event.target.value)} autoFocus /></Field>
        <Field label="Client / project"><input value={form.client} onChange={event => set('client', event.target.value)} list="task-clients" /><datalist id="task-clients">{data.leads.map(lead => <option key={lead.id} value={lead.company || lead.name || lead.phone} />)}</datalist></Field><Field label="Work type"><select value={form.category} onChange={event=>setForm(prev=>({...prev,type:event.target.value,category:event.target.value}))}>{categories.map(c=><option key={c}>{c}</option>)}</select></Field>
        <PeoplePicker label="Assign team members" people={data.taskTeam||data.team} value={form.assignees} onChange={ids=>set('assignees',ids)} hint="Select at least one teammate. Everyone shares the same checklist and updates."/>
        <Field label="Due date"><input type="date" value={form.due} onChange={event => set('due', event.target.value)} /></Field><Field label="Due time"><input type="time" value={form.time} onChange={event => set('time', event.target.value)} /></Field>
        <Field label="Priority"><select value={form.priority} onChange={event => set('priority', event.target.value)}><option>High</option><option>Medium</option><option>Low</option></select></Field><Field label="Status"><select value={form.status} onChange={event => set('status', event.target.value)}><option>Pending</option><option>In Progress</option><option>Completed</option></select></Field>
        <Field label="Quick message / instructions" wide hint={`Assigned by ${task?.createdBy || user?.name || 'Team member'}`}><textarea rows="3" maxLength="1200" placeholder="Write the short message everyone assigned to this task should see" value={form.notes} onChange={event => set('notes', event.target.value)} /></Field>
        <Field label="Checklist / deliverables" wide hint="Up to 12 clear steps"><div className="step-add"><input value={step} onChange={event => setStep(event.target.value)} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); addStep(); } }} placeholder="Add a deliverable" /><Button type="button" onClick={addStep}>＋ Add</Button></div><div className="step-editor">{form.checklist.map((item, index) => <div key={item.id}><span>{index + 1}</span><input value={item.text} onChange={event => set('checklist', form.checklist.map(entry => entry.id === item.id ? { ...entry, text: event.target.value } : entry))} /><button type="button" onClick={() => set('checklist', form.checklist.filter(entry => entry.id !== item.id))}>×</button></div>)}</div></Field>
      </form>
    </Modal>
  );
}

export function TaskProgressEditor({ task, onClose, onSave, onChecklist }) {
  const [status, setStatus] = useState(task.status === 'Completed' ? 'Completed' : 'In Progress');
  const [workUpdate, setWorkUpdate] = useState('');
  const [workLink, setWorkLink] = useState(task.workLink || '');
  return <Modal title={task.name} subtitle={task.client || task.type} onClose={onClose} footer={<><span /><div><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => onSave({ taskId: task.id, status, workUpdate, workLink })}>Save update</Button></div></>}><TaskNotes task={task} onChecklist={onChecklist}/><div className="form form-grid"><Field label="Status" wide><select value={status} onChange={event => setStatus(event.target.value)}><option>Pending</option><option>In Progress</option><option>Completed</option></select></Field><Field label="Work update" wide><textarea rows="3" value={workUpdate} onChange={event => setWorkUpdate(event.target.value)} placeholder="What is completed and what is pending?" /></Field><Field label="Work link" wide><input value={workLink} onChange={event => setWorkLink(event.target.value)} placeholder="Drive, Figma or live link" /></Field></div></Modal>;
}

import {indiaDay,plus} from './Calendar';
function TaskNotes({task,onChecklist}){
  const updates=task.updates?.length?task.updates:task.workUpdate?[{text:task.workUpdate,link:task.workLink}]:[];
  return <div className="work-history">
    {task.notes&&<p className="desk-note">{task.notes}</p>}
    <div className="desk-checks">{task.checklist?.map(item=><label key={item.id}><input type="checkbox" checked={!!item.done} onChange={()=>onChecklist(task,item,!item.done)}/>{item.text}</label>)}</div>
    {updates.map((u,i)=><div key={i}><small>{[u.by,u.status,u.at&&new Date(u.at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})].filter(Boolean).join(' · ')}</small>
      {u.text&&<p>{u.text}</p>}{/^https?:\/\//i.test(u.link)&&<a href={u.link} target="_blank" rel="noopener noreferrer">Open work ↗</a>}</div>)}
  </div>
}
export default function Tasks({invite,data,user,onEdit,onProgress,openNew,meet}){
  const [tab,setTab]=useState(()=>categories.find(c=>data.tasks.some(t=>category(t)===c&&t.status!=='Completed'))||categories[0]);
  const [filter,F]=useState('open'),[people,P]=useState([]),[query,Q]=useState('');
  const now=indiaDay(),tomorrow=plus(now,1);
  const canManage=['admin','subadmin','teamlead'].includes(user.role);
  const canEdit=task=>canManage||task.createdById===user.memberId||task.assignee===user.memberId||task.assignees?.includes(user.memberId);
  const bucket=t=>t.status==='Completed'?'done':!t.due?'none':t.due<now?'late':t.due===now?'today':t.due===tomorrow?'tomorrow':'later';
  const records=data.tasks.filter(t=>category(t)===tab).map(t=>({t,group:bucket(t),members:(data.taskTeam||data.team).filter(m=>m.id===t.assignee||t.assignees?.includes(m.id))}))
    .filter(({t,members})=>(!people.length||members.some(m=>people.includes(m.id)))&&[t.name,t.client,t.type,...members.map(m=>m.name)].join(' ').toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a,b)=>[a.t.due,a.t.time].join().localeCompare([b.t.due,b.t.time].join()));
  const [due,setDue]=useState('any');
  const options=[['open','All open'],['late','Overdue'],['pending','Pending'],['progress','In progress'],['done','Completed']];
  const statusOf=({t,group})=>['late','done'].includes(group)?group:t.status==='In Progress'?'progress':'pending';
  const match=(item,key)=>key==='open'?statusOf(item)!=='done':statusOf(item)===key;
  const visible=records.filter(r=>match(r,filter)&&(due==='any'||r.group===due));
  return <section className="page active" id="tasks">
    <div className="softwarebar"><div className="v68-page-heading"><h1>Team Tasks</h1></div><Button variant="primary" onClick={()=>openNew(tab)}>Assign task</Button></div>
    <div className="service-tabs"><Tabs label="Task category" value={tab} onChange={c=>{setTab(c);P([]);Q('');F('open');setDue('any')}} options={categories.map(c=>[c,c,data.tasks.filter(t=>category(t)===c&&t.status!=='Completed').length])}/></div>
    <div className="desk-toolbar"><Tabs label="Task filter"  value={filter} onChange={k=>{F(k);setDue('any')}} options={options.map(([k,l])=>[k,l,records.filter(r=>match(r,k)).length])}/>
      {!['late','done'].includes(filter)&&<select value={due} onChange={e=>setDue(e.target.value)} aria-label="Due date">
      <option value="any">All due dates</option><option value="today">Today</option><option value="tomorrow">Tomorrow</option><option value="later">Upcoming</option><option value="none">No date</option></select>}
      <input aria-label="Search tasks" type="search" value={query} onChange={e=>Q(e.target.value)} placeholder="Task or client"/></div>
    <div className="team-strip"><button aria-pressed={!people.length} onClick={()=>P([])}>All team</button>
      {(data.taskTeam||data.team).map(m=><button key={m.id} aria-pressed={people.includes(m.id)} onClick={()=>P(ids=>ids.includes(m.id)?ids.filter(x=>x!==m.id):[...ids,m.id])}><Person member={m}/></button>)}
    </div>
    <div className="task-tiles">{visible.map(({t,members,group})=>{
      const status=group==='late'?'Overdue':t.status||'Pending';
      const meeting=data.appointments?.find(v=>v.taskId===t.id&&!['Cancelled','Completed'].includes(v.status));
      return <article className="desk-card" key={t.id} data-tone={group==='late'?'plum':group==='today'?'teal':group==='later'?'ochre':'indigo'}>
        <div className="task-owner"><div title={members.map(m=>m.name).join(', ')}>{members.length?<Person member={members[0]}/>:'Unassigned'}{members.length>1&&' +'+(members.length-1)}</div>
          <div><b>{t.due?new Date(t.due+'T12:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'}):'No date'}</b><small>{status}</small></div>
        </div>
        <h3 title={t.name}>{t.name}</h3><p>{[t.client||'Internal',t.time,t.priority].filter(Boolean).join(' · ')}</p>
        {t.notes&&<p className="desk-note" title={t.notes}>{t.notes.length>120?t.notes.slice(0,120)+'…':t.notes}</p>}
        <div className="desk-actions">
          {canEdit(t)&&<button title="Edit task" aria-label="Edit task" onClick={()=>onEdit(t)}>✎</button>}
          <button onClick={()=>meet(meeting||{title:t.name,client:t.client,taskId:t.id,leadId:data.leads.some(l=>l.id===t.leadId)?t.leadId:'',host:user.memberId||'admin',attendees:members.map(member=>member.id).filter(id=>id!==(user.memberId||'admin')),date:t.due>=now?t.due:now,time:t.time||'10:00'})}>{meeting?'Meeting':'＋ Meet'}</button>
          <button onClick={()=>invite(t.assignee)}>Help / Correction</button>
          <button title="Notes, checklist and work updates"  onClick={()=>onProgress(t)}>ⓘ Work update{t.updates?.length?' · '+t.updates.length:''}</button>
        </div>
      </article>
    })}</div>
    {!visible.length&&<div className="desk-empty">No tasks match this view.</div>}
  </section>
}
