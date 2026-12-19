import {dispatch} from '@/lib/server/gateway'
import {readSession} from '@/lib/server/auth'
import {database} from '@/lib/server/db'
export async function POST(request:Request){
 return dispatch(request,async req=>{
  const user=await readSession(req)
  if(!user||!['admin','subadmin','sales'].includes(user.role))return Response.json({error:'Sign in required'},{status:403})
  const {key,value}=await req.json()
  if(typeof key!=='string'||key.length>300)return Response.json({error:'Invalid draft.'},{status:400})
  const {db}=await database()
  const drafts=db.collection('billing_drafts')
  const id={owner:user.memberId||'admin',key}
  if(value===null)await drafts.deleteOne(id)
  else await drafts.updateOne(id,{$set:{value,updated:new Date()}},{upsert:true})
  return Response.json({ok:true})
 },'drafts')
}
