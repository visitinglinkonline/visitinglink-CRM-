'use client';
import {useEffect,useState} from 'react';
import {api} from '@/lib/client/api';
import {Modal,Field} from './ui';
const post=body=>api('/api/backups',{method:'POST',body:JSON.stringify(body)});
export default function Backup({restore,onClose}){
 const [rows,R]=useState([]),[id,I]=useState(''),[file,F]=useState(null),[busy,B]=useState(false),[message,M]=useState('');
 useEffect(()=>{post({action:'list'}).then(r=>R(r.rows)).catch(e=>M(e.message))},[]);
 async function submit(e){
   e.preventDefault();
   const password=new FormData(e.currentTarget).get('password');
   if(restore&&!confirm('Restore these records and sign out all sessions?'))return;
   B(true);
   try{
     if(restore){
       await post({action:'restore',id,password,file:id?undefined:JSON.parse(await file.text())});
       window.location.reload();
     }else{
       const result=await post({action:'download',password});
       const a=document.createElement('a');
       a.href=URL.createObjectURL(new Blob([JSON.stringify(result.file)],{type:'application/octet-stream'}));
       a.download='Visitinglink-'+new Date().toISOString().slice(0,10)+'.vlbackup';
       a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);onClose();
     }
   }catch(err){M(err instanceof SyntaxError?'Choose a valid encrypted backup.':err.message)}finally{B(false)}
 }
 return <Modal title={restore?'Restore Web data':'Encrypted backup'} onClose={onClose}>
   <form className="vault-form" onSubmit={submit}>
   <p>{restore?'Restore clients, team, tasks, appointments and finance from a snapshot. Existing bills are retained. Everyone will be signed out.':'Download current Web records, including bills. Keep the server backup key separately.'}</p>
   <small>{rows.length?'Latest server snapshot · '+new Date(rows[0].createdAt).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})+' IST':'No server snapshot available yet.'}</small>
   {restore&&<><Field label="Restore from"><select value={id} onChange={e=>I(e.target.value)}><option value="">Encrypted file</option>{rows.map(row=><option key={row._id} value={row._id}>{row._id} · Revision {row.revision}</option>)}</select></Field>
    {!id&&<input type="file" accept=".vlbackup" required onChange={e=>F(e.target.files?.[0])}/>}</>}
   <Field label="Super Admin password"><input type="password" name="password" autoComplete="current-password" required/></Field>
   {message&&<p role="alert">{message}</p>}
   <button className="btn dark" disabled={busy}>{restore?'Restore & sign out':'Download backup'}</button>
   </form></Modal>
}
