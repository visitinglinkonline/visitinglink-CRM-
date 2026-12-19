import 'server-only';
import {readSession,verifyAdminPassword,bumpSessions,clearSessionCookie} from '@/lib/server/auth';
import {database,readState,mutateState,logActivity} from '@/lib/server/db';
import {configured,seal,unseal,snapshot,mergeProtected} from '@/lib/server/vault';
import {json,bodyOf} from '@/lib/server/http';

export async function POST(request){
  const user=await readSession(request);
  if(user?.role!=='admin'||user.memberId)return json({error:'Super Admin required'},403);
  if(!configured())return json({error:'Set WEB_BACKUP_KEY on the server before using backups.'},503);
  const {action,password,file,id}=await bodyOf(request);
  const {db}=await database();
  const archive=db.collection('vl_encrypted_backups');
  if(action==='list'){
    const rows=await archive.find({expiresAt:{$gt:new Date()}},{projection:{createdAt:1,revision:1}}).sort({createdAt:-1}).limit(60).toArray();
    return json({rows});
  }
  if(!password||typeof password!=='string'||!await verifyAdminPassword(password))return json({error:'Incorrect Super Admin password'},403);
  if(action==='download'){
    const {payload,revision}=await readState();
    await logActivity('backup_download',user.name,{revision});
    return json({file:seal({payload,revision,createdAt:new Date()})});
  }
  if(action!=='restore')return json({error:'Invalid action'},400);
  let record;
  try{
    const source=typeof id==='string'&&id?(await archive.findOne({_id:id}))?.file:file;
    record=unseal(source);
  }catch{return json({error:'Invalid backup or encryption key. No records changed.'},400)}
  const result=await mutateState(user.name,async(current,revision)=>{
    if(revision)await snapshot(db,{revision,payload:current},'before-restore');
    return {state:mergeProtected(current,record.payload)};
  });
  if(!result.ok)return json({error:'Restore conflict. Please retry.'},409);
  await bumpSessions(user.name);
  await logActivity('backup_restore',user.name,{source:record.revision});
  return json({ok:true},200,{'set-cookie':clearSessionCookie()});
}
