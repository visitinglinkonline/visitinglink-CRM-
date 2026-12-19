// Local Visitinglink launcher. Run in the project root, even if the script is in Downloads.
const fs=require('node:fs'), path=require('node:path'), crypto=require('node:crypto')
const {spawn,spawnSync}=require('node:child_process')
const stop=msg=>{console.error('CRM CHECK | '+msg);process.exit(1)}
if (!fs.existsSync('app/crm.html')||!fs.existsSync('build.mjs'))stop('WRONG_FOLDER - open Terminal in the CRM folder containing package.json.')
if (process.env.VERCEL||process.env.NODE_ENV==='production')stop('LOCAL_ONLY - use this only for local development.')
const load=name=>{try{return require(require.resolve(name,{paths:[process.cwd()]}))}catch{stop('DEPENDENCIES - run npm ci in this folder.')}}
const {parse}=load('dotenv')
const env={...process.env,NODE_ENV:'development'}
const files=['.env.development.local','.env.local','.env.development','.env']
const layers=files.filter(f=>fs.existsSync(f)).map(f=>[f,parse(fs.readFileSync(f))])
const present=s=>typeof s==='string'&&s.trim()!==''
function resolve(k){
 const list=[['shell',env],...layers].filter(([,v])=>present(v[k]))
 if(list.length){
  const [file,values]=list[0]
  env[k]=values[k]
  console.log(k+' configured via '+file)
 }else delete env[k]
}
for(const k of ['SESSION_SECRET','ADMIN_USERNAME','ADMIN_PASSWORD','MONGODB_URI','MONGO_URI','MONGODB_DB','MONGO_DB'])resolve(k)
if(!env.SESSION_SECRET){
 const dest='.env.development.local'
 if(fs.existsSync(dest)&&!fs.lstatSync(dest).isFile())stop('CHECK_ENV_FILE')
 const key=crypto.randomBytes(32).toString('hex')
 const original=fs.existsSync(dest)?fs.readFileSync(dest,'utf8'):''
 const add='\nSESSION_SECRET='+key+'\n'
 if(parse(original+add).SESSION_SECRET!==key)stop('ENV_FORMAT - review quotes in .env.development.local.')
 fs.appendFileSync(dest,add,{mode:0o600})
 env.SESSION_SECRET=key
 console.log('Created a private session key in '+dest+'. Keep it private.')
}
if(!env.ADMIN_USERNAME)stop('ADMIN_USERNAME missing. Check your original .env.local or .env.')
if(!env.MONGODB_URI&&!env.MONGO_URI)stop('DB_CONFIG - MONGODB_URI missing. Restore your original database settings.')
if(!env.ADMIN_PASSWORD)console.warn('CRM CHECK | ADMIN_PASSWORD missing. An existing database password may still work.')
if(fs.existsSync('.next/dev/lock'))console.log('If Next reports a lock, stop the old dev server with Control+C.')
if(spawnSync(process.execPath,['build.mjs'],{env,stdio:'inherit'}).status!==0)stop('BUILD_FAILED')
const port=3217, url='http://127.0.0.1:'+port
const server=spawn(process.execPath,[path.resolve('node_modules/next/dist/bin/next'),'dev','--hostname','127.0.0.1','--port',String(port)],{env,stdio:'inherit'})
server.on('exit',code=>process.exit(code??0))
server.on('error',()=>stop('START_FAILED'))
process.on('SIGINT',()=>server.kill('SIGINT'))
;(async()=>{
 for(let n=0;n<35;n++){
  await new Promise(r=>setTimeout(r,900))
  try{
   const res=await fetch(url+'/api/health',{signal:AbortSignal.timeout(25000)})
   const status=await res.json()
   if(!status.ok){
    const tips={
      DB_CONNECT:'Check that MongoDB is running and accepts this Mac’s network connection.',
      DB_AUTH:'Check the database username and password in the MongoDB connection string.',
      DB_PERMISSION:'Check the database user permissions for this database.',
      DB_DNS:'Check the database hostname and DNS connection.',
      DB_URI:'Check the format of the MongoDB connection string.',
      SESSION_CONFIG:'Check the local session setting and restart the launcher.'
    }
    console.error('CRM CHECK | '+(/^[A-Z_]+$/.test(status.code)?status.code:'HEALTH_FAILED'),tips[status.code]||'Check the database configuration and restart.')
    return
   }
   console.log('CRM CHECK | SESSION + DATABASE OK | '+url+'/crm')
   if(process.platform==='darwin')spawn('open',[url+'/crm'],{stdio:'ignore'})
   return
  }catch{}
 }
 console.error('CRM CHECK | SERVER_NOT_READY - check port 3217 and the Next.js output.')
})()
