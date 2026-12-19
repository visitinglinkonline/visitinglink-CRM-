import {ownerProfile} from '../lib/handoff.js'
import {database,readState} from '../lib/server/db.js'
import {canAccessLead,memberRole} from '../lib/server/state.js'
import {randomUUID} from 'node:crypto'
export async function registry(){
 const {db}=await database()
 return db.collection('portal_refs')
}
export async function linksFor(user,leads){
 if(!['admin','subadmin','sales'].includes(user.role))return {}
 const ids=leads.map(l=>'lead/'+l.id)
 const rows=await (await registry()).find({_id:{$in:ids}}).toArray()
 const {db}=await database()
 const live=await db.collection('portal_store').find({_id:{$in:rows.map(r=>'work/'+r.token)}},{projection:{_id:1}}).toArray()
 const saved=new Set(live.map(r=>r._id.slice(5)))
 return Object.fromEntries(rows.filter(r=>saved.has(r.token)).map(r=>[r._id.slice(5),{token:r.token,key:r.key}]))
}
const eligible=m=>m.active!==false&&['sales','teamlead','subadmin'].includes(memberRole(m))
export function resolveContact(p,state){
 const team=[ownerProfile(state),...state.team.filter(m=>m.active!==false)]
 const owners=team.filter(m=>m.assignedLeadIds?.includes(p.id)).sort((a,b)=>Number(memberRole(b)==='sales')-Number(memberRole(a)==='sales'))
 const ids=owners.map(m=>m.id).sort()
 const old=p.members?.find(m=>m.sales)?.id
 const same=JSON.stringify(ids)===JSON.stringify(p.contactOwners)
 let rep=team.find(m=>m.id===old)
 if(!same&&(!owners.includes(rep))&&(ids.length||p.contactOwners))rep=owners[0]
 if(!rep&&!(same&&!old))rep=owners[0]
 if(rep?.id!==old)delete p.salesRating
 const members=(p.members||[]).filter(m=>!m.sales&&m.id!==rep?.id).flatMap(m=>{
  const live=team.find(person=>person.id===m.id&&person.active!==false)
  return live?[{id:live.id,name:live.name,role:live.role,avatar:live.avatar||"",sales:false}]:[]
 })
 if(rep){
 const avatar=rep.avatar==='/sales.webp'?'':rep.avatar||''
 members.unshift({id:rep.id,name:rep.name,role:rep.role||'Sales Executive',sales:true,avatar})
 }
 p.members=members
 p.contactOwners=ids
}
export async function contextFor(request,session,id){
 if(!session||!['admin','subadmin','sales'].includes(session.role))return null
 const {payload}=await readState()
 if(!payload.leads.some(l=>l.id===id)||!canAccessLead(payload,session,id))return null
 return payload
}
export async function register(id){
 const refs=await registry()
 return refs.findOneAndUpdate({_id:'lead/'+id},{$setOnInsert:{token:randomUUID(),key:randomUUID()}},{upsert:true,returnDocument:'after'})
}
export async function draftsFor(user){
 if(!['admin','subadmin','sales'].includes(user.role))return {}
 const {db}=await database()
 return Object.fromEntries((await db.collection('billing_drafts').find({owner:user.memberId||'admin'}).toArray()).map(d=>[d.key,d.value]))
}
