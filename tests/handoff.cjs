// For an isolated local Next server backed by an empty test database.
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const origin='http://127.0.0.1:3088'
const {ADMIN_USERNAME,ADMIN_PASSWORD,ALLOW_DISPOSABLE_TEST}=process.env
async function test(){
 assert(process.env.MONGODB_DB==='proof' && process.env.MONGODB_URI?.startsWith('mongodb://127.0.0.1:') && ALLOW_DISPOSABLE_TEST==='yes' && ADMIN_USERNAME && ADMIN_PASSWORD,'Run with disposable local test data only.')
 const client=()=>{
  let cookie=''
  return async(path,body,expect=200)=>{
   const res=await fetch(origin+path,{method:body?'POST':'GET',headers:{origin,cookie,'content-type':'application/json'},body:body?JSON.stringify(body):undefined})
   if(res.headers.has('set-cookie'))cookie=res.headers.get('set-cookie').split(';')[0]
   const value=await res.json()
   assert.equal(res.status,expect,path+' '+(body?.operation?.type||body?.action||body?.role||'')+' '+res.status+' '+(value.error||''))
   return value
  }
 }
 const admin=client(),worker=client(),customer=client()
 const edit=operation=>admin('/api/state',{operation})
 const read=async(client=admin)=>(await client('/api/state')).data
 const login={role:'admin',username:ADMIN_USERNAME,password:ADMIN_PASSWORD}
 await admin('/api/auth',login)
 assert.equal((await read()).leads.length,0)
 const pin=crypto.randomInt(100000,999999).toString()
 for(const [id,name,role,accessRole] of [['sales1','Jay Kumar','Sales Executive','sales'],['worker','Anu Jain','Developer','team']])
  await edit({type:'saveMember',member:{id,name,username:id,role,accessRole,pinHash:crypto.createHash('sha256').update(pin).digest('hex')}})
 await edit({type:'renameOwner',name:'Jitesh Verma'})
 const lead={id:'client',name:'Arnav Sharma',company:'Studio North',service:'Website',city:'Varanasi',phone:'0000000000',stage:'New'}
 await edit({type:'upsertLead',lead,owner:['sales1']})
 const {ref,exists,team}=await admin('/api/project?lead=client')
 assert(!exists)
 assert(team.some(m=>m.id==='admin'&&m.name==='Jitesh Verma'))
 assert(!(await admin('/api/state')).refs.client)
 const {key,token}=ref
 const project={...lead,token,packages:[{name:'Startup Website',tier:'startup',price:15600,detail:'Demo scope'}],members:[{id:'worker',sales:false}],discount:0,selected:null,total:0,split:50,steps:[{},{},{}],history:[],meetings:{},corrections:[]}
 let result=await admin('/api/project',{token,key,action:'save',version:0,record:project})
 async function change(client,action,record){
  result=await client('/api/project',{token,key:client===admin?key:undefined,action,version:result.version,record})
 }
 await change(customer,'choose-0',{split:50})
 await change(customer,'paid-notice-0',{})
 assert.equal((await read()).tasks.length,0)
 console.log('PASS saved link and pending payment')
 await change(admin,'review-payment',{id:'client',i:0})
 let data=await read()
 assert.equal(data.tasks.length,1)
 const task=data.tasks[0]
 assert.equal(task.payment.paid,7800)
 assert.equal(task.payment.balance,7800)
 assert.equal(task.payment.packageName,'Startup Website')
 assert.equal(task.assignee,'worker')
 assert.equal(data.documents[0].paid,7800)
 console.log('PASS first verified payment creates linked task and invoice')
 await worker('/api/auth',{role:'team',username:'worker',pin})
 assert.equal((await read(worker)).tasks[0].payment.paid,7800)
 await worker('/api/state',{operation:{type:'assignGroup',kind:'Tasks',id:task.id,ids:['admin','sales1']}})
 await edit({type:'milestone',id:lead.id})
 await change(admin,'review-package',{id:'client'})
 await change(admin,'save',{...result.record,approved:true})
 await change(admin,'review-payment',{id:'client',i:1})
 const second=client()
 await second('/api/auth',login)
 data=await read(second)
 assert.equal(data.tasks.length,1)
 assert.deepEqual(data.tasks[0].assignees,['admin','sales1'])
 assert.equal(data.tasks[0].payment.paid,14040)
 assert.equal(data.tasks[0].payment.balance,1560)
 assert.equal(data.leads[0].lastBusiness.balance,1560)
 assert.equal(data.documents.length,1)
 console.log('PASS worker reassigned to admin + sales, second payment updated existing job, independent sign-in')
 const deleteKey=crypto.randomBytes(20).toString('hex')
 await edit({type:'setDeleteKey',current:ADMIN_PASSWORD,secret:deleteKey})
 await edit({type:'deleteTask',taskId:task.id,deleteKey})
 await change(admin,'save',{...result.record,finalApproved:true})
 await change(admin,'review-payment',{id:'client',i:2})
 data=await read(second)
 assert.equal(data.tasks.length,0)
 assert.equal(data.leads[0].lastBusiness.balance,0)
 assert.equal(data.documents[0].paid,15600)
 console.log('PASS client retained, final balance updated, removed task stays deleted')
 const q={id:'source1',kind:'quotation',clientName:'Sample client',number:'Q0201',items:[{name:'Website',qty:1,rate:1230}],date:'2026-12-18',status:'sent'}
 const saveBill=(document,payment)=>({type:'upsertBillingDocument',document,payment})
 await edit(saveBill(q))
 const invoice={...q,id:'dest1',number:'INV0201',kind:'invoice',convertedFrom:q.id}
 await edit(saveBill(invoice))
 await admin('/api/state',{operation:saveBill({...invoice,id:'dest2',number:'INV0202'})},409)
 const bill=async()=>(await read(second)).documents.find(d=>d.id===invoice.id)
 const current=await bill()
 const amount={add:23000,expectedPaid:0,expectedTotal:123000,version:current.updatedAt}
 await admin('/api/state',{operation:saveBill(current,{...amount,add:123001})},409)
 const op=saveBill(current,amount)
 await edit(op)
 await admin('/api/state',{operation:op},409)
 assert.equal((await bill()).paid,230)
 assert.equal((await bill()).status,'partial')
 const partial=await bill()
 await edit(saveBill(partial,{...amount,expectedPaid:23000,add:100000,version:partial.updatedAt}))
 assert.equal((await bill()).status,'paid')
 assert.equal((await bill()).paid,1230)
 assert.equal((await read()).documents.filter(d=>d.convertedFrom===q.id).length,1)
 console.log('PASS one invoice per conversion, rejected overpayment and stale payment, balance persisted in second session')
}
test().catch(e=>{console.error(e);process.exitCode=1})
