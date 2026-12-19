import 'server-only';
import {accessFailure} from '../accessFailure.js';
import {database,logActivity} from '@/lib/server/db';
import {requestReset,approveReset} from '@/lib/server/recovery';
import {json,bodyOf} from '@/lib/server/http';
import {clearSessionCookie} from '@/lib/server/auth';
export async function POST(request){
  if(!request.headers.get('content-type')?.startsWith('application/json'))return json({error:'Invalid request'},400);
  try{
    const body=await bodyOf(request),{auth}=await database();
    if(body.action==='request'){
      const sent=await requestReset(auth);
      return json({ok:true,sent});
    }
    if(body.action==='approve'&&await approveReset(auth,body.token,body.password)){
      await logActivity('owner_reset','Super Admin',{});
      return json({ok:true},200,{'set-cookie':clearSessionCookie()});
    }
    return json({error:'This reset link is invalid or expired. Request a fresh link.'},400);
  }catch(error){return accessFailure(error,'auth.recovery')}
}
