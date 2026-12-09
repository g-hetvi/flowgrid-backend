import {z} from 'zod';
import {col,now,tx} from '../db.js';
import {text,password,ok,findOne,requireThat,page,pageQuery} from '../http.js';
import {hashPassword,verifyPassword} from '../security.js';
import {parcelScope,handoverScope} from '../domain.js';
import {activity} from '../services/events.js';
import {dashboard,countsBy} from '../services/stats.js';
export function companyRoutes(route){
  route('get','/api/dashboard','COMPANY','Company dashboard statistics',async(req,res)=>ok(res,await dashboard(req.company._id)));
  route('get','/api/dashboard/recent-activities','COMPANY','Recent company activities',async(req,res)=>ok(res,await page(col('activities'),{companyId:req.company._id},req.filters)),{query:pageQuery});
  route('get','/api/dashboard/parcel-statistics','COMPANY','Company parcel statistics',async(req,res)=>ok(res,await countsBy('parcels',parcelScope(req.company._id))));
  route('get','/api/companies/me','COMPANY','Own company details',async(req,res)=>ok(res,req.company));
  route('put','/api/companies/me','COMPANY','Update own company profile',async(req,res)=>{const data=req.data; await tx(async s=>{await col('companies').updateOne({_id:req.company._id},{$set:{...data,updatedAt:now()}},{session:s});if(data.contactPerson) await col('users').updateOne({_id:req.user._id},{$set:{name:data.contactPerson,updatedAt:now()}},{session:s});await activity(req.company._id,'PROFILE_UPDATED','Company profile updated',s);});ok(res,await findOne(col('companies'),{_id:req.company._id}));},{body:z.object({name:text(),contactPerson:text(),phone:text(40),address:text(500)}).partial().strict().refine(v=>Object.keys(v).length>0,'Provide at least one field')});
  route('patch','/api/companies/me/password','COMPANY','Change password',async(req,res)=>{requireThat(await verifyPassword(req.data.currentPassword,req.user.passwordHash),400,'Current password is incorrect');const hash=await hashPassword(req.data.newPassword);await tx(async s=>{const r=await col('users').updateOne({_id:req.user._id,passwordHash:req.user.passwordHash},{$set:{passwordHash:hash,updatedAt:now()}},{session:s});requireThat(r.matchedCount,409,'Password changed; log in again');await col('sessions').deleteMany({userId:req.user._id},{session:s});await col('resets').deleteMany({userId:req.user._id},{session:s});});ok(res,{message:'Password changed. Log in again.'});},{body:z.object({currentPassword:z.string().min(1).max(128),newPassword:password}).strict(),limit:true});
}
