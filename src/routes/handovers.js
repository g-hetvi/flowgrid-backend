import {z} from 'zod';
import {col} from '../db.js';
import {id,text,ok,findOne,page,pageQuery,listFilter} from '../http.js';
import {handoverScope} from '../domain.js';
import {createHandover,decideHandover} from '../services/handovers.js';
const q=pageQuery.extend({status:z.enum(['PENDING','ACCEPTED','REJECTED','CANCELLED']).optional()});
const decision=z.object({reason:text(500).optional()}).strict().default({});
export function handoverRoutes(route){
  route('post','/api/handovers','COMPANY','Create handover request for a specific capacity',async(req,res)=>ok(res,await createHandover(req.company._id,req.data),201),{body:z.object({parcelId:id,capacityId:id,note:text(500).optional()}).strict(),status:201});
  route('get','/api/handovers/incoming','COMPANY','Incoming requests',async(req,res)=>ok(res,await page(col('handovers'),listFilter({receiverCompanyId:req.company._id},req.filters,['trackingNumber','origin','destination']),req.filters)),{query:q});
  route('get','/api/handovers/outgoing','COMPANY','Outgoing requests',async(req,res)=>ok(res,await page(col('handovers'),listFilter({senderCompanyId:req.company._id},req.filters,['trackingNumber','origin','destination']),req.filters)),{query:q});
  route('get','/api/handovers/history','COMPANY','Decided handover history',async(req,res)=>ok(res,await page(col('handovers'),{$and:[handoverScope(req.company._id),{status:{$ne:'PENDING'}},listFilter({},req.filters,['trackingNumber','origin','destination'])]},req.filters)),{query:q});
  route('get','/api/handovers/:id','COMPANY','Handover details',async(req,res)=>ok(res,await findOne(col('handovers'),{_id:req.params.id,...handoverScope(req.company._id)})));
  route('patch','/api/handovers/:id/accept','COMPANY','Accept incoming request and reserve capacity',async(req,res)=>ok(res,await decideHandover(req.company._id,req.params.id,true,req.data.reason)),{body:decision});
  route('patch','/api/handovers/:id/reject','COMPANY','Reject incoming request',async(req,res)=>ok(res,await decideHandover(req.company._id,req.params.id,false,req.data.reason)),{body:decision});
}
