// Starts a separate development-only MongoDB replica set in this project folder.
import {spawn} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';
import {createConnection} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import {MongoClient} from 'mongodb';
import 'dotenv/config';
const host='127.0.0.1',port=27017;
const inUse=await new Promise(r=>{const s=createConnection({host,port});s.once('connect',()=>{s.destroy();r(true)});s.once('error',()=>r(false));s.setTimeout(1500,()=>{s.destroy();r(true)});});
if(inUse){console.error('Port 27017 is already in use. Do not start a second MongoDB. Use the existing replica set or stop the conflicting local service. See README.');process.exit(1);}
const dbpath=resolve('.local-data','mongo');mkdirSync(dbpath,{recursive:true});
const child=spawn(process.env.MONGOD_PATH||'mongod',['--dbpath',dbpath,'--replSet','rs0','--bind_ip',host,'--port',String(port)],{stdio:'inherit',windowsHide:false});
let stopped=false,client;
child.on('error',e=>{console.error('Cannot start mongod. Install MongoDB Server and add its bin directory to PATH or set MONGOD_PATH in .env:',e.message);process.exitCode=1;stopped=true;});
child.on('exit',code=>{stopped=true;if(code)process.exitCode=code;});
let shutting=false;function stop(){if(shutting)return;shutting=true;stopped=true;void client?.close();if(child.pid&&!child.killed)child.kill();}
process.on('SIGINT',stop);process.on('SIGTERM',stop);
try{
  const deadline=Date.now()+60000;let ready=false,initialized=false;
  while(!stopped&&Date.now()<deadline){
    try{
      client=new MongoClient(`mongodb://${host}:${port}/?directConnection=true`,{serverSelectionTimeoutMS:1500,connectTimeoutMS:1500});await client.connect();const admin=client.db('admin');
      if(!initialized){try{await admin.command({replSetGetStatus:1});initialized=true;}catch(e){if(e.code!==94&&e.codeName!=='NotYetInitialized')throw e;await admin.command({replSetInitiate:{_id:'rs0',members:[{_id:0,host:'localhost:27017'}]}});initialized=true;}}
      const hello=await admin.command({hello:1});if(hello.setName==='rs0'&&hello.isWritablePrimary){ready=true;break;}
    }catch(e){if(initialized&&e.codeName==='Unauthorized')throw e;}
    finally{await client?.close();client=null;}
    await delay(1000);
  }
  if(ready){console.log('\nFLOWGRID MONGODB READY — replica set rs0, port 27017. Keep this terminal open.\n');}
  else if(!stopped){throw Error('MongoDB did not become a writable primary. Check the logs above.');}
}catch(e){console.error(e.message);process.exitCode=1;stop();}
