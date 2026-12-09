import { z } from 'zod';
import { zodToJsonSchema } from 'zod-to-json-schema';
export class HttpError extends Error { constructor(status, message, code='REQUEST_ERROR') { super(message); this.status=status; this.code=code; } }
export const requireThat = (condition,status,message,code) => { if (!condition) throw new HttpError(status,message,code); };
export const fail = (status,message,code) => { throw new HttpError(status,message,code); };
export const findOne = async (collection,filter,session) => { const row=await collection.findOne(filter,{session}); requireThat(row,404,'Resource not found','NOT_FOUND'); return row; };
export const sanitize = (key,value) => key === '_id' ? value : ['passwordHash','tokenHash','resetToken','secret'].includes(key) ? undefined : value;
export const publicDoc = ({_id,passwordHash,tokenHash,...rest}) => ({id:_id,...rest});
export const output = value => Array.isArray(value)?value.map(output):value instanceof Date?value:value && typeof value==='object'?Object.fromEntries(Object.entries(value).flatMap(([k,v])=>['passwordHash','tokenHash','resetToken','secret'].includes(k)?[]:[[k==='_id'?'id':k,output(v)]])):value;
export const ok = (res,data,status=200) => res.status(status).json(output(data));
export const text = (max=200) => z.string().trim().min(1).max(max);
export const id = z.string().uuid();
export const email = z.string().trim().email().max(254).transform(v=>v.toLowerCase());
export const password = z.string().min(12).max(128);
export const isoDate = z.string().datetime({offset:true}).transform(s=>new Date(s));
export const pageQuery = z.object({page:z.coerce.number().int().min(0).max(10000).default(0),size:z.coerce.number().int().min(1).max(100).default(20),search:z.string().trim().max(100).optional(),status:z.string().max(40).optional(),sortBy:z.enum(['createdAt','deadline','updatedAt','startAt']).default('createdAt')}).strict();
export const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
export function listFilter(base,q,fields=[]) { const f={...base}; if(q.status) f.status=q.status; if(q.search && fields.length) f.$and=[...(f.$and||[]),{$or:fields.map(k=>({[k]:{$regex:escapeRegex(q.search),$options:'i'}}))}]; return f; }
export async function page(collection,filter,q,projection) {
  const sortBy=q.sortBy || 'createdAt'; const sort={[sortBy]:sortBy==='deadline'||sortBy==='startAt'?1:-1,_id:1};
  const [items,total]=await Promise.all([collection.find(filter,{projection}).sort(sort).skip(q.page*q.size).limit(q.size).toArray(),collection.countDocuments(filter)]);
  return {items,total,page:q.page,size:q.size};
}
export function routeRegistry(app,authenticate,authLimiter) {
  const spec={openapi:'3.0.3',info:{title:'FlowGrid API',version:'1.0.0',description:'Courier capacity sharing. Login returns a revocable bearer accessToken. Company registration requires administrator approval.'},servers:[{url:'/'}],components:{securitySchemes:{bearerAuth:{type:'http',scheme:'bearer'}}},paths:{}};
  const routes=[];
  const jsonSchema=s=>{const a=zodToJsonSchema(s,{target:'openApi3',$refStrategy:'none'}); delete a.$schema; return a;};
  function route(method,path,role,summary,handler,{body,query,status=200,limit=false,tag,contentType='application/json'}={}) {
    const pathSpec=path.replace(/:([A-Za-z]+)/g,'{$1}'); const params=[...path.matchAll(/:([A-Za-z]+)/g)].map(m=>({name:m[1],in:'path',required:true,schema:{type:'string',format:'uuid'}}));
    if(query){const qs=jsonSchema(query);for(const [name,schema] of Object.entries(qs.properties||{})) params.push({name,in:'query',required:(qs.required||[]).includes(name),schema});}
    const operation={tags:[tag||path.split('/').slice(2,role==='ADMIN'?4:3).join('/')],summary,security:role==='PUBLIC'?[]:[{bearerAuth:[]}],parameters:params,responses:{[status]:{description:'Success',content:{[contentType]:{schema:contentType==='text/csv'?{type:'string'}:{}}}},400:{description:'Validation error'},401:{description:'Unauthenticated'},403:{description:'Forbidden'},404:{description:'Not found'},409:{description:'Conflict'},429:{description:'Rate limit'},503:{description:'Dependency unavailable'}}};
    if(body) operation.requestBody={required:true,content:{'application/json':{schema:jsonSchema(body)}}};
    (spec.paths[pathSpec]??={})[method]=operation; routes.push({method:method.toUpperCase(),path:pathSpec,role,summary});
    const middleware=[]; if(limit) middleware.push(authLimiter); if(role!=='PUBLIC') middleware.push(authenticate(role));
    app[method](path,...middleware,async(req,res)=>{ for(const k of Object.keys(req.params)) id.parse(req.params[k]); req.data=body?body.parse(req.body):{}; req.filters=query?query.parse(req.query):{}; await handler(req,res); });
  }
  return {route,spec,routes};
}
export function errorHandler(err,req,res,next) {
  if(res.headersSent) return next(err);
  if(err instanceof z.ZodError) return res.status(400).json({error:{code:'VALIDATION_ERROR',message:'Invalid request',details:err.issues.map(i=>({path:i.path.join('.'),message:i.message}))}});
  if(err.code===11000) return res.status(409).json({error:{code:'DUPLICATE',message:'Resource already exists'}});
  if(err instanceof HttpError) return res.status(err.status).json({error:{code:err.code,message:err.message}});
  if(err instanceof SyntaxError && err.status===400) return res.status(400).json({error:{code:'INVALID_JSON',message:'Invalid JSON'}});
  if(err.status===413) return res.status(413).json({error:{code:'PAYLOAD_TOO_LARGE',message:'Request too large'}});
  console.error(err); res.status(500).json({error:{code:'INTERNAL_ERROR',message:'Internal server error'}});
}
