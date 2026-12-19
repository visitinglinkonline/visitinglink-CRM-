import {database} from '../lib/server/db.js'
export const BUCKET={
 async get(_id){
  const {db}=await database()
  const row=await db.collection('portal_store').findOne({_id})
  return row?{etag:row.etag,json:()=>JSON.parse(row.body)}:null
 },
 async put(_id,body,{onlyIf}){
  const {db}=await database(), collection=db.collection('portal_store')
  const row={_id,body,etag:crypto.randomUUID()}
  if(onlyIf.etagMatches)return (await collection.replaceOne({_id,etag:onlyIf.etagMatches},row)).matchedCount>0
  try{await collection.insertOne(row);return true}catch(e){if(e.code===11000)return false;throw e}
 }
}
