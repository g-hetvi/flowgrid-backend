import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
const dir=new URL('../src/routes/',import.meta.url);
const expected=JSON.parse(readFileSync(new URL('../endpoint-manifest.json',import.meta.url),'utf8'));
test('all 73 requested method/path definitions are present without duplicates',()=>{
  const actual=[];
  for(const name of readdirSync(dir).filter(n=>n.endsWith('.js'))){const source=readFileSync(new URL(name,dir),'utf8');for(const m of source.matchAll(/\b(route|a)\('(get|post|put|patch|delete)','([^']+)'/g)){actual.push(`${m[2].toUpperCase()} ${m[1]==='a'?'/api/admin':''}${m[3].replace(/:([a-zA-Z]+)/g,'{$1}')}`);}}
  assert.equal(actual.length,73);assert.equal(new Set(actual).size,73);assert.deepEqual(actual.sort(),expected.map(x=>`${x.method} ${x.path}`).sort());
});
test('all platform admin API registrations use ADMIN authorization',()=>{const s=readFileSync(new URL('admin.js',dir),'utf8');assert.match(s,/route\(method,base\+path,'ADMIN',summary,handler,opts\)/);assert.equal(expected.filter(x=>x.role==='ADMIN').length,34);});
