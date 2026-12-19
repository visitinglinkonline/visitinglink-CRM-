// Run the actual handlers with an isolated in-memory auth collection and mail transport.
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {pathToFileURL} from 'node:url';
import {readFileSync,existsSync} from 'node:fs';
import {parseEnv} from 'node:util';
import {randomBytes} from 'node:crypto';
const env=existsSync('.env.local')?parseEnv(readFileSync('.env.local','utf8')):{ADMIN_USERNAME:'admin@example.test'};
const username=env.ADMIN_USERNAME,password=env.ADMIN_PASSWORD||randomBytes(20).toString('hex');
assert.ok(username?.includes('@'));
Object.assign(process.env,{NODE_ENV:'development',ADMIN_USERNAME:username,ADMIN_PASSWORD:password,
 SESSION_SECRET:randomBytes(32).toString('hex'),MONGODB_URI:'mongodb://unused/test',MONGODB_DB:'test',
 RESEND_API_KEY:'test-only',RESET_FROM_EMAIL:'verified@example.test',WEB_PUBLIC_URL:'http://localhost:3000'});
registerHooks({resolve(specifier,context,next){
 if(specifier==='server-only')return {url:'data:text/javascript,export {}',shortCircuit:true};
 if(specifier.startsWith('@/'))return {url:pathToFileURL(specifier.slice(2)+'.js').href,shortCircuit:true};
 return next(specifier,context);
}});
let record,mailCount=0,token;
const matches=q=>!q['reset.hash']||(record.reset?.hash===q['reset.hash']&&record.reset?.inbox===q['reset.inbox']&&record.reset.expires>q['reset.expires'].$gt);
const auth={
 async findOne(q){return matches(q)?structuredClone(record):null},
 async updateOne(q,u){
  if(!record&&u.$setOnInsert)record={...u.$setOnInsert};
  if(!matches(q)||q.$or&&record.reset?.expires>new Date())return {modifiedCount:0};
  Object.assign(record,u.$set);
  if(u.$inc)record.sessionEpoch+=u.$inc.sessionEpoch;
  if(u.$unset)delete record.reset;
  return {modifiedCount:1};
 }
};
globalThis.__visitinglinkMongo=Promise.resolve({db:()=>({collection:key=>key==='auth_settings'?auth:{async insertOne(){},async findOne(){return null}}})});
globalThis.__visitinglinkIndexes=Promise.resolve();
globalThis.fetch=async(url,opts)=>{
 assert.equal(url,'https://api.resend.com/emails');
 const msg=JSON.parse(opts.body);
 assert.deepEqual(msg.to,[username.toLowerCase()]);
 token=msg.text.split('/reset#')[1].slice(0,64);mailCount++;
 return Response.json({id:'test'});
};
const loginRoute=await import('../app/api/auth/route.js');
const resetRoute=await import('../app/api/recovery/route.js');
const url='http://localhost:3000/api/';
const post=(route,path,values)=>route.POST(new Request(url+path,{method:'POST',headers:{origin:'http://localhost:3000','content-type':'application/json'},body:JSON.stringify(values)}));
const login=p=>post(loginRoute,'auth',{role:'admin',username:username.toUpperCase(),password:p});
const recovery=body=>post(resetRoute,'recovery',body);
const session=async cookie=>(await loginRoute.GET(new Request(url+'auth?me=1',{headers:{cookie}}))).json();
assert.equal((await login(password+'bad')).status,401);
const success=await login(password);
assert.equal(success.status,200);
const cookie=success.headers.get('set-cookie').split(';')[0];
assert.ok((await session(cookie)).authenticated);
assert.equal((await recovery({action:'request',email:'ignored@example.test'})).status,200);
assert.equal((await recovery({action:'request'})).status,200);
assert.equal(mailCount,1);assert.ok(token);assert.notEqual(record.reset.hash,token);
const replacement=randomBytes(24).toString('hex');
const approve=t=>recovery({action:'approve',password:replacement,token:t});
assert.equal((await approve('0'.repeat(64))).status,400);
assert.equal((await approve(token)).status,200);
assert.equal((await approve(token)).status,400);
assert.equal((await session(cookie)).authenticated,false);
assert.equal((await login(password)).status,401);
assert.equal((await login(replacement)).status,200);
console.log('PASS initial .env login, session, single-use email verification, password replacement and old session invalidation (mock MongoDB and Resend).');
