// Use stable record IDs only. Contacts come from the signed-in user's scoped records.
export function meetingContact(item,data,orders=[]) {
  if(item.contactOrderId) return orders.find(o=>o.id===item.contactOrderId);
  const id=item.leadId||data.tasks.find(t=>t.id===item.taskId)?.leadId;
  return id?data.leads.find(l=>l.id===id):undefined;
}

export function chatNumber(value){
  const input=String(value||'').trim();
  if(!/^\+?[\d ()-]+$/.test(input))return '';
  let n=input.replace(/\D/g,'');
  if(n.startsWith('00'))n=n.slice(2);
  else if(!input.startsWith('+')){
    if(n.length===11&&n.startsWith('0'))n=n.slice(1);
    if(n.length===10)n='91'+n;
  }
  return /^[1-9]\d{9,14}$/.test(n)?n:'';
}
const clean=value=>String(value||'').replace(/[\r\n]+/g,' ').trim();
export function greetingFor(name,now=new Date()){
  const hour=new Date(now.getTime()+330*60000).getUTCHours();
  const greeting=hour<5?'Hello':hour<12?'Good Morning':hour<17?'Good Afternoon':'Good Evening';
  const guest=clean(name);
  return greeting+(guest?', '+guest:'');
}

// Desktop uses the chat composer directly, avoiding the intermediate summary.
export function whatsappLink(phone,text,desktop=typeof navigator!=='undefined'&&typeof window!=='undefined'&&!/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent)&&!(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1)){
  const number=chatNumber(phone);
  if(!number)return '';
  const base=desktop?'https://web.whatsapp.com/send?phone='+number+'&text=':'https://wa.me/'+number+'?text=';
  return base+encodeURIComponent(text.replace(/\r\n?/g,'\n'));
}
export function invitation(item,contact,host,now=new Date()){
  const date=new Date(item.date+'T'+item.time+':00+05:30');
  if(!Number.isFinite(date.getTime())||!['Confirmed','Follow-up'].includes(item.status))return null;
  const fmt=opt=>date.toLocaleString('en-IN',{...opt,timeZone:'Asia/Kolkata'});
  const day=fmt({weekday:'long',day:'numeric',month:'long',year:'numeric'});
  const time=fmt({hour:'numeric',minute:'2-digit',hour12:true});
  const title=clean(item.title);
  const guest=clean(contact.name||item.client);
  const subject='Visitinglink | '+title+' · '+day;
  const message=[
    guest?'Hi '+guest+',':'Hello,','',
    item.status==='Confirmed'?'Your appointment with Visitinglink is confirmed.':'We’ve scheduled a follow-up with you.',
    '',title,day+' · '+time+' IST ('+item.duration+' min)',
    host?.name?'With '+clean(host.name):null,
    item.place?'Location: '+clean(item.place):null,
    /^https:\/\//i.test(item.link||'')?'Join here: '+clean(item.link):null,
    '','Please reply if you’d like to reschedule.','','Team Visitinglink'
  ].filter(x=>x!==null).join('\n');
  const email=String(contact.email||'').trim();
  const recipient=/^[a-z\d._+-]+@[a-z\d.-]+\.[a-z]{2,}$/i.test(email)?email:'';
  const mail=recipient?'mailto:'+recipient+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(message.replaceAll('\n','\r\n')):'';
  // Each line has an optional bold prefix and a plain remainder.
  const paragraphs=[
    [[greetingFor(guest,now)]],
    [['',item.status==='Confirmed'?'Your appointment with Visitinglink is confirmed.':'We’ve scheduled a follow-up with you.']],
    [
      title&&[title],
      ['Date:',day],
      ['Time:',time+' IST'],
      item.duration&&['Duration:',item.duration+' min'],
      host?.name&&['With:',clean(host.name)],
      item.place&&['Location:',clean(item.place)]
    ].filter(Boolean),
    /^https:\/\//i.test(item.link||'')&&[['Meeting link:'],['',clean(item.link)]],
    [['','Please reply if you’d like to reschedule.']],
    [['Regards,'],['Team Visitinglink']]
  ].filter(Boolean);
  const whatsapp=paragraphs.map(lines=>lines.map(([bold,plain])=>
    [bold&&'*'+bold.replaceAll('*','∗')+'*',plain].filter(Boolean).join(' ')
  ).join('\n')).join('\n\n');
  const chat=phone=>whatsappLink(phone,whatsapp);
  return {message,mail,chat,paragraphs,whatsapp};
}
