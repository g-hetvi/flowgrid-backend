import { col, doc } from '../db.js';
export async function activity(companyId,type,message,session,refId=null) { await col('activities').insertOne(doc({companyId,type,message,refId}),{session}); }
export async function tracking(parcelId,companyId,status,message,location,session) { await col('events').insertOne(doc({parcelId,companyId,status,message,location:location||null}),{session}); }
export async function history(parcelId,q) { return col('events').find({parcelId}).sort({createdAt:-1,_id:1}).skip(q.page*q.size).limit(q.size).toArray(); }
