// Run against an isolated local instance only.
if(process.env.ALLOW_DISPOSABLE_TEST!=='yes'||process.env.MONGODB_DB!=='proof'||!process.env.MONGODB_URI?.startsWith('mongodb://127.0.0.1:'))throw Error('Set up the isolated proof database as documented.')
const {chromium}=require('playwright'),assert=require('node:assert/strict'),crypto=require('crypto')
;(async()=>{
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined,args:['--disable-gpu']})
const host='http://localhost:3000'
const page=async()=>{let p=await browser.newPage({viewport:{width:1480,height:960},timezoneId:'Asia/Kolkata'});p.setDefaultTimeout(5000);p.on('pageerror',e=>console.log('error',e.message.slice(0,180)));p.on('dialog',d=>d.accept());return p}
const shot=async(p,n)=>{await p.waitForTimeout(500);await p.screenshot({path:require('node:path').join(process.env.PROOF_DIR||process.cwd(),n+'.png')})}
let p=await page(),u=await page(),v=await page(),current=p
const post=async(p,url,data)=>{let r=await p.request.post(host+url,{headers:{origin:host},data});if(!r.ok())throw Error(url+' '+r.status()+' '+(await r.text()).slice(0,100));return r.json()}
const login=page=>post(page,'/api/auth',{role:'admin',username:process.env.ADMIN_USERNAME,password:process.env.ADMIN_PASSWORD})
const read=async p=>(await p.request.get(host+'/api/state')).json()
const action=operation=>post(p,'/api/state',{operation})
const click=async(p,s)=>p.getByText(s,{exact:true}).first().click()
try{
let res=await p.request.get(host+'/crm');assert(!res.headers()['www-authenticate']);await login(p)
const initial=await read(p)
assert(!initial.found&&!initial.data.leads.length&&!initial.data.team.length,'Use an empty disposable database')
let pin=crypto.randomInt(100000,999999).toString()
for(let [id,name] of [['sales1','Rohan Mehta'],['sales2','Amit Verma']])await action({type:'saveMember',member:{id,name,username:id,role:'Sales Executive',accessRole:'sales',pinHash:crypto.createHash('sha256').update(pin).digest('hex')}})
let lead={id:'client',name:'Arnav Sharma',company:'Studio North',service:'Website',city:'Varanasi',phone:'0000000000',stage:'New'}
await action({type:'upsertLead',lead,owner:['sales1']})
await post(v,'/api/auth',{role:'sales',username:'sales1',pin})
await p.goto(host+'/crm#leads');await p.waitForTimeout(900)
console.log('authenticated', (await p.locator('body').innerText()).slice(-200))
await click(p,'Update call');await click(p,'Follow-up');await shot(p,'01')
await click(p,'Schedule follow-up');await p.waitForTimeout(850);let state=await read(p);assert.equal(state.data.appointments[0]?.status,'Follow-up')
await click(p,'Appointments');await p.waitForTimeout(700);await shot(p,'02')
await p.locator('.jobUpdate').first().click();await p.locator('.call-result').waitFor();console.log('follow-up reopened')
await p.goto(host+'/crm#leads');await p.reload();await click(p,'Start Work');await click(p,'Save & create customer link');await p.waitForTimeout(1300)
let token=(await read(p)).refs.client.token
current=u;await u.goto(host+'/#work='+token);await u.getByText('Rohan Mehta',{exact:true}).first().waitFor();await shot(u,'03');const sameLink=u.url()
console.log('project loaded')
current=p;await p.goto(host+'/crm#packages');await p.reload();await click(p,'+ Package')
await p.getByLabel('Package name').fill('Growth Website')
await p.getByLabel('Price (₹)').fill('26900')
await p.getByLabel('Customer description').fill('A website for growing teams with a blog, service pages and lead forms.')
await click(p,'Save package');await p.waitForTimeout(700);await shot(p,'04')
let settings=(await read(p)).settings;assert(settings.packages.some(x=>x.name==='Growth Website'))
await action({type:'upsertLead',lead,owner:['sales2']})
assert(!(await read(v)).data.leads.some(l=>l.id==='client'))
console.log('saved, previous owner removed')
current=u
await u.getByText('Amit Verma',{exact:true}).first().waitFor({timeout:23000})
await u.getByText('Growth Website',{exact:true}).first().click();await shot(u,'05')
assert.equal(u.url(),sameLink);console.log('Same short link after update');await u.setViewportSize({width:390,height:844});await shot(u,'07')
current=p
await post(p,'/api/auth',{action:'logout'});assert.equal((await p.request.get(host+'/api/state')).status(),401)
let fresh=await page();await login(fresh);let saved=await read(fresh);assert.equal(saved.refs.client.token,token);assert.equal(saved.data.team.length,2);assert.equal(saved.data.appointments.length,1);assert(saved.settings.packages.some(x=>x.name==='Growth Website'))
await fresh.goto(host+'/crm#packages');await click(fresh,'Growth Website');await shot(fresh,'06')
console.log('PASS new login, same project, dynamic seller, new package after logout')
}catch(e){console.log(String(e).slice(0,360),e.stack.split('\n').filter(x=>x.includes('proof.cjs')).slice(-2));await shot(current,'err');process.exitCode=1}finally{await browser.close()}
})()
