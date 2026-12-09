import {existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {MongoClient} from 'mongodb';
import {config} from '../src/config.js';
import {openRabbit,QUEUE} from '../src/services/jobs.js';
if(!existsSync('.env')){console.error('Run npm run setup:local first.');process.exit(1);}
async function check(){
 const db=new MongoClient(config.mongoUrl,{serverSelectionTimeoutMS:5000});
 try{await db.connect();const hello=await db.db('admin').command({hello:1});if(!hello.setName&&hello.msg!=='isdbgrid')throw Error('MongoDB needs a replica set (or sharded cluster) for transactions.');if(!hello.isWritablePrimary&&hello.msg!=='isdbgrid')throw Error('MongoDB is not a writable primary yet.');console.log('MongoDB ready.');}finally{await db.close();}
 const broker=await openRabbit();try{const ch=await broker.createChannel();await ch.assertQueue(QUEUE,{durable:true});await ch.close();console.log('RabbitMQ ready.');}finally{await broker.close();}
 const response=await fetch(new URL('/api/overview',config.rabbitManagement),{headers:{Authorization:'Basic '+Buffer.from(`${config.rabbitUser}:${config.rabbitPassword}`).toString('base64')},signal:AbortSignal.timeout(5000)});if(!response.ok)throw Error(`RabbitMQ management API returned HTTP ${response.status}. Enable rabbitmq_management and check credentials.`);console.log('RabbitMQ management ready.');
}
const children=[];let shutting=false;
function stop(code=0){if(shutting)return;shutting=true;process.exitCode=code;for(const child of children){if(child.exitCode===null&&!child.killed)child.kill();}}
process.on('SIGINT',()=>stop());process.on('SIGTERM',()=>stop());
function launch(file){const child=spawn(process.execPath,[file],{stdio:'inherit'});children.push(child);child.on('error',e=>{console.error(e.message);stop(1);});child.on('exit',(code,signal)=>{if(!shutting){console.error(`${file} stopped (${code??signal}); stopping remaining processes.`);stop(code||1);}});return child;}
try{await check();const seed=spawn(process.execPath,['scripts/seed-admin.js'],{stdio:'inherit'});children.push(seed);const code=await new Promise((resolve,reject)=>{seed.once('error',reject);seed.once('exit',resolve);});if(code!==0)throw Error('Administrator setup failed. Check .env.');if(!shutting){launch('src/server.js');launch('src/worker.js');console.log(`Admin console: http://localhost:${config.port}/admin/\nSwagger: http://localhost:${config.port}/docs\nKeep this terminal open; Ctrl+C stops API and worker.`);}}catch(e){console.error('Startup check failed:',e.message);console.error('See README.md for MongoDB and RabbitMQ setup.');stop(1);}
