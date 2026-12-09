import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,copyFileSync,readFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=new URL('../',import.meta.url);
test('native setup generates matching strong credentials and preserves existing .env',()=>{
 const dir=mkdtempSync(join(tmpdir(),'flowgrid-'));try{copyFileSync(new URL('.env.example',root),join(dir,'.env.example'));
 const script=fileURLToPath(new URL('scripts/setup-local.js',root));const run=()=>spawnSync(process.execPath,[script],{cwd:dir,encoding:'utf8'});assert.equal(run().status,0);const first=readFileSync(join(dir,'.env'),'utf8');const pass=first.match(/^RABBIT_PASSWORD=(.+)$/m)[1];assert.match(pass,/^FG-[a-f0-9]{36}$/);assert.ok(first.includes('amqp://flowgrid:'+pass+'@'));assert.match(first,/^ADMIN_PASSWORD=FG-[a-f0-9]{36}$/m);assert.equal(run().status,0);assert.equal(readFileSync(join(dir,'.env'),'utf8'),first);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
test('no Docker files, local console and launch commands are included',()=>{for(const name of ['Dockerfile','compose.yaml','.dockerignore'])assert.ok(!existsSync(new URL(name,root)));const pkg=JSON.parse(readFileSync(new URL('package.json',root),'utf8'));for(const name of ['setup:local','mongo:local','start:local'])assert.ok(pkg.scripts[name]);for(const name of ['index.html','admin.js','style.css'])assert.ok(existsSync(new URL('public/admin/'+name,root)));});
