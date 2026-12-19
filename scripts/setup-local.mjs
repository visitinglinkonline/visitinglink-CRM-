// Run from the CRM root. Never print secret values or change a configured login.
import {existsSync, readFileSync, writeFileSync, appendFileSync} from 'node:fs'
import {randomBytes} from 'node:crypto'
import {parse} from 'dotenv'

if (!existsSync('app/crm.html') || !existsSync('package.json')) {
  throw new Error('Run setup from the Visitinglink CRM folder containing package.json.')
}
if (process.env.VERCEL || process.env.NODE_ENV === 'production') {
  throw new Error('Set SESSION_SECRET in your hosting environment. Local setup is for development only.')
}
const layers=['.env.development.local','.env.local','.env.development','.env']
const files=layers.map(path=>({path,values:existsSync(path)?parse(readFileSync(path)): {}}))
const source=k=>files.find(f=>Object.hasOwn(f.values,k))
const value=k=>String(process.env[k]??source(k)?.values[k]??'').trim()
const key='SESSION_SECRET'
if (!value(key)) {
  if(Object.hasOwn(process.env,key))throw new Error('An empty shell variable overrides the env files. Run unset SESSION_SECRET and retry.')
  const existing=files.find(f=>f.values[key]?.trim())
  if(existing)throw new Error('A blank SESSION_SECRET in '+source(key).path+' hides a configured value in '+existing.path+'. Remove only the empty setting and restart.')
  const path=source(key)?.path==='.env.development.local'?'.env.development.local':'.env.local'
  const secret=randomBytes(32).toString('hex')
  const line=key+'='+secret+'\n'
  if(!existsSync(path))writeFileSync(path,line,{mode:0o600,flag:'wx'})
  else {
    const original=readFileSync(path,'utf8')
    const blank=/^[ \t]*(?:export[ \t]+)?SESSION_SECRET[ \t]*=[ \t]*(?:""|'')?[ \t]*(?:#[^\r\n]*)?(?=\r?$)/gm
    if(original.match(blank)?.length===1){
      writeFileSync(path,original.replace(blank,line.trim()))
    }else if(!Object.hasOwn(parse(original),key)){
      appendFileSync(path,'\n'+line)
    }else throw new Error('Review duplicate or malformed SESSION_SECRET lines in '+path+'. No changes made.')
  }
  if(parse(readFileSync(path))[key]!==secret)throw new Error('Could not verify local session configuration.')
  console.log('Created a private session key in '+path+'. Keep this file local.')
}else console.log('Session configuration found. Existing key retained.')
const missing=['ADMIN_USERNAME','ADMIN_PASSWORD','MONGODB_URI'].filter(k=>!value(k)&&!(k==='MONGODB_URI'&&value('MONGO_URI')))
if(missing.length)console.warn('Check local setup in .env.local before first admin login: '+missing.join(', ')+'. Use the existing database and credentials.')
