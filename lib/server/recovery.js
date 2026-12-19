import {randomBytes,createHash,scryptSync} from 'node:crypto';
import {APP_ID} from './db.js';
const owner={appId:APP_ID,key:'owner-admin'};
const digest=token=>createHash('sha256').update(token).digest('hex');
const inboxAddress=()=>String(process.env.ADMIN_USERNAME||'').trim().toLowerCase();
export async function requestReset(auth,send=fetch){
  const {WEB_PUBLIC_URL,RESEND_API_KEY,RESET_FROM_EMAIL}=process.env;
  const inbox=inboxAddress();
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(inbox))throw Error('Invalid account email');
  if(!WEB_PUBLIC_URL||!RESEND_API_KEY||!RESET_FROM_EMAIL)throw Error('Recovery not configured');
  const origin=new URL(WEB_PUBLIC_URL);
  const dev=process.env.NODE_ENV!=='production'&&origin.protocol==='http:'&&['localhost','127.0.0.1','[::1]'].includes(origin.hostname);
  if(!dev&&origin.protocol!=='https:')throw Error('HTTPS required');
  const now=new Date(), token=randomBytes(32).toString('hex');
  const reset={inbox,hash:digest(token),expires:new Date(+now+900000)};
  await auth.updateOne(owner,{$setOnInsert:{...owner,sessionEpoch:0}},{upsert:true});
  const claimed=await auth.updateOne({...owner,$or:[{'reset.expires':{$lte:now}},{reset:{$exists:false}}]},{$set:{reset}});
  if(!claimed.modifiedCount)return false;
  const url=origin.origin+'/reset#'+token;
  try{
    const res=await send('https://api.resend.com/emails',{
      method:'POST',headers:{Authorization:'Bearer '+RESEND_API_KEY,'Content-Type':'application/json'},
      body:JSON.stringify({from:RESET_FROM_EMAIL,to:[inbox],subject:'Visitinglink · Verify your email to reset your password',
        text:['A password reset was requested for the Visitinglink Super Admin.','If this was you, open the link below and confirm your new password within 15 minutes.',url,'If you did not request this, ignore this message. Your current password is unchanged.'].join('\n\n')}),
      signal:AbortSignal.timeout(10000)});
    if(!res.ok)throw Object.assign(Error('Delivery failed'),{mailStatus:res.status});
    return true;
  }catch(err){await auth.updateOne({...owner,'reset.hash':reset.hash},{$unset:{reset:''}});throw Object.assign(Error('Delivery failed'),{mailStatus:err.mailStatus||'network'})}
}
export async function approveReset(auth,token,password){
  if(typeof token!=='string'||!/^[a-f0-9]{64}$/.test(token)||typeof password!=='string'||password.trim().length<12||password.length>128)return false;
  const query={...owner,'reset.inbox':inboxAddress(),'reset.hash':digest(token),'reset.expires':{$gt:new Date()}};
  if(!await auth.findOne(query,{projection:{_id:1}}))return false;
  const passwordSalt=randomBytes(16).toString('hex'),passwordHash=scryptSync(password.trim(),passwordSalt,64).toString('hex');
  const result=await auth.updateOne({...query,'reset.expires':{$gt:new Date()}},{$set:{passwordHash,passwordSalt,updatedBy:'Owner email approval',updatedAt:new Date().toISOString()},$inc:{sessionEpoch:1},$unset:{reset:''}});
  return result.modifiedCount===1;
}
