'use client';
import {requirementFields} from '@/lib/requirements';
import {products,serviceMap,priority,selected,salesTabs,inGroup,canPitch} from '@/lib/services';
import {ServicePicker} from '../Services';

import {greetingFor,whatsappLink} from '@/lib/client/invitation';
import {indiaDay,plus,QuickTime,clock} from './Calendar';
import { useEffect, useMemo, useRef, useState } from 'react';
import { balance, csvRecordToLead, decodeCsvBytes, downloadCsv, initials, money, normaliseStage, parseCsvDocument, shortDate, STAGES, today, uid } from '@/lib/client/business';
import { Button, Empty, Field, Modal, Search } from '../ui';

const MAX_PINNED = 10;
const PIN_LABELS = ['VIP', 'Warm', 'In discussion'];
const BLANK_LEAD = {
  name: '', company: '', phone: '', email: '', city: '', state: '', service: '',
  stage: 'New Lead', temp: 'Warm', quote: '', deal: '', advance: '', paid: '', delivery: '',
  follow: '', followTime: '', collectionDate: '', collectionTime: '', collectionOwner: '',
  collectionPriority: 'Medium', collectionNote: '', notes: '', pinned: false, pinLabel: 'Warm',
};

function digits(value) { return String(value || '').replace(/\D/g, ''); }
function stamp(lead) { return Date.parse(lead.metaCreatedTime || '') || Date.parse(lead.createdAt || lead.lastMetaImportAt || lead.lastCallAt || '') || 0; }
function isCalled(lead) { return Boolean(lead.lastCallAt || lead.manualCalledAt || Number(lead.callAttempts || 0) || (lead.callHistory || []).length || lead.dailyDialState === 'called'); }
export function callGroup(lead){
  if(lead.lastCallPicked==='not_picked'||['no_answer','busy'].includes(lead.callStatus)||normaliseStage(lead.stage)==='Not picked')return 'missed';
  return isCalled(lead)||normaliseStage(lead.stage)!=='New Lead'||lead.follow?'called':'pending';
}
function cleanLeadNotes(value) { return String(value || '').replace(/^meta\s+(?:form|lead)\s*[—–:-]\s*/i, '').trim(); }

export function leadRequirementRows(lead){
  const fields=[...(lead?.formFields||[]),...(lead?.metaAllFields||[]),...Object.entries(lead?.metaAnswers||{}).map(([key,value])=>({key,value}))];
  const {formFields}=requirementFields(fields,lead?.metaRequestedService||(!lead?.imported?lead?.service:''));
  const when=x=>x&&/Z$|[+-]\d\d:?\d\d$/.test(x)&&Number.isFinite(Date.parse(x))?new Date(x).toLocaleString('en-IN',{timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'})+' IST':x;
  return [['Submitted',when(lead.submittedAt||lead.metaCreatedTime)],['Received',when(lead.importedAt||lead.createdAt)],['City',lead.city],...(lead.shopRequests||[]).slice(0,3).map(o=>[o.package+' · '+money(o.total),o.notes]),...formFields.map(f=>[f.label,f.value])].filter(x=>x[1]);
}

export function whatsappDigits(phone) {
  let value = digits(phone);
  if (value.startsWith('0') && value.length === 11) value = value.slice(1);
  if (value.length === 10) value = `91${value}`;
  return value.length >= 12 && value.length <= 15 ? value : '';
}

export function leadWhatsAppMessage(lead) {
  const name = String(lead?.name || '').trim();
  const requested=selected(lead,'interested').join(', ');
  const rows = leadRequirementRows(lead).filter(([label])=>label==='Requirement');
  const lines = [
    '*'+greetingFor(name).replaceAll('*','∗')+'*',
    '',
    'Thank you for contacting Visitinglink.',
    requested ? `We’re following up on your interest in ${requested}.` : 'Please let us know how we can help you.',
  ];
  if (rows.length && !requested && !Object.keys(serviceMap(lead)).length) {
    lines.push('', '*Details you shared:*');
    rows.forEach(([label, value]) => lines.push(`• ${label}: ${value}`));
  }
  lines.push('', 'Please reply to this message or call us so we can discuss your requirement and assist you.', 'If you would like a call, reply YES.');
  lines.push('', '*Regards,*', '*Team Visitinglink*');
  return lines.join('\n');
}

export function leadWhatsAppHref(lead) {
  const phone = whatsappDigits(lead?.phone);
  return whatsappLink(phone,leadWhatsAppMessage(lead));
}

function PinBadge({ lead }) {
  if (!lead?.pinned) return null;
  const label = PIN_LABELS.includes(lead.pinLabel) ? lead.pinLabel : PIN_LABELS[0];
  return <span className="vl-pin-inline" title={label} aria-label={label}><span aria-hidden="true">📌</span></span>;
}

function WhatsAppIcon({ lead, restricted = false, onSecureAction }) {
  if (restricted) return <button type="button" className="v22-whatsapp secure" aria-label={`Open WhatsApp for ${lead.name || 'lead'}`} title="Open WhatsApp (logged)" onClick={event => { event.stopPropagation(); onSecureAction(lead, 'whatsapp'); }}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a9.7 9.7 0 0 0-8.4 14.55L2.2 21.8l5.38-1.4A9.8 9.8 0 1 0 12 2Zm0 17.7a8 8 0 0 1-4.08-1.12l-.29-.17-3.19.83.85-3.1-.19-.3A8 8 0 1 1 12 19.7Zm4.38-5.98c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.93-1.19-.71-.64-1.2-1.42-1.34-1.66-.14-.24-.01-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.47-.4-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.51.58.18 1.1.16 1.52.1.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z" /></svg></button>;
  const href = leadWhatsAppHref(lead);
  if (!href) return null;
  return <a className="v22-whatsapp" href={href} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${lead.name || 'lead'} with requirement message`} title="Send WhatsApp message" onClick={event => event.stopPropagation()} onMouseDown={event => event.stopPropagation()} draggable="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a9.7 9.7 0 0 0-8.4 14.55L2.2 21.8l5.38-1.4A9.8 9.8 0 1 0 12 2Zm0 17.7a8 8 0 0 1-4.08-1.12l-.29-.17-3.19.83.85-3.1-.19-.3A8 8 0 1 1 12 19.7Zm4.38-5.98c-.24-.12-1.42-.7-1.64-.78-.22-.08-.38-.12-.54.12-.16.24-.62.78-.76.94-.14.16-.28.18-.52.06-.24-.12-1.01-.37-1.93-1.19-.71-.64-1.2-1.42-1.34-1.66-.14-.24-.01-.37.1-.49.11-.11.24-.28.36-.42.12-.14.16-.24.24-.4.08-.16.04-.3-.02-.42-.06-.12-.54-1.3-.74-1.78-.2-.47-.4-.4-.54-.41h-.46c-.16 0-.42.06-.64.3-.22.24-.84.82-.84 2s.86 2.32.98 2.48c.12.16 1.7 2.6 4.12 3.64.58.25 1.03.4 1.38.51.58.18 1.1.16 1.52.1.46-.07 1.42-.58 1.62-1.14.2-.56.2-1.04.14-1.14-.06-.1-.22-.16-.46-.28Z" /></svg></a>;
}


function dayKey(lead) {
  const value=stamp(lead);
  return value?new Date(value).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'}):'';
}
const asDay=value=>value?new Date(value).toLocaleDateString('sv-SE',{timeZone:'Asia/Kolkata'}):'';
const describe=date=>date?new Date(date+'T12:00').toLocaleDateString('en-IN',{day:'numeric',month:'long'}):'Undated';
function LeadQueueRow({lead,onEdit,onCall,restricted,onSecureAction,salesMembers,selectionMode,selected,onSelect,copyNumber,restoreLead,stage}){
  const copied=!!lead.copiedAt||lead.dailyDialState==='copied';
  const group=callGroup(lead),skip=!canPitch(lead,'All contacts'),called=group==='called',archive=stage==='Archive';
  const stop=e=>e.stopPropagation();
  return <article className="desk-card desk-lead" data-dial={group==='missed'?'missed':called?'called':copied?'copied':'new'} onClick={()=>onEdit(lead)}>
    <div className="desk-top">
      {selectionMode&&<input aria-label={'Select '+lead.name} type="checkbox" checked={selected} onClick={stop} onChange={()=>onSelect(lead.id)}/>}
      <strong className="desk-amount">{archive?'Archived':group==='missed'?'Not picked':called?'Called':'To call'}</strong>
      <WhatsAppIcon lead={lead} restricted={restricted} onSecureAction={onSecureAction}/>
    </div>
    <div className="lead-title"><h3><button onClick={e=>{stop(e);onEdit(lead)}}>{lead.name||lead.company||'Unnamed lead'}</button> <PinBadge lead={lead}/></h3>

      {(lead.company&&lead.company!==lead.name||lead.city)&&<p>{[lead.company!==lead.name&&lead.company,lead.city].filter(Boolean).join(' · ')}</p>}
      <p>{lead.phone||'No phone'}{restricted&&!lead._phoneRevealed&&' · protected'}</p>
    </div>
    <div className="desk-call-state">
      <small>{describe(dayKey(lead))}</small>
      <small>{salesMembers.filter(m=>m.assignedLeadIds?.includes(lead.id)).map(m=>m.name).join(', ')||(!restricted?'Unassigned':'')}</small>
    </div>
    <div className="desk-actions" onClick={stop}>
      {archive?<button onClick={()=>restoreLead(lead)}>Restore lead</button>:<>
        {restricted&&<button onClick={()=>onSecureAction(lead,'reveal')}>{lead._phoneRevealed?'Shown':'Show no.'}</button>}
        <button data-copied={copied} onClick={()=>copyNumber(lead)}>{copied?'✓ Copied':'Copy'}</button>
        <button type="button" className="open-work" onClick={()=>location.assign('/work.html?lead='+encodeURIComponent(lead.id))}>Start Work</button><button className="call-cta" disabled={lead.contactReview} onClick={()=>onCall(lead)}>Update call</button>
      </>}
    </div>
  </article>
}

function RequirementPanel({ lead }) {
  const fields = leadRequirementRows(lead);
  if(!fields.length)return null;
  return <div className="lead-requirements field-wide"><dl>{fields.map(([label, value], index) => <div key={`${label}-${index}`}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></div>;
}

export function SalesTags({lead,save,busy,editQuote=false}){
  const [edit,setEdit]=useState(false);
  const [ref,setRef]=useState(lead.quotationId||'');
  const [amount,setAmount]=useState(lead.quote??'');
  const [error,showError]=useState(false);
  const submit=async op=>{
    const ok=await save({...op,leadId:lead.id});
    showError(!ok);
    if(ok&&op.type==='saveQuoteDetails')setEdit(false);
  };
  return <div className="vl-lead-tags">
    <div className="vl-tools" role="group" aria-label="Sales tags">
      {['Qualified','Quote sent'].map(tag=>{
        const active=!!lead.salesTags?.includes(tag);
        return <button type="button" key={tag} disabled={busy} aria-pressed={active} onClick={()=>submit({type:'setSalesTag',tag,active:!active})}>{active?'✓ ':''}{tag}</button>;
      })}
      {editQuote?<button type="button" onClick={()=>setEdit(!edit)}>{lead.quotationId||'Quotation'}{lead.quote?' · '+money(lead.quote):''} {edit?'▴':'▾'}</button>:<small>{lead.quotationId} {lead.quote?money(lead.quote):''}</small>}
    </div>
    {edit&&<form className="vl-tools" onSubmit={e=>{e.preventDefault();submit({type:'saveQuoteDetails',quotationId:ref,amount:Number(amount)})}}>
      <input aria-label="Quotation ID" placeholder="Quotation ID" maxLength={80} value={ref} onChange={e=>setRef(e.target.value)}/>
      <input aria-label="Quote amount" placeholder="Amount (₹)" type="number" min="0" step=".01" value={amount} onChange={e=>setAmount(e.target.value)}/>
      <button disabled={busy} type="submit">Save details</button>
    </form>}
    {error&&<small role="alert">Couldn’t save. Please try again.</small>}
  </div>
}

import PeoplePicker from '../PeoplePicker';
export function LeadEditor({ tags,web,lead, data, canAssign=false, onClose, onSave, onDelete, onCall, onBilling, notify }) {
  const exists = Boolean(lead?.id);
  const [owner,setOwner]=useState(undefined);
  const members=data.team.filter(m=>m.active!==false&&m.accessRole==='sales');
  const assigned=members.filter(m=>m.assignedLeadIds?.includes(lead?.id)).map(m=>m.id);
  const [form, setForm] = useState({ ...BLANK_LEAD, ...(lead || {}), services:lead?.id?serviceMap(lead):lead?.service?{[lead.service]:'interested'}:{}, service:lead?.service||'', notes: cleanLeadNotes(lead?.notes), temp: lead?.temp || lead?.temperature || 'Warm' });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  const pinnedCount = data.leads.filter(item => item.pinned && item.id !== lead?.id).length;
  function prepared() {
    return { ...form, id: form.id || uid('lead'), name: form.name.trim(), company: form.company.trim(), phone: form.phone.trim(), email: form.email.trim(), city: form.city.trim(), department:priority(form)==='Company Profile'?'profile':priority(form)==='Custom Software'?'custom':priority(form)?'website':'', service:priority(form), quote: Number(form.quote || 0), deal: Number(form.deal || 0), advance: Number(form.advance || 0), paid: Number(form.paid || 0), stage: normaliseStage(form.stage), callStatus: form.callStatus || 'not_called', callAttempts: Number(form.callAttempts || 0), callHistory: Array.isArray(form.callHistory) ? form.callHistory : [], source: form.source || 'Manual', pinLabel: form.pinned ? form.pinLabel || PIN_LABELS[0] : '', createdAt: form.createdAt || new Date().toISOString(), lastUpdatedAt: new Date().toISOString() };
  }
  function valid() {
    if (!form.phone.trim()) { notify('Phone number is required'); return false; }
    if (form.pinned && !lead?.pinned && pinnedCount >= MAX_PINNED) { notify(`Maximum ${MAX_PINNED} pinned clients`); return false; }
    return true;
  }
  function submit(event) { event?.preventDefault(); if (valid()) onSave(prepared(),{owner}); }
  async function saveAnd(action) {
    if (!valid()) return;
    const saved = prepared();

    const ok = await onSave(saved, { keepOpen: true,owner });
    if (!ok) return;
    if (action === 'call') onCall(saved);
    if (action === 'billing') onBilling(saved);
  }
  const received = Number(form.advance || 0) + Number(form.paid || 0);
  const due = Math.max(0, Number(form.deal || 0) - received);
  return (
    <Modal title={exists?<span className="vl-tools">{lead.name||lead.company||'Edit contact'}<WhatsAppIcon lead={form}/><button type="button" aria-pressed={!!form.pinned} onClick={()=>set('pinned',!form.pinned)}>{form.pinned?'★ Pinned':'☆ Pin'}</button>{form.pinned&&<select aria-label="Priority" value={form.pinLabel||PIN_LABELS[0]} onChange={e=>set('pinLabel',e.target.value)}>{PIN_LABELS.map(p=><option key={p}>{p}</option>)}</select>}</span>:'Add contact'} onClose={onClose} wide footer={<><div>{exists && <Button variant="danger" onClick={() => onDelete(lead)}>Delete lead</Button>}</div><div><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={submit}>Save lead</Button></div></>}>
      {exists&&<div className="vl-tools"><button type="button" className="open-work" onClick={()=>location.assign('/work.html?lead='+encodeURIComponent(lead.id))}>Start Work</button><Button className="call-cta" disabled={lead.contactReview} onClick={()=>saveAnd('call')}>Update call</Button><span style={{marginLeft:'auto'}}><Button onClick={()=>saveAnd('billing')}>Quote / Bill</Button></span></div>}
      {tags}
      <RequirementPanel lead={form}/>
      <ServicePicker lead={form} change={services=>set('services',services)}/>
      <form className="form form-grid" onSubmit={submit}>
        <Field label="Contact name"><input value={form.name} onChange={event => set('name', event.target.value)} autoFocus /></Field><Field label="Business / company"><input value={form.company} onChange={event => set('company', event.target.value)} /></Field>
        <Field label="Phone number *"><input inputMode="tel" value={form.phone} onChange={event => set('phone', event.target.value)} /></Field><Field label="Email"><input type="email" value={form.email} onChange={event => set('email', event.target.value)} /></Field>
        <Field label="City"><input value={form.city} onChange={event => set('city', event.target.value)} /></Field>{canAssign&&<PeoplePicker label="Assign team" people={members} value={owner??assigned} onChange={setOwner}/>}
        <Field label="Current stage"><select value={form.stage} onChange={event => set('stage', event.target.value)}>{STAGES.map(([name]) => <option key={name}>{name}</option>)}</select></Field><Field label="Temperature"><select value={form.temp} onChange={event => set('temp', event.target.value)}><option>Hot</option><option>Warm</option><option>Cold</option></select></Field>
        <details className="field-wide vl-fold" open={undefined}><summary>Follow-up · {form.follow||'Not scheduled'} {clock(form.followTime)}</summary>
        <QuickTime optional date={form.follow||''} time={form.followTime||''} set={(k,v)=>set(k==='date'?'follow':'followTime',v)}/>
        <button type="button" onClick={()=>setForm({...form,follow:'',followTime:''})}>Clear follow-up</button></details>
        <details className="field-wide vl-fold"><summary>Quotation and payment</summary><div className="form-grid">
        <Field label="Quotation ID"><input maxLength={80} value={form.quotationId||''} onChange={e=>set('quotationId',e.target.value)}/></Field>
        <Field label="Quotation amount (₹)"><input type="number" min="0" value={form.quote} onChange={event => set('quote', event.target.value)} /></Field><Field label="Final agreed deal (₹)"><input type="number" min="0" value={form.deal} onChange={event => set('deal', event.target.value)} /></Field>
        <Field label="Advance received (₹)"><input type="number" min="0" value={form.advance} onChange={event => set('advance', event.target.value)} /></Field><Field label="Other payments (₹)"><input type="number" min="0" value={form.paid} onChange={event => set('paid', event.target.value)} /></Field>
        <div className="lead-money-preview field-wide"><div><span>Final deal</span><b>{money(form.deal)}</b></div><div><span>Total received</span><b>{money(received)}</b></div><div><span>Balance due</span><b>{money(due)}</b></div></div>
        </div></details>
        <Field label="Notes / next action" wide><textarea value={form.notes} onChange={event => set('notes', event.target.value)} rows="4" /></Field>
      </form>
    </Modal>
  );
}

export function SalesLeadViewer({ tags,quote,saveServices,lead, onClose, onPhoneAction, onCall }) {
  const [pin,mark]=useState({active:!!lead.pinned,label:lead.pinLabel||'Warm'});
  const [current, setCurrent] = useState(lead);
  const [prefs,choose]=useState(()=>serviceMap(lead));
  useEffect(() => setCurrent(lead), [lead]);
  const requirements = leadRequirementRows(current);
  async function phoneAction(action) {
    const revealed = await onPhoneAction(current, action);
    if (revealed) setCurrent(revealed);
  }
  return <Modal title={<span className="vl-tools">{current.name || 'Assigned lead'}<WhatsAppIcon restricted lead={current} onSecureAction={()=>phoneAction('whatsapp')}/><button aria-pressed={pin.active} onClick={()=>mark({...pin,active:!pin.active})}>{pin.active?'★ Pinned':'☆ Pin'}</button>{pin.active&&<select value={pin.label} onChange={e=>mark({...pin,label:e.target.value})}>{PIN_LABELS.map(v=><option key={v}>{v}</option>)}</select>}<button style={{marginLeft:'auto'}} onClick={()=>quote(current)}>Quote / Bill</button></span>} subtitle="Secure sales view · every number access is logged" onClose={onClose} wide footer={<><span className="sales-secure-note">Only Admin-assigned information is available.</span><Button variant="primary" onClick={async()=>{if(await saveServices(prefs,pin))onClose()}}>Save changes</Button></>}>{tags}<RequirementPanel lead={current}/><ServicePicker lead={{...lead,services:prefs}} change={choose}/><div className="sales-lead-view"><div className="sales-lead-primary"><div><span>Phone</span><strong className={!current._phoneRevealed ? 'masked' : ''}>{current.phone || 'Not available'}</strong></div><div className="sales-lead-actions"><button type="button" onClick={() => phoneAction('reveal')}>{current._phoneRevealed ? 'Number shown' : 'Show number'}</button><button type="button" onClick={() => phoneAction('copy')}>Copy</button><button className="primary call-cta" disabled={lead.contactReview} type="button" onClick={async() => {if(await saveServices(prefs,pin))onCall({...current,services:prefs})}}>Update call</button></div></div><dl className="sales-lead-facts"><div><dt>Company</dt><dd>{current.company || '—'}</dd></div><div><dt>City</dt><dd>{current.city || '—'}</dd></div><div><dt>Service</dt><dd>{current.service || '—'}</dd></div><div><dt>Stage</dt><dd>{normaliseStage(current.stage)}</dd></div><div><dt>Follow-up</dt><dd>{current.follow ? `${shortDate(current.follow)} ${current.followTime || ''}` : 'Not set'}</dd></div><div><dt>Temperature</dt><dd>{current.temp || current.temperature || 'Warm'}</dd></div></dl>{current.notes && <section><h3>Notes</h3><p>{current.notes}</p></section>}</div></Modal>;
}

export function CallEditor({tags,lead,onClose,onSave,busy,slot}){
  const [services,change]=useState(()=>serviceMap(lead));
  const [topic,topicSet]=useState(()=>selected(lead,'interested')[0]||'');
  const [status,S]=useState('');
  const [date,D]=useState(slot?.date>=indiaDay()?slot.date:plus(indiaDay(),1));
  const [time,T]=useState(slot?.time||'11:00');
  const [link,L]=useState(slot?.link||'');
  const [note,N]=useState('');
  const [eventId]=useState(()=>uid('call'));
  const schedule=['confirmed','follow_up'].includes(status);
  const outcomes=[['connected','Spoke'],['no_answer','Not picked'],['follow_up','Follow-up'],['confirmed','Confirm appointment'],['converted','Converted'],['not_interested','Not interested']];
  function save(e){
    e.preventDefault();
    if(!status||busy)return;
    onSave({eventId,leadId:lead.id,services,topic,status,picked:status==='no_answer'?'not_picked':'picked',note,
      follow:status==='follow_up'?date:'',followTime:status==='follow_up'?time:'',
      meeting:status==='confirmed'?{date,time,link}:undefined,slotId:slot?.id||'',slotVersion:slot?.version});
  }
  return <Modal title={lead.name||lead.company||'Call outcome'} subtitle={lead.phone} onClose={onClose}>
    {tags}
    <RequirementPanel lead={lead}/><ServicePicker lead={{...lead,services}} change={change}/>
    <form className="call-result" onSubmit={save}>
      <Field label="Service discussed"><select value={topic} onChange={e=>topicSet(e.target.value)}><option value="">General call</option>{products.map(p=><option key={p}>{p}</option>)}</select></Field>
      <strong>Did you reach the client? What happened?</strong>
      <div className="decision call-options">{outcomes.map(([key,text])=><button type="button" key={key} aria-pressed={status===key} onClick={()=>S(key)}>{text}</button>)}</div>
      {schedule&&<>
        <b>{status==='confirmed'?'Confirmed appointment':'Follow-up '+(Number(lead.followCount||0)+(lead.follow?2:1))}</b>
        <QuickTime date={date} time={time} set={(key,v)=>key==='date'?D(v):T(v)}/>
        {status==='confirmed'&&<Field label="Meeting link"><input type="url" pattern="https://.+" placeholder="https://…" value={link} onChange={e=>L(e.target.value)}/></Field>}
      </>}
      {slot&&status==='no_answer'&&<small>{slot.status==='Confirmed'?'The confirmed appointment will stay on the calendar.':'This follow-up will close. The lead will move to Not picked.'}</small>}
      {['not_interested','converted'].includes(status)&&<small>{topic?'Applies to '+topic+' only. Other services stay unchanged.':'Select the service discussed.'}</small>}
      <Field label="Call note"><textarea rows="2" value={note} onChange={e=>N(e.target.value)} maxLength={300}/></Field>
      <div className="decision"><button type="button" onClick={onClose}>Cancel</button><button aria-pressed="true" type="submit" disabled={!status||busy||(!topic&&['not_interested','converted'].includes(status))}>Save outcome</button></div>
      {!!lead.callHistory?.length&&<details><summary>Recent calls · {lead.callHistory.length}</summary>
        {lead.callHistory.slice(0,8).map((x,i)=><p key={x.id||i}>{new Date(x.at).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} · {[x.topic,x.outcome||x.status].filter(Boolean).join(' · ').replaceAll('_',' ')} {x.note}</p>)}
      </details>}
    </form>
  </Modal>
}

export function ImportedLeadManager({ data, onClose, onDelete, onUndo }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState([]);
  const imported = data.leads.filter(lead => lead.imported || lead.metaLeadId || /csv|meta/i.test(String(lead.source || lead.importSource || '')));
  const visible = imported.filter(lead => !query || [lead.name, lead.phone, lead.service, lead.formFields?.[0]?.value].join(' ').toLowerCase().includes(query.toLowerCase()));
  const allVisible = visible.length > 0 && visible.every(lead => selected.includes(lead.id));
  return <Modal title="Manage imported leads" subtitle={`${imported.length} imported · ${selected.length} selected`} onClose={onClose} wide footer={<><Button disabled={!data.leadTrash?.length} onClick={onUndo}>↶ Undo last delete</Button><div><Button onClick={onClose}>Cancel</Button><Button variant="danger" disabled={!selected.length} onClick={() => onDelete(selected)}>Delete selected</Button></div></>}>
    <Search value={query} onChange={setQuery} placeholder="Search imported leads" />
    <label className="import-select-all"><input type="checkbox" checked={allVisible} onChange={event => setSelected(event.target.checked ? [...new Set([...selected, ...visible.map(lead => lead.id)])] : selected.filter(id => !visible.some(lead => lead.id === id)))} /> Select all visible</label>
    <div className="import-manager-list">{visible.length ? visible.map(lead => <label key={lead.id}><input type="checkbox" checked={selected.includes(lead.id)} onChange={event => setSelected(current => event.target.checked ? [...current, lead.id] : current.filter(id => id !== lead.id))} /><span><b>{lead.name || lead.phone || 'Unnamed lead'}</b><small>{lead.phone || 'No phone'} · {lead.service || 'Service not set'}</small></span><span><b>{'Imported CSV'}</b><small>{isCalled(lead) ? 'Called' : 'Not called'}</small></span></label>) : <Empty>No imported leads match.</Empty>}</div>
  </Modal>;
}

const CSV_DETAIL_LIMIT = 30;

function csvPreviewDetails(preview, classification, leads) {
  const diagnostics = (Array.isArray(preview?.diagnostics) ? preview.diagnostics : []).filter(item => item?.classification === classification);
  return (Array.isArray(leads) ? leads : []).slice(0, CSV_DETAIL_LIMIT).map((lead, index) => {
    const diagnostic = diagnostics[index] || {};
    return {
      lead: lead && typeof lead === 'object' ? lead : {},
      diagnostic,
      row: Number.isInteger(diagnostic.index) ? diagnostic.index + 2 : index + 2,
    };
  });
}

function CsvImportDetailGroup({ preview, classification, title, leads }) {
  const total = Array.isArray(leads) ? leads.length : 0;
  if (!total) return null;
  const items = csvPreviewDetails(preview, classification, leads);
  return <details className={`csv-import-detail is-${classification}`}><summary><span>{title}</span><b>{total}</b></summary><div className="csv-import-detail-list">{items.map(({ lead, diagnostic, row }, index) => {
    const matchDetails = [diagnostic.matchedBy ? `Matched by ${String(diagnostic.matchedBy).replaceAll('_', ' ')}` : '', Number(diagnostic.matchCount || 0) > 1 ? `${diagnostic.matchCount} possible matches` : ''].filter(Boolean).join(' · ');
    const detail = diagnostic.reason || matchDetails;
    const answer=lead.formFields?.[0]?.value;
    const categories=selected(lead,'interested').join(' + ');
    const display=categories||(answer?'Review · '+answer:'Needs review');
    return <div className="csv-import-detail-row" key={`${classification}-${row}-${lead.id || index}`} title={[answer,detail].filter(Boolean).join(' · ')}><span className="csv-import-row-number" >Row {row}</span><strong>{lead.name || lead.company || 'Unnamed row'}</strong><span className="csv-import-row-phone">{lead.phone || 'No phone'}</span><span className="csv-import-row-fields">{display}</span></div>;
  })}{total > CSV_DETAIL_LIMIT && <p>Showing the first {CSV_DETAIL_LIMIT} of {total} rows.</p>}</div></details>;
}

export function CsvImportPreview({ preview, result = null, busy = false, activeMode = '', onClose, onCommit }) {
  if (result) {
    const completed = result.status === 'success';
    const resultCounts = [
      ['Added', Number(result.added || 0), 'new'],
      ['Updated', Number(result.replaced || 0), 'existing'],
      ['Existing skipped', Number(result.skippedExisting || 0), 'total'],
      ['Invalid', Number(result.invalid || 0), 'invalid'],
      ['Repeated', Number(result.repeated || 0), 'repeated'],
      ['Ambiguous', Number(result.ambiguous || 0), 'ambiguous'],
    ];
    return <Modal title={completed ? 'Import complete' : 'CSV import stopped'} subtitle={result.fileName || 'CSV file'} onClose={onClose} wide footer={<><span /><Button variant="primary" onClick={onClose}>Close</Button></>}>
      <div className={`csv-import-result ${completed ? 'is-success' : 'is-error'}`}>
        <div className="csv-import-result-message" role={completed ? 'status' : 'alert'}><strong>{completed ? 'Your lead import is complete.' : Number(result.added || 0) + Number(result.replaced || 0) > 0 ? 'The import stopped after saving some leads.' : 'The import could not be completed.'}</strong><span>{completed ? 'The lead list is refreshed and its filters have been reset.' : 'This analysis can no longer be submitted. Select the CSV again to reanalyse it before trying another import.'}</span></div>
        <div className="csv-import-counts" aria-label="CSV import result">{resultCounts.map(([label, value, tone]) => <div className={`csv-import-count is-${tone}`} key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
        {!completed && <p className="csv-import-result-error">{result.error || 'The server could not finish this import.'}</p>}
      </div>
    </Modal>;
  }
  const total = Number(preview?.totalRows || 0);
  const newCount = Number(preview?.newCount ?? preview?.newLeads?.length ?? 0);
  const existingCount = Number(preview?.existingCount ?? preview?.existingLeads?.length ?? 0);
  const repeatedCount = Number(preview?.repeatedCount ?? preview?.repeatedLeads?.length ?? 0);
  const invalidCount = Number(preview?.invalidCount ?? preview?.invalidLeads?.length ?? 0);
  const ambiguousCount = Number(preview?.ambiguousCount ?? preview?.ambiguousLeads?.length ?? 0);
  const importableCount = newCount + existingCount;
  const close = busy ? () => undefined : onClose;
  const counts = [
    ['Total rows', total, 'total'],
    ['New leads', newCount, 'new'],
    ['Existing leads', existingCount, 'existing'],
    ['Repeated rows', repeatedCount, 'repeated'],
    ['Invalid rows', invalidCount, 'invalid'],
    ['Ambiguous matches', ambiguousCount, 'ambiguous'],
  ];
  return <Modal title="Review CSV import" subtitle={preview?.fileName || 'CSV file'} onClose={close} wide footer={<><Button disabled={busy} onClick={onClose}>Cancel</Button><div className="csv-import-actions"><Button disabled={busy || !newCount} onClick={() => onCommit('skip')}>{busy && activeMode === 'skip' ? 'Adding leads…' : 'Add new leads only'}</Button><Button variant="primary" disabled={busy || !importableCount} onClick={() => onCommit('replace')}>{busy && activeMode === 'replace' ? 'Saving leads…' : 'Add new + update existing'}</Button></div></>}>
    <div className="csv-import-preview">
      <div className="csv-import-unchanged" role="status"><strong>Nothing has changed yet.</strong><span>Choose an import option below only after reviewing these results.</span></div>
      <div className="csv-import-counts" aria-label="CSV import analysis">{counts.map(([label, value, tone]) => <div className={`csv-import-count is-${tone}`} key={label}><span>{label}</span><strong>{value}</strong></div>)}</div>
      <section className="req-summary"><p>{preview.leads.filter(l=>l.formFields?.length).length} of {preview.leads.length} contacts have form answers. {preview.leads.some(l=>!l.formFields?.length)&&'For missing details export the original form responses, then use Add new + update existing. Existing call history stays intact.'}</p></section>
      <section className="req-summary"><strong>Requirements by service</strong>
        <div>{[...products,'Needs review'].map(p=><span key={p}>{p} <b>{(preview.leads||[]).filter(l=>p==='Needs review'?!l.service:inGroup(l,p)).length}</b></span>)}</div>
        <small>One contact can request several services. Unclear answers stay in All contacts for review.</small>
      </section>
      <div className="csv-import-guidance">
        <section><strong>Add new leads only</strong><p>Adds the {newCount} new lead{newCount === 1 ? '' : 's'} and leaves all {existingCount} existing lead{existingCount === 1 ? '' : 's'} unchanged.</p></section>
        <section><strong>Add new + update existing</strong><p>Adds new leads and refreshes imported details for existing matches. Lead history, follow-ups, and payments are preserved.</p></section>
      </div>
      {(repeatedCount > 0 || invalidCount > 0 || ambiguousCount > 0) && <p className="csv-import-exclusions">Repeated, invalid, and ambiguous rows will not be imported. Ambiguous rows are skipped so the wrong lead is never updated.</p>}
      <div className="csv-import-details">
        <CsvImportDetailGroup preview={preview} classification="new" title="New leads and requirements" leads={preview?.newLeads} />
        <CsvImportDetailGroup preview={preview} classification="existing"  title="Existing lead matches" leads={preview?.existingLeads} />
        <CsvImportDetailGroup preview={preview} classification="repeated" title="Repeated rows in this CSV" leads={preview?.repeatedLeads} />
        <CsvImportDetailGroup preview={preview} classification="ambiguous" title="Ambiguous matches · excluded" leads={preview?.ambiguousLeads} />
        <CsvImportDetailGroup preview={preview} classification="invalid" title="Invalid rows · excluded" leads={preview?.invalidLeads} />
      </div>
    </div>
  </Modal>;
}

export default function Sales({ initialGroup='All contacts',web,copyNumber,restoreLead, data, onEdit, onCall, onStage, onMark, onImport, importCompletion = 0, onUndoImported, onDeleteDuplicates, notify, openNew, openImportManager, restricted = false, canAssign = false, onAssignMany, onSecureAction }) {
  const [query, setQuery] = useState('');
  const [temperature, setTemperature] = useState('');
  const [group,setGroup]=useState(initialGroup);
  const [queueFilter,setQueueFilter]=useState(web?'all':'pending');
  const [layout,L]=useState('board'),[day,D]=useState(indiaDay),[basis,B]=useState('received');
  const [allDates,All]=useState(!!web),[dial,filterDial]=useState('all');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedLeadIds, setSelectedLeadIds] = useState([]);
  const [shareMemberId, setShareMemberId] = useState('');
  const [importing, setImporting] = useState(false);
  const fileInput = useRef(null);
  const handledImportCompletion = useRef(importCompletion);
  const leads = useMemo(() => data.leads.filter(lead => {
    if(!inGroup(lead,group))return false;
    const formFields = (Array.isArray(lead.formFields) ? lead.formFields : []).flatMap(item => [item?.key, item?.label, item?.displayValue ?? item?.value]).join(' ');
    const hay=[lead.name,lead.company,lead.phone,lead.city,lead.service,formFields].join(' ').toLowerCase();
    const queryDigits = digits(query);
    return (['all','review'].includes(queueFilter)||!lead._v47PipelineRemoved) && (!query || hay.includes(query.toLowerCase()) || (queryDigits && digits(lead.phone).includes(queryDigits))) && (!temperature || (lead.temp || lead.temperature) === temperature);
  }), [data.leads, query, temperature,queueFilter,group]);
  const slots=new Map();
  for(const v of data.appointments||[]){
    if(!v.leadId||!['Confirmed','Follow-up'].includes(v.status))continue;
    const prev=slots.get(v.leadId);
    if(!prev||prev.date+prev.time>v.date+v.time)slots.set(v.leadId,v);
  }
  const archive=queueFilter==='archive';
  const stage=l=>normaliseStage(l.stage)==='Archived'?'Archive':callGroup(l);
  const pool=['all','review'].includes(queueFilter)?leads:leads.filter(l=>archive?stage(l)==='Archive':stage(l)!=='Archive'&&!slots.has(l.id));
  const salesMembers=!restricted?data.team.filter(m=>m.active!==false&&m.accessRole==='sales'):[];
  const todayKey=indiaDay(),days=[0,1,2].map(n=>plus(todayKey,n));
  const dates=l=>{
    if(basis==='received')return [dayKey(l)];
    const events=[asDay(l.lastCallAt),asDay(l.copiedAt),slots.get(l.id)?.date,l.follow,...(l.callHistory||[]).map(x=>asDay(x.at))].filter(Boolean);
    return [...new Set(events)];
  };
  const byDate=new Map();
  for(const lead of pool)for(const key of dates(lead)){
    if(!byDate.has(key))byDate.set(key,[]);
    byDate.get(key).push(lead);
  }
  const inRange=allDates?pool:byDate.get(day)||[];
  const queues=[['all','All contacts'],['pending','To call'],['called','Called'],['missed','Not picked']];
  const needsReview=l=>!!l.imported&&!Object.keys(serviceMap(l)).length;
  if(group==='All contacts'&&leads.some(needsReview))queues.push(['review','Needs review']);
  const match=(l,key)=>key==='review'?needsReview(l):key==='all'||key==='archive'||((key==='called'||canPitch(l,group))&&callGroup(l)===key);
  const visible=inRange.filter(l=>match(l,queueFilter)&&(queueFilter!=='pending'||dial==='all'||(dial==='copied')===Boolean(l.copiedAt||l.dailyDialState==='copied'))).sort((a,b)=>Number(!!b.pinned)-Number(!!a.pinned)||stamp(b)-stamp(a));
  function showQueue(key){filterDial('all');setQueueFilter(key);setSelectedLeadIds([])}
  function showStage(){showQueue('archive');All(true);L('board');setQuery('');setTemperature('');}
  function showDay(d){
    D(d);All(false);setSelectedLeadIds([]);
  }
  const renderLead=lead=><LeadQueueRow key={lead.id} lead={lead} stage={stage(lead)}
    onEdit={onEdit} onCall={onCall} restricted={restricted} onSecureAction={onSecureAction} copyNumber={copyNumber} restoreLead={restoreLead}
    salesMembers={salesMembers} selectionMode={selectionMode} selected={selectedLeadIds.includes(lead.id)}
    onSelect={toggleSelected}/>;
  useEffect(() => {
    if (handledImportCompletion.current === importCompletion) return;
    handledImportCompletion.current = importCompletion;
    setQuery('');
    
    setTemperature('');
    
    setGroup('All contacts');showQueue('all');All(true);L('board');B('received');
  }, [importCompletion]);
  useEffect(() => {
    const undo = event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !event.shiftKey && !event.target.matches?.('input,textarea,select') && data.leadTrash?.length) { event.preventDefault(); onUndoImported(); } };
    window.addEventListener('keydown', undo);
    return () => window.removeEventListener('keydown', undo);
  }, [data.leadTrash, onUndoImported]);

  async function readCsv(event) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      if (file.size > 20 * 1024 * 1024) throw new Error('CSV is larger than 20 MB. Split it into smaller files and try again.');
      const bytes = await file.arrayBuffer();
      const text = decodeCsvBytes(bytes);
      const { records, columns } = parseCsvDocument(text);
      const now = Date.now();
      const incoming = records.map((record,index)=>csvRecordToLead(record,{index,now,columns}));
      await onImport(incoming,'Imported CSV');
    } catch (error) {
      notify(error?.message || 'CSV could not be imported');
    } finally {
      input.value = '';
      setImporting(false);
    }
  }


  function toggleSelected(leadId) {
    setSelectedLeadIds(current => current.includes(leadId) ? current.filter(id => id !== leadId) : [...current, leadId]);
  }

  function toggleVisibleSelection() {
    const visibleIds = visible.map(lead => lead.id);
    const allSelected = visibleIds.length > 0 && visibleIds.every(id => selectedLeadIds.includes(id));
    setSelectedLeadIds(current => allSelected ? current.filter(id => !visibleIds.includes(id)) : [...new Set([...current, ...visibleIds])]);
  }

  async function shareSelected() {
    if (!selectedLeadIds.length || !shareMemberId || !onAssignMany) return;
    const leadIds = [...selectedLeadIds];
    const selectedMemberId = shareMemberId;
    const memberId = shareMemberId === '__unassign__' ? '' : shareMemberId;
    setSelectedLeadIds([]);
    setShareMemberId('');
    setSelectionMode(false);
    const ok = await onAssignMany(leadIds, memberId);
    if (!ok) { setSelectedLeadIds(leadIds); setShareMemberId(selectedMemberId); setSelectionMode(true); }
  }


  return (
    <section className="page active daily-sales" id="sales">
<div className="sales-head"><h1>{restricted?'My sales contacts':'Sales'}</h1>
  <div className="sales-categories" role="group" aria-label="Sales category">{salesTabs.map(label=><button key={label} aria-pressed={label===group} onClick={()=>{setGroup(label);showQueue('all');All(true);setQuery('');setTemperature('');setSelectionMode(false);setSelectedLeadIds([])}}>{label} <span>{data.leads.filter(l=>inGroup(l,label)).length}</span></button>)}</div>
  <input type="search" aria-label="Search leads" value={query} onChange={e=>{setQuery(e.target.value);setSelectedLeadIds([])}} placeholder="Search leads…"/>
  {!restricted&&<button className="btn dark" onClick={()=>openNew(group)}>＋ Add lead</button>}
  <details className="sales-more" onBlur={e=>{if(e.relatedTarget&&!e.currentTarget.contains(e.relatedTarget))e.currentTarget.open=false}} onKeyDown={e=>{if(e.key==="Escape")e.currentTarget.open=false}}><summary aria-label="Lead tools">☰</summary><div onClick={e=>{if(e.target.closest('button'))e.currentTarget.parentElement.open=false}}>
  {canAssign&&<button type="button" className="sales-select-toggle" onClick={() => { setSelectionMode(current => !current); setSelectedLeadIds([]); setShareMemberId(''); }}>{selectionMode ? 'Cancel mass assign' : 'Mass assign leads'}</button>}
          {restricted ? <div className="sales-secure-chip"><span>●</span> Protected access · {data.leads.length} assigned</div> : <><input ref={fileInput} type="file" accept=".csv,text/csv,text/plain,application/vnd.ms-excel" hidden onChange={readCsv} /><button className="btn" type="button" disabled={importing} onClick={() => { if (fileInput.current) { fileInput.current.value = ''; fileInput.current.click(); } }}>{importing ? 'Importing…' : 'Import CSV'}</button><button className="btn" type="button" onClick={openImportManager}>Select / Delete Imported</button><button className="btn" type="button" onClick={onDeleteDuplicates} title="Delete extra leads with the same phone number">Delete duplicates</button><button className="btn v23-undo-button" type="button" disabled={!data.leadTrash?.length} onClick={onUndoImported}>↶ Undo delete</button><button className="btn" type="button" onClick={() => downloadCsv(`visitinglink-leads-${today()}.csv`, [['Name', 'Phone', 'Email', 'City', 'Service', 'Stage', 'Follow-up'], ...data.leads.map(lead => [lead.name, lead.phone, lead.email, lead.city, leadRequirementRows(lead)[0]?.[1]||selected(lead,'interested').join(' + ')||lead.service, normaliseStage(lead.stage), lead.follow])])}>Export</button></>}        <button className="btn" type="button" onClick={showStage}>Archive</button>
  <select className="filter" value={temperature} onChange={event => setTemperature(event.target.value)}><option value="">All temperatures</option><option>Hot</option><option>Warm</option><option>Cold</option></select>
  </div></details></div>




    <div className="sales-calendar">
      <div className="day-strip" role="group" aria-label="Lead date">
        {days.map((d,i)=>{
          const count=byDate.get(d)?.length||0;
          return <button key={d} className="sales-date" aria-pressed={!allDates&&day===d} onClick={()=>showDay(d)}>
            <span>{['Today','Tomorrow','Day after tomorrow'][i]}</span>
            <small>{new Date(d+'T12:00').toLocaleDateString('en-IN',{day:'numeric',month:'short'})} · {count}</small>
          </button>
        })}
      </div>
      <div className="sales-utils">
        <input aria-label="Select date" type="date" value={allDates?'':day} onChange={e=>e.target.value&&showDay(e.target.value)}/>
        <button aria-pressed={allDates} onClick={()=>{All(true);setSelectedLeadIds([])}}>All dates</button>
        <select aria-label="Group leads by" value={basis} onChange={e=>{B(e.target.value);setSelectedLeadIds([])}}><option value="received">Received</option><option value="activity">Activity</option></select>
        <button aria-pressed={layout==='board'} onClick={()=>L('board')}>▦ Board</button>
        <button aria-pressed={layout==='list'} onClick={()=>L('list')}>☷ List</button>
      </div>
    </div>
    <div className="queue-tabs">
      {archive?<><strong>Archive · {visible.length}</strong><button className="btn" onClick={()=>showQueue('pending')}>Back to leads</button></>:<div className="desk-tabs">
      {queues.map(([k,label])=><button key={k} aria-pressed={queueFilter===k} onClick={()=>showQueue(k)}>{label} · {inRange.filter(l=>match(l,k)).length}</button>)}</div>}
      {queueFilter==='pending'&&<select aria-label="Number copy status" value={dial} onChange={e=>filterDial(e.target.value)}>
        <option value="all">All uncalled</option><option value="remaining">Not copied</option><option value="copied">Copied</option></select>}
      <small className="sales-count">{visible.length} {visible.length===1?'lead':'leads'} · {allDates?'All dates':describe(day)}</small>
    </div>
          {canAssign && selectionMode && <div className={`sales-bulk-assign ${selectionMode ? 'active' : ''}`}><button type="button" className="sales-select-toggle" onClick={() => { setSelectionMode(current => !current); setSelectedLeadIds([]); setShareMemberId(''); }}>{selectionMode ? 'Cancel mass assign' : 'Mass assign leads'}</button>{selectionMode && <><button type="button" className="sales-select-visible" onClick={toggleVisibleSelection}>Select visible</button><strong>{selectedLeadIds.length} selected</strong><select value={shareMemberId} onChange={event => setShareMemberId(event.target.value)} aria-label="Share selected leads with"><option value="">Share with sales person…</option>{salesMembers.map(member => <option key={member.id} value={member.id}>{member.name}</option>)}<option value="__unassign__">Remove assignment</option></select><button type="button" className="sales-share-selected" disabled={!selectedLeadIds.length || !shareMemberId} onClick={shareSelected}>Share selected</button></>}</div>}
    <div className={layout==='list'?'daily-list':'sales-grid'}>{visible.map(renderLead)}</div>
    {!visible.length&&<div className="desk-empty">No leads in this view. {!allDates&&<button className="more-days" onClick={()=>All(true)}>See all dates</button>}</div>}
    </section>
  );
}
