import { randomBytes, scrypt as scryptCallback, timingSafeEqual, createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { col, now } from './db.js';
import { requireThat } from './http.js';
const scrypt=promisify(scryptCallback);
export const token = () => randomBytes(32).toString('base64url');
export const digest = s => createHash('sha256').update(s).digest('hex');
export async function hashPassword(password) { const salt=randomBytes(16).toString('hex'); return `${salt}:${Buffer.from(await scrypt(password,salt,64)).toString('hex')}`; }
export async function verifyPassword(password,hash) {
  const [salt,stored]=(hash||'00000000000000000000000000000000:'+ '00'.repeat(64)).split(':');
  const a=Buffer.from(stored,'hex'), b=Buffer.from(await scrypt(password,salt,64)); return a.length===b.length && timingSafeEqual(a,b) && Boolean(hash);
}
export function authenticate(role) { return async(req,res,next)=>{
  const match=/^Bearer ([A-Za-z0-9_-]{43})$/.exec(req.get('authorization')||''); requireThat(match,401,'Bearer token required','UNAUTHENTICATED');
  const session=await col('sessions').findOne({_id:digest(match[1]),expiresAt:{$gt:now()}}); requireThat(session,401,'Session expired or revoked','UNAUTHENTICATED');
  const user=await col('users').findOne({_id:session.userId,active:true}); requireThat(user,401,'Account is disabled or unavailable','UNAUTHENTICATED');
  requireThat(role==='ANY'||role===user.role,403,'Insufficient permissions','FORBIDDEN');
  if(user.role==='COMPANY') { const company=await col('companies').findOne({_id:user.companyId,status:'ACTIVE'}); requireThat(company,403,'Company is not approved or is inactive','COMPANY_INACTIVE'); req.company=company; }
  req.user=user; req.session=session; next();
}; }
