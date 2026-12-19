import {readSession} from '../lib/server/auth.js'
import {readState,database} from '../lib/server/db.js'
import {canUseTask} from '../lib/server/participants.js'
export async function chat(req){
 const user=await readSession(req)
 if(!user)return new Response(null,{status:401})
 const {room,action,text}=await req.json()
 const {payload}=await readState()
 const t=payload.tasks.find(x=>x.id===room)
 if(!t||!canUseTask(t,user))return new Response(null,{status:403})
 const {db}=await database()
 const c=db.collection('task_messages')
 if(action==='message'&&typeof text==='string'&&text.trim())await c.insertOne({room,by:user.name,actor:user.memberId||'admin',at:new Date().toISOString(),text:text.trim().slice(0,1500)})
 const messages=(await c.find({room},{projection:{_id:0,by:1,at:1,text:1}}).sort({_id:-1}).limit(200).toArray()).reverse()
 return Response.json({name:t.name,messages,author:user.name,due:t.due,status:t.status,time:t.time,notes:t.notes,members:payload.team.filter(m=>t.assignees?.includes(m.id)).map(m=>m.name)})
}
