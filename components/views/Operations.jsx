'use client';
import {selected} from '@/lib/services';
import {indiaDay,plus} from './Calendar';
import { Board, Stats, Tabs, Person } from '../Board';
import { useMemo, useState } from 'react';
import { balance, documentTotals, downloadCsv, initials, leadValue, money, normaliseStage, received, shortDate, today, uid } from '@/lib/client/business';
import { Avatar, Button, Empty, Field, Metric, Modal, PageHeader, Search } from '../ui';

export function Clients({ data, onEdit, openNew, onNewTask }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const clients = data.leads.filter(lead => balance(lead)>0||selected(lead,'bought').length||normaliseStage(lead.stage) === 'Converted / Payment Done').map(lead => {
    const tasks=data.tasks.filter(task => task.leadId === lead.id);
    const done=tasks.filter(task => task.status === 'Completed').length;
    const state=!tasks.length ? 'active' : done === tasks.length ? 'complete' : 'active';
    return {lead, state, count:tasks.length, done};
  });
  const options=[['all','All clients'],['active','Active work'],['complete','Completed'],['due','Payment due']];
  const matches=({state,lead},key)=>key==='all'||key===state||(key==='due'&&balance(lead)>0);
  const visible=clients.filter(item=>matches(item,filter)&&[item.lead.name,item.lead.company,item.lead.phone,item.lead.city,item.lead.email,item.lead.service].join(' ').toLowerCase().includes(query.trim().toLowerCase()));

  return <section className="page active" id="clients">
    <div className="vlos-pagebar"><div><div className="vlos-eyebrow">Service Delivery</div><h1 className="vlos-page-title">Clients</h1></div><div className="actions"><button className="btn dark vlos-team-add-client-allowed" type="button" onClick={openNew}>＋ Add Client</button></div></div>
    <div className="desk-toolbar">
      <Tabs label="Client status" value={filter} onChange={setFilter} options={options.map(([key,label])=>[key,label,clients.filter(item=>matches(item,key)).length])} />
      <input type="search" aria-label="Search clients" placeholder="Client, phone or service" value={query} onChange={event=>setQuery(event.target.value)} />
    </div>
    {!visible.length&&<div className="desk-empty">{clients.length?'No clients match this view.':'Add a client or convert a sales lead.'}</div>}
    <div className="task-tiles">
      {visible.map(({lead,count,done,state})=><article className="desk-card" key={lead.id}>
        <div className="desk-top"><Avatar name={lead.company||lead.name} src={lead.clientLogo} />
          <span className="desk-tag" data-due={balance(lead)>0}>{balance(lead)?money(balance(lead))+' due':leadValue(lead)?'Paid':'No balance'}</span>
        </div>
        <h3>{lead.company||lead.name||lead.phone}</h3>
        <p>{[options.find(([key])=>key===state)?.[1],lead.service,lead.city].filter(Boolean).join(' · ')}</p>
        <div className="desk-contact">{lead.company&&lead.name}
          {lead.phone&&<a href={'tel:'+lead.phone}>{lead.phone}</a>}
          {lead.email&&<a href={'mailto:'+lead.email}>{lead.email}</a>}
        </div>
        <Stats rows={[['Tasks',count],['Open',count-done],['Done',done]]} />
        <div className="desk-actions"><button onClick={()=>onEdit(lead)}>View details</button><button onClick={()=>onNewTask(lead)}>＋ Task</button></div>
      </article>)}
    </div>

  </section>;
}

export function FinanceEditor({ onClose, onSave, expenseOnly = false }) {
  const [form, setForm] = useState({ type: 'expense', amount: '', category: 'Meta Ads', date: today(), description: '' });
  const set = (key, value) => setForm(current => ({ ...current, [key]: value }));
  return <Modal title={expenseOnly ? "Add expense" : "Add money entry"} subtitle={expenseOnly ? undefined : "Record direct income or an investment"} onClose={onClose} footer={<><span /><div><Button onClick={onClose}>Cancel</Button><Button variant="primary" onClick={() => Number(form.amount) > 0 && onSave({ ...form, id: uid('finance'), amount: Number(form.amount), description: form.description || form.category })}>Save entry</Button></div></>}><div className="form form-grid">{!expenseOnly && <Field label="Entry type"><select value={form.type} onChange={event => set('type', event.target.value)}><option value="expense">Investment / expense</option><option value="income">Direct income</option></select></Field>}<Field label="Amount"><input type="number" min="0" value={form.amount} onChange={event => set('amount', event.target.value)} autoFocus /></Field><Field label="Category"><select value={form.category} onChange={event => set('category', event.target.value)}><option>Meta Ads</option><option>Google Ads</option><option>Software</option><option>Server</option><option>Maintenance</option><option>Developer</option><option>Salary</option><option>Operations</option><option>Travel</option><option>Client Payment</option><option>Other</option></select></Field><Field label="Date"><input type="date" value={form.date} onChange={event => set('date', event.target.value)} /></Field><Field label="Description" wide><input value={form.description} onChange={event => set('description', event.target.value)} /></Field></div></Modal>;
}

export function Finance({ data, openNew, onDelete }) {
  const unlinkedQuotes = data.documents.filter(doc => ['quotation', 'estimate', 'proforma'].includes(doc.kind) && doc.status !== 'cancelled' && !doc.leadId);
  const unlinkedInvoices = data.documents.filter(doc => ['invoice', 'sales_invoice'].includes(doc.kind) && doc.status !== 'cancelled' && !doc.leadId);
  const quote = data.leads.reduce((sum, lead) => sum + Number(lead.quote || 0), 0) + unlinkedQuotes.reduce((sum, doc) => sum + documentTotals(doc).grand, 0);
  const booked = data.leads.filter(lead => normaliseStage(lead.stage) === 'Converted / Payment Done').reduce((sum, lead) => sum + leadValue(lead), 0) + unlinkedInvoices.reduce((sum, doc) => sum + documentTotals(doc).grand, 0);
  const leadIncome = data.leads.reduce((sum, lead) => sum + received(lead), 0);
  const billingIncome = unlinkedInvoices.reduce((sum, doc) => sum + Number(doc.paid || 0), 0);
  const direct = data.finance.filter(item => item.type === 'income').reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const investment = data.finance.filter(item => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount || 0), 0);
  const collected = leadIncome + billingIncome + direct;
  const transactions = [...data.finance.map(item => ({ ...item, locked: false })), ...data.leads.filter(lead => received(lead) > 0).map(lead => ({ id: `lead_${lead.id}`, type: 'income', amount: received(lead), category: 'Client payment', date: lead.paymentDate || lead.lastUpdatedAt || lead.createdAt, description: lead.company || lead.name, locked: true })), ...unlinkedInvoices.filter(doc => Number(doc.paid || 0) > 0).map(doc => ({ id: `bill_${doc.id}`, type: 'income', amount: Number(doc.paid || 0), category: `Invoice #${doc.number}`, date: doc.date, description: doc.clientName, locked: true }))].sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const months = Array.from({ length: 6 }, (_, index) => { const date = new Date(); date.setMonth(date.getMonth() - (5 - index), 1); const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`; const rows = transactions.filter(item => String(item.date || '').slice(0, 7) === key); return { key, label: date.toLocaleDateString('en-IN', { month: 'short' }), income: rows.filter(item => item.type === 'income').reduce((sum, item) => sum + Number(item.amount || 0), 0), expense: rows.filter(item => item.type === 'expense').reduce((sum, item) => sum + Number(item.amount || 0), 0) }; });
  const chartMax = Math.max(1, ...months.flatMap(item => [item.income, item.expense]));
  return <section className="page active" id="finance">
    <div className="softwarebar"><div className="v68-page-heading"><span>Money overview</span><h1>Finance</h1></div><div className="actions"><button className="btn" type="button" onClick={() => downloadCsv(`visitinglink-finance-${today()}.csv`, [['Type', 'Amount', 'Category', 'Date', 'Description'], ...transactions.map(item => [item.type, item.amount, item.category, item.date, item.description])])}>Export</button><button className="btn dark" type="button" onClick={openNew}>Add entry</button></div></div>
    <div className="grid finmetrics"><Metric label="Quoted" value={money(quote)} /><Metric label="Booked" value={money(booked)} /><Metric label="Collected" value={money(collected)} /><Metric label="Outstanding" value={money(Math.max(0, booked - leadIncome - billingIncome))} /><Metric label="Investment" value={money(investment)} /><Metric label="Net cash" value={money(collected - investment)} /></div>
    <div className="grid finlayout"><div className="card"><div className="cardhead"><div><div className="cardtitle">Six-month movement</div><div className="cardsub">Collected versus investment</div></div></div><div className="chart">{months.map(item => <div className="month" key={item.key}><div className="bar" title={`Collected ${money(item.income)}`} style={{ height: `${Math.max(3, item.income / chartMax * 100)}%`, background: '#168a48' }} /><div className="bar" title={`Investment ${money(item.expense)}`} style={{ height: `${Math.max(3, item.expense / chartMax * 100)}%`, background: '#d92d20' }} /><span className="mlabel">{item.label}</span></div>)}</div></div><div className="card"><div className="cardhead"><div><div className="cardtitle">Recent money activity</div><div className="cardsub">Lead payments and manual entries</div></div></div><div className="trans">{transactions.length ? transactions.slice(0, 9).map(item => <div className="tx" key={item.id}><span className={`txicon ${item.type}`}>{item.type === 'income' ? '↓' : '↑'}</span><span><strong>{item.description}</strong><p>{item.category} · {shortDate(item.date)}</p></span><strong className={`amount ${item.type}`}>{item.type === 'income' ? '+' : '−'}{money(item.amount)}</strong>{!item.locked ? <button className="btn" type="button" onClick={() => onDelete(item)}>×</button> : <span />}</div>) : <Empty>No money activity yet.</Empty>}</div></div></div>
  </section>;
}

export function Collection({ data, onEdit, onBill, onPayment }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState('all');
  const [owner, setOwner] = useState('');
  const leadDues = data.leads.filter(lead => normaliseStage(lead.stage) === 'Converted / Payment Done' && balance(lead) > 0);
  const invoiceDues = data.documents.filter(doc => ['invoice', 'sales_invoice'].includes(doc.kind) && doc.status !== 'cancelled' && !doc.leadId && documentTotals(doc).grand > Number(doc.paid || 0));
  const todayKey = indiaDay();
  const [datePick,pick]=useState(todayKey);
  const overdue = leadDues.filter(lead => lead.collectionDate && lead.collectionDate < todayKey);
  const dueToday = leadDues.filter(lead => lead.collectionDate === todayKey);
  const upcoming = leadDues.filter(lead => lead.collectionDate > todayKey);
  const invoiceDue = doc => Math.max(0, documentTotals(doc).grand - Number(doc.paid || 0));
  const invoiceOverdue = invoiceDues.filter(doc => doc.dueDate && doc.dueDate < todayKey);
  const invoiceToday = invoiceDues.filter(doc => doc.dueDate === todayKey);
  const invoiceUpcoming = invoiceDues.filter(doc => doc.dueDate > todayKey);
  const total = leadDues.reduce((sum, lead) => sum + balance(lead), 0) + invoiceDues.reduce((sum, doc) => sum + invoiceDue(doc), 0);
  const allCount = leadDues.length + invoiceDues.length;
  const timingOf = date => date && date < todayKey ? 'overdue' : date === todayKey ? 'today' : date ? 'upcoming' : 'nodate';
  const matches = (item, date, text, itemOwner = '') => (!query || text.toLowerCase().includes(query.toLowerCase())) && (filter==='all'||(filter==='date'?date===datePick:filter==='tomorrow'?date===plus(todayKey,1):filter==='upcoming'?date>plus(todayKey,1):timingOf(date)===filter)) && (!owner || itemOwner === owner);
  const visibleLeads = leadDues.filter(lead => matches(lead, lead.collectionDate, [lead.company, lead.name, lead.phone, lead.service, lead.collectionNote].join(' '), lead.collectionOwner));
  const visibleInvoices = invoiceDues.filter(doc => matches(doc, doc.dueDate, [doc.clientName, doc.clientPhone, doc.number, ...(doc.items || []).map(item => item.name)].join(' ')));
  const items=[
    ...visibleLeads.map(lead=>({lead,date:lead.collectionDate,amount:balance(lead),paid:received(lead),name:lead.company||lead.name,detail:[lead.service,lead.phone].filter(Boolean).join(' · ')})),
    ...visibleInvoices.map(doc=>({doc,date:doc.dueDate,amount:invoiceDue(doc),paid:doc.paid||0,name:doc.clientName,detail:['Invoice #'+doc.number,...(doc.items||[]).map(item=>item.name)].filter(Boolean).join(' · ')}))
  ].sort((a,b)=>String(a.date||'').localeCompare(String(b.date||'')));
  const periods=[['overdue','Overdue'],['today','Today'],['tomorrow','Tomorrow'],['upcoming','Later'],['nodate','No date']];
  const groups=[...new Set(items.map(v=>v.date||''))].sort((a,b)=>(a||'z').localeCompare(b||'z')).map(date=>{
    const rows=items.filter(v=>(v.date||'')===date);
    const title=!date?'Date not set':(date===todayKey?'Today · ':date===plus(todayKey,1)?'Tomorrow · ':'')+new Date(date+'T12:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});
    return {key:date||'none',label:title+' · '+money(rows.reduce((s,r)=>s+r.amount,0)),tone:!date?'ochre':date<todayKey?'plum':date===todayKey?'teal':'indigo',items:rows};
  });
  return <section className="page active" id="collection">
    <div className="vlos-pagebar"><div><div className="vlos-eyebrow">Payment Recovery</div><h1 className="vlos-page-title">Collection</h1></div><div className="actions"><button className="btn" type="button" onClick={() => window.Notification?.requestPermission?.()}>Enable Notifications</button><button className="btn dark" type="button" onClick={() => { setQuery(''); setFilter('all'); setOwner(''); }}>Refresh</button></div></div>
    <div className="grid vl-collection-kpis"><Metric label="Total receivable" value={money(total)} /><Metric label="Overdue" value={money(overdue.reduce((sum, lead) => sum + balance(lead), 0) + invoiceOverdue.reduce((sum, doc) => sum + invoiceDue(doc), 0))} /><Metric label="Due today" value={money(dueToday.reduce((sum, lead) => sum + balance(lead), 0) + invoiceToday.reduce((sum, doc) => sum + invoiceDue(doc), 0))} /><Metric label="Upcoming" value={money(upcoming.reduce((sum, lead) => sum + balance(lead), 0) + invoiceUpcoming.reduce((sum, doc) => sum + invoiceDue(doc), 0))} /></div>
    <div className="desk-toolbar">
      <Tabs label="Collection date" value={filter} onChange={setFilter} options={[[ 'all','All receivables',allCount ],...periods.map(([key,label])=>[key,label])]} />
      <input aria-label="Collection day" type="date" value={filter==='date'?datePick:''} onChange={e=>{pick(e.target.value);setFilter(e.target.value?'date':'all')}}/>
      <input type="search" aria-label="Search collections" placeholder="Client, service or invoice" value={query} onChange={event=>setQuery(event.target.value)} />
      <select aria-label="Recovery owner" value={owner} onChange={event=>setOwner(event.target.value)}><option value="">All recovery owners</option>{data.team.map(member=><option key={member.id} value={member.id}>{member.name}</option>)}</select>
    </div>
    <Board groups={groups} empty={allCount?'No collections match this view.':'No pending collections.'}>
      {({lead,doc,date,name,detail,amount,paid})=><article className="desk-card" key={lead?'l'+lead.id:'i'+doc.id}>
        <div className="desk-top"><strong className="desk-amount">{money(amount)} due</strong><span className="desk-tag">{date?shortDate(date):'No date'}</span></div>
        <h3>{name||'Client'}</h3><p>{detail}</p>
        <p>Total {money(doc?documentTotals(doc).grand:leadValue(lead))} · Paid {money(paid)}</p>
        {(lead?.collectionNote||lead?.notes)&&<p className="desk-note">{lead.collectionNote||lead.notes}</p>}
        {lead?.collectionOwner&&<Person member={data.team.find(m=>m.id===lead.collectionOwner)} />}
        <div className="desk-actions">{lead?<>{lead.phone&&<a href={'tel:'+lead.phone}>Call</a>}<button onClick={()=>onEdit(lead)}>Update payment</button></>:<><button onClick={()=>onBill(doc)}>Open bill</button><button onClick={()=>onPayment(doc)}>Record payment</button></>}</div>
      </article>}
    </Board>

  </section>;
}
