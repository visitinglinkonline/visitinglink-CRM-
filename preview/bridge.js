(()=>{
const memoryKey='vl-dec18-sample-projects'
let cache={}
try{cache=JSON.parse(localStorage.getItem(memoryKey)||'{}')}catch{}
const local=new Map(cache.rows||[])
const store={
 async get(id){const row=local.get(id);return row?{etag:row.etag,json:async()=>JSON.parse(row.body)}:null},
 async put(id,body,opt){const m=opt?.onlyIf,row=local.get(id);if((m?.etagMatches&&row?.etag!==m.etagMatches)||(m?.etagDoesNotMatch&&row))return false;local.set(id,{body,etag:crypto.randomUUID()});return true}
}
const group=cache.group||crypto.randomUUID(),refs=cache.refs||{}
const active=()=>Object.fromEntries(Object.entries(refs).filter(([,r])=>local.has('work/'+r.token)))
window.projectRefs=active()
window.samplePlan=async id=>(await (await store.get('work/'+refs[id]?.token))?.json())?.p
window.samplePayment=async (p,index)=>{
 const post=async (action,record,version)=>{
   const r=await window.fetch('/project',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,record,token:p.token,version})})
   if(!r.ok)throw Error('Reopen the project and choose a priced package.')
   return r.json()
 }
 let result=await post('read',{},0)
 if(result.record.selected===null)result=await post('choose-'+index,{split:plansFor(p.packages[index])[0]},result.version)
 return post('paid-notice-0',{},result.version)
}

const draftKey='vl-dec18-preview-drafts'
window.billingDrafts={}
try{window.billingDrafts=JSON.parse(localStorage.getItem(draftKey)||'{}')}catch{}
window.fetch=async(path,opts={})=>{
 const url=new URL(String(path),'https://preview.invalid')
 if(url.pathname==='/api/drafts'){
   const {key,value}=JSON.parse(opts.body)
   if(value)window.billingDrafts[key]=value
   else delete window.billingDrafts[key]
   try{localStorage.setItem(draftKey,JSON.stringify(window.billingDrafts))}catch{}
   return Response.json({ok:true})
 }
 if(url.pathname==='/api/project'){
  const id=url.searchParams.get('lead')
  const ref=refs[id]??={token:crypto.randomUUID(),key:crypto.randomUUID()}
  return Response.json({ref,group,team:vlRoster(window.vlCurrentData()).map(m=>({...m,assignedLeadIds:m.assignedLeadIds||[]})),exists:!!await store.get('work/'+ref.token)})
 }
 if(['/project','/task-thread'].includes(url.pathname)){
  const r=await previewService.fetch(new Request(url,opts),{BUCKET:store})
  if(r.ok){
    window.projectRefs=active()
    try{localStorage.setItem(memoryKey,JSON.stringify({group,refs,rows:[...local]}))}catch{}
  }
  return r
 }
 return new Response('{}',{status:503})
}
window.addEventListener('click',e=>{
 const a=e.target.closest('a[href]')
 if(a&&!(a.hasAttribute('download')&&a.href.startsWith('blob:'))&&!a.getAttribute('href').startsWith('#')){e.preventDefault();e.stopImmediatePropagation();alert('External links are disabled in this sample.')}
},true)
})()
