import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';

export function configured(){return /^[a-f0-9]{64}$/i.test(process.env.WEB_BACKUP_KEY||'')}
const aad=Buffer.from('visitinglink-web-studio/v1');
function key(){
  if(!configured())throw Error('Backup key missing');
  return Buffer.from(process.env.WEB_BACKUP_KEY,'hex');
}
export function seal(payload){
  const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);
  cipher.setAAD(aad);
  const encrypted=Buffer.concat([cipher.update(gzipSync(JSON.stringify(payload))),cipher.final()]);
  return {format:'vl-backup-1',iv:iv.toString('base64'),data:encrypted.toString('base64'),tag:cipher.getAuthTag().toString('base64')};
}
export function unseal(file){
  if(file?.format!=='vl-backup-1')throw Error('Unknown backup');
  const decipher=createDecipheriv('aes-256-gcm',key(),Buffer.from(file.iv,'base64'),{authTagLength:16});
  decipher.setAAD(aad);
  decipher.setAuthTag(Buffer.from(file.tag,'base64'));
  const bytes=Buffer.concat([decipher.update(Buffer.from(file.data,'base64')),decipher.final()]);
  const record=JSON.parse(gunzipSync(bytes,{maxOutputLength:64*1024*1024}));
  if(!record.payload||!Array.isArray(record.payload.team))throw Error('Invalid records');
  return record;
}
export function mergeProtected(current,payload){
  const restored=structuredClone(payload);
  for(const k of ['documents']){
    const rows=current[k]||[],ids=new Set(rows.map(r=>r.id));
    restored[k]=[...rows,...(restored[k]||[]).filter(r=>!ids.has(r.id))];
  }
  return restored;
}
export async function snapshot(db,record,reason='daily',web=false){
  if(!configured()||!record?.revision)return;
  const now=new Date(),day=new Date(+now+19800000).toISOString().slice(0,10);
  const archive=db.collection(web?'vl_web_backups':'vl_encrypted_backups');
  const id=reason==='daily'?day:reason+'-'+record.revision;
  const previous=await archive.findOne({_id:id},{projection:{revision:1}});
  if(previous?.revision>=record.revision)return;
  const file=seal({payload:record.payload,revision:record.revision,createdAt:now});
  const row={revision:record.revision,createdAt:now,expiresAt:new Date(+now+30*86400000),file};
  if(previous)await archive.updateOne({_id:id,revision:previous.revision},{$set:row});
  else await archive.updateOne({_id:id},{$setOnInsert:row},{upsert:true});
}
