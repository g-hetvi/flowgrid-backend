import {z} from 'zod';
import {col,doc,now,tx} from '../db.js';
import {id,text,ok,findOne,requireThat} from '../http.js';
import {canEditParcel} from '../domain.js';
import {createHandover} from '../services/handovers.js';
import {activity,tracking} from '../services/events.js';
const scope=req=>({_id:req.params.id,companyId:req.company._id,type:'MATCHING'});
export function matchingRoutes(route){
  route('post','/api/matching/search','COMPANY','Queue matching search for parcel',async(req,res)=>{const job=await tx(async s=>{const p=await findOne(col('parcels'),{_id:req.data.parcelId,ownerCompanyId:req.company._id},s);requireThat(canEditParcel(p)&&p.deadline>now(),409,'Parcel is not eligible for matching');const existing=await col('jobs').findOne({parcelId:p._id,companyId:req.company._id,type:'MATCHING',status:{$in:['QUEUED','RUNNING']}},{session:s});if(existing)return existing;const j=doc({type:'MATCHING',companyId:req.company._id,parcelId:p._id,status:'QUEUED',dispatchState:'PENDING',attempt:1,results:[]});await col('jobs').insertOne(j,{session:s});await col('parcels').updateOne({_id:p._id},{$set:{status:'MATCHING',updatedAt:now()}},{session:s});await tracking(p._id,req.company._id,'MATCHING','Courier matching queued',p.origin,s);await activity(req.company._id,'MATCHING_QUEUED','Courier matching started',s,j._id);return j;});ok(res,{id:job._id,status:job.status},202);},{body:z.object({parcelId:id}).strict(),status:202});
  route('get','/api/matching/:id','COMPANY','Get matching job and results',async(req,res)=>ok(res,await findOne(col('jobs'),scope(req))));
  route('get','/api/matching/:id/partners','COMPANY','Get matched courier companies with eligible capacities',async(req,res)=>{const job=await findOne(col('jobs'),scope(req));requireThat(job.status==='COMPLETED',409,'Matching results are not ready');const partners=Object.values(job.results.reduce((acc,r)=>{(acc[r.companyId]??={companyId:r.companyId,companyName:r.companyName,capacities:[]}).capacities.push(r);return acc;},{}));ok(res,{items:partners,total:partners.length});});
  route('post','/api/matching/:id/request','COMPANY','Request handover from a matching result',async(req,res)=>{const job=await findOne(col('jobs'),scope(req));ok(res,await createHandover(req.company._id,{parcelId:job.parcelId,...req.data},job._id),201);},{body:z.object({capacityId:id,note:text(500).optional()}).strict(),status:201});
}
