import {memberRole,canAccessLead} from '../lib/server/state.js'
import {activeIds,canUseTask} from '../lib/server/participants.js'
import {milestone} from '../lib/server/milestone.js'
import {database} from '../lib/server/db.js'
const bad=(error,status=400)=>({error,status})
export async function extra(state,user,op){
 const {id,kind,type}=op
 const admin=['admin','subadmin'].includes(user.role)
 if(type==='renameOwner'){
   if(user.role!=='admin'||user.memberId)return bad('Owner access required',403)
   const name=typeof op.name==='string'?op.name.trim():''
   if(!name||name.length>70)return bad('Enter a display name of up to 70 characters.')
   state.profile={...state.profile,name}
   return {state}
 }
 if(type==='milestone'){
  if(typeof id!=='string'||!(admin||user.role==='sales'&&canAccessLead(state,user,id)))return bad('Sales access required',403)
  const {db}=await database()
  const ref=await db.collection('portal_refs').findOne({_id:'lead/'+id})
  const project=ref&&await db.collection('portal_store').findOne({_id:'work/'+ref.token})
  if(!project)return bad('Project missing',404)
  const plan=JSON.parse(project.body).p
  if(plan.id!==id||plan.selected===null)return bad('No confirmed package')
  milestone(state,plan)
  return {state}
 }
 if(type==='assignGroup'){
  const manager=admin||user.role==='teamlead'
  const actor=user.memberId||'admin'
  const visible=kind==='Tasks'?state.tasks.some(t=>t.id===id&&canUseTask(t,user)):
   kind==='Sales'?state.team.some(m=>m.id===actor&&m.assignedLeadIds?.includes(id)):
   state.appointments.some(a=>a.id===id&&(a.host===actor||a.createdBy===actor||a.attendees?.includes(actor)))
  if(!manager&&!visible)return bad('Assignment unavailable',403)
  const ids=activeIds(state,op.ids)
  if(!ids||!['Sales','Appointments','Tasks'].includes(kind))return bad('Check team members')

  if(kind==='Sales'){
   if(!state.leads.some(l=>l.id===id))return bad('Check lead and assignees')
   state.adminLeadIds=(state.adminLeadIds||[]).filter(x=>x!==id)
   if(ids.includes('admin'))state.adminLeadIds.push(id)
   for(const m of state.team){
    m.assignedLeadIds=m.assignedLeadIds.filter(x=>x!==id)
    if(ids.includes(m.id))m.assignedLeadIds.push(id)
   }
  }else if(kind==='Tasks'){
   const task=state.tasks.find(t=>t.id===id)
   if(!task||!ids.length)return bad('Choose at least one assignee')
   Object.assign(task,{assignees:ids,assignee:ids[0]})
  }else{
   const slot=state.appointments.find(a=>a.id===id)
   if(!slot)return bad('Unknown appointment')
   if(!ids.length)return bad('Choose a host.')
   Object.assign(slot,{host:ids[0],attendees:ids.slice(1),fromLead:false,version:(slot.version||0)+1})
  }
  return {state}
 }
 if(type==='settings'){
  if(!admin)return bad('Admin access required',403)
  const settings=state.crmSettings||{rev:0}
  if(op.rev!==settings.rev)return bad('Settings changed. Reload the page.',409)
  if(op.categories){
   if(!Array.isArray(op.categories)||op.categories.some(v=>typeof v!=='string'||!v.trim()||v.length>48||v in Object.prototype||/[.$]/.test(v)))return bad('Invalid category')
   settings.categories=op.categories
  }
  if(op.packages){
   if(!Array.isArray(op.packages)||op.packages.some(p=>typeof p.name!=='string'||!Number.isFinite(p.price)||p.price<0))return bad('Invalid package')
   settings.packages=op.packages
  }
  const {old,target}=op
  if(old){
   if(typeof target!=='string'||target in Object.prototype||/[.$]/.test(target))return bad('Invalid destination')
   for(const item of [...state.leads,...state.documents,...state.tasks,...state.appointments]){
    if(item.services?.[old]){if(target)item.services[target]=item.services[old];delete item.services[old]}
    for(const k of ['category','type','service','topic'])if(item[k]===old)item[k]=target
    for(const call of item.callHistory||[])if(call.topic===old)call.topic=target
   }
  }
  state.crmSettings={...settings,rev:settings.rev+1}
  return {state}
 }
}
