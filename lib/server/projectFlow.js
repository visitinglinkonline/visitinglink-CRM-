const startupScope=[
 ['Design',['Modern UI/UX','Responsive layout','5–7 pages','Custom header','Custom footer','Navigation menu','Mobile menu','Reusable sections','404 page','Simple animations']],
 ['SEO',['On-page SEO','SEO-friendly structure','Page titles','Meta descriptions','Heading hierarchy','Image ALT text','Image optimisation']],
 ['Integrations',['Breadcrumbs','Internal links','WhatsApp','Email button','Click to call','Social icons','Newsletter signup']],
 ['Enquiries',['Contact form','Field validation','Email alerts','Spam protection','Form messages']],
 ['Performance',['Lazy loading','Image compression','Optimised assets','Fast loading','Cross-browser testing','Mobile optimisation']],
 ['Launch & support',['Domain connection','SSL / HTTPS','Live deployment','Bug fixes','2 minor revisions','6 months AMC','Source code']],
 ['Charged separately',['Domain & hosting','Advanced SEO','Paid integrations','Email automation','Extra pages','Custom backend']]
]
function plansFor(x){return tier(x)==='enterprise'?[100]:[50,60]}
const startupPackage={tier:'startup',name:'Startup Website',price:15600,detail:'Introduce your business, showcase your services and receive enquiries by email, phone or WhatsApp.'}
function upgradeSample(p){
 if(p.selected===null&&['demo-vl-lead','standalone-v5'].includes(p.id)&&p.packages?.[0]?.name==='Essential website'&&p.packages[0].price===10000&&p.packages[0].detail==='Business website with a contact form for enquiries.')p.packages[0]={...startupPackage}
 return prepare(p)
}
const tier=x=>x?.tier||({'startup website':'startup','business website':'business','premium website':'brand','brand signature website':'brand','custom enterprise':'enterprise'}[x?.name?.toLowerCase()]||'proposal')
const indiaDate=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
function duration(p,x=p.packages[p.selected]){
 if(p.days)return +p.days
 if(/company profile/i.test(p.service)&&!/website/i.test(p.service))return 3
 if(tier(x)==='enterprise'||/custom|software/i.test(p.service))return 8
 return tier(x)==='brand'?8:7
}
function netPrice(p,i,cms=false){
 return Math.round(p.packages[i].price*(100-(couponUsed(p)?p.discount:0)))/100+(cms&&tier(p.packages[i])==='startup'?10000:0)
}
function selectPlan(p,i,split,cms){
 const x=p.packages[i]
 if(p.selected!==null||!x||!(x.price>0)||!plansFor(x).includes(split)||cms&&tier(x)!=='startup')throw Error('Please check your quote and payment plan.')
 p.applied=couponUsed(p)?p.discount:0;p.selected=i;p.split=split;p.cms=!!cms;p.total=netPrice(p,i,cms)
 if(!p.billId){p.billId='demo-work-'+p.id;p.bill='INV-WORK-'+p.id.slice(-6)}
}
function prepare(p){
 if(!p.createdDay)p.createdDay=indiaDate()
 if(p.selected!==null)return p
 const web=p.packages.some(x=>tier(x)==='startup')
 if(web){
 for(const x of p.packages){
 x.tier=tier(x)
 if(x.tier==='brand'&&/^premium website$/i.test(x.name)){
 x.name='Brand Signature Website'
 if(x.price===50000)x.price=55000
 }
 }
 if(!p.packages.some(x=>tier(x)==='enterprise'))p.packages.push({name:'Custom Enterprise',tier:'enterprise',price:0,detail:'Discuss workflows, integrations and delivery with our team.'})
 }
 return p
}
const businessScope=[
 ['Design',['Custom UI/UX','Brand discovery','Visual storytelling','Responsive layouts','Service pages','Mobile navigation']],
 ['Content management',['CMS included','Admin dashboard','Page editing','Image updates','Menu management','Content publishing']],
 ['Enquiries & email',['Enquiry forms','Email notifications','Inbox sync','Spam protection','WhatsApp link','Click to call']],
 ['Google setup',['Workspace purchase help','Business email setup','Domain verification','Business Profile setup']],
 ['Search & performance',['Keyword mapping','On-page SEO','Meta descriptions','Image ALT text','XML sitemap','Search Console','Internal linking','Speed optimisation']],
 ['Launch & care',['SSL setup','Browser testing','Source code','12 months AMC']],
 ['Not included',['Bespoke graphics','Payment gateway','CRM setup','Custom APIs','Paid subscriptions','Domain & hosting']]
]
const brandScope=[
 ['Design & branding',['Up to 20 pages','Page-by-page design','Brand storytelling','Audience research','Customer journey','Custom graphics','Web banners','Responsive layouts']],
 ['CMS & sales',['CMS included','Admin dashboard','Basic CRM','Enquiry tracking','Lead capture','Email sync','Payment gateway','Agreed API integrations']],
 ['Search & growth',['Keyword mapping','On-page SEO','XML sitemap','Search Console','Business Profile setup','Workspace setup','Image optimisation','Speed optimisation']],
 ['Launch & care',['SSL setup','Browser testing','Source code','12 months AMC']],
 ['Not included',['Gateway fees','Paid API usage','Domain & hosting','Workspace subscription','Advertising spend','Extra custom layouts']]
]
const enterpriseScope=[
 ['Enterprise planning',['Discovery call','Scope review','Workflow mapping','Integration planning']],
 ['Defined in quote',['Custom modules','API connections','Data migration','Support terms']]
]

function couponOpen(p){return !p.steps[0].paid&&!p.steps[0].submitted&&!p.steps[0].rejected}
function couponUsed(p){return p.discount>0&&(p.applied===p.discount||p.selected!==null&&p.applied===undefined)}
function applyCoupon(p){
 if(!couponOpen(p)||!p.discount)throw Error('Coupon unavailable.')
 p.applied=p.discount
 if(p.selected!==null)p.total=netPrice(p,p.selected,p.cms)
}
function validSample(u){try{const v=new URL(u);return v.protocol==='https:'&&!v.username&&!v.password&&u.length<1800}catch{return false}}

const reply=(obj,status=200)=>Response.json(obj,{status,headers:{'cache-control':'no-store'}})
const uuid=/^[0-9a-f-]{36}$/
function update(p,q,a){
 const check=x=>{if(!x)throw Error()}
 const str=x=>{check(typeof x==='string'&&x.trim()&&x.length<=4000);return x}
 const date=new Date().toISOString()
 if(a==='apply-coupon')applyCoupon(p)
 else if(a==='request-enterprise'&&p.selected===null&&p.packages.some(x=>tier(x)==='enterprise'&&!x.price)&&!p.meetings.enterprise?.url){
 const request=str(q.meetings.enterprise.request)
 check(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(request))
 p.meetings.enterprise={...p.meetings.enterprise,request}
 }else if(/^choose-[0-9]+$/.test(a)){
 selectPlan(p,+a.slice(7),q.split,q.cms===true)
 }else if(/^paid-notice-[012]$/.test(a)){
 const i=+a.slice(-1)
 check(p.selected!==null&&(p.split!==100||i===0)&&!p.steps[i].paid&&!p.steps[i].submitted&&[true,p.approved,p.finalApproved][i])
 p.steps[i]={submitted:date,paid:false,method:'UPI QR'}
 }else if(a==='request-intro'&&p.steps[0].paid&&!p.meetings.intro?.date)p.meetings.intro={request:str(q.meetings.intro.request)}
 else if(a==='draft-feedback'&&p.design&&!p.approved)p.draftFeedback=str(q.draftFeedback)
 else if(a==='approve'&&p.design&&p.meetings.design?.date)p.approved=true
 else if(a==='correction'&&(p.steps[1].paid||p.split===100&&p.approved)&&!p.finalApproved&&p.corrections.length<100)p.corrections.push({text:str(q.corrections.at(-1).text),closed:false,date})
 else if(a==='final-approve'&&(p.steps[1].paid||p.split===100&&p.approved)&&p.corrections.every(c=>c.closed)&&p.meetings.final?.date&&p.meetings.correction?.date)p.finalApproved=true
 else if(a==='feedback'&&p.delivered&&!p.feedback){
 let {sales,quality,designer,team,comment}=q.feedback;check([sales,quality,designer,team].every(x=>Number.isInteger(x)&&x>=1&&x<=5));p.salesRating=sales;p.feedback={sales,quality,designer,team,comment:String(comment).slice(0,4000)}
 }else throw Error()
 p.history.push({action:a,actor:'Customer',date});return p
}
async function shareCode(db, token, name){
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('customer/'+token))
 const code=btoa(String.fromCharCode(...new Uint8Array(hash,0,12))).replaceAll('+','-').replaceAll('/','_')
 const key='short/'+code
 let row=await db.get(key)
 if(!row){
  const slug=String(name||'').trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g,'').slice(0,10)
  const alias=(slug?slug+'.':'')+code
  if(await db.put(key,JSON.stringify({token,alias}),{onlyIf:{etagDoesNotMatch:'*'}}))return alias
  row=await db.get(key)
 }
 const saved=await row?.json()
 return saved?.token===token?saved.alias:''
}
export async function handle(req,env){
 if(req.method!=='POST'||req.headers.get('content-type')!=='application/json'||+req.headers.get('content-length')>8500000)return reply({},400)
 try{
 let {token,key,action,record,version,alias}=await req.json()
 if(alias!==undefined){
  if(action!=='read'||key||typeof alias!=='string'||!/^(?:[a-z0-9]{1,10}\.)?[A-Za-z0-9_-]{16}$/.test(alias))return reply({},404)
  const entry=await env.BUCKET.get('short/'+alias.slice(-16))
  const saved=await entry?.json()
  if(!saved||saved.alias!==alias)return reply({},404)
  token=saved.token
 }
 if(!uuid.test(token))return reply({},404)
 const id='work/'+token,db=env.BUCKET
 let obj=await db.get(id),item=obj?await obj.json():null
 if(!item&&!['portfolio-read','portfolio-write'].includes(action)&&!(action==='save'&&uuid.test(key)))return reply({},404)
 if(key&&item&&key!==item.key)return reply({},403)
 if(item)upgradeSample(item.p)
 const staff=!!key&&uuid.test(key)
 if(action==='billing-sync'){
 if(!staff||!item||record?.leadId!==item.p.id)return reply({},403)
 if(!Array.isArray(record.invoices)||record.invoices.some(d=>d.leadId!==item.p.id||!d.pdf||!d.number))return reply({},422)
 item.p.invoices=record.invoices.map(({leadId,...d})=>d)
 item.version++
 if(!await db.put(id,JSON.stringify(item),{onlyIf:{etagMatches:obj.etag}}))return reply({},409)
 return reply({version:item.version})
 }
 if(action==='portfolio-read'||action==='portfolio-write'){
 if(!staff||!uuid.test(record?.group))return reply({},403)
 const path='samples/'+record.group
 const file=await db.get(path)
 if(action==='portfolio-read')return reply(file?await file.json():{links:[],rev:0})
 const {links,rev}=record
 if(!Array.isArray(links)||links.length>4||links.some(x=>typeof x.name!=='string'||x.name.length>60||!validSample(x.url)))return reply({},400)
 if(rev!==(file?(await file.json()).rev:0))return reply({},409)
 const value={links,rev:rev+1}
 if(!await db.put(path,JSON.stringify(value),{onlyIf:file?{etagMatches:file.etag}:{etagDoesNotMatch:'*'}}))return reply({},409)
 return reply(value)
 }
 if(item?.p?.steps)for(const step of item.p.steps)delete step.proof
 if(action!=='read'){
 if(item&&version!==item.version)return reply({},409)
 if(item&&(/^choose-/.test(action)||action==='save')&&item.p.selected===null&&(item.p.catalogRev||0)!==(record?.catalogRev||0))return reply({},409)
 let p
 if(action.startsWith('review-')){
  if(!staff||!item||record.id!==item.p.id)return reply({},403)
  p=item.p
  const date=new Date().toISOString()
  if(action==='review-meet'){
   const {stage,url,date:when}=record
   if(!['call','intro','enterprise','design','correction','final'].includes(stage)||!/^https:\/\/meet\.google\.com\/[a-z0-9-]+(?:\?[^\s]*)?$/i.test(url)||!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(when)||!Number.isFinite(Date.parse(when)))return reply({},422)
   p.meetings[stage]={...p.meetings[stage],date:when,url,updated:date}
  }else{
   if(p.selected===null||!p.packages[p.selected])return reply({},422)
   if(action==='review-package')p.packageReview={index:p.selected,total:p.total,date}
   else{
    const i=record.i
    if(![0,1,2].includes(i)||i!==p.steps.findIndex(s=>!s.paid)||(i&&p.split===100)||![true,p.approved,p.finalApproved][i])return reply({},422)
    if(action==='review-payment'){
     p.steps[i]={...p.steps[i],date,paid:true}
     delete p.steps[i].rejected
     if(!i)p.verifiedDay=indiaDate()
    }else if(action==='review-reject'&&p.steps[i].submitted)p.steps[i]={paid:false,rejected:true}
    else return reply({},422)
   }
  }
  p.history.push({action,actor:'Sales',date,stage:record.stage??record.i})
 }else p=staff?record:update(item.p,record,action)
 if(staff){
 if(p.steps?.some(s=>s.proof))return reply({},422)
 delete p.samples;delete p.sampleRev
 const rep=x=>x?.members?.find(m=>m.sales)?.id
 if(item&&rep(item.p)===rep(p))p.salesRating=item.p.salesRating
 else delete p.salesRating
 }
 if(p.token!==token||!Number.isFinite(p.discount)||p.discount<0||p.discount>99||!Array.isArray(p.packages)||!p.packages.length)return reply({},400)
 item={key:item?.key||key,p,version:(item?.version||0)+1}
 if(!await db.put(id,JSON.stringify(item),{onlyIf:obj?{etagMatches:obj.etag}:{etagDoesNotMatch:'*'}}))return reply({},409)
 }
 let data={...item.p}
 if(uuid.test(data.sampleGroup)){
 const file=await db.get('samples/'+data.sampleGroup)
 const portfolio=file?await file.json():{links:[],rev:0}
 data.samples=portfolio.links;data.sampleRev=portfolio.rev
 }
 if(!staff){
 delete data.sampleGroup;delete data.contactOwners
 data.history=[]
 data.members=(data.members||[]).map(({name,role,avatar,sales,salesCount})=>({name,role,avatar,sales,salesCount}))
 }
 const short=alias||((action==='read'||action==='save')?await shareCode(db,token,data.name).catch(()=>''):'')
 return reply({record:data,version:item.version,short})
 }catch(e){return reply({error:'Unable to process this project.'},422)}
}