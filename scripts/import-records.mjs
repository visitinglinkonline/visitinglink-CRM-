// One-time import of a trusted Sales > Export CRM data snapshot into an empty database.
import {readFileSync} from 'node:fs'
import {randomUUID} from 'node:crypto'
import {MongoClient} from 'mongodb'
import {APP_ID,blankState} from '../lib/server/db.js'
const file=process.argv[2]
if(!file)throw Error('Supply a private JSON file from Sales > Export CRM data.')
const {records,projects=[],packages=[],categories=[],messages=[],unavailable=[]}=JSON.parse(readFileSync(file,'utf8'))
if(!Array.isArray(records?.leads)||!Array.isArray(records.team)||!Array.isArray(records.tasks))throw Error('Invalid CRM export')
const payload=blankState()
for(const k of [...Object.keys(payload),'teamPosts','helpBookings'])if(records[k]!=null)payload[k]=records[k]
payload.team=payload.team.map(({pinHash,pin,password,sample,...member})=>({...member,active:member.active!==false,assignedLeadIds:member.assignedLeadIds||[]}))
payload.crmSettings={rev:1,packages,categories:categories.filter(c=>!['Website','Company Profile','CRM','Custom Software'].includes(c))}
const entries=projects.map(p=>{
 if(!records.leads.some(l=>l.id===p.id)||!Array.isArray(p.steps))throw Error('Unlinked project in export')
 const ref={_id:'lead/'+p.id,key:randomUUID(),token:randomUUID()}
 const data={...p,token:ref.token,history:p.history||[]}
 return {ref,row:{_id:'work/'+ref.token,etag:randomUUID(),body:JSON.stringify({p:data,version:1,key:ref.key})}}
})
const chat=messages.flatMap(t=>t.messages.map(({text,by,at})=>({text,by,at,room:t.id})))
console.log({staff:payload.team.length,leads:payload.leads.length,projects:entries.length,messages:chat.length,unavailable:unavailable.length})
if(process.argv[3]!=='--apply'){console.log('Dry run. Use --apply with a fresh database only.');process.exit(0)}
if(!process.env.MONGODB_DB||!process.env.MONGODB_URI)throw Error('MongoDB configuration required')
const client=await MongoClient.connect(process.env.MONGODB_URI)
try{
 const db=client.db(process.env.MONGODB_DB)
 for(const name of ['business_state','portal_refs','portal_store','task_messages','gateway_links','billing_drafts','auth_settings'])if(await db.collection(name).findOne({}))throw Error('Import requires an empty target. Existing data not changed.')
 if(entries.length){
  await db.collection('portal_refs').insertMany(entries.map(x=>x.ref))
  await db.collection('portal_store').insertMany(entries.map(x=>x.row))
 }
 if(chat.length)await db.collection('task_messages').insertMany(chat)
 await db.collection('business_state').insertOne({appId:APP_ID,revision:1,updatedAt:new Date().toISOString(),updatedBy:'Migration',payload})
 console.log('Import complete. Set new team PINs and issue fresh customer links.')
}finally{await client.close()}
