// Shared by the server and the offline sample. All amounts are rounded in paise.
export function taskGroup(type) {
  const s=String(type||'').trim()
  if (/^(website|website design|website designing)$/i.test(s)) return 'Website Designing'
  return s || 'Company Profile'
}
export function ownerProfile(data) {
  return {id:'admin',name:data.profile?.name||'Super Admin',avatar:data.profile?.photo||'',role:'Super Admin',accessRole:'admin',active:true,
    assignedLeadIds:data.adminLeadIds||[]}
}
export function projectHandoff(p) {
  const plan=p?.packages?.[p.selected]
  if(!plan || !p.steps?.[0]?.paid || !(p.total>0) || !Number.isFinite(p.total))return null
  const total=Math.round(p.total*100)
  const a=Math.round(total*p.split/100), b=Math.round(total*(90-p.split)/100)
  const parts=p.split===100?[total]:[a,b,total-a-b]
  const paid=parts.reduce((n,x,i)=>n+(p.steps[i]?.paid?x:0),0)
  const day=p.startDate||p.verifiedDay||p.createdDay
  const start=Date.parse(day+'T00:00Z')
  const days=Number(p.days)||(/profile/i.test(p.service)?3:/software|custom/i.test(p.service)?8:7)
  return {key:'project:'+p.id,leadId:p.id,service:p.service,packageName:plan.name+(p.cms?' + CMS':''),
    customer:p.name,company:p.company,invoice:p.bill||'',total:total/100,paid:paid/100,balance:(total-paid)/100,
    verifiedAt:p.steps[0].date||p.verifiedDay||'',packageChecked:p.packageReview?.index===p.selected&&p.packageReview.total===p.total,
    due:Number.isFinite(start)?new Date(start+Math.max(0,Math.min(365,days-1))*86400000).toISOString().slice(0,10):'',
    assigned:(p.members||[]).filter(m=>!m.sales).map(m=>m.id),brief:String(p.discussion||'').slice(0,800)}
}
export function syncHandoff(state,info) {
  if(!info)return false
  const lead=state.leads.find(l=>l.id===info.leadId)
  if(!lead)return false
  const {assigned,due,...payment}=info
  const group=taskGroup(payment.service)
  const id='delivery-'+info.key
  lead.lastBusiness={service:payment.service,packageName:payment.packageName,total:payment.total,paid:payment.paid,balance:payment.balance,invoice:payment.invoice,at:payment.verifiedAt}
  if(state.removedTaskIds?.includes(id)||state.removedPayments?.includes(info.key))return false
  let task=state.tasks.find(t=>t.payment?.key===info.key || t.id===id)
  if(!task&&info.key.startsWith('project:')&&info.invoice)task=state.tasks.find(t=>t.leadId===lead.id&&t.payment?.key?.startsWith('bill:')&&t.payment.invoice===info.invoice)
  if(!task)task=state.tasks.find(t=>t.leadId===lead.id&&!t.payment&&taskGroup(t.category||t.type)===group&&
    (t.status!=='Completed'||t.id?.startsWith('work-')))
  if(!task){
    const ids=[...new Set((assigned||[]).filter(id=>id==='admin'||state.team.some(m=>m.id===id&&m.active!==false)))]
    const client=info.company||info.customer||lead.company||lead.name||'Client'
    task={id,leadId:lead.id,name:(info.service||group)+' · '+client,client,type:info.service||group,category:group,
      assignee:ids[0]||'',assignees:ids,priority:'Medium',status:'Pending',time:'18:00',due:lead.delivery||due||'',
      createdAt:new Date().toISOString(),createdBy:'Payment verification',checklist:[],updates:[]}
    state.tasks.unshift(task)
  }
  if(JSON.stringify(task.payment)===JSON.stringify(payment))return false
  task.payment=payment
  return true
}
export function invoiceHandoff(state,doc,total){
  if(!['invoice','sales_invoice'].includes(doc.kind)||!doc.leadId||doc.items?.some(i=>i.id==='work-plan'))return false
  const lead=state.leads.find(l=>l.id===doc.leadId)
  if(!lead)return false
  const key='bill:'+doc.id
  const prior=state.tasks.find(t=>t.payment?.key===key)
  const paid=Math.round(Number(doc.paid)*100)/100
  if(!Number.isFinite(paid)||!(total>0)||!Number.isFinite(total)||(!prior&&paid<=0))return false
  if(!prior&&state.tasks.some(t=>t.leadId===lead.id&&t.payment?.key==='project:'+lead.id&&t.payment.invoice&&t.payment.invoice===doc.number))return false
  return syncHandoff(state,{key,leadId:lead.id,customer:lead.name,company:lead.company||doc.clientName,
    service:lead.service||doc.category||'Project',invoice:doc.number,packageName:doc.items?.[0]?.name||'Invoice',
    total:Math.round(total*100)/100,paid:Math.max(0,paid),balance:Math.max(0,Math.round((total-paid)*100)/100),
    verifiedAt:prior?.payment.verifiedAt||doc.updatedAt||doc.date||'',due:lead.delivery||''})
}
