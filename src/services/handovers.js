import {col,doc,now,tx} from '../db.js';
import {requireThat,findOne} from '../http.js';
import {compatible,canEditParcel} from '../domain.js';
import {activity,tracking} from './events.js';
export async function createHandover(companyId,{parcelId,capacityId,note},matchingId=null){return tx(async s=>{
  const p=await findOne(col('parcels'),{_id:parcelId,ownerCompanyId:companyId},s);requireThat(canEditParcel(p),409,'Parcel is not available for a handover');const c=await findOne(col('capacities'),{_id:capacityId},s);requireThat(compatible(p,c),409,'Capacity no longer matches parcel');await findOne(col('companies'),{_id:c.companyId,status:'ACTIVE'},s);
  if(matchingId){const m=await findOne(col('jobs'),{_id:matchingId,companyId,parcelId,status:'COMPLETED',type:'MATCHING'},s);requireThat(m.results.some(x=>x.capacityId===capacityId),409,'Capacity is not in matching results');}
  // Touch capacity in transaction to serialize concurrent modifications/removal with new requests.
  await col('capacities').updateOne({_id:c._id},{$inc:{requestRevision:1}},{session:s});
  const h=doc({parcelId,trackingNumber:p.trackingNumber,capacityId,matchingId,senderCompanyId:companyId,receiverCompanyId:c.companyId,origin:p.origin,destination:p.destination,weightKg:p.weightKg,requestedSlots:1,note:note||null,status:'PENDING'});
  await col('handovers').insertOne(h,{session:s});await col('parcels').updateOne({_id:p._id},{$set:{status:'HANDOVER_PENDING',updatedAt:now()}},{session:s});await tracking(p._id,companyId,'HANDOVER_PENDING','Handover requested',p.origin,s);
  await activity(companyId,'HANDOVER_SENT','Handover request sent',s,h._id);await activity(c.companyId,'HANDOVER_RECEIVED','Incoming handover request',s,h._id);return h;
});}
export async function decideHandover(companyId,id,accept,reason){return tx(async s=>{
  const h=await findOne(col('handovers'),{_id:id,receiverCompanyId:companyId},s);requireThat(h.status==='PENDING',409,'Request already decided');const p=await findOne(col('parcels'),{_id:h.parcelId,status:'HANDOVER_PENDING'},s);
  if(accept){const c=await findOne(col('capacities'),{_id:h.capacityId,companyId},s);await findOne(col('companies'),{_id:h.senderCompanyId,status:'ACTIVE'},s);requireThat(compatible(p,c),409,'Capacity no longer available or compatible');const r=await col('capacities').updateOne({_id:c._id,active:true,availableSlots:{$gte:1},availableWeightKg:{$gte:p.weightKg}},{$inc:{availableSlots:-1,availableWeightKg:-p.weightKg},$set:{updatedAt:now()}},{session:s});requireThat(r.modifiedCount===1,409,'Capacity already booked');}
  const status=accept?'ACCEPTED':'REJECTED', parcelStatus=accept?'ASSIGNED':'MATCHING';const updated=await col('handovers').findOneAndUpdate({_id:h._id},{$set:{status,decisionAt:now(),reason:reason||null,updatedAt:now()}},{session:s,returnDocument:'after'});await col('parcels').updateOne({_id:p._id},{$set:{status:parcelStatus,assignedCompanyId:accept?companyId:null,updatedAt:now()}},{session:s});await tracking(p._id,companyId,parcelStatus,accept?'Handover accepted; carrier assigned':'Handover rejected',p.origin,s);await activity(h.senderCompanyId,`HANDOVER_${status}`,`Handover ${status.toLowerCase()}`,s,h._id);await activity(companyId,`HANDOVER_${status}`,`Handover ${status.toLowerCase()}`,s,h._id);return updated;
});}
