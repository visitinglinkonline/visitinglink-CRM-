import {chat} from '../../backend/chat.js'
import site from '../../dist/server/index.js'
import {BUCKET} from '../../backend/db.js'
import {safePost} from '../../backend/access.js'
import {readSession} from '../../lib/server/auth.js'
import {dispatch} from '../../lib/server/gateway.js'
import * as project from '../../lib/server/services/project.js'
export const runtime='nodejs'
export const dynamic='force-dynamic'
async function run(req:Request){
 const path=new URL(req.url).pathname
 if(req.method==='POST'){
  if(path==='/project')return dispatch(req,project.POST,'project')
  if(!safePost(req)||!await readSession(req))return new Response(null,{status:403})
  if(path==='/task-thread')return chat(req)
 }
 if(!['/','/index.html','/crm','/crm.html','/crm-mobile','/assignments','/task-thread','/sales.webp','/project.webp','/examples.webp','/vendor/jspdf.js','/vendor/html2canvas.js','/vendor/portal-pdf.js'].includes(path))return new Response(null,{status:404})
 return site.fetch(req,{BUCKET})
}
export const GET=run
export const POST=run
