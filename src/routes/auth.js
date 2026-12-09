import {z} from 'zod';
import {col,doc,now,tx} from '../db.js';
import {email,password,text,ok,requireThat,findOne} from '../http.js';
import {hashPassword,verifyPassword,token,digest} from '../security.js';
import {config} from '../config.js';
import {activity} from '../services/events.js';
import {sendReset} from '../services/mail.js';
export function authRoutes(route) {
  route('post','/api/auth/register','PUBLIC','Register courier company',async(req,res)=>{
    const {password:pw,companyName,contactPerson,email,phone,address}=req.data; const passwordHash=await hashPassword(pw);
    const company=doc({name:companyName,contactPerson,email,phone,address,status:'PENDING'});
    const user=doc({name:contactPerson,email,passwordHash,role:'COMPANY',companyId:company._id,active:true});
    await tx(async s=>{await col('companies').insertOne(company,{session:s});await col('users').insertOne(user,{session:s});await activity(company._id,'REGISTRATION','Company registered; awaiting approval',s,company._id);}); ok(res,{company,user,message:'Registration submitted. Wait for admin approval.'},201);
  },{body:z.object({companyName:text(),contactPerson:text(),email,password,phone:text(40),address:text(500)}).strict(),status:201,limit:true});
  route('post','/api/auth/login','PUBLIC','Login user or admin',async(req,res)=>{
    const user=await col('users').findOne({email:req.data.email}); const valid=await verifyPassword(req.data.password,user?.passwordHash); requireThat(valid&&user?.active,401,'Invalid email or password','INVALID_CREDENTIALS');
    if(user.role==='COMPANY'){const c=await col('companies').findOne({_id:user.companyId,status:'ACTIVE'}); requireThat(c,403,'Company approval required or company inactive','COMPANY_INACTIVE');}
    const accessToken=token(), expiresAt=new Date(Date.now()+config.sessionHours*3600000); await col('sessions').insertOne({_id:digest(accessToken),userId:user._id,expiresAt,createdAt:now()});ok(res,{accessToken,tokenType:'Bearer',expiresAt,user});
  },{body:z.object({email,password:z.string().min(1).max(128)}).strict(),limit:true});
  route('get','/api/auth/me','ANY','Get logged-in user details',async(req,res)=>ok(res,{user:req.user,company:req.company||null}));
  route('post','/api/auth/forgot-password','PUBLIC','Request password reset',async(req,res)=>{
    const user=await col('users').findOne({email:req.data.email,active:true});
    if(user){const raw=token(); await col('resets').insertOne({_id:digest(raw),userId:user._id,expiresAt:new Date(Date.now()+30*60000),createdAt:now()});try{await sendReset(user.email,raw);}catch(err){console.error('Reset email delivery failed');await col('resets').deleteOne({_id:digest(raw)});}}
    ok(res,{message:'If the account exists, a reset link will be sent.'});
  },{body:z.object({email}).strict(),limit:true});
  route('post','/api/auth/reset-password','PUBLIC','Reset password with one-time token',async(req,res)=>{
    const hash=await hashPassword(req.data.password); await tx(async s=>{const reset=await col('resets').findOneAndDelete({_id:digest(req.data.token),expiresAt:{$gt:now()}},{session:s});requireThat(reset,400,'Reset token is invalid or expired','INVALID_RESET');const r=await col('users').updateOne({_id:reset.userId,active:true},{$set:{passwordHash:hash,updatedAt:now()}},{session:s});requireThat(r.matchedCount,400,'Reset token is invalid or expired');await col('resets').deleteMany({userId:reset.userId},{session:s});await col('sessions').deleteMany({userId:reset.userId},{session:s});});ok(res,{message:'Password reset. Please log in again.'});
  },{body:z.object({token:z.string().regex(/^[A-Za-z0-9_-]{43}$/),password}).strict(),limit:true});
  route('post','/api/auth/logout','ANY','Logout and revoke bearer session',async(req,res)=>{await col('sessions').deleteOne({_id:req.session._id});ok(res,{message:'Logged out'});});
}
