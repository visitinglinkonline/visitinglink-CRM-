import {activeIds,overlaps,personId} from './participants.js';
const bad=(error,status=400)=>({error,status});
const clean=v=>typeof v==='string'?v.trim():'';
export function updateBoard(state,user,op){
 const admin=user.role==='admin';
 if(!admin&&(op.type!=='publishPost'||op.kind!=='meeting'||!Array.isArray(op.attendees)))
   return bad('Only Super Admin can publish to everyone or remove posts.',403);
 const board=state.teamPosts??=[];
 if(op.type==='removePost'){
   const i=board.findIndex(p=>p.id===op.id);
   if(i<0)return bad('Post no longer available.',404);
   board.splice(i,1);return {state};
 }
 const kind=op.kind,title=clean(op.title),message=clean(op.message);
 if(!['meeting','announcement'].includes(kind)||!title||title.length>120||message.length>2000)return bad('Check the title and message.');
 const post={id:crypto.randomUUID(),kind,title,message,author:user.name,createdAt:new Date().toISOString()};
 if(kind==='meeting'){
   const date=clean(op.date),time=clean(op.time),duration=Number(op.duration);
   const start=Date.parse(date+'T'+time+':00+05:30');
   if(!/^\d{4}-\d\d-\d\d$/.test(date)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)||!Number.isFinite(start)||new Date(start+19800000).toISOString().slice(0,10)!==date||start<=Date.now()||![15,30,45,60,90,120].includes(duration))return bad('Choose a future meeting time in IST.');
   let url;
   try{url=new URL(clean(op.link))}catch{return bad('Enter the complete meeting link.')}
   if(url.protocol!=='https:'||url.username||url.password||url.href.length>2048)return bad('Use a valid HTTPS meeting link.');
   Object.assign(post,{date,time,duration,link:url.href,start,host:personId(user)});
   if(op.attendees!==undefined){
     const attendees=activeIds(state,op.attendees,post.host);
     if(!attendees?.length)return bad('Select at least one active teammate.');
     post.attendees=attendees;
   }
   const busy=[...board.filter(p=>p.kind==='meeting'),...(state.helpBookings||[]),...state.appointments.filter(a=>a.status==='Confirmed')];
   if(busy.some(b=>overlaps(post,b)))return bad('A participant has a meeting or correction at that time.',409);
 }
 board.unshift(post);return {state};
}
export function updateMember(state,user,op){
 if(user.role!=='admin')return bad('Super Admin required.',403);
 const m=op.member||{},i=state.team.findIndex(t=>t.id===m.id);
 if(op.type==='deleteMember'){
   if(i<0)return bad('Member not found.',404);
   if(state.helpBookings?.some(b=>b.host===m.id&&b.status==='Confirmed'))return bad('Close this member’s booked corrections before deleting.',409);
   state.team.splice(i,1);
   for(const t of state.tasks){
    if(t.assignee===m.id)t.assignee='';
    t.assignees=(t.assignees||[]).filter(id=>id!==m.id);
   }
   return {state};
 }
 if(op.edit&&i<0)return bad('Member no longer exists.',404);
 if(!op.edit&&i>=0)return bad('This member already exists.',409);
 const name=clean(m.name),username=clean(m.username),pinHash=m.pinHash||state.team[i]?.pinHash;
 if(m.id==='admin'||!name||!clean(m.id)||!['team','sales','teamlead','subadmin'].includes(m.accessRole)||!/^[a-f0-9]{64}$/i.test(pinHash||''))return bad('Check member name, role and PIN.');
 if(username&&state.team.some(t=>t.id!==m.id&&clean(t.username).toLowerCase()===username.toLowerCase()))return bad('That username is taken.',409);
 const member={...m,name,username,pinHash,active:true,assignedLeadIds:state.team[i]?.assignedLeadIds||[]};
 delete member.pin;
 if(i<0)state.team.push(member);else state.team[i]=member;
 return {state};
}
