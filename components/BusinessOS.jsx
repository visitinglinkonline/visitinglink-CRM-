'use client';

import { useRef, useCallback, useEffect, useMemo, useState } from 'react';
import ReminderBot from './ReminderBot';
import {Packages,ReviewLinks} from './Studio';
import TeamMeetings from './TeamMeetings';
import WebDashboard from './WebDashboard';
import {CorrectionLink,HelpBookings,CorrectionAlert} from './Corrections';
import { api as request } from '@/lib/client/api';
import { workspacePages, analyseLeadImport, documentTotals, EMPTY_STATE, normaliseStage, today, uid } from '@/lib/client/business';
import Calendar, {MeetingEditor,ProtectedAction} from './views/Calendar';
import Login from './Login';
import Shell from './Shell';
import AdminSecurity from './AdminSecurity';
import Backup from './Backup';
import Sales, { SalesTags, CallEditor, CsvImportPreview, ImportedLeadManager, leadWhatsAppHref, LeadEditor, SalesLeadViewer } from './views/Sales';
import Tasks, { TaskEditor, TaskProgressEditor } from './views/Tasks';
import { Clients, Collection, FinanceEditor } from './views/Operations';
import Billing, { BillingEditor, BillingProfileEditor, INVOICE_KINDS, OFFER_KINDS, printBillingDocument } from './views/Billing';
import Team, { TeamEditor } from './views/Team';

export default function BusinessOS(){const web=true,entry=null,api=request;const calendarDay=useRef();
  const [splashVisible, setSplashVisible] = useState(!entry);
  const [status, setStatus] = useState(entry?'ready':'booting');
  const [user, setUser] = useState(entry?.user||null);

  const [data, setData] = useState(entry?.data||EMPTY_STATE);
  const [page, setPage] = useState(entry?.page||'overview');
  const [salesGroup,group]=useState('All contacts');
  function navigate(destination, _unused = '',category='All contacts') {
    if(destination==='sales')group(category);
    if(destination==='help'){setPage('appointments');setHelp(true);return}
    if(destination==='appointments')setHelp(false);
    setPage(destination);
  }
  const [help,setHelp]=useState(false);
  const [modal, setModal] = useState(entry?.modal||null);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [leadImportMode, setLeadImportMode] = useState('');
  const [leadImportCompletion, setLeadImportCompletion] = useState(0);
  const [error, setError] = useState('');
  const [reminder,R]=useState(null);
  const [toast, setToast] = useState('');
  const [theme, setTheme] = useState(entry?.theme||'light');
  const notify = useCallback(message => setToast(message), []);

  useEffect(()=>{
    if(!user||saving||modal||status!=='ready')return;
    let active=true;
    async function refresh(){
      try{
        const {data:fresh,user:account}=await api('/api/state');
        if(active&&account.apps!==user.apps)setUser(account);
        if(active)setData(prev=>({...prev,pendingProofs:fresh.pendingProofs,reviewsSummary:fresh.reviewsSummary,documents:fresh.documents,teamPosts:fresh.teamPosts,appointments:fresh.appointments,hosts:fresh.hosts,leads:fresh.leads,tasks:fresh.tasks,taskTeam:fresh.taskTeam,corrections:fresh.corrections,designers:fresh.designers}));
       }catch(err){if(active){
        if(err.status===403){setModal(null);setUser(null);setData(EMPTY_STATE);setStatus('login');setError('App access changed. Sign in again.');}
        else if(err.status===401){setStatus('login');setUser(null);}
        else notify(err.message);
      }}
    }
    if(['appointments','tasks','meetings','team'].includes(page))refresh();
    const timer=setInterval(refresh,30000);
    return ()=>{active=false;clearInterval(timer)};
  },[page,user,saving,modal,status]);
  useEffect(()=>{
    R(null);
    if(!user||modal||status!=='ready'||saving)return;
    function check(){
      const due=data.appointments.filter(v=>['Confirmed','Follow-up'].includes(v.status)&&
        (v.host===(user.memberId||'admin')||v.createdBy===(user.memberId||'admin'))&&
        Date.parse(v.date+'T'+v.time+':00+05:30')+(v.status==='Confirmed'?v.duration*60000:0)<=Date.now())
        .sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time));
      R(due.find(v=>!dismissed.current.has(v.id+'-'+v.version))||null);
    }
    check();const timer=setInterval(check,30000);return ()=>clearInterval(timer);
  },[data,user,modal,status,saving]);
  const dismissed=useRef(new Set());
  function dismiss(v){dismissed.current.add(v.id+'-'+v.version);R(null)}
  async function loadState(nextUser = user) {
    const result = await api('/api/state');
    setData({ ...EMPTY_STATE, ...(result.data || {}) });
    const activeUser = result.user || nextUser;
    setUser(activeUser);
    const allowed = workspacePages(activeUser?.role,web);
    setPage(current => allowed.includes(current) ? current : allowed[0]);
    setStatus('ready');
  }

  useEffect(() => {
    if(entry)return;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const splashTimer = window.setTimeout(() => setSplashVisible(false), reducedMotion ? 0 : 2900);
    setTheme(localStorage.getItem('visitinglink-theme') || 'light');
    const controller = new AbortController();
    (async () => {
      try {
        const session = await api('/api/auth?me=1', {signal:controller.signal});
        if (controller.signal.aborted) return;
        if (session.authenticated && session.user) {
          await loadState(session.user);
          return;
        }
      } catch (err) {
        if (controller.signal.aborted) return;
        if (err.status !== 401) setError(err.message);
      }
      if (!controller.signal.aborted) {
        setUser(null);
        setStatus('login');

      }
    })();
    return () => {controller.abort();window.clearTimeout(splashTimer)};
  }, []);

  useEffect(() => {
    if (status === 'booting') return;
    localStorage.setItem('visitinglink-theme', theme);
  }, [theme, status]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(''), 2600);
    return () => clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (status !== 'ready') return;
    api('/api/activity', { method: 'POST', body: JSON.stringify({ action: 'page_view', page }) }).catch(() => undefined);
  }, [page, status]);

  async function login(payload) {
    setBusy(true);
    setError('');
    try {
      const result = await api('/api/auth', { method: 'POST', body: JSON.stringify(payload) });
      setPage(workspacePages(result.user.role,web)[0]);
      setUser(result.user);
      await loadState(result.user);
      api('/api/activity', { method: 'POST', body: JSON.stringify({ action: 'app_open', page:workspacePages(result.user.role,web)[0] }) }).catch(() => undefined);
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    try {
      await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'logout' }) });
    } catch {
      notify('Logout failed. Check your connection and retry.');
      return;
    }

    setStatus('login');

    setToast('');

    setUser(null);
    setData(EMPTY_STATE);
    setModal(null);
    setError('');

  }

  async function changeAdminPassword(currentPassword, newPassword) {
    setSaving(true);
    try {
      const result = await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'changePassword', currentPassword, newPassword }) });
      if (result.user) setUser(result.user);
      notify('Password changed · all other devices logged out');
      return true;
    } catch (passwordError) {
      throw passwordError;
    } finally {
      setSaving(false);
    }
  }

  async function logoutOtherDevices() {
    if (!window.confirm('Logout every other device currently signed in to this software?')) return false;
    setSaving(true);
    try {
      const result = await api('/api/auth', { method: 'POST', body: JSON.stringify({ action: 'massLogout' }) });
      if (result.user) setUser(result.user);
      notify('All other devices have been logged out');
      return true;
    } catch (logoutError) {
      notify(logoutError.message);
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function persist(next, message) {
    const previous = data;
    setData(next);
    setSaving(true);
    try {
      const type = user.role === 'sales' ? 'replaceSalesState' : user.role === 'teamlead' ? 'replaceTaskState' : 'replaceState';
      const result = await api('/api/state', { method: 'POST', body: JSON.stringify({ operation: { type, data: next }, editor: user.name }) });
      setData({ ...EMPTY_STATE, ...(result.data || next) });
      if (message) notify(message);
      return true;
    } catch (saveError) {
      setData(previous);
      notify(saveError.message);
      if (saveError.status === 401) logout();
      return false;
    } finally {
      setSaving(false);
    }
  }

  const [challenge,ask]=useState(null);
  async function runOperation(operation, message) {
    if(/^(delete|remove)/i.test(operation.type)&&!operation.deleteKey){
      const deleteKey=await new Promise(resolve=>ask({resolve}));
      if(!deleteKey)return false;
      operation={...operation,deleteKey};
    }
    setSaving(true);
    try {
      const result = await api('/api/state', { method: 'POST', body: JSON.stringify({ operation }) });
      setData({ ...EMPTY_STATE, ...(result.data || data) });
      if (message) notify(message);
      return true;
    } catch (operationError) {
      notify(operationError.message);
      if (operationError.status === 401) logout();
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function saveLead(lead, options = {}) {
    const previous = data;
    const next = structuredClone(data);
    const index = next.leads.findIndex(item => item.id === lead.id);
    if (index >= 0) next.leads[index] = lead;
    else next.leads.unshift(lead);
    setData(next);
    if (!options.keepOpen) setModal(null);
    setSaving(true);
    try {
      const result = await api('/api/state', { method: 'POST', body: JSON.stringify({ operation: { type: 'upsertLead', lead, owner:options.owner } }) });
      setData({ ...EMPTY_STATE, ...(result.data || next) });
      notify(index >= 0 ? 'Lead updated' : 'Lead added');
      return true;
    } catch (saveError) {
      setData(previous);
      if (!options.keepOpen) setModal({ type: 'lead', item: lead });
      notify(saveError.message);
      if (saveError.status === 401) logout();
      return false;
    } finally {
      setSaving(false);
    }
  }

  function deleteLead(lead) {
    if (!window.confirm(`Delete ${lead.name || lead.phone}?`)) return;
    runOperation({type:'deleteLeads',ids:[lead.id]},'Lead deleted').then(ok=>{if(ok)setModal(null)});
  }

  async function moveLead(lead, stage) {
    await runOperation({ type: 'moveLeadStage', leadId: lead.id, stage }, 'Stage updated');
  }

  async function markLead(lead) {
    await runOperation({ type: 'markLeadCalled', leadId: lead.id, eventId: uid('call'), date: today(), at: new Date().toISOString() }, 'Lead marked called');
  }

  async function assignLeadsToSales(leadIds, memberId) {
    const member = data.team.find(item => item.id === memberId);
    const ids = [...new Set(leadIds.map(String))];
    const idSet = new Set(ids);
    const previous = data;
    const next = { ...data, team: data.team.map(item => {
      const assigned = new Set((item.assignedLeadIds || []).map(String));
      idSet.forEach(id => assigned.delete(id));
      if (memberId && String(item.id) === String(memberId)) idSet.forEach(id => assigned.add(id));
      return { ...item, assignedLeadIds: [...assigned] };
    }) };
    setData(next);
    setSaving(true);
    try {
      await api('/api/state', { method: 'POST', body: JSON.stringify({ operation: { type: 'assignLeadsToSales', leadIds: ids, memberId } }) });
      notify(member ? `${ids.length} leads shared with ${member.name}` : `${ids.length} lead assignments removed`);
      return true;
    } catch (assignError) {
      setData(previous);
      notify(assignError.message);
      if (assignError.status === 401) logout();
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function copyNumber(lead){
    if(user.role==='sales')return salesPhoneAction(lead,'copy');
    if(!lead.phone)return notify('No phone available');
    try{await navigator.clipboard.writeText(lead.phone)}
    catch{return notify('Copy manually · '+lead.phone)}
    await runOperation({type:'copied',leadId:lead.id},'Number copied');
  }
  async function salesPhoneAction(lead, action = 'reveal') {
    let popup = null;
    if (action === 'whatsapp') popup = window.open('about:blank', '_blank');
    setSaving(true);
    try {
      const result = await api('/api/sales-access', { method: 'POST', body: JSON.stringify({ action, leadId: lead.id }) });
      const revealed = { ...lead, phone: result.phone, _phoneRevealed: true };
      setData(current => ({ ...current, leads: current.leads.map(item => item.id === lead.id ? revealed : item) }));
      if (action === 'copy') {
        try { await navigator.clipboard.writeText(result.phone); await runOperation({type:'copied',leadId:lead.id},'Number copied · access logged'); } catch { notify(`Number: ${result.phone}`); }
      } else if (action === 'whatsapp') {
        const href = leadWhatsAppHref(revealed);
        if (popup && href) { popup.opener = null; popup.location.replace(href); }
        else { popup?.close(); notify('WhatsApp number is not valid'); }
      } else if (action === 'call') {
        setModal({ type: 'call', item: revealed });
      } else {
        notify(`Number shown · ${result.remaining} new number${result.remaining === 1 ? '' : 's'} left today`);
      }
      return revealed;
    } catch (accessError) {
      popup?.close();
      notify(accessError.message);
      if (accessError.status === 401) logout();
      return null;
    } finally {
      setSaving(false);
    }
  }

  function previewLeadImport(incoming, fileName) {
    try {
      const preview = { ...analyseLeadImport(data.leads, incoming), fileName };
      setLeadImportMode('');
      setModal({ type: 'csv-import-preview', preview });
      return { ok: true, preview };
    } catch (importError) {
      notify(importError?.message || 'CSV could not be analysed');
      return { ok: false, error: importError?.message };
    }
  }

  async function commitLeadImport(preview, duplicateMode) {
    const incoming = Array.isArray(preview?.leads) ? preview.leads : [];
    if (!incoming.length || !['skip', 'replace'].includes(duplicateMode)) return false;
    const importId = uid('import');
    const batches = [];
    const encoder = new TextEncoder();
    const maxBatchBytes = 1_400_000;
    let batch = [];
    let batchBytes = 2;
    incoming.forEach(lead => {
      const leadBytes = encoder.encode(JSON.stringify(lead)).byteLength + (batch.length ? 1 : 0);
      if (batch.length && (batch.length >= 300 || batchBytes + leadBytes > maxBatchBytes)) {
        batches.push(batch);
        batch = [];
        batchBytes = 2;
      }
      batch.push(lead);
      batchBytes += leadBytes;
    });
    if (batch.length) batches.push(batch);
    const summary = {
      added: 0,
      replaced: 0,
      skippedExisting: 0,
      invalid: Number(preview?.invalidCount || 0),
      repeated: Number(preview?.repeatedCount || 0),
      ambiguous: Number(preview?.ambiguousCount || 0),
    };
    setLeadImportMode(duplicateMode);
    setSaving(true);
    try {
      for (let index = 0; index < batches.length; index += 1) {
        const result = await api('/api/state', {
          method: 'POST',
          body: JSON.stringify({
            operation: {
              type: 'importLeads',
              importId,
              fileName: preview.fileName,
              leads: batches[index],
              total: Number(preview.totalRows || incoming.length),
              chunkIndex: index,
              chunkCount: batches.length,
              duplicateMode,
              ...(index === 0 ? { previewExcluded: { invalid: Number(preview?.invalidCount || 0), repeated: Number(preview?.repeatedCount || 0), ambiguous: Number(preview?.ambiguousCount || 0) } } : {}),
            },
          }),
        });
        const batchSummary = result.importSummary || {};
        summary.added += Number(batchSummary.added || 0);
        summary.replaced += Number(batchSummary.replaced || 0);
        summary.skippedExisting += Number(batchSummary.skippedExisting ?? batchSummary.skipped ?? 0);
        summary.invalid += Number(batchSummary.invalid || 0);
        summary.repeated += Number(batchSummary.repeated || 0);
        summary.ambiguous += Number(batchSummary.ambiguous || 0);
        if (result.data) setData({ ...EMPTY_STATE, ...result.data });
      }
      setLeadImportCompletion(current => current + 1);
      setModal({ type: 'csv-import-preview', result: { status: 'success', fileName: preview.fileName, totalRows: Number(preview.totalRows || incoming.length), ...summary } });
      notify(`Import complete · ${summary.added} added · ${summary.replaced} updated · ${summary.skippedExisting} existing skipped · ${summary.invalid} invalid · ${summary.repeated} repeated · ${summary.ambiguous} ambiguous`);
      return { ok: true, ...summary };
    } catch (importError) {
      await loadState(user).catch(() => undefined);
      const saved = summary.added + summary.replaced;
      const errorMessage = importError?.message || 'The server could not finish this import.';
      setModal({ type: 'csv-import-preview', result: { status: 'error', fileName: preview.fileName, totalRows: Number(preview.totalRows || incoming.length), error: errorMessage, ...summary } });
      notify(`${saved ? `${saved} leads saved before the error. ` : ''}${errorMessage}`);
      if (importError.status === 401) logout();
      return { ok: false, ...summary, error: errorMessage };
    } finally {
      setLeadImportMode('');
      setSaving(false);
    }
  }

  async function deleteImportedLeads(leadIds) {
    if (!leadIds.length || !window.confirm(`Delete ${leadIds.length} selected imported lead${leadIds.length === 1 ? '' : 's'}? You can undo this deletion.`)) return false;
    const ok = await runOperation({ type: 'deleteImportedLeads', leadIds, batchId: uid('lead_trash') }, `${leadIds.length} imported leads deleted`);
    if (ok) setModal(null);
    return ok;
  }

  async function undoImportedLeads() {
    const batch = data.leadTrash?.[0];
    if (!batch) return notify('There is no recent lead deletion to restore');
    const ok = await runOperation({ type: 'undoDeleteImportedLeads', batchId: batch.batchId }, `${batch.leads?.length || 0} leads restored`);
    if (ok && modal?.type === 'imports') setModal(null);
    return ok;
  }

  async function deleteDuplicateLeads() {
    const seen = new Set();
    const duplicateIds = [];
    [...data.leads].sort((a, b) => Date.parse(b.lastUpdatedAt || b.createdAt || 0) - Date.parse(a.lastUpdatedAt || a.createdAt || 0)).forEach(lead => {
      const phone = String(lead.phone || '').replace(/\D/g, '').slice(-10);
      if (!phone) return;
      if (seen.has(phone)) duplicateIds.push(lead.id);
      else seen.add(phone);
    });
    if (!duplicateIds.length) return notify('No duplicate phone numbers found');
    if (!window.confirm(`Delete ${duplicateIds.length} duplicate lead${duplicateIds.length === 1 ? '' : 's'}? The latest copy of each phone number will stay.`)) return false;
    const next = structuredClone(data);
    next.leads = next.leads.filter(lead => !duplicateIds.includes(lead.id));
    return runOperation({type:'deleteLeads',ids:duplicateIds},'Duplicates deleted');
  }

  async function saveTask(task){
    if(await runOperation({type:'upsertTask',task},'Task saved'))setModal(null);
  }
  async function deleteTask(task){
    if(window.confirm('Delete '+task.name+'?')&&await runOperation({type:'deleteTask',taskId:task.id},'Task deleted'))setModal(null);
  }
  async function checklist(task, item, done) {
    await runOperation({ type: 'updateTaskChecklistItem', taskId: task.id, itemId: item.id, done }, done ? 'Step completed' : 'Step reopened');
  }

  async function taskProgress(update) {
    const ok = await runOperation({ type: 'updateTaskProgress', ...update }, 'Work update saved');
    if (ok) setModal(null);
  }

  async function saveFinance(entry) {
    if(await runOperation({type:'addExpense',entry},'Expense saved'))setModal(null);
  }
  function deleteFinance(entry) {
    setModal({type:'protected',id:entry.id,label:entry.category+' · ₹'+entry.amount+' · '+entry.date});
  }
  async function confirmAction(password){
    const operation={type:'deleteFinance',id:modal.id,deleteKey:password};
    if(await runOperation(operation,'Expense deleted'))setModal(null);
  }
  function meet(item){setModal({type:'meeting',item})}
  async function saveMeeting(item){
    if(await runOperation({type:'book',item},'Appointment saved'))setModal(null);
  }
  async function saveDocument(document, options = {}) {
    const previous = data;
    const next = structuredClone(data);
    const index = next.documents.findIndex(item => item.id === document.id);
    if (index >= 0) next.documents[index] = document;
    else next.documents.unshift(document);
    const lead = next.leads.find(item => item.id === document.leadId);
    if (lead) {
      const total = Number(documentTotals(document).grand || 0);
      if (OFFER_KINDS.includes(document.kind)) {
        lead.quote = total;
        if (['New Lead', 'Contacted'].includes(normaliseStage(lead.stage))) lead.stage = 'Proposal Sent';
      } else {
        lead.deal = Math.max(Number(lead.deal || 0), total);
        lead.paid = Math.max(Number(lead.paid || 0), Number(document.paid || 0));
        if (document.dueDate) lead.collectionDate = document.dueDate;
        if (!lead.collectionNote) lead.collectionNote = `Invoice #${document.number}`;
      }
    }
    setData(next);
    if (!options.keepOpen) setModal(null);
    setSaving(true);
    try {
      const result = await api('/api/state', { method: 'POST', body: JSON.stringify({ operation: { type: 'upsertBillingDocument', document } }) });
      setData({ ...EMPTY_STATE, ...(result.data || next) });
      notify(index >= 0 ? 'Document updated' : 'Document created');
      return true;
    } catch (saveError) {
      setData(previous);
      if (!options.keepOpen) setModal({ type: 'billing', item: document, kind: document.kind, leadId: document.leadId || '' });
      notify(saveError.message);
      if (saveError.status === 401) logout();
      return false;
    } finally {
      setSaving(false);
    }
  }
  async function duplicateDocument(document) {
    const kind = document.kind;
    const numbers = data.documents.filter(item => item.kind === kind).map(item => Number(String(item.number || '').replace(/\D/g, ''))).filter(Boolean);
    const prefix = { quotation: 'Q', estimate: 'E', proforma: 'PI', sales_invoice: 'SI', invoice: 'INV' }[kind] || 'DOC';
    const copy = { ...structuredClone(document), id: uid('bill'), number: `${prefix}${String((numbers.length ? Math.max(...numbers) : 0) + 1).padStart(4, '0')}`, date: today(), paid: 0, status: 'draft', createdAt: new Date().toISOString() };
    delete copy.quotationId;
    setModal({type:'billing',item:copy});
  }
  function convertQuotation(document){
    const invoice={...structuredClone(document),id:uid('bill'),kind:'invoice',number:'INV-'+Date.now(),title:'Invoice',paid:0,status:'draft',date:today(),convertedFrom:document.id};
    setModal({type:'billing',item:invoice});
  }
  async function saveBillingProfile(profile, options = {}) {
    const next = structuredClone(data);
    next.billingProfile = profile;
    const ok = await persist(next, 'Billing profile saved');
    if (ok && !options.keepOpen) setModal(null);
    return ok;
  }
  async function saveMember(member){
    const edit=!!modal?.item;
    if(await runOperation({type:'saveMember',member,edit},edit?'Team member updated':'Team member added'))setModal(null);
  }
  async function deleteMember(member){
    if(window.confirm('Delete '+member.name+' and unassign their tasks?')&&await runOperation({type:'deleteMember',member:{id:member.id}},'Team member deleted'))setModal(null);
  }
  async function upload(file) { const form = new FormData(); form.append('file', file); const result = await api('/api/upload', { method: 'POST', body: form }); return result.url; }

  function invite(preferred){setModal({type:'invite',preferred})}
  async function refreshHelp(show=false){
    try{
      const result=await api('/api/state');
      setData(result.data);
      if(show)navigate('help');
    }catch(e){notify(e.message)}
  }
  async function updateBooking(b,action){
    const code=['Completed','Cancelled'].includes(action)?window.prompt('Enter the 6-digit Super Admin OTP for '+b.client):undefined;
    if(code===null)return;
    try{const result=await api('/api/corrections',{method:'POST',body:JSON.stringify({action,id:b.id,code})});
    if(result.code)window.alert(b.client+' · '+(data.designers.find(m=>m.id===b.host)?.name||'Designer')+' · '+b.date+' '+b.time+'\nOTP '+result.code+' · valid for 10 minutes');
    await refreshHelp()}
    catch(e){notify(e.message)}
  }
  const tagging=['sales-lead','lead','call'].includes(modal?.type)&&data.leads.find(l=>l.id===modal?.item?.id);
  const tags=tagging?<SalesTags key={tagging.id} lead={tagging} busy={saving} save={op=>runOperation(op,op.type==='saveQuoteDetails'?'Quotation saved':'Tags saved')} editQuote={modal.type!=='lead'}/>:null;
  const unread=data.corrections?.find(b=>b.unread&&b.status==='Confirmed');
  const view = useMemo(() => {
    if (!user) return null;
    if(page==='overview'&&web)return <WebDashboard data={data} go={navigate}/>;
    if(page==='meetings')return <TeamMeetings people={data.hosts||[]} user={user} posts={data.teamPosts||[]} save={runOperation} busy={saving}/>;
    if(page==='packages')return <Packages user={user} workspace={data}/>;
    if(page==='appointments'&&help==='shop'){
      const rows=data.appointments.filter(a=>a.source==='shop'&&(user.role!=='sales'||a.host===user.memberId||a.createdBy===user.memberId));
      return <section className="page active suite"><h1>Shop appointments</h1><div className="tiles">{rows.map(a=><article key={a.id}><small>{a.date} · {a.time} IST · {a.status}</small><h3>{a.client}</h3><p>{a.title} · {data.hosts?.find(h=>h.id===a.host)?.name}</p><button onClick={()=>meet(a)}>View appointment</button></article>)}</div>{!rows.length&&<p>Bookings from customer shop links appear here.</p>}</section>
    }
    if(page==='appointments'&&help)return <HelpBookings user={user} data={data} invite={invite} update={updateBooking}/>;
    if(page==='appointments')return <Calendar initialDay={calendarDay.current} onDay={day=>{calendarDay.current=day}} data={data} user={user} open={meet} save={saveMeeting} busy={saving}/>;
    const commonLead = { data, onEdit: item => setModal({ type: 'lead', item }), openNew: () => setModal({ type: 'lead', item: null }) };
    if (page === 'sales') { const restricted = user.role === 'sales'; return <Sales initialGroup={salesGroup} web={web} copyNumber={copyNumber} restoreLead={lead=>runOperation({type:'restoreLead',leadId:lead.id},'Lead restored')} {...commonLead} openNew={c=>setModal({type:'lead',item:{service:c==='All contacts'?'':c}})} restricted={restricted} canAssign={user.role === 'admin'} onAssignMany={assignLeadsToSales} onEdit={item => setModal({ type: restricted ? 'sales-lead' : 'lead', item })} onCall={item => restricted ? salesPhoneAction(item, 'call') : setModal({ type: 'call', item })} onSecureAction={salesPhoneAction} onStage={moveLead} onMark={markLead} onImport={previewLeadImport} importCompletion={leadImportCompletion} onUndoImported={undoImportedLeads} onDeleteDuplicates={deleteDuplicateLeads} notify={notify} openImportManager={() => setModal({ type: 'imports' })} />; }
    if (page === 'tasks') return <Tasks invite={invite} meet={meet} data={data} user={user} onEdit={item => setModal({ type: 'task', item })} onProgress={item => setModal({ type: 'task-progress', item })} onChecklist={checklist} openNew={category => setModal({ type:'task',item:{category,type:category} })} />;
    if (page === 'clients') return <Clients {...commonLead} openNew={() => setModal({ type: 'lead', item: { stage: 'Converted / Payment Done' } })} onNewTask={lead => setModal({ type: 'task', item: { leadId: lead.id, client: lead.company || lead.name || lead.phone, name: `${lead.service || 'Client work'} · ${lead.company || lead.name || lead.phone}`, type:lead.service||'Company Profile', due: today(), status: 'In Progress' } })} />;
    if (page === 'billing') return <Billing data={data} onEdit={item => setModal({ type: 'billing', item })} openNew={kind => setModal({ type: 'billing', item: null, kind })} openProfile={() => setModal({ type: 'billing-profile' })} onDuplicate={duplicateDocument} onConvert={convertQuotation} onPayment={item => setModal({ type: 'billing', item })} />;
    if (page === 'collection') return <Collection data={data} onEdit={item => setModal({ type: 'lead', item })} onBill={item => setModal({ type: 'billing', item })} onPayment={item => setModal({ type: 'billing', item })} />;
    if (page === 'team') return <Team data={data} onEdit={item => setModal({ type: 'team', item })} onDelete={deleteMember} openNew={() => setModal({ type: 'team', item: null })} />;
    return null;
  }, [page, data, user, leadImportCompletion,saving,help,salesGroup,modal]);

  const intro = status === 'booting' || splashVisible;
  if (intro || status === 'login' || !user) {
    return <Login web={web} intro={intro} skip={() => setSplashVisible(false)}
      busy={busy} error={error} onLogin={login} />;
  }

  return <Shell web={web} user={user} page={page} setPage={navigate} saving={saving} theme={theme} setTheme={setTheme} onLogout={logout} onSecurity={() => setModal({ type: 'admin-security' })} data={data} onBackup={restore=>setModal({type:'backup',restore})}>

    {user.role==='admin'&&data.pendingProofs>0&&page!=='packages'&&<div className="vl-tools"><button aria-pressed="true" onClick={()=>navigate('packages')}>{data.pendingProofs} payment verification pending · Review ↗</button></div>}
    {page==='tasks'&&['admin','subadmin','teamlead'].includes(user.role)&&<ReviewLinks data={data}/>}
    {page==='appointments'&&<div className="service-tabs"><button aria-pressed={!help} onClick={()=>setHelp(false)}>Appointments</button><button aria-pressed={help===true} onClick={()=>setHelp(true)}>Help / Correction · {data.corrections?.filter(b=>b.status==='Confirmed').length||0}</button><button aria-pressed={help==="shop"} onClick={()=>setHelp("shop")}>Shop appointments</button><button onClick={()=>invite()}>Generate link ↗</button></div>}
    {page==='tasks'&&<div className="help-buttons"><button className="btn" onClick={()=>navigate('help')}>Help / Correction</button><button className="btn" onClick={()=>invite()}>Generate link ↗</button></div>}
    {modal?.type==='invite'&&<CorrectionLink user={user} data={data} preferred={modal.preferred} onClose={()=>setModal(null)} refresh={refreshHelp}/>}
    {unread&&!modal&&<CorrectionAlert key={unread.id} booking={unread} update={updateBooking} open={()=>navigate('help')}/>}
    {modal?.type === 'billing' ? <BillingEditor onRemove={async id=>{if(await runOperation({type:'deleteBill',id},'Document deleted'))setModal(null)}} document={modal.item} data={data} initialKind={modal.kind} leadId={modal.leadId} onClose={() => setModal(null)} onSave={saveDocument} onSaveProfile={saveBillingProfile} onUpload={upload} notify={notify} /> : view}
    {modal?.type === 'lead' && user.role !== 'sales' && <LeadEditor tags={tags} web={web} canAssign={user.role==='admin'} lead={modal.item} data={data} onClose={() => setModal(null)} onSave={saveLead} onDelete={deleteLead} onCall={item => setModal({ type: 'call', item })} onBilling={item => setModal({ type: 'billing', item: null, kind: 'quotation', leadId: item.id })} notify={notify} />}
    {modal?.type === 'sales-lead' && user.role === 'sales' && <SalesLeadViewer tags={tags} quote={lead=>setModal({type:'billing',kind:'quotation',leadId:lead.id})} saveServices={(services,pin)=>runOperation({type:'updateServices',pin,leadId:modal.item.id,services},'Services saved')} lead={data.leads.find(item => item.id === modal.item.id) || modal.item} onClose={() => setModal(null)} onPhoneAction={salesPhoneAction} onCall={item => salesPhoneAction(item, 'call')} />}
    {modal?.type === 'call' && <CallEditor tags={tags} busy={saving} slot={data.appointments.find(v=>v.leadId===modal.item.id&&['Follow-up','Confirmed'].includes(v.status))} lead={modal.item} onClose={() => setModal(null)} onSave={async outcome => { const ok = await runOperation({ type: 'logCallOutcome', ...outcome }, outcome.status==='confirmed'?'Confirmed in Appointments':outcome.status==='follow_up'?'Follow-up scheduled in Appointments':'Call outcome saved'); if (ok) setModal(null); }} />}
    {modal?.type === 'imports' && <ImportedLeadManager data={data} onClose={() => setModal(null)} onDelete={deleteImportedLeads} onUndo={undoImportedLeads} />}
    {modal?.type === 'csv-import-preview' && <CsvImportPreview preview={modal.preview} result={modal.result} busy={Boolean(leadImportMode)} activeMode={leadImportMode} onClose={() => { if (!leadImportMode) setModal(null); }} onCommit={duplicateMode => commitLeadImport(modal.preview, duplicateMode)} />}
    {modal?.type === 'task' && <TaskEditor task={modal.item} data={data} user={user} onClose={() => setModal(null)} onSave={saveTask} onDelete={['admin','subadmin','teamlead'].includes(user.role)?deleteTask:null} />}
    {!unread&&reminder&&!modal&&<aside key={reminder.id} className="daily-alert" role="alert"><ReminderBot/><strong>{reminder.client||reminder.title} · {reminder.time}</strong>
      <p>{reminder.status==='Follow-up'?'Did you complete follow-up '+((reminder.followCount||0)+1)+'?':'Did this meeting take place?'}</p>
      <button onClick={()=>{dismiss(reminder);meet(reminder)}}>Log outcome</button><button onClick={()=>dismiss(reminder)}>Dismiss</button></aside>}
    {modal?.type==='meeting'&&<MeetingEditor phoneAction={copyNumber} key={modal.item.id||'new'} open={meet} data={data} user={user} item={modal.item} onClose={()=>setModal(null)} save={saveMeeting} busy={saving}/>}
    {modal?.type==='backup'&&user.role==='admin'&&<Backup restore={modal.restore} onClose={()=>setModal(null)}/>}
    {modal?.type==='protected'&&<ProtectedAction request={modal} submit={confirmAction} onClose={()=>setModal(null)} busy={saving}/>}
    {modal?.type === 'task-progress' && <TaskProgressEditor onChecklist={checklist} task={data.tasks.find(t=>t.id===modal.item.id)||modal.item} onClose={() => setModal(null)} onSave={taskProgress} />}
    {modal?.type === 'finance' && user.role === 'admin' && <FinanceEditor expenseOnly onClose={() => setModal(null)} onSave={saveFinance} />}
    {modal?.type === 'billing-profile' && <BillingProfileEditor profile={data.billingProfile} onClose={() => setModal(null)} onSave={saveBillingProfile} onUpload={upload} />}
    {modal?.type === 'team' && <TeamEditor member={modal.item} leads={data.leads} onClose={() => setModal(null)} onSave={saveMember} onDelete={deleteMember} onUpload={upload} />}
    {modal?.type === 'admin-security' && user.role === 'admin' && <AdminSecurity saving={saving} onClose={() => setModal(null)} onChangePassword={changeAdminPassword} onLogoutOthers={logoutOtherDevices} onLogout={logout} />}
    {toast && <div className="toast show vl-react-toast">{toast}</div>}
      {challenge&&<ProtectedAction request={{label:'A separate deletion password is required.'}} submit={key=>{challenge.resolve(key);ask(null)}} onClose={()=>{challenge.resolve('');ask(null)}}/>}
  </Shell>;
}
