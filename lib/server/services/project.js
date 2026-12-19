import {ownerProfile,projectHandoff} from '../../handoff.js'
import {flushHandoffs} from '../shared.js'
import {readSession} from '../auth.js'
import {readState,database} from '../db.js'
import {handle} from '../projectFlow.js'
import {contextFor,registry,register,resolveContact} from '../../../backend/linked.js'
import {applyCatalog} from '../../../backend/catalog.js'
import {randomUUID} from 'node:crypto'
const deny=()=>Response.json({error:'Access denied'},{status:403})
export async function GET(req){
 const id=new URL(req.url).searchParams.get('lead')
 const actor=await readSession(req)
 const state=await contextFor(req,actor,id)
 if(!state)return deny()
 const {db}=await database()
 const ref=await register(id)
 const {group}=await (await registry()).findOneAndUpdate({_id:'portfolio'},{$setOnInsert:{group:randomUUID()}},{upsert:true,returnDocument:'after'})
 const exists=!!await db.collection('portal_store').findOne({_id:'work/'+ref.token},{projection:{_id:1}})
 const team=[ownerProfile(state),...state.team].filter(m=>m.active!==false).map(({id:mid,name,role,accessRole,avatar,assignedLeadIds})=>({id:mid,name,role,accessRole,avatar,assignedLeadIds:assignedLeadIds?.includes(id)?[id]:[]}))
 return Response.json({ref,exists,group,team,creator:actor.role==='sales'?actor.memberId:''},{headers:{'cache-control':'no-store'}})
}
export async function POST(request){
 const q=await request.clone().json()
 if(typeof q.action!=='string'||q.token!==undefined&&typeof q.token!=='string')return deny()
 let state
 if(q.key){
  if(typeof q.key!=='string'||!q.token)return deny()
  const ref=await (await registry()).findOne({token:q.token,key:q.key})
  if(!ref||!(state=await contextFor(request,await readSession(request),ref._id.slice(5))))return deny()
  if(q.action==='save'){
   if(q.record?.id!==ref._id.slice(5))return deny()
   q.record.contactOwners=[ownerProfile(state),...state.team].filter(m=>m.active!==false&&m.assignedLeadIds?.includes(q.record.id)).map(m=>m.id).sort()
   request=new Request(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(q)})
  }
 }else if(q.action==='save'||q.action.startsWith('review-'))return deny()
 const {db}=await database()
 const collection=db.collection('portal_store')
 const BUCKET={
  async get(_id){
   const row=await collection.findOne({_id})
   if(!row)return null
   const value=JSON.parse(row.body)
   if(_id.startsWith('work/')){
    state??=(await readState()).payload
    applyCatalog(value.p,state)
    resolveContact(value.p,state)
   }
   return {etag:row.etag,json:()=>value}
  },
  async put(_id,body,{onlyIf}){
   if(_id.startsWith('work/')&&state){
    const value=JSON.parse(body)
    resolveContact(value.p,state)
    body=JSON.stringify(value)
   }
   const row={_id,body,etag:randomUUID()}
   // Store the pending transfer in the same write as the verified payment.
   if(_id.startsWith('work/')){
     const p=JSON.parse(body).p
     if(projectHandoff(p))row.taskPending=true
   }
   if(onlyIf.etagMatches)return (await collection.replaceOne({_id,etag:onlyIf.etagMatches},row)).matchedCount>0
   try{await collection.insertOne(row);return true}catch(e){if(e.code===11000)return false;throw e}
  }
 }
 const result=await handle(request,{BUCKET})
 if(result.ok&&q.key&&q.action!=='read'){
   try{await flushHandoffs('work/'+q.token)}catch{console.warn('Task sync will retry on the next CRM refresh.')}
 }
 return result
}
