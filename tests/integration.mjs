// Run against a running API + worker + seeded admin. Creates test records in the configured database.
import 'dotenv/config';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
const base=process.env.TEST_API_URL||'http://localhost:8080';
async function call(method,path,token,body,expected=200){const r=await fetch(base+path,{method,headers:{...(token?{Authorization:`Bearer ${token}`} : {}),...(body!==undefined?{'Content-Type':'application/json'}:{})},...(body!==undefined?{body:JSON.stringify(body)}:{})});const text=await r.text();assert.equal(r.status,expected,`${method} ${path}: ${text}`);return r.headers.get('content-type')?.includes('json')?JSON.parse(text):text;}
const wait=ms=>new Promise(r=>setTimeout(r,ms));
test('registration, approval, role isolation, matching, handover, tracking, reporting and logout',{timeout:120000},async()=>{
  assert.ok(process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD,'Seed admin first; configure .env');
  const {accessToken:admin}=await call('POST','/api/auth/login',null,{email:process.env.ADMIN_EMAIL,password:process.env.ADMIN_PASSWORD});
  const suffix=randomUUID().slice(0,8), password='Integration-test-password-2026';
  async function register(label){const email=`${label.toLowerCase()}-${suffix}@example.test`;const credentials={email,password};const {company}=await call('POST','/api/auth/register',null,{companyName:label+' '+suffix,contactPerson:'Test User',phone:'123456789',address:'Test address',...credentials},201);await call('POST','/api/auth/login',null,credentials,403);await call('PATCH',`/api/admin/companies/${company.id}/approve`,admin);const {accessToken}=await call('POST','/api/auth/login',null,credentials);return {company,accessToken,credentials};}
  const a=await register('Sender'),b=await register('Carrier'),c=await register('Unrelated');
  await call('GET','/api/admin/dashboard',a.accessToken,undefined,403);await call('GET','/api/dashboard',admin,undefined,403);
  const time=h=>new Date(Date.now()+h*3600000).toISOString();
  const origin=`Heilbronn ${suffix}`,destination=`Stuttgart ${suffix}`;
  const capacity=await call('POST','/api/capacities',b.accessToken,{origin,destination,vehicleType:'VAN',totalSlots:1,totalWeightKg:10,maxParcelSize:'LARGE',startAt:time(1),endAt:time(2),pricePerParcel:4.5},201);
  const makeParcel=()=>call('POST','/api/parcels',a.accessToken,{name:'Demo Parcel',sender:'Sender',receiver:'Receiver',origin,destination,size:'MEDIUM',weightKg:5,deadline:time(4)},201);
  const parcel=await makeParcel();await call('GET',`/api/parcels/${parcel.id}`,c.accessToken,undefined,404);
  const match=await call('POST','/api/matching/search',a.accessToken,{parcelId:parcel.id},202);let result;
  for(let i=0;i<60;i++){result=await call('GET',`/api/matching/${match.id}`,a.accessToken);if(result.status==='COMPLETED'||result.status==='FAILED')break;await wait(1000);}
  assert.equal(result.status,'COMPLETED',JSON.stringify(result));assert.ok(result.results.some(x=>x.capacityId===capacity.id));
  await call('GET',`/api/matching/${match.id}`,c.accessToken,undefined,404);
  const h=await call('POST',`/api/matching/${match.id}/request`,a.accessToken,{capacityId:capacity.id},201);
  await call('PATCH',`/api/handovers/${h.id}/accept`,a.accessToken,{},404);await call('PATCH',`/api/handovers/${h.id}/accept`,admin,{},403);
  const parcel2=await makeParcel();const h2=await call('POST','/api/handovers',a.accessToken,{parcelId:parcel2.id,capacityId:capacity.id},201);
  const accepted=await call('PATCH',`/api/handovers/${h.id}/accept`,b.accessToken,{});assert.equal(accepted.status,'ACCEPTED');
  await call('PATCH',`/api/handovers/${h2.id}/accept`,b.accessToken,{},409);await call('PATCH',`/api/handovers/${h2.id}/reject`,b.accessToken,{reason:'No capacity'});
  const cap=await call('GET',`/api/capacities/${capacity.id}`,b.accessToken);assert.equal(cap.availableSlots,0);assert.equal(cap.availableWeightKg,5);
  const assigned=await call('GET',`/api/parcels/${parcel.id}`,b.accessToken);assert.equal(assigned.assignedCompanyId,b.company.id);assert.equal(assigned.status,'ASSIGNED');
  await call('PATCH',`/api/parcels/${parcel.id}/status`,a.accessToken,{status:'IN_TRANSIT'},403);
  await call('PATCH',`/api/parcels/${parcel.id}/status`,b.accessToken,{status:'IN_TRANSIT',location:origin});await call('POST',`/api/tracking/${parcel.id}/events`,b.accessToken,{message:'Parcel at hub',location:'Hub'},201);await call('PATCH',`/api/parcels/${parcel.id}/status`,b.accessToken,{status:'DELIVERED',location:destination});
  const history=await call('GET',`/api/tracking/${parcel.id}/history`,a.accessToken);assert.ok(history.items.some(x=>x.status==='DELIVERED'));
  const report=await call('GET','/api/admin/reports/export?type=parcels',admin);assert.ok(report.includes('trackingNumber'));const health=await call('GET','/api/admin/monitoring/health',admin);assert.equal(health.status,'UP');
  await call('POST','/api/auth/logout',a.accessToken);await call('GET','/api/auth/me',a.accessToken,undefined,401);
});
