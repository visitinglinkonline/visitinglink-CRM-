import {randomBytes} from 'node:crypto';
import {randomInt,createHmac} from 'node:crypto';
import 'server-only';
import {readSession} from '../auth.js';
import {mutateState,readState} from '../db.js';
import {bodyOf,json} from '../http.js';
import {indiaDate} from '../../categories.js';
import {designers,canReview,viewer} from '../shared.js';
import {overlaps} from '../participants.js';

const valid=t=>typeof t==='string'&&/^(?:[a-f0-9]{64}|[A-Za-z0-9_-]{16})$/.test(t);
const invitation=(s,token)=>valid(token)&&s.helpInvites?.find(l=>l.token===token&&l.expires>Date.now()&&designers(s).some(d=>d.id===l.host));
const start=a=>Date.parse(a.date+'T'+a.time+':00+05:30');
export function slots(state,host,date){
  const busy=[...state.appointments,...(state.helpBookings||[]),...(state.teamPosts||[]).filter(p=>p.kind==='meeting')];
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||date<indiaDate()||date>indiaDate(Date.now()+13*86400000))return [];
  const hours=process.env.CORRECTION_HOURS||'10-18';
  const [from,to]=/^([01]?\d|2[0-3])-([01]?\d|2[0-4])$/.test(hours)?hours.split('-').map(Number):[10,18];
  const result=[];
  for(let i=from*2;i<to*2;i++){
    const time=String(Math.floor(i/2)).padStart(2,'0')+(i%2?':30':':00');
    const a={date,time,host,duration:30};
    if(start(a)>Date.now()&&!busy.some(b=>overlaps(a,b)))result.push(time);
  }
  return result;
}
export async function GET(request){
  const q=new URL(request.url).searchParams;
  const {payload:main}=await readState();
  const link=invitation(main,q.get('token'));
  if(!link)return json({error:'This booking link has expired or was used. Ask the team for a new link.'},410);
  const days=Array.from({length:14},(_,i)=>indiaDate(Date.now()+86400000*i)).map(date=>({date,times:slots(main,link.host,date)}));
  return json({days});
}
export async function POST(request){
  const body=await bodyOf(request);
  const publicBooking=body.action==='book';
  const user=publicBooking?null:await readSession(request);
  if(!publicBooking&&!user)return json({error:'Please sign in.'},401);
  if(publicBooking&&!valid(body.token))return json({error:'Invalid link.'},400);
  const result=await mutateState(user?.name||'Customer booking',async state=>{
    const now=Date.now();
    state.helpBookings||=[];
    state.helpInvites=(state.helpInvites||[]).filter(l=>l.expires>now);
    if(body.action==='invite'){
      if(user.role==='team'&&body.host&&body.host!==user.memberId)return {error:'Use your own correction link.',status:403};
      const host=user.role==='team'?user.memberId:body.host;
      if(!designers(state).some(m=>m.id===host))return {error:'Choose an active designer.',status:400};
      if(state.helpInvites.filter(l=>l.by===viewer(user)).length>=100)return {error:'Too many unused links. Please contact your administrator.',status:429};
      const token=randomBytes(12).toString('base64url');
      state.helpInvites.push({token,host,by:viewer(user),expires:now+7*86400000});
      return {state,response:{payload:{token}}};
    }
    if(publicBooking){
      const link=invitation(state,body.token);
      if(!link)return {error:'This link is no longer available.',status:410};
      const name=String(body.name||'').trim(),purpose=String(body.purpose||'').trim(),phone=String(body.phone||'').trim();
      if(!name||name.length>100||!purpose||purpose.length>800||!/^\+?[0-9]{7,15}$/.test(phone)||typeof body.date!=='string')return {error:'Check your name, phone and requested correction.',status:400};
      if(!slots(state,link.host,body.date).includes(body.time))return {error:'That time is unavailable. Please pick another slot.',status:409};
      const appointment={id:crypto.randomUUID(),client:name,phone,purpose,date:body.date,time:body.time,duration:30,host:link.host,status:'Confirmed',createdAt:new Date().toISOString(),seen:[]};
      state.helpBookings.unshift(appointment);
      state.helpInvites=state.helpInvites.filter(l=>l!==link);
      return {state,response:{payload:{date:appointment.date,time:appointment.time,ok:true}}};
    }
    const booking=state.helpBookings.find(b=>b.id===body.id);
    if(!booking||!canReview(user,booking))return {error:'Booking unavailable.',status:403};
    state.closeTokens=(state.closeTokens||[]).filter(t=>t.expires>now);
    const digest=code=>createHmac('sha256',process.env.SESSION_SECRET).update(JSON.stringify([booking.id,booking.host,code])).digest('hex');
    if(body.action==='issue'){
      if(user.role!=='admin'||booking.status!=='Confirmed')return {error:'Super Admin only',status:403};
      const code=String(randomInt(100000,1000000));
      state.closeTokens=state.closeTokens.filter(t=>t.id!==booking.id);
      state.closeTokens.push({id:booking.id,host:booking.host,digest:digest(code),expires:now+600000,tries:0});
      return {state,response:{payload:{code}}};
    }
    if(!['seen','Completed','Cancelled'].includes(body.action))return {error:'Invalid action.',status:400};
    if(body.action!=='seen'){
      if(booking.status!=='Confirmed')return {error:'This appointment has already been closed.',status:409};
      const token=state.closeTokens.find(t=>t.id===booking.id&&t.host===booking.host);
      if(!token||token.tries>=5)return {error:'Ask Super Admin for a fresh OTP for this booking.',status:403};
      if(!body.code||token.digest!==digest(String(body.code).trim())){
        token.tries++;return {state,response:{payload:{error:'Incorrect OTP. Ask for a new code after five attempts.'}}};
      }
      state.closeTokens=state.closeTokens.filter(t=>t!==token);
      booking.closedBy=viewer(user);booking.closedAt=new Date().toISOString();
      booking.status=body.action;
    }
    booking.seen=[...new Set([...booking.seen,viewer(user)])];
    return {state,response:{payload:{ok:true}}};
  });
  return result.error?json({error:result.error},result.status||400):json(result.payload,result.payload?.error?403:200);
}
