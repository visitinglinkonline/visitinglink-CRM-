const vlKinds=['Sales','Appointments','Tasks']
const canOwn=m=>m.active!==false
const leadOwners=(d,id)=>d.leadOwners?.[id]||vlRoster(d).filter(m=>m.assignedLeadIds?.includes(id)).map(m=>m.id)
function vlRoster(d){
 const roster=new Map()
 roster.set('admin',{id:'admin',name:d.profile?.name||d.ownerName||window.vlOwnerName||'Super Admin',accessRole:'admin',role:'Super Admin',assignedLeadIds:d.adminLeadIds||[]})
 for(const list of [d.taskTeam,d.team])for(const m of list||[])if(m.id!=='admin'&&m.active!==false)roster.set(m.id,m)
 return [...roster.values()]
}
function vlRows(d){
 const all=vlRoster(d)
 const ids=(list,k)=>[...new Set(list)].filter(id=>all.some(m=>m.id===id&&canOwn(m,k)))
 return [
 ...d.leads.map(l=>({kind:'Sales',id:l.id,name:l.name||l.company||'Lead',detail:[l.service,l.stage,l.phone].filter(Boolean).join(' · '),ids:leadOwners(d,l.id)})),
 ...d.appointments.map(a=>({kind:'Appointments',id:a.id,name:a.client||a.title,detail:[a.date,a.time,a.title,a.status].filter(Boolean).join(' · '),link:a.link,ids:ids([a.host,...a.attendees||[]],'Appointments')})),
 ...d.tasks.map(t=>({kind:'Tasks',id:t.id,name:t.name,detail:[t.due,t.time,t.status].filter(Boolean).join(' · '),ids:ids(t.assignees||[t.assignee],'Tasks'),thread:t.thread&&{room:t.thread.room,members:t.thread.members}}))]
}
async function vlApply(d,{kind,id,ids},user){
 const allowed=vlRoster(d).filter(m=>canOwn(m,kind))
 if(ids.some(mid=>!allowed.some(m=>m.id===mid)))throw Error('Check the selected roles.')
 if(kind==='Sales'){
 d.adminLeadIds=(d.adminLeadIds||[]).filter(x=>x!==id);if(ids.includes('admin'))d.adminLeadIds.push(id)
 d.team.forEach(m=>{m.assignedLeadIds=(m.assignedLeadIds||[]).filter(x=>x!==id);if(ids.includes(m.id))m.assignedLeadIds.push(id)})
 }else if(kind==='Appointments'){
 const a=d.appointments.find(v=>v.id===id)
 if(a){a.host=ids[0]||'admin';a.attendees=ids.slice(1)}
 }else if(kind==='Tasks'){
 const t=d.tasks.find(v=>v.id===id)
 if(t){t.assignees=ids;t.assignee=ids[0]||'';await vlSaveThread(t,vlRoster(d),user)}
 }
}
async function boardPost(credentials,payload){
 const res=await fetch('/assignments',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...credentials,...payload})})
 if(!res.ok)throw Error(res.status===409?'Assignments changed. Refresh and retry.':res.status===403?'This link or role cannot access that assignment.':'Team sync failed. Retry in a moment.')
 return res.json()
}
function vlFace(m){
 const h=React.createElement
 return h('span',{className:'vlFace',key:m.id,title:m.name},m.avatar?h('img',{alt:'',src:m.avatar}):m.name.trim().split(/\s+/).map(x=>x[0]).slice(0,2).join('').toUpperCase())
}
function VLAssign({kind,id,record,people,apply,value}){
 const h=React.createElement
 const d=window.vlCurrentData?.()
 const selected=value||record?.ids||(kind==='Sales'?leadOwners(d,id):kind==='Tasks'?record.assignees||[record.assignee]:[record.host,...record.attendees||[]])
 const pool=(people||vlRoster(d)).filter(m=>canOwn(m,kind))
 const active=selected.map(i=>pool.find(m=>m.id===i)).filter(Boolean)
 const [draft,set]=React.useState(null),[query,search]=React.useState(''),[msg,note]=React.useState(''),[busy,wait]=React.useState(false)
 const [role,filterRole]=React.useState('all')
 const roles=[['all','All roles'],['admin','Admins'],['sales','Sales'],['teamlead','Managers'],['team','Workers'],['selected','Selected']]
 const visible=pool.filter(m=>(role==='all'||(role==='selected'?draft?.includes(m.id):role==='admin'?['admin','subadmin'].includes(m.accessRole):m.accessRole===role))&&query.trim().toLowerCase().split(/\s+/).every(part=>[m.name,m.role,m.accessRole,m.email].join(' ').toLowerCase().includes(part)))
 const picked=new Set(draft||[])
 const matches=visible.map(m=>m.id)
 const count=matches.filter(i=>picked.has(i)).length
 const change=(ids,add)=>{const next=new Set(draft);ids.forEach(i=>add?next.add(i):next.delete(i));set([...next]);note('')}
 const ref=React.useRef(null)
 React.useEffect(()=>{if(draft&&!ref.current.open)ref.current.showModal()},[draft])
 const names=active.map(m=>m.name).join(', ')
 const stop=e=>e.stopPropagation()
 const close=()=>{ref.current?.close();set(null)}
 async function save(){
 wait(true)
 try{
 if(apply)await apply(draft)
 else if(!await window.vlAssignOp({type:'assignGroup',kind,id,ids:draft}))throw Error('Unable to save. Check the team and retry.')
 close()
 }catch(e){note(e.message)}finally{wait(false)}
 }
 return h('span',{className:'vlAssignment',onClick:stop},
 h('button',{type:'button',className:'vlPick',title:names||'Assign team','aria-label':'Assign '+kind+' · '+(names||'Unassigned'),onClick:()=>{note('');search('');filterRole('all');set(active.map(m=>m.id))}},
 ...active.slice(0,3).map(vlFace),active.length>3?'+'+(active.length-3):!active.length?'＋ Unassigned':active.length===1?active[0].name.split(' ')[0]:'',h('span',null,'⌄')),
 draft&&h('dialog',{className:'vlChoose',ref,onKeyDown:stop,onCancel:e=>busy?e.preventDefault():set(null),'aria-label':'Assign team'},
 h('header',null,h('strong',null,'Assign team'),h('button',{type:'button',disabled:busy,onClick:close,'aria-label':'Close picker'},'×')),
 h('small',null,kind+' · '+draft.length+' selected'+(kind==='Appointments'?' · First selected hosts':'')),
 h('input',{type:'search','aria-label':'Search team',value:query,placeholder:'Search name, role or email',onChange:e=>search(e.target.value),onKeyDown:e=>{if(e.key==='Enter')e.preventDefault()}}),
 h('div',{className:'teamRoles'},roles.map(([id,title])=>h('button',{key:id,type:'button','aria-pressed':role===id,onClick:()=>filterRole(id)},title+(id==='selected'?' · '+draft.length:'')))),
 h('label',{className:'allMembers'},h('input',{type:'checkbox',disabled:busy||!matches.length,checked:!!count&&count===matches.length,ref:n=>{if(n)n.indeterminate=count>0&&count<matches.length},onChange:e=>change(matches,e.target.checked)}),query.trim()?'Select results':'Select all',h('small',{'aria-live':'polite'},count+' of '+matches.length)),
 h('div',{className:'vlOptions',role:'group','aria-label':'Team members'},visible.map(m=>h('label',{key:m.id,className:'teamOption'},vlFace(m),h('span',null,h('strong',{title:m.name},m.name),h('small',null,m.role||m.accessRole)),h('input',{type:'checkbox',disabled:busy,checked:picked.has(m.id),onChange:e=>change([m.id],e.target.checked)}))),
 !visible.length&&h('p',null,pool.length?'No matches. Try another name or role.':'Add an eligible member in Team first.')),
 msg&&h('p',{role:'alert'},msg),
 h('footer',null,h('button',{type:'button',disabled:busy||!draft.length,onClick:()=>set([])},'Clear all'),h('button',{type:'button',disabled:busy||(!draft.length&&kind!=='Sales'),onClick:save},busy?'Saving…':'Save assignment'))))
}
function VLInvite({member}){
 const h=React.createElement,[message,note]=React.useState('')
 async function copy(){
 try{await navigator.clipboard.writeText(location.origin+'/crm#tasks');note('Login link copied')}catch{note(location.origin+'/crm#tasks')}
 }
 return h('div',{className:'vlInvite'},h('button',{type:'button',onClick:copy},'Copy login link'),message&&h('small',{role:'status'},message))
}
function VLInbox({auth}){
 const h=React.createElement,[data,put]=React.useState(null),[error,note]=React.useState(''),[tab,pick]=React.useState('All'),[chat,open]=React.useState(null)
 async function reload(){
 try{const result=await boardPost(auth,{action:'read'});put(old=>old&&old.rev>=result.rev?old:result);note('')}
 catch(e){note(e.message);put(null)}
 }
 React.useEffect(()=>{reload();const t=setInterval(reload,12000);return()=>clearInterval(t)},[])
 if(chat)return h(VLThread,{thread:chat,close:()=>open(null)})
 if(!data)return h('main',{className:'vlInbox'},error||'Loading assignments…',error&&h('button',{onClick:reload},'Retry'))
 const pool=data.people.map(m=>({...m,accessRole:m.role}))
 return h('main',{className:'vlInbox'},h('small',null,'Visitinglink · '+(data.manage?'Team assignments':'My work')),h('h1',null,data.name),
 h('nav',null,['All',...vlKinds].map(k=>h('button',{key:k,'aria-pressed':tab===k,onClick:()=>pick(k)},k+' · '+data.rows.filter(r=>k==='All'||r.kind===k).length)),h('button',{onClick:reload},'Refresh')),
 !data.rows.length&&h('p',null,'No assignments yet.'),
 data.rows.filter(r=>tab==='All'||r.kind===tab).map(r=>h('article',{key:r.kind+r.id},h('div',null,h('small',null,r.kind),h('h3',null,r.name),r.detail,
 /^https:\/\//i.test(r.link)&&h('a',{href:r.link,rel:'noreferrer',target:'_blank'},' Join meeting'),
 r.chat&&h('button',{onClick:()=>open(r.chat)},'Messages')),
 data.manage?h(VLAssign,{kind:r.kind,id:r.id,record:r,people:pool,apply:async ids=>put(await boardPost(auth,{action:'assign',kind:r.kind,id:r.id,ids,rev:data.rev}))}):h('div',null,pool.filter(m=>r.ids.includes(m.id)).map(vlFace)))))
}

function vlDataset(d){
 return JSON.parse(JSON.stringify({schema:1,exportedAt:new Date().toISOString(),categories:req('lib/services.js').products,packages:vlCatalog(),records:d},
 (k,v)=>/^(key|pin|pinHash|password|passwordHash|token|thread|proof|sampleGroup|editKey|secret|accessToken)$/i.test(k)?undefined:v))
}
async function vlExport(){
 if(!confirm('Download CRM records from your account, including customer details and linked projects? Keep this file private.'))return
 const d=window.vlCurrentData()
 const out=vlDataset(d)
 out.projects=[];out.messages=[];out.unavailable=[]
 for(const l of d.leads){
 const ref=window.projectRefs?.[l.id]
 if(!ref)continue
 try{
 const res=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...ref,action:'read',version:0})})
 const item=(await res.json()).record
 if(!item)throw Error()
 out.projects.push(vlDataset(item).records)
 }catch{out.unavailable.push({project:l.id})}
 }
 for(const t of d.tasks){
 try{
 const r=await vlThreadPost({room:t.id,action:'read'})
 out.messages.push({id:t.id,messages:r.messages})
 }catch{out.unavailable.push({task:t.id})}
 }
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([JSON.stringify(out,null,2)],{type:'application/json'}))
 a.download='Visitinglink-records-'+out.exportedAt.slice(0,10)+'.json'
 a.click()
 setTimeout(()=>URL.revokeObjectURL(a.href),10000)
 if(out.unavailable.length)alert('Some linked records were unavailable. See the unavailable list in the export.')
}

async function vlClipboard(value,button){
 try{await navigator.clipboard.writeText(value)}
 catch{window.prompt('Copy this value',value);return}
 const label=button.textContent
 button.textContent='Copied ✓';button.disabled=true
 setTimeout(()=>{button.textContent=label;button.disabled=false},1400)
}
function VLCopyNumber({number}){
 if(!/^\+?[\d ()-]{7,}$/.test(number||''))return null
 return React.createElement('button',{type:'button',className:'vlNumber',title:'Copy customer number',onClick:e=>{e.stopPropagation();vlClipboard(number,e.currentTarget)}},'Copy number')
}
function VLProjectActions({lead}){
 const [token,set]=React.useState(()=>vlSavedProject(lead.id))
 React.useEffect(()=>{const read=()=>set(vlSavedProject(lead.id));read();window.addEventListener('vl-project-saved',read);return ()=>window.removeEventListener('vl-project-saved',read)},[lead.id])
 const action=(label,onClick)=>React.createElement('button',{type:'button',disabled:!token,title:token?label:'Save Start Work first',onClick},label)
 return React.createElement('span',{className:'projectShortcuts'},action('Copy link',e=>copyCustomerLink(token,e.currentTarget)),action('Preview',()=>vlPreview(token)))
}

// Override the inherited theme for this toggle only.
function vlPinColor(node,pinned){
 if(!node)return
 for(const [property,value] of Object.entries({background:pinned?'#2065da':'#f6f7fa',color:pinned?'#fff':'#39465a','border-color':pinned?'#2065da':'#e2e6ed'}))node.style.setProperty(property,value,'important')
}

function VLReview({lead}){
 const h=React.createElement
 const [snapshot,set]=React.useState(null),[msg,tell]=React.useState(''),[busy,lock]=React.useState(false)
 const [stage,pick]=React.useState('call')
 const seq=React.useRef(0)
 const p=snapshot?.record, pack=p?.packages[p.selected], meeting=p?.meetings[stage]||{}
 const ref=vlSavedProject(lead.id)
 async function run(action='read',values={}){
  const n=++seq.current
  lock(true);tell('')
  try{
   const link=window.projectRefs?.[lead.id]
   if(!link?.key||!link.token)throw Error('Save Start Work first.')
   if(action!=='read'&&snapshot?.record.token!==link.token)throw Error('Project changed. Refresh before saving.')
   const res=await fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:link.token,key:link.key,version:snapshot?.version||0,action,record:{id:lead.id,...values}})})
   if(res.status===404&&action==='read'){set(null);tell('Create the customer link in Start Work to begin verification.');return}
   if(!res.ok)throw Error(res.status===409?'Customer updated the project. Refresh and review again.':'Could not load or save. Check the project link, meeting time and URL.')
   const result=await res.json()
   if(n!==seq.current)return
   if(result.record.id!==lead.id||result.record.token!==link.token)throw Error('Project does not match this customer.')
   set(result)
   if(action==='read'){
    const meetings=result.record.meetings
    pick(Object.keys(meetings).find(k=>meetings[k]?.request&&!meetings[k].date)||'call')
   }else{
    tell(action==='review-meet'?'Meeting shared on the customer link.':action==='review-package'?'Package verified. Payment status is unchanged.':action==='review-reject'?'Payment returned for review.':'Payment verified. The task is ready in Tasks.')
    if(action==='review-payment')try{await window.vlPostMilestone(result.record)}catch{tell('Payment verified. Reopen Start Work to sync the CRM.')}
   }
  }catch(e){if(n===seq.current)tell(e.message)}
  finally{if(n===seq.current)lock(false)}
 }
 React.useEffect(()=>{
  function load(){if(vlSavedProject(lead.id))run();else set(null)}
  load();window.addEventListener('vl-project-saved',load)
  return ()=>{seq.current++;window.removeEventListener('vl-project-saved',load)}
 },[lead.id])
 const btn=(label,fn,strong=false)=>h('button',{type:'button',className:strong?'vlPrimary':(['Start Work','All project steps'].includes(label)?'desktopWork':''),disabled:busy,onClick:fn},label)
 const row=(...children)=>h('div',{className:'vlRrow'},...children)
 const title=row(h('strong',null,'Package & payment verification'),ref&&btn('Refresh',()=>run()))
 const notice=h('small',{role:'status'},busy?'Checking project…':msg)
 const open=btn('Start Work',()=>window.vlOpenWork(lead))
 if(!p)return h('section',{className:'vlReview'},title,notice,!busy&&row('Create a project to verify a payment or schedule a Google Meet.',open))
 const stages={call:'Sales call',enterprise:'Enterprise',intro:'Requirements',design:'Design review',correction:'Corrections',final:'Final review'}
 const i=p.steps.findIndex((s,i)=>!s.paid&&(i===0||p.split!==100))
 const due=!!pack&&i>=0&&[true,p.approved,p.finalApproved][i],amount=wkMoney(wkAmounts(p)[i])
 const assignedTask=window.vlCurrentData?.().tasks?.find(t=>t.leadId===lead.id&&t.payment)
 const verified=p.packageReview?.total===p.total&&p.packageReview?.index===p.selected
 function saveMeeting(e){
  const box=e.currentTarget.closest('.vlReview')
  const date=box.querySelector('[type=datetime-local]').value,url=box.querySelector('[type=text]').value.trim()
  if(!date||!/^https:\/\/meet\.google\.com\/[a-z0-9-]+(?:\?[^\s]*)?$/i.test(url))return tell('Enter a time and a valid Google Meet link.')
  run('review-meet',{stage,date,url})
 }
 return h('section',{className:'vlReview'},title,
  pack?h(React.Fragment,null,
   row(h('b',null,pack.name+(p.cms?' + CMS':'')),wkMoney(p.total),verified?'✓ Package verified':btn('Verify package',()=>run('review-package'),true)),
   row(i<0?'All payments verified':milestone(p.split,i)+' · '+amount,
    i>=0&&(p.steps[i].submitted?'Customer reported payment':due?'Payment due':'Waiting for approval')),
   due&&row(btn('Verify payment',()=>{if(confirm(milestone(p.split,i)+' — Confirm receipt of '+amount+' for '+p.name+' in your merchant account?'))run('review-payment',{i})},true),
    p.steps[i].submitted&&btn('Payment not found',()=>{if(confirm('Return this payment for review?'))run('review-reject',{i})})))
   :row('Waiting for package selection.',open,
    window.samplePayment&&btn('Simulate advance',async()=>{
      try{await window.samplePayment(p,p.packages.findIndex(x=>x.price>0));await run()}catch(e){tell(e.message)}
    })),
  assignedTask&&h(VLPayment,{info:assignedTask.payment}),
  assignedTask&&row(btn('Open task',()=>window.vlLeadTask(lead)),h(VLAssign,{kind:'Tasks',id:assignedTask.id,record:assignedTask})),
  h('hr'),row(h('strong',null,'Google Meet'),h('select',{'aria-label':'Meeting stage',value:stage,onChange:e=>pick(e.target.value)},Object.entries(stages).map(([k,v])=>h('option',{key:k,value:k},v+(p.meetings[k]?.request&&!p.meetings[k]?.date?' · Requested':''))))),
  meeting.request&&h('small',null,'Requested · '+meeting.request.replace('T',' ')),
  h('div',{className:'vlRfields',key:stage+(meeting.updated||"")},
   h('label',null,'Date & time · IST',h('input',{type:'datetime-local',defaultValue:meeting.date||''})),
   h('label',null,'Google Meet link',h('input',{type:'text',placeholder:'https://meet.google.com/…',defaultValue:meeting.url||''}))),
  row(btn('Save meeting',saveMeeting,true),meeting.url&&h('a',{href:meeting.url,target:'_blank',rel:'noreferrer'},'Join meeting ↗'),btn('All project steps',()=>window.vlOpenWork(lead))),
  notice)
}

function VLPayment({info}){
 if(!info)return null
 const h=React.createElement
 return h('section',{className:'taskMoney'},
   h('div',null,h('b',null,info.packageName),h('small',null,info.paid>0?(info.key?.startsWith('bill:')?'Payment recorded':'✓ Payment verified'):'Payment due')),
   h('span',null,[info.customer,info.company,info.invoice].filter(Boolean).join(' · ')),
   h('div',{className:'amountGrid'},[['Total',info.total],['Paid',info.paid],['Balance',info.balance]].map(([name,n])=>h('span',{key:name},name,h('b',null,wkMoney(n))))),
   info.brief&&h('details',null,h('summary',null,'Project brief'),h('p',null,info.brief)))
}
function VLOwner({data}){
 const h=React.createElement
 const [open,setOpen]=React.useState(false),[value,setValue]=React.useState(''),[busy,setBusy]=React.useState(false)
 const owner=vlRoster(data)[0]
 return h('div',{className:'ownerProfile'},
  vlFace(owner),h('div',null,h('b',null,owner.name),h('small',null,'Super Admin')),
  open?h('form',{onSubmit:async e=>{
    e.preventDefault();setBusy(true)
    if(await window.vlAssignOp({type:'renameOwner',name:value.trim()}))setOpen(false)
    setBusy(false)
  }},h('input',{'aria-label':'Display name',maxLength:70,autoFocus:true,value,onChange:e=>setValue(e.target.value)}),
  h('button',{type:'submit',className:'btn',disabled:busy||!value.trim()},'Save name'),
  h('button',{type:'button',className:'btn',onClick:()=>setOpen(false)},'Cancel')):
  h('button',{type:'button',className:'btn',onClick:()=>{setValue(owner.name);setOpen(true)}},'Edit name'))
}
function VLLinkedTask({lead}){
 if(!lead)return null
 const h=React.createElement
 const task=window.vlCurrentData().tasks.find(t=>t.leadId===lead.id&&t.status!=='Completed')
 return h('div',{className:'linkTask'},
   task&&h(VLAssign,{kind:'Tasks',record:task,id:task.id}),
   h('button',{className:'btn',type:'button',onClick:()=>window.vlLeadTask(lead)},task?'Open task':'＋ Assign task'))
}
