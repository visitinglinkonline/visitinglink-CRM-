import {useState} from 'react';
import {api} from '@/lib/client/api';
import {meetingContact,invitation,chatNumber} from '@/lib/client/invitation';

export default function Invitation({item,data,orders,host,details=false,dirty=false}){
  const person=meetingContact(item,data,orders);
  const [error,setError]=useState('');
  const [busy,setBusy]=useState(false);
  const [copyStatus,setCopyStatus]=useState('');
  async function copyDraft(){
    try{
      await navigator.clipboard.writeText(invite.whatsapp);
      setCopyStatus('Copied');
    }catch{setCopyStatus('Select the message below and copy it.')}
  }
  if(!person)return null;
  const invite=invitation(item,person,host);
  const restricted=person._phoneRestricted;
  const phone=person.phone;
  const number=chatNumber(phone);
  const share=invite&&item.id&&!dirty;
  const hasPhone=restricted?!!person.phoneLast4:!!number;
  async function access(action){
    if(busy)return;
    const tab=action==='whatsapp'?window.open('about:blank','_blank'):null;
    if(tab)tab.opener=null;
    setError('');setBusy(true);
    try{
      const result=await api(data.web?'/api/sales-access?workspace=web':'/api/sales-access',{method:'POST',body:JSON.stringify({action,leadId:person.id})});
      if(action==='whatsapp'){
        const url=invite.chat(result.phone);
        if(!url)throw Error('Check this contact’s mobile number.');
        if(tab)tab.location.replace(url);else window.location.assign(url);
      }
    }catch(err){tab?.close();setError(err.message)}
    finally{setBusy(false)}
  }
  if(!details&&(!share||(!hasPhone&&!invite.mail)))return null;
  return <div className={'invite-box'+(details?' invite-full':'')} onClick={e=>e.stopPropagation()}>
    {details&&<strong>{person.name||person.company||item.client}</strong>}
    {share&&<div className="invite-buttons">
      {hasPhone&&(restricted?<button type="button" disabled={busy} onClick={()=>access('whatsapp')}>WhatsApp</button>:
        <a href={invite.chat(phone)} target="_blank" rel="noopener noreferrer">WhatsApp</a>)}
      {invite.mail&&<a className="email-action" href={invite.mail}>Email</a>}
    </div>}
    {details&&invite&&(!share?<small>Save the appointment before sharing.</small>:<details><summary>Preview invitation</summary>{hasPhone?<><div className="wa-preview">{invite.paragraphs.map((lines,i)=><p key={i}>{lines.map(([bold,plain],j)=><span key={j}>{bold&&<strong>{bold}</strong>}{bold&&plain?' ':null}{plain}</span>)}</p>)}</div><button type="button" className="btn" onClick={copyDraft}>Copy WhatsApp message</button> <small role="status">{copyStatus}</small>
    {copyStatus.startsWith('Select')&&<textarea readOnly rows={8} value={invite.whatsapp} onFocus={e=>e.target.select()}/>}</>:<p>{invite.message}</p>}</details>)}
    {error&&<small role="alert">{error}</small>}
  </div>
}
