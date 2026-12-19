import {activeIds,overlaps} from './participants.js';
const allowed = ['Confirmed','Follow-up','Completed','Cancelled'];
const bad = (error,status=400)=>({error,status});
export function book(state, user, input, visible) {
  const a = input || {};
  const previous = state.appointments.find(v=>v.id===a.id);
  if(a.id&&!previous) return bad('Meeting no longer available.',409);
  const owner = user.memberId || 'admin';
  if (previous && !['admin','subadmin','teamlead'].includes(user.role) &&
      previous.createdBy!==owner && previous.host!==owner) return bad('Only the organiser, host or manager can change this meeting.',403);
  if(previous && previous.version!==a.version) return bad('Meeting changed. Refresh the calendar.',409);
  const text = (key,max=180)=>typeof a[key]==='string'?a[key].trim().slice(0,max):'';
  const row={title:text('title'),client:text('client'),place:text('place'),link:text('link',2048),
    date:text('date'),time:text('time'),duration:Number(a.duration),status:text('status'),
    host:text('host'),leadId:text('leadId'),taskId:text('taskId')};
  if(!row.title||!allowed.includes(row.status)||!Number.isInteger(row.duration)||row.duration<5||row.duration>720||
     !/^\d{4}-\d\d-\d\d$/.test(row.date)||!Number.isFinite(Date.parse(row.date))||
     new Date(row.date).toISOString().slice(0,10)!==row.date||!/^([01]\d|2[0-3]):[0-5]\d$/.test(row.time)) return bad('Check the meeting details.');
  if(row.link) {
    try {const url=new URL(row.link); if(url.protocol!=='https:'||url.username||url.password) throw Error(); row.link=url.href;}
    catch {return bad('Use an HTTPS meeting link.')}
  }
  if(row.host!=='admin'&&!state.team.some(m=>m.id===row.host&&m.active!==false)) return bad('Select an active host.');
  row.attendees=activeIds(state,a.attendees===undefined ? previous?.attendees||[] : a.attendees,row.host);
  if(!row.attendees) return bad('Choose active team members for the invitation.');
  for (const [key,list] of [['leadId','leads'],['taskId','tasks']]) {
    if(previous?.[key]&&!visible[list].some(x=>x.id===previous[key])) row[key]=previous[key];
    else if(row[key]&&!visible[list].some(x=>x.id===row[key])) return bad('Linked record unavailable.',403);
  }
  row.contactOrderId='';
  if(row.status==='Confirmed' && state.appointments.some(v=>v!==previous&&v.status==='Confirmed'&&overlaps(row,v)))
    return bad('A participant already has an appointment at this time.',409);
  if(['Confirmed','Follow-up'].includes(row.status) && [...(state.teamPosts||[]).filter(p=>p.kind==='meeting'),...(state.helpBookings||[])].some(p=>overlaps(row,p)))
    return bad('A participant has a team meeting or correction at this time.',409);
  if(previous) Object.assign(previous,row,{version:previous.version+1});
  else state.appointments.push({...row,id:crypto.randomUUID(),createdBy:owner,version:1});
}

// Keep legacy CSV and call-log follow dates visible on the shared calendar.
export function reconcile(state) {
  const live=new Map(), owners=new Map(), used=new Set(state.appointments.map(v=>v.id));
  for(const m of state.team) if(m.active!==false) for(const id of m.assignedLeadIds||[]) owners.set(id,m.id);
  for(const v of state.appointments) {
    if(v.status==='Tentative') v.status='Follow-up';
    if(v.leadId&&['Confirmed','Follow-up'].includes(v.status)){
      if(!live.has(v.leadId))live.set(v.leadId,[]);
      live.get(v.leadId).push(v);
    }
  }
  for(const lead of state.leads){
    const meetings=live.get(lead.id)||[];
    const archived=['Lost','Archived'].includes(lead.stage);
    const closed=archived||['Converted','Converted / Payment Done'].includes(lead.stage);
    if(closed||meetings.some(v=>v.status==='Confirmed'))lead.follow=lead.followTime='';
    let pending=meetings.find(v=>v.status==='Follow-up');
    for(const v of meetings){
      if(archived||(v.status==='Follow-up'&&(closed||v!==pending||(!lead.follow&&(v.fromLead||meetings.some(x=>x.status==='Confirmed')))))){
        v.status='Cancelled';v.version++;
      }
    }
    if(closed||!lead.follow||!/^\d{4}-\d{2}-\d{2}$/.test(lead.follow))continue;
    const time=/^([01]\d|2[0-3]):[0-5]\d$/.test(lead.followTime)?lead.followTime:'11:00';
    const host=owners.get(lead.id)||'admin';
    if(!pending){
      pending={id:'follow-'+lead.id+'-'+meetings.length+'-'+(lead.followCount||0)+'-'+lead.follow,version:1,
        status:'Follow-up',fromLead:true,createdBy:'admin',host,leadId:lead.id,taskId:'',
        title:lead.service||'Sales call',client:lead.name||lead.company||'Lead',duration:15,date:lead.follow,time,link:'',place:'Phone'};
      if(used.has(pending.id))pending.id+='-'+state.appointments.length;
      state.appointments.push(pending);
    }else if(pending.fromLead&&(pending.date!==lead.follow||pending.time!==time||pending.host!==host)){
      Object.assign(pending,{date:lead.follow,time,host,version:pending.version+1});
    }
    pending.followCount=lead.followCount||0;
  }
}
export function recordAttempt(lead,result,by,at){
  lead.followCount=Number(lead.followCount||0)+1;
  lead.followHistory=[{number:lead.followCount,result,by,at},...(lead.followHistory||[])];
}
export function linkMeeting(state,user,item,old){
  const v=state.appointments.find(x=>x.id===item.id)||state.appointments.at(-1);
  const lead=state.leads.find(l=>l.id===v.leadId);
  const result=item.result;
  if(result&&!['Picked','No answer','Confirmed','Missed','Cancelled','Not interested','Held'].includes(result))return bad('Choose a valid outcome.');
  if(old?.leadId&&old.leadId!==v.leadId&&old.status==='Follow-up'){
    const former=state.leads.find(l=>l.id===old.leadId);
    if(former) former.follow=former.followTime='';
  }
  v.fromLead=false;
  if(result){
    const valid={
      'Picked':['Follow-up','Follow-up'],'No answer':['Follow-up','Follow-up'],
      'Confirmed':['Follow-up','Confirmed'],'Missed':['Confirmed','Follow-up'],'Held':['Confirmed','Completed']
    }[result];
    if(!old||(valid?(old.status!==valid[0]||v.status!==valid[1]):v.status!=='Cancelled'))return bad('Choose a valid next step.');
  }
  if(result&&old){
    const at=new Date().toISOString();
    v.outcomes=[{at,result,date:old.date,time:old.time,by:user.name},...(old.outcomes||[])];
    if(old.status==='Follow-up'&&result!=='Cancelled'){
      v.followCount=Number(old.followCount||0)+1;
      if(lead){
        recordAttempt(lead,result,user.name,at);
        lead.lastCallPicked=result==='No answer'?'not_picked':'picked';
        lead.callStatus=result==='No answer'?'no_answer':'connected';
        lead.lastCallAt=at;lead.callAttempts=Number(lead.callAttempts||0)+1;
        lead.callHistory=[{id:crypto.randomUUID(),status:result,at},...(lead.callHistory||[])].slice(0,50);
      }
    }
  }
  if(!lead)return;
  if(result==='Not interested'){
    if(['Converted','Converted / Payment Done'].includes(lead.stage))return bad('Converted clients cannot be archived here.');
    if(!['admin','subadmin','sales'].includes(user.role)||!state.team.some(m=>m.id===user.memberId&&m.assignedLeadIds.includes(lead.id))&&user.role==='sales')return bad('Sales access required',403);
    lead.stage='Archived';lead.archivedAt=new Date().toISOString();
  }
  if(v.status==='Follow-up'){
    if(state.appointments.some(x=>x!==v&&x.leadId===lead.id&&['Confirmed','Follow-up'].includes(x.status)))return bad('Open the existing appointment for this lead.',409);
    if(['Converted / Payment Done','Converted','Archived'].includes(lead.stage))return bad('Use an active lead for follow-up.');
    lead.follow=v.date;lead.followTime=v.time;lead.stage='Follow-up';v.followCount=lead.followCount||0;
  }else{
    if(old?.status==='Follow-up'||v.status==='Confirmed')lead.follow=lead.followTime='';
    if(lead.stage==='Follow-up'||(v.status==='Confirmed'&&lead.stage==='New Lead'))lead.stage='Contacted';
    if(v.status==='Confirmed') for(const x of state.appointments)if(x.leadId===lead.id&&x.status==='Follow-up'){x.status='Cancelled';x.version++;}
  }
}
