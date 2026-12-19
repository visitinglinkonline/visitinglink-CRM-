'use client';

import { useEffect, useState } from 'react';
import {api} from '@/lib/client/api';
import Portraits from './Portraits';

const MODES = [
  ['admin', 'Super Admin'],
  ['subadmin', 'Basic Admin'],
  ['sales', 'Sales'],
  ['teamlead', 'Manager'],
  ['team', 'Developer'],
  ['designer','Graphic Designer'],
];

export default function Login({ web, intro = false, skip, busy, error, onLogin }) {
  const [recovery,R]=useState(''),[requesting,Q]=useState(false);
  async function recover(){
    Q(true);
    try{
      const result=await api('/api/recovery',{method:'POST',body:JSON.stringify({action:'request'})});
      R(result.sent?'Check your registered email. The verification link expires in 15 minutes.':'A link is already active. Check your inbox or spam folder, or request another after 15 minutes.');
    }
    catch(e){R(e.message)}finally{Q(false)}
  }
  const [mode, setMode] = useState('admin');
  const [username, setUsername] = useState('');
  const [memberId, setMemberId] = useState('');
  const [useUsername, setUseUsername] = useState(false);
  const [secret, setSecret] = useState('');
  const [visible, setVisible] = useState(false);
  const isOwnerAdmin = mode === 'admin';
  const [members,setMembers]=useState([]);
  const [listError,listFail]=useState('');
  const [refresh,reload]=useState(0);
  useEffect(()=>{
    if(isOwnerAdmin||useUsername||intro)return;
    const controller=new AbortController();
    listFail('');
    api('/api/auth?members=1',{signal:controller.signal})
      .then(result=>{if(!controller.signal.aborted)setMembers(result.members||[])})
      .catch(err=>{if(!controller.signal.aborted)listFail(err.message)});
    return ()=>controller.abort();
  },[mode,refresh,useUsername,intro,isOwnerAdmin]);
  const matching = members.filter(member => (member.accessRole==='team'&&member.role==='Graphic Designer'?'designer':member.accessRole)===mode);
  const secretLabel = isOwnerAdmin ? 'Password' : 'PIN';

  function submit(event) {
    event.preventDefault();
    if (busy) return;
    const account = isOwnerAdmin || useUsername ? { username: username.trim() } : { memberId };
    onLogin({ role: mode==='designer'?'team':mode, loginType:mode, ...account, ...(isOwnerAdmin ? { password: secret } : { pin: secret }) });
  }

  function chooseMode(role) {
    if (role === mode) return;
    setMode(role);R('');listFail('');
    setUsername('');
    setMemberId('');
    setSecret('');
    setVisible(false);
    setUseUsername(false);
  }

  return (
    <main className="vl-entry">
      <Portraits web={web} intro={intro} skip={skip} />
      {!intro && <section className="vl-entry-panel" aria-labelledby="welcome">
        <div className="vl-signin">
          <h1 id="welcome">Visitinglink sign in</h1>
          <p>Choose your role to sign in.</p>
          <div className="vl-roles" role="group" aria-label="Login role">
            {MODES.map(([value, label]) => (
              <button key={value} type="button" disabled={busy} aria-pressed={value === mode}
                onClick={() => chooseMode(value)}>{label}</button>
            ))}
          </div>
          {!isOwnerAdmin&&!useUsername&&<div className="forgot-owner">
            {listError&&<p role="alert">{listError}</p>}
            <button type="button" onClick={()=>reload(n=>n+1)}>Refresh team list</button>
          </div>}
          <form id="vlLoginForm" onSubmit={submit}>
            <div className="vl-field">
              <div className="vl-field-label">
                <label htmlFor="vl-account">{isOwnerAdmin ? 'Admin email' : useUsername ? 'Username' : 'Team member'}</label>
                {!isOwnerAdmin && <button type="button" disabled={busy} onClick={() => setUseUsername(!useUsername)}>
                  {useUsername ? 'Select by name' : 'Use username'}
                </button>}
              </div>
              {isOwnerAdmin || useUsername ? (
                <input type={isOwnerAdmin?"email":"text"} name="username" id="vl-account" required autoComplete="username" autoCapitalize="none"
                  placeholder={isOwnerAdmin?"Enter your admin email":"Enter your username"} value={username} onChange={event => setUsername(event.target.value)} />
              ) : (
                <select id="vl-account" required value={memberId} onChange={event => setMemberId(event.target.value)}>
                  <option value="">{matching.length ? 'Select your name' : 'No members for this role'}</option>
                  {matching.map(member => <option key={member.id} value={member.id}>{member.name} · {member.role}</option>)}
                </select>
              )}
            </div>
            <div className="vl-field">
              <label htmlFor="vl-secret">{secretLabel}</label>
              <div className="vl-secret">
                <input id="vl-secret" required name={isOwnerAdmin ? 'password' : 'pin'}
                  type={visible ? 'text' : 'password'} inputMode={isOwnerAdmin ? 'text' : 'numeric'}
                  autoComplete={isOwnerAdmin ? 'current-password' : 'off'} autoCapitalize="none"
                  placeholder={isOwnerAdmin ? 'Enter your password' : 'Enter your PIN'}
                  value={secret} onChange={event => setSecret(event.target.value)} />
                <button type="button" aria-label={(visible ? 'Hide ' : 'Show ') + secretLabel} onClick={() => setVisible(!visible)}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" aria-hidden="true">
                    <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                    <circle cx="12" cy="12" r="3" />
                    {visible && <path d="m3 3 18 18" />}
                  </svg>
                </button>
              </div>
            </div>
            {error && <div className="vl-entry-error" role="alert">{error}</div>}
            <button className="vl-submit" disabled={busy} type="submit">{busy ? 'Signing in…' : 'Sign in'}</button>
          </form>
          {isOwnerAdmin&&<div className="forgot-owner"><button disabled={requesting} type="button" onClick={recover}>{requesting?'Requesting link…':'Forgot password?'}</button><p role="status">{recovery}</p></div>}
        </div>
      </section>}
    </main>
  );
}
