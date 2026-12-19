import {invoiceHandoff} from '../../handoff.js'
import {extra} from '../../../backend/changes.js'
import {linksFor,draftsFor} from '../../../backend/linked.js'
import {approved,configure} from '../deleteKey.js';
import {updateBoard,updateMember} from '../teamBoard.js';
import {recordCollections} from '../../collections.js';
import {contactOnly} from '../../requirements.js';
import 'server-only';
import {applyServices,products,serviceMap,selected} from '../../services.js';
import {visibleData,sharedState} from '../shared.js';
import {category} from '../../categories.js';
import {activeIds,canUseTask} from '../participants.js';
import {isWeb,serviceFields,appState} from '../workspace.js';
import {validateBill} from '@/lib/server/invoices';
import { book,reconcile,linkMeeting,recordAttempt } from '@/lib/server/calendar';
import { readSession, verifyAdminPassword } from '@/lib/server/auth';
import { bodyOf, json } from '@/lib/server/http';
import { friendlyError, logActivity, mutateState, readState } from '@/lib/server/db';
import { canAccessLead, cleanState, countsOf, importLeadBatch, memberRole, mergeTeamPins, stageFromCall, stateForRole } from '@/lib/server/state';


const MANAGER_ROLES = ['admin', 'subadmin', 'teamlead'];
const isImportedLead = lead => Boolean(lead?.imported || lead?.metaLeadId || /csv|meta/i.test(String(lead?.source || lead?.importSource || '')));

const importText = (value, limit = 300) => String(value ?? '').trim().slice(0, limit);

function billingGrand(document) {
  const items = (document?.items || []).reduce((sum, item) => {
    const hasQtyRate = item?.qty !== '' && item?.qty != null && item?.rate !== '' && item?.rate != null;
    return sum + (hasQtyRate ? Number(item.qty || 0) * Number(item.rate || 0) : Number(item?.amount || 0));
  }, 0);
  const afterDiscount = Math.max(0, items - Math.max(0, Number(document?.discount || 0)));
  const rate = Math.max(0, Number(document?.gstRate || 0));
  const taxed = document?.gstMode === 'inclusive' || !rate ? afterDiscount : afterDiscount + afterDiscount * rate / 100;
  const charges = (document?.additionalCharges || []).reduce((sum, charge) => sum + Math.max(0, Number(charge?.amount || 0)), 0);
  return taxed + charges;
}

export async function GET(request) {
  const user = await readSession(request);
  if (!user) return json({ error: 'Please login again' }, 401);
  const web=isWeb(request);
  try {
    const record = await readState(web);
    const scoped=await visibleData(record.payload,user,web);

    return json({
      drafts:await draftsFor(user),refs:await linksFor(user,scoped.leads),settings:record.payload.crmSettings||{rev:0},found: Number(record.revision || 0) > 0,
      data: {...scoped,web},
      revision: Number(record.revision || 0),
      updatedAt: record.updatedAt || null,
      updatedBy: record.updatedBy || null,
      storage: 'mongodb',
      counts: countsOf(scoped),
      user,
    });
  } catch (error) {
    return json({ error: friendlyError(error) }, 500);
  }
}

export async function POST(request) {
  const user = await readSession(request);
  if (!user) return json({ error: 'Please login again' }, 401);
  const web=isWeb(request);
  try {
    const body = await bodyOf(request);
    const operation = {...body.operation};
    const action = String(operation.type || 'update');
    if(operation.restore)return json({error:'Use encrypted restore.'},403);
    if(action==='setDeleteKey')return await configure(user,operation)?json({ok:true}):json({error:'Check your login password and choose a different deletion password of at least 8 characters.'},403);
    if((/^(delete|remove)/i.test(action))&&!await approved(operation.deleteKey))return json({error:'Deletion denied. Check the separate deletion password in Admin security. After five failed attempts wait 5 minutes.'},403);
    if(action==='deleteFinance'&&user.role!=='admin')return json({error:'Admin only'},403);
    const taskOp=['upsertTask','deleteTask','updateTaskChecklistItem','updateTaskProgress'].includes(action);
    const shared=taskOp||action==='book'||action==='logCallOutcome'?await sharedState():null;
    let auditDetail = {};
    const result = await mutateState(user.name || 'User', async currentValue => {
      const current = cleanState(currentValue);
      operation.status=body.operation?.status;
      if(web&&!taskOp)reconcile(current);
      let next = structuredClone(current);
      const additional=await extra(next,user,operation);if(additional)return additional;

      if(['publishPost','removePost'].includes(action))return updateBoard(next,user,operation);
      if(['saveMember','deleteMember'].includes(action))return updateMember(next,user,operation);
      if(action==='upsertTask'||action==='deleteTask'){
        const id=operation.task?.id||operation.taskId;
        if(typeof id!=='string'||!id)return {error:'Invalid task.',status:400};
        const index=next.tasks.findIndex(t=>t.id===id);
        if(action==='deleteTask'){
          if(!MANAGER_ROLES.includes(user.role))return {error:'Manager access required to delete a task.',status:403};
          if(index===-1)return {error:'Task no longer exists.',status:404};
          const removed=next.tasks[index];
          if(removed.payment)next.removedPayments=[...new Set([...(next.removedPayments||[]),removed.payment.key])];
          const client=next.leads.find(l=>l.id===removed.leadId)
          if(client&&removed.status==='Completed')client.workCompletedAt=removed.completedAt||new Date().toISOString()
          next.tasks.splice(index,1);
          next.removedTaskIds=[...new Set([...(next.removedTaskIds||[]),id])];
        }else{
          const task=operation.task;
          const prior=next.tasks[index];
          const owner=user.memberId||'admin';
          const canEdit=!prior||canUseTask(prior,user);
          if(!canEdit)return {error:'Only the creator, an assignee or a manager can change this task.',status:403};
          const assignees=activeIds(next,task?.assignees);
          if(typeof task?.name!=='string'||!task.name.trim()||!assignees?.length)return {error:'Add a task title and at least one active assignee.',status:400};
          if(!prior&&next.removedTaskIds?.includes(id))return {error:'This task was deleted. Refresh the board.',status:409};
          if(!prior&&task.leadId&&!canAccessLead(current,user,task.leadId))return {error:'Linked lead unavailable.',status:403};
          const steps=task.checklist??prior?.checklist??[];
          if(!Array.isArray(steps)||steps.length>12||steps.some(s=>!s?.id||typeof s.id!=='string'||typeof s.text!=='string'))return {error:'Check the task checklist.',status:400};
          const now=new Date().toISOString();
          const status=['Pending','In Progress','Completed'].includes(task.status)?task.status:prior?.status||'Pending';
          const saved={...prior,id,name:task.name.trim().slice(0,180),notes:importText(task.notes,1200),assignees,
            type:task.category||category(task),category:task.category||category(task),assignee:assignees[0],updates:prior?.updates||[],
            leadId:prior?prior.leadId:importText(task.leadId),client:importText(task.client),due:importText(task.due,10),time:importText(task.time,5),
            priority:['High','Medium','Low'].includes(task.priority)?task.priority:'Medium',status,
            checklist:steps.map(s=>({...prior?.checklist?.find(old=>old.id===s.id),id:s.id,text:s.text.slice(0,500),done:s.done===true})),
            completedAt:status==='Completed'?prior?.completedAt||now:'',
            createdBy:prior?.createdBy||user.name||'Team member',createdById:prior?.createdById||owner,createdAt:prior?.createdAt||now};
          if(index===-1)next.tasks.unshift(saved);else next.tasks[index]=saved;
        }
      }else if(action==='book'){
        const visible=stateForRole({...appState(current,web),tasks:shared.tasks},user);
        const failure=book(next,user,operation.item,visible);
        if(failure)return failure;
        const syncError=linkMeeting(next,user,operation.item,current.appointments.find(v=>v.id===operation.item.id));
        if(syncError)return syncError;
      } else if(action==='setSalesTag'||action==='saveQuoteDetails'){
        const {leadId,tag,active}=operation;
        if(!['admin','subadmin','sales'].includes(user.role)||!canAccessLead(current,user,leadId))return {error:'Access denied',status:403};
        const lead=next.leads.find(l=>l.id===leadId);
        if(!lead)return {error:'Lead unavailable',status:404};
        if(action==='setSalesTag'){
          if(!['Qualified','Quote sent'].includes(tag)||typeof active!=='boolean')return {error:'Choose a valid sales tag.',status:400};
          const tags=new Set(lead.salesTags||[]);
          if(active)tags.add(tag);else tags.delete(tag);
          lead.salesTags=[...tags];
          auditDetail={leadId,tag,active};
        }else{
          const {quotationId,amount}=operation;
          if(typeof quotationId!=='string'||quotationId.length>80||typeof amount!=='number'||!Number.isFinite(amount)||amount<0||amount>1e12)return {error:'Check quotation ID and amount.',status:400};
          lead.quotationId=quotationId.trim();
          lead.quote=Math.round(amount*100)/100;
          auditDetail={leadId};
        }
        lead.lastUpdatedAt=new Date().toISOString();
      } else if(action==='copied'||action==='restoreLead'){
        if(!['admin','sales','subadmin'].includes(user.role)||!canAccessLead(current,user,operation.leadId))return {error:'Access denied',status:403};
        const lead=next.leads.find(l=>l.id===operation.leadId);
        if(!lead)return {error:'Lead unavailable',status:404};
        if(action==='copied')lead.copiedAt=new Date().toISOString();
        else if(['Archived','Lost'].includes(lead.stage)){
          lead.stage='New Lead';lead.follow=lead.followTime='';lead._v47PipelineRemoved=false;
        }
      } else if(action==='deleteBill'){
        const bill=next.documents.find(d=>d.id===operation.id);
        if(!bill||!['admin','subadmin'].includes(user.role)&&!(user.role==='sales'&&bill.creatorId===user.memberId))return {error:'Access denied',status:403};
        next.documents=next.documents.filter(d=>d.id!==bill.id);
      } else if(action==='deleteFinance'){
        if(!operation.id||!current.finance.some(row=>row.id===operation.id))return {error:'Entry not found',status:404};
        next.finance=next.finance.filter(row=>row.id!==operation.id);
        auditDetail={entryId:operation.id};
      } else if(action==='addExpense'){
        const entry=operation.entry;
        if(user.role!=='admin'||!entry?.id||entry.type!=='expense'||!(Number(entry.amount)>0)||next.finance.some(row=>row.id===entry.id))return {error:'Invalid expense',status:400};
        next.finance.unshift(entry);
      } else if (operation.type === 'replaceState') {
        if (!['admin', 'subadmin'].includes(user.role)) return { error: 'Admin access required', status: 403 };
        next.billingProfile=cleanState(operation.data).billingProfile;
      } else if(action==='deleteLeads'){
        if(!['admin','subadmin'].includes(user.role)||!Array.isArray(operation.ids))return {error:'Access denied',status:403};
        next.leads=next.leads.filter(l=>!operation.ids.includes(l.id));
      } else if (operation.type === 'replaceSalesState') {
        return { error: 'Bulk sales updates are disabled. Use assigned lead actions.', status: 403 };
      } else if (operation.type === 'replaceTaskState') {
        if (user.role !== 'teamlead') return { error: 'Manager access required', status: 403 };
        return {error:'Use individual task updates.',status:403};
      } else if (operation.type === 'importLeads') {
        if (!['admin', 'subadmin'].includes(user.role)) return { error: 'Admin access required to import leads', status: 403 };
        const source = Array.isArray(operation.leads) ? operation.leads.map(contactOnly) : [];
        if (source.length > 500) return { error: 'This import batch is too large. Send at most 500 leads per batch.', status: 400 };
        if (!source.length) return { error: 'No leads were found in this CSV batch', status: 400 };
        const duplicateMode = operation.duplicateMode == null || operation.duplicateMode === '' ? 'skip' : String(operation.duplicateMode);
        if (!['skip', 'replace'].includes(duplicateMode)) return { error: 'Choose whether existing leads should be skipped or replaced', status: 400 };
        const fileName = 'Imported CSV';
        const importId = importText(operation.importId || `import_${Date.now().toString(36)}`, 120);
        const declaredTotal = Math.max(source.length, Math.floor(Number(operation.total) || 0));
        const chunkIndex = Math.max(0, Math.floor(Number(operation.chunkIndex) || 0));
        const previewExcluded = { invalid: 0, repeated: 0, ambiguous: 0 };
        if (chunkIndex === 0 && operation.previewExcluded != null) {
          if (!operation.previewExcluded || typeof operation.previewExcluded !== 'object' || Array.isArray(operation.previewExcluded)) {
            return { error: 'Invalid CSV preview counts', status: 400 };
          }
          for (const key of Object.keys(previewExcluded)) {
            const rawCount = Number(operation.previewExcluded[key] || 0);
            if (!Number.isFinite(rawCount) || rawCount < 0 || !Number.isInteger(rawCount)) return { error: 'Invalid CSV preview counts', status: 400 };
            previewExcluded[key] = rawCount;
          }
          const excludedTotal = previewExcluded.invalid + previewExcluded.repeated + previewExcluded.ambiguous;
          if (excludedTotal > declaredTotal) return { error: 'CSV preview counts exceed the total rows', status: 400 };
        }
        const importedAt = new Date().toISOString();
        const batch = importLeadBatch(next.leads, source, { fileName, importId, importedAt, duplicateMode });
        next.leads = batch.leads;
        const summary = batch.summary;
        const skipped = summary.skippedExisting + summary.invalid + summary.repeated + summary.ambiguous;
        const historySummary = {
          ...summary,
          invalid: summary.invalid + previewExcluded.invalid,
          repeated: summary.repeated + previewExcluded.repeated,
          ambiguous: summary.ambiguous + previewExcluded.ambiguous,
        };
        const historySkipped = historySummary.skippedExisting + historySummary.invalid + historySummary.repeated + historySummary.ambiguous;
        const historyIndex = next.importHistory.findIndex(item => String(item.id) === importId);
        if (historyIndex >= 0) {
          const history = next.importHistory[historyIndex];
          next.importHistory[historyIndex] = {
            ...history,
            fileName,
            duplicateMode,
            importedAt: history.importedAt || importedAt,
            lastImportedAt: importedAt,
            total: Math.max(Number(history.total || 0), declaredTotal),
            added: Number(history.added || 0) + historySummary.added,
            replaced: Number(history.replaced || 0) + historySummary.replaced,
            skippedExisting: Number(history.skippedExisting || 0) + historySummary.skippedExisting,
            invalid: Number(history.invalid || 0) + historySummary.invalid,
            repeated: Number(history.repeated || 0) + historySummary.repeated,
            ambiguous: Number(history.ambiguous || 0) + historySummary.ambiguous,
            skipped: Number(history.skipped || 0) + historySkipped,
          };
        } else {
          next.importHistory = [{
            id: importId,
            fileName,
            duplicateMode,
            importedAt,
            lastImportedAt: importedAt,
            total: declaredTotal,
            ...historySummary,
            skipped: historySkipped,
          }, ...next.importHistory].slice(0, 80);
        }
        const importSummary = { ...summary, skipped, fileName, duplicateMode };
        auditDetail = { importId, fileName, duplicateMode, batch: chunkIndex + 1, ...historySummary, skipped: historySkipped };
        return { state: next, response: { importSummary } };
      } else if (operation.type === 'upsertLead') {
        if (!['admin', 'subadmin'].includes(user.role)) return { error: 'Admin access required to create or edit leads', status: 403 };
        const lead = operation.lead && typeof operation.lead === 'object' ? structuredClone(operation.lead) : null;
        if (!lead?.id || !String(lead.phone || '').trim()) return { error: 'Phone number is required', status: 400 };
        const phoneKey=v=>String(v||'').replace(/\D/g,'').replace(/^91(?=\d{10}$)/,'');
        const normalized=phoneKey(lead.phone);
        if(normalized.length>=7&&current.leads.some(l=>l.id!==lead.id&&phoneKey(l.phone)===normalized))
          return {error:'This number is already saved. Find it in All contacts and update the services.',status:409};
        delete lead.subscriber;
        if(lead.services)applyServices(lead,lead.services);
        else Object.assign(lead,serviceFields(web,lead.service));
        if(operation.owner!==undefined){
          if(user.role!=='admin')return {error:'Only Super Admin can assign leads',status:403};
          const owners=new Set(Array.isArray(operation.owner)?operation.owner:operation.owner===''?[]:[operation.owner]);
          const eligible=new Set(['admin',...next.team.filter(m=>m.active!==false).map(m=>m.id)]);
          if([...owners].some(id=>typeof id!=='string'||!eligible.has(id)))return {error:'Choose active salespeople',status:400};
          next.adminLeadIds=(next.adminLeadIds||[]).filter(id=>id!==lead.id);
          if(owners.has('admin'))next.adminLeadIds.push(lead.id)
          for(const member of next.team){
            const ids=new Set(member.assignedLeadIds||[]);
            ids.delete(lead.id);
            if(owners.has(member.id))ids.add(lead.id);
            member.assignedLeadIds=[...ids];
          }
          auditDetail={leadId:lead.id,assignedMemberId:[...owners][0]||"",assignedMemberIds:[...owners]};
        }
        const pinnedOthers = next.leads.filter(item => item.pinned && item.id !== lead.id).length;
        if (lead.pinned && pinnedOthers >= 10) return { error: 'Maximum 10 pinned clients', status: 400 };
        lead.lastUpdatedAt = new Date().toISOString();
        lead.createdAt = lead.createdAt || lead.lastUpdatedAt;
        const leadIndex = next.leads.findIndex(item => item.id === lead.id);
        if (leadIndex >= 0){
          const existing=next.leads[leadIndex];
          lead.salesTags=existing.salesTags||[];
          for(const key of ['shopRequests','followCount','followHistory','copiedAt','callHistory','lastCallAt','callAttempts','lastCallNote','contactReview']) if(existing[key]!=null)lead[key]=existing[key];
          if(existing.follow!==lead.follow||existing.followTime!==lead.followTime){
            const slot=next.appointments.find(v=>v.leadId===lead.id&&v.status==='Follow-up');
            if(slot){slot.version++;if(!lead.follow)slot.status='Cancelled';else{slot.date=lead.follow;slot.time=lead.followTime||'11:00'}}
          }
          next.leads[leadIndex] = lead;
        }
        else next.leads.unshift(lead);
      } else if (operation.type === 'moveLeadStage') {
        if (!['admin', 'subadmin', 'sales'].includes(user.role)) return { error: 'Sales access required', status: 403 };
        if (!canAccessLead(current, user, operation.leadId)) return { error: 'This lead is not assigned to you', status: 403 };
        const lead = next.leads.find(item => item.id === operation.leadId);
        if (!lead) return { error: 'Lead not found', status: 404 };
        lead.stage = String(operation.stage || 'New Lead');
        lead.lastUpdatedAt = new Date().toISOString();
      } else if (operation.type === 'markLeadCalled') {
        if (!['admin', 'subadmin', 'sales'].includes(user.role)) return { error: 'Sales access required', status: 403 };
        if (!canAccessLead(current, user, operation.leadId)) return { error: 'This lead is not assigned to you', status: 403 };
        const lead = next.leads.find(item => item.id === operation.leadId);
        if (!lead) return { error: 'Lead not found', status: 404 };
        const at = new Date().toISOString();
        const day = at.slice(0, 10);
        if (lead.dailyDialDate !== day || lead.dailyDialState !== 'called') {
          lead.callStatus = 'called_quick';
          lead.callAttempts = Number(lead.callAttempts || 0) + 1;
          lead.dailyDialDate = day;
          lead.dailyDialState = 'called';
          lead.lastCallAt = at;
          lead.callHistory = [{ id: operation.eventId || `call_${Date.now()}`, status: 'called_quick', at, note: 'Quick marked as called', source: 'quick_mark' }, ...(lead.callHistory || [])].slice(0, 50);
        }
      } else if (operation.type === 'assignLeadToSales') {
        if (user.role !== 'admin') return { error: 'Only Admin can assign sales leads', status: 403 };
        const leadId = String(operation.leadId || '');
        const memberId = String(operation.memberId || '');
        const lead = next.leads.find(item => String(item.id) === leadId);
        if (!lead) return { error: 'Lead not found', status: 404 };
        const assignee = memberId==='admin'?{id:'admin'}:memberId ? next.team.find(member => String(member.id) === memberId && member.active !== false) : null;
        if (memberId && !assignee) return { error: 'Choose a valid Sales login', status: 400 };
        const batch=Array.from(operation.type==='assignLeadToSales'?[operation.leadId]:new Set(operation.leadIds))
        next.adminLeadIds=[...(next.adminLeadIds||[]).filter(id=>!batch.includes(id)),...(memberId==='admin'?batch:[])]
        next.team = next.team.map(member => {
          const assigned = new Set((member.assignedLeadIds || []).map(String));
          assigned.delete(leadId);
          if (assignee && String(member.id) === memberId) assigned.add(leadId);
          return { ...member, assignedLeadIds: [...assigned] };
        });
        auditDetail = { leadId, leadName: lead.name || lead.company || lead.phone || 'Lead', assignedMemberId: memberId, assignedMemberName: assignee?.name || 'Unassigned' };
      } else if (operation.type === 'assignLeadsToSales') {
        if (user.role !== 'admin') return { error: 'Only Admin can assign sales leads', status: 403 };
        const leadIds = [...new Set((Array.isArray(operation.leadIds) ? operation.leadIds : []).map(String).filter(Boolean))].slice(0, 2000);
        const memberId = String(operation.memberId || '');
        if (!leadIds.length) return { error: 'Select at least one lead', status: 400 };
        const validLeadIds = new Set(next.leads.filter(lead => leadIds.includes(String(lead.id))).map(lead => String(lead.id)));
        if (!validLeadIds.size) return { error: 'Selected leads were not found', status: 404 };
        const assignee = memberId==='admin'?{id:'admin'}:memberId ? next.team.find(member => String(member.id) === memberId && member.active !== false) : null;
        if (memberId && !assignee) return { error: 'Choose a valid Sales login', status: 400 };
        const batch=Array.from(operation.type==='assignLeadToSales'?[operation.leadId]:new Set(operation.leadIds))
        next.adminLeadIds=[...(next.adminLeadIds||[]).filter(id=>!batch.includes(id)),...(memberId==='admin'?batch:[])]
        next.team = next.team.map(member => {
          const assigned = new Set((member.assignedLeadIds || []).map(String));
          validLeadIds.forEach(leadId => assigned.delete(leadId));
          if (assignee && String(member.id) === memberId) validLeadIds.forEach(leadId => assigned.add(leadId));
          return { ...member, assignedLeadIds: [...assigned] };
        });
        auditDetail = { leadCount: validLeadIds.size, assignedMemberId: memberId, assignedMemberName: assignee?.name || 'Unassigned' };
      } else if(action==='updateServices'){
        if(!['admin','subadmin','sales'].includes(user.role)||!canAccessLead(current,user,operation.leadId))return {error:'Access denied.',status:403};
        const lead=next.leads.find(l=>l.id===operation.leadId);
        if(!lead||!operation.services)return {error:'Client unavailable.',status:404};
        if(operation.pin){
          lead.pinned=operation.pin.active===true;
          lead.pinLabel=['Warm','VIP','In discussion'].includes(operation.pin.label)?operation.pin.label:'Warm';
        }
        applyServices(lead,operation.services);
        lead.lastUpdatedAt=new Date().toISOString();
      } else if (operation.type === 'logCallOutcome') {
        if (!['admin', 'subadmin', 'sales'].includes(user.role)) return { error: 'Sales access required', status: 403 };
        if (!canAccessLead(current, user, operation.leadId)) return { error: 'This lead is not assigned to you', status: 403 };
        const lead = next.leads.find(item => item.id === operation.leadId);
        if (!lead) return { error: 'Lead not found', status: 404 };
        const at = new Date().toISOString();
        const follow = String(operation.follow || '');
        if(operation.eventId&&lead.callHistory?.some(event=>event.id===operation.eventId))return {state:next};
        if(operation.services)applyServices(lead,operation.services);
        const topic=products.includes(operation.topic)?operation.topic:'';
        if(topic&&['converted','not_interested'].includes(operation.status)){
          applyServices(lead,{...serviceMap(lead),[topic]:operation.status==='converted'?'bought':'declined'});
          if(selected(lead,'interested').length||selected(lead,'bought').length&&operation.status==='not_interested')operation.status='connected';
        }
        const activeSlot=next.appointments.find(v=>v.leadId===lead.id&&['Follow-up','Confirmed'].includes(v.status));
        if(operation.slotId!==undefined&&((activeSlot?.id||'')!==operation.slotId||activeSlot?.version!==operation.slotVersion))
          return {error:'This appointment changed. Reopen the call to refresh.',status:409};
        const confirm=operation.status==='confirmed';
        const retry=operation.status==='follow_up';
        if(confirm||retry){
          const owner=next.team.find(m=>m.active!==false&&m.assignedLeadIds?.includes(lead.id));
          const meeting=operation.meeting||{};
          const input={...activeSlot,
            title:activeSlot?.title||'Web',client:activeSlot?.client||lead.name||lead.company||'Client',
            leadId:lead.id,host:activeSlot?.host||owner?.id||user.memberId||'admin',
            date:confirm?meeting.date:follow,time:confirm?meeting.time:operation.followTime,
            duration:confirm?(activeSlot?.status==='Confirmed'?activeSlot.duration:30):15,
            status:confirm?'Confirmed':'Follow-up',link:confirm?meeting.link||'':'',
            place:confirm?(activeSlot?.place==='Phone'?'':activeSlot?.place||''):'Phone'};
          const failure=book(next,user,input,stateForRole(current,user));
          if(failure)return failure;
          const booked=activeSlot||next.appointments.at(-1);
          booked.fromLead=!confirm&&!activeSlot;
          if(activeSlot){
            const old=current.appointments.find(v=>v.id===activeSlot.id);
            booked.outcomes=[{at,by:user.name,result:confirm?'Confirmed':'Follow-up',date:old.date,time:old.time},...(old.outcomes||[])];
          }
        }
        if(lead.follow)recordAttempt(lead,operation.status,user.name,at);
        const existingSlot=next.appointments.find(v=>v.leadId===lead.id&&v.status==='Follow-up');
        if(existingSlot&&!retry&&!confirm){
          existingSlot.outcomes=[{at,by:user.name,result:operation.status,date:existingSlot.date,time:existingSlot.time},...(existingSlot.outcomes||[])];
          existingSlot.version++;
          existingSlot.followCount=lead.followCount;
          if(follow){
            existingSlot.date=follow;
            existingSlot.time=operation.followTime||'11:00';
          }else existingSlot.status=['not_interested','wrong_number'].includes(operation.status)?'Cancelled':['connected','converted'].includes(operation.status)?'Confirmed':'Follow-up';
        }
        if(follow&&next.appointments.some(v=>v.leadId===lead.id&&v.status==='Confirmed'))return {error:'Open the confirmed meeting and choose Follow-up to reschedule it.',status:409};
        if(['not_interested','wrong_number'].includes(operation.status)){
          lead.archivedAt=at;
          if(activeSlot?.status==='Confirmed'){activeSlot.status='Cancelled';activeSlot.version++}
        }
        lead.callStatus = operation.status;
        lead.lastCallPicked = operation.picked;
        lead.lastCallAt = at;
        lead.lastCallNote = String(operation.note || '').slice(0, 300);
        lead.callAttempts = Number(lead.callAttempts || 0) + 1;
        lead.follow = follow;
        lead.followTime = String(operation.followTime || '');
        lead.stage = stageFromCall(operation.status, follow);
        if(confirm&&activeSlot)activeSlot.followCount=lead.followCount||0;
        lead.dailyDialDate = at.slice(0, 10);
        lead.dailyDialState = 'called';
        lead.callHistory = [{ topic, outcome:body.operation?.status,id: operation.eventId || `call_${Date.now()}`, picked: operation.picked, status: operation.status, at, note: lead.lastCallNote, follow, followTime: lead.followTime }, ...(lead.callHistory || []).filter(item => item.source !== 'quick_mark')].slice(0, 50);
      } else if (operation.type === 'deleteImportedLeads') {
        if (!['admin', 'subadmin'].includes(user.role)) return { error: 'Admin access required', status: 403 };
        const requestedIds = Array.isArray(operation.leadIds) ? operation.leadIds.map(String).slice(0, 5000) : [];
        if (!requestedIds.length) return { error: 'Select at least one imported lead', status: 400 };
        const requested = new Set(requestedIds);
        const deletedLeads = next.leads.filter(lead => requested.has(String(lead.id)) && isImportedLead(lead));
        if (!deletedLeads.length) return { error: 'No imported leads matched the selection', status: 400 };
        next.leads = next.leads.filter(lead => !(requested.has(String(lead.id)) && isImportedLead(lead)));
        const batchId = String(operation.batchId || `lead_trash_${Date.now()}`).slice(0, 120);
        next.leadTrash = [{ batchId, deletedAt: new Date().toISOString(), deletedBy: user.name, leads: deletedLeads }, ...(next.leadTrash || []).filter(batch => String(batch.batchId) !== batchId)].slice(0, 20);
      } else if (operation.type === 'undoDeleteImportedLeads') {
        if (!['admin', 'subadmin'].includes(user.role)) return { error: 'Admin access required', status: 403 };
        const trash = Array.isArray(next.leadTrash) ? next.leadTrash : [];
        const batchId = String(operation.batchId || '');
        const batchIndex = batchId ? trash.findIndex(batch => String(batch.batchId) === batchId) : 0;
        if (batchIndex < 0 || !trash[batchIndex]) return { error: 'No deleted lead batch is available to undo', status: 400 };
        const existingIds = new Set(next.leads.map(lead => String(lead.id)));
        const restored = (trash[batchIndex].leads || []).filter(lead => !existingIds.has(String(lead.id)));
        if (!restored.length) return { error: 'These leads are already present', status: 400 };
        next.leads = [...restored, ...next.leads];
        next.leadTrash = trash.filter((_, index) => index !== batchIndex);
      } else if (operation.type === 'upsertBillingDocument') {
        if (!['admin', 'subadmin','sales'].includes(user.role)) return { error: 'Billing access required', status: 403 };
        const document = operation.document && typeof operation.document === 'object' ? structuredClone(operation.document) : null;
        if (!document?.id || !['sales_invoice', 'quotation', 'estimate', 'proforma', 'invoice'].includes(document.kind)) return { error: 'Invalid billing document', status: 400 };
        if (!String(document.clientName || '').trim()) return { error: 'Enter billed-to name', status: 400 };
        if (!Array.isArray(document.items) || !document.items.length) return { error: 'Add at least one item', status: 400 };
        const prior=next.documents.find(d=>d.id===document.id);
        if(user.role==='sales'&&((prior&&prior.creatorId!==user.memberId)||(document.leadId&&!canAccessLead(current,user,document.leadId))))return {error:'Only your bills and assigned leads are available.',status:403};
        document.creatorId=prior?.creatorId||user.memberId||'admin';
        const issue=validateBill(next,document,user,web,operation.payment);
        if(issue)return {error:issue,status:409};
        auditDetail={documentId:document.id,number:document.number,salesId:document.salesId||''};
        document.updatedAt = new Date().toISOString();
        document.createdAt = document.createdAt || document.updatedAt;
        const documentIndex = next.documents.findIndex(item => item.id === document.id);
        if (documentIndex >= 0) next.documents[documentIndex] = document;
        else next.documents.unshift(document);
        const lead = next.leads.find(item => item.id === document.leadId);
        if (lead) {
          const total = Number(billingGrand(document) || 0);
          invoiceHandoff(next,document,total);
          if (['quotation', 'estimate', 'proforma'].includes(document.kind)) {
            lead.quote = total;
            lead.quotationId=String(document.number||document.id||'');
            if (['New Lead', 'Contacted'].includes(String(lead.stage || 'New Lead'))) lead.stage = 'Proposal Sent';
          } else {
            lead.deal = Math.max(Number(lead.deal || 0), total);
            lead.paid = Math.max(Number(lead.paid || 0), Number(document.paid || 0));
            if (document.dueDate) lead.collectionDate = document.dueDate;
            if (!lead.collectionNote) lead.collectionNote = `Invoice #${document.number}`;
          }
          lead.lastUpdatedAt = document.updatedAt;
        }
      } else if (operation.type === 'updateTaskChecklistItem') {
        const task = next.tasks.find(item => item.id === operation.taskId);
        if (!task) return { error: 'Task not found', status: 404 };
        if (!canUseTask(task,user)) return { error: 'This task is not assigned to you', status: 403 };
        const item = (task.checklist || []).find(entry => entry.id === operation.itemId);
        if (!item) return { error: 'Checklist item not found', status: 404 };
        item.done = operation.done === true;
        item.completedAt = item.done ? new Date().toISOString() : '';
        item.completedBy = item.done ? user.name : '';
      } else if (operation.type === 'updateTaskProgress') {
        const task = next.tasks.find(item => item.id === operation.taskId);
        if (!task || !canUseTask(task,user)) return { error: 'This task is not assigned to you', status: 403 };
        task.updates ||= [];
        if(!task.updates.length && task.workUpdate) task.updates.push({text:task.workUpdate,status:task.status,link:task.workLink});
        task.status = ['Pending', 'In Progress', 'Completed'].includes(operation.status) ? operation.status : task.status;
        task.workUpdate = String(operation.workUpdate || '').slice(0, 2500);
        task.workLink = String(operation.workLink || '').slice(0, 500);
        task.updates.unshift({text:task.workUpdate,status:task.status,link:task.workLink,by:user.name,at:new Date().toISOString()});
        task.completedAt = task.status === 'Completed' ? (task.completedAt || new Date().toISOString()) : '';
      } else {
        return { error: 'Unsupported operation', status: 400 };
      }

      if(web&&!taskOp)reconcile(next);
      recordCollections(current,next);
      return { state: next };
    },web&&!taskOp);

    if (result.error) return json({ error: result.error }, result.status || 400);

    await logActivity(action, user.name, { web,role: user.role, memberId: user.memberId || '', ...auditDetail });
    const lightweight = !web && ['upsertLead', 'upsertBillingDocument', 'assignLeadToSales', 'assignLeadsToSales'].includes(action);
    const scoped=await visibleData(taskOp&&web?(await readState(true)).payload:result.state,user,web);
    return json({ ok: true, refs:await linksFor(user,scoped.leads),settings:result.state.crmSettings||{rev:0}, ...(lightweight ? {} : { data: {...scoped,web} }), ...(result.importSummary ? { importSummary: result.importSummary } : {}), revision: result.revision, counts: countsOf(scoped), storage: 'mongodb' });
  } catch (error) {
    return json({ error: friendlyError(error) }, 500);
  }
}
