'use client';
import {useEffect,useRef,useState} from 'react';
import {api} from '@/lib/client/api';
export default function Reset(){
  const token=useRef(''),[message,M]=useState(''),[busy,B]=useState(false),[done,D]=useState(false);
  useEffect(()=>{if(location.hash){token.current=location.hash.slice(1);history.replaceState(null,'','/reset')}},[]);
  async function submit(event){
    event.preventDefault();
    const form=new FormData(event.currentTarget),password=form.get('password');
    if(password!==form.get('confirm')||password.trim().length<12)return M('Use at least 12 characters and match both passwords.');
    B(true);
    try{await api('/api/recovery',{method:'POST',body:JSON.stringify({action:'approve',token:token.current,password})});token.current='';D(true);M('Password changed. Sign in again on each device.')}
    catch(e){M(e.message)}finally{B(false)}
  }
  return <main className="reset-panel"><small>Visitinglink</small><h1>Super Admin recovery</h1>
    {!done&&<form onSubmit={submit}>
      <label>New password · 12 or more characters<input type="password" autoComplete="new-password" name="password" required minLength={12} maxLength={128}/></label>
      <label>Confirm password<input type="password" autoComplete="new-password" name="confirm" required maxLength={128}/></label>
      <button className="vl-submit" disabled={busy}>Approve & change password</button>
    </form>}
    <p role="status">{message}</p><a href="/">Back to login</a>
  </main>
}
