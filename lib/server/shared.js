import {milestone} from './milestone.js';
import {projectHandoff,invoiceHandoff} from '../handoff.js';
import {category,indiaDate} from '../categories.js';
import {database,mutateState,readState} from './db.js';
import {stateForRole,memberRole} from './state.js';

export const manager=u=>['admin','subadmin','teamlead'].includes(u.role);
export const designers=state=>state.team.filter(m=>m.active!==false&&(memberRole(m)==='team'||/design/i.test(m.role||''))).map(({id,name})=>({id,name}));
export const viewer=u=>u.memberId||'admin';
export const canReview=(u,b)=>['admin','subadmin'].includes(u.role)||b.host===viewer(u);

// A concurrent edit may change either collection. Retry against the latest document,
// and only acknowledge the exact version that was transferred.
export async function flushHandoffs(id){
  const {db}=await database()
  const store=db.collection('portal_store')
  const rows=await store.find(id?{_id:id,taskPending:true}:{taskPending:true},{projection:{_id:1}}).limit(50).toArray()
  if(!rows.length)return
  const result=await mutateState('Payment verification',async state=>{
    const synced=[]
    for(const row of rows){
      const fresh=await store.findOne({_id:row._id,taskPending:true})
      if(!fresh)continue
      const p=JSON.parse(fresh.body).p
      if(!projectHandoff(p)||!state.leads.some(l=>l.id===p.id))continue
      milestone(state,p)
      synced.push({_id:row._id,etag:fresh.etag})
    }
    return {state,response:{synced}}
  })
  if(result.error)throw Error(result.error)
  for(const match of result.synced)await store.updateOne(match,{$unset:{taskPending:''}})
}
export async function sharedState(){
  await flushHandoffs()
  const {payload:main}=await readState()
  if(main.deliveryIndexVersion===1)return main
  // One-time repair of already paid linked projects and invoices from earlier releases.
  const {db}=await database()
  const saved=await mutateState('Index existing paid work',async state=>{
    if(state.deliveryIndexVersion===1)return {state}
    const ids=new Set(state.leads.map(l=>l.id))
    const refs=await db.collection('portal_refs').find({_id:{$in:[...ids].map(id=>'lead/'+id)}}).toArray()
    const records=db.collection('portal_store').find({_id:{$in:refs.map(r=>'work/'+r.token)}})
    for await(const row of records){
      const p=JSON.parse(row.body).p
      if(ids.has(p?.id)&&projectHandoff(p))milestone(state,p)
    }
    for(const doc of state.documents){
      if(!(doc.paid>0))continue
      const base=Math.max(0,(doc.items||[]).reduce((s,i)=>s+Number(i.amount??(i.qty*i.rate)),0)-Number(doc.discount||0))
      const total=base*(doc.gstMode==='inclusive'?1:1+Number(doc.gstRate||0)/100)+(doc.additionalCharges||[]).reduce((s,i)=>s+Number(i.amount||0),0)
      invoiceHandoff(state,doc,total)
    }
    state.deliveryIndexVersion=1
    return {state}
  })
  if(saved.error)throw Error(saved.error)
  return saved.state
}
export async function visibleData(raw,user,web){
  const main=await sharedState();
  const full=main;
  const scoped=stateForRole({...full,tasks:main.tasks},user);
  scoped.tasks=scoped.tasks.map(t=>({...t,category:category(t)}));
  scoped.taskTeam=main.team.filter(m=>m.active!==false).map(({id,name,avatar,role,accessRole})=>({id,name,avatar,role,accessRole}));
  if(['teamlead','team'].includes(user.role))scoped.assignedSales=main.team.find(m=>m.id===user.memberId)?.assignedLeadIds?.flatMap(id=>{
    const l=main.leads.find(v=>v.id===id)
    if(!l)return []
    const owners=main.team.filter(m=>m.assignedLeadIds?.includes(id)).map(m=>m.id)
    return [{id,name:l.name,company:l.company,service:l.service,ids:[...((main.adminLeadIds||[]).includes(id)?['admin']:[]),...owners]}]
  })||[]
  scoped.designers=designers(main).filter(m=>user.role!=='team'||m.id===user.memberId);
  scoped.corrections=(main.helpBookings||[]).filter(b=>canReview(user,b)).map(({seen,...b})=>({...b,unread:!(seen||[]).includes(viewer(user))}));
  for(const key of ['helpInvites','helpBookings','removedTaskIds'])delete scoped[key];
  for(const key of ['projects','closeTokens','shopLinks','reviews','catalog'])delete scoped[key];
  scoped.tasks=scoped.tasks.map(({feedbackToken,...task})=>task);
  scoped.pendingProofs=user.role==='admin'?(main.projects||[]).filter(p=>p.receipts?.some(r=>r.status==='Pending')).length:0;
  scoped.reviewsSummary=manager(user)?(main.reviews||[]).filter(r=>r.scores).map(({member,scores,at})=>({member,scores,at})):[];
  return {...scoped,web};
}
