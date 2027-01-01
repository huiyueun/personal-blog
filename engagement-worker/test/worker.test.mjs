import {test} from 'node:test';
import assert from 'node:assert/strict';
import {webcrypto,randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {handle} from '../worker.mjs';

globalThis.crypto ??= webcrypto;
const dir=mkdtempSync(join(tmpdir(),'reader-engage-test-')), db=join(dir,'test.sqlite');
const schema=readFileSync(new URL('../schema.sql',import.meta.url),'utf8');
function call(sql,args=[],mode='first'){
  return JSON.parse(execFileSync('python3',['-c',`import sqlite3,json,sys
p,sql,params,mode=sys.argv[1:]
c=sqlite3.connect(p);c.row_factory=sqlite3.Row;c.execute('PRAGMA foreign_keys=ON')
if mode=='script':
 c.executescript(sql);r=None
else:
 a=c.execute(sql,json.loads(params));rows=[dict(x) for x in a.fetchall()];r=rows[0] if mode=='first' and rows else (None if mode=='first' else {'results':rows})
c.commit();print(json.dumps(r))
`,db,sql,JSON.stringify(args),mode],{encoding:'utf8'}));
}
call(schema,[],'script');
call("INSERT INTO articles(id) VALUES('story-2027'),('another-story')",[],'run');
const DB={prepare(sql){return {bind(...args){return {first:async()=>call(sql,args),all:async()=>call(sql,args,'all'),run:async()=>call(sql,args,'run')}}}}};
const env={DB,ALLOWED_ORIGIN:'https://huiyu.dev',TURNSTILE_HOSTNAME:'huiyu.dev',TURNSTILE_SECRET:'local-test-only',HMAC_SECRET:'local-test-only-never-used-in-production'};
const ctx={waitUntil:p=>p};
let calls=0;
const fake=async(_url,{body})=>{calls++; const [action,host,valid]=body.get('response').split(':');return new Response(JSON.stringify({success:valid==='yes',hostname:host,action}));};
const good=action=>action+':huiyu.dev:yes';
const visitor=randomUUID();
async function req(path,{body,origin='https://huiyu.dev',ip='192.0.2.4',method=body?'POST':'GET'}={}){
  const headers={origin,'cf-connecting-ip':ip};if(body)headers['content-type']='application/json';
  const r=await handle(new Request('https://test.invalid/v1/'+path,{method,headers,body:body?JSON.stringify(body):undefined}),env,ctx,fake);
  return {status:r.status,body: r.status===204?null:await r.json(),headers:r.headers};
}
const heart=(liked,opts={})=>req('heart',{body:{article:'story-2027',visitor,liked,token:good('heart'),...opts}});
test('real SQLite schema + API behavior',async(t)=>{
 await t.test('valid state with no fake hearts',async()=>{const r=await req('state?article=story-2027');assert.equal(r.status,200);assert.deepEqual(r.body,{hearts:0,comments:[]});});
 await t.test('origin restriction and preflight',async()=>{assert.equal((await req('state?article=story-2027',{origin:'https://evil.invalid'})).status,403);const r=await req('state',{method:'OPTIONS'});assert.equal(r.status,204);assert.equal(r.headers.get('access-control-allow-origin'),'https://huiyu.dev');});
 await t.test('unknown and malformed IDs rejected',async()=>{assert.equal((await req('state?article=missing')).status,404);assert.equal((await req('state?article=../../foo')).status,400);});
 await t.test('heart insertion and repeat idempotency',async()=>{for(let i=0;i<2;i++){const r=await heart(true);assert.deepEqual(r.body,{hearts:1,liked:true});}});
 await t.test('heart removal idempotency, distinct articles',async()=>{assert.equal((await heart(true,{article:'another-story'})).body.hearts,1);for(let i=0;i<2;i++)assert.deepEqual((await heart(false)).body,{hearts:0,liked:false});assert.equal((await req('state?article=another-story')).body.hearts,1);});
 await t.test('invalid captcha action/hostname/rejection',async()=>{for(const token of ['comment:huiyu.dev:yes','heart:evil.invalid:yes','heart:huiyu.dev:no'])assert.equal((await heart(true,{token})).status,400);assert.equal((await req('state?article=story-2027')).body.hearts,0);});
 await t.test('invalid body and visitor rejected',async()=>{assert.equal((await heart(true,{visitor:'x'})).status,400);assert.equal((await req('comment',{body:{article:'story-2027',name:'x',body:'a'.repeat(9000),token:good('comment')}})).status,400);});
 await t.test('valid comments publish immediately; existing pending remain private',async()=>{const body={article:'story-2027',name:'독자',body:'<img src=x onerror=alert(1)>',token:good('comment')};assert.deepEqual((await req('comment',{body})).body,{status:'published'});const saved=call('SELECT id,state FROM comments WHERE article=?',['story-2027']);assert.equal(saved.state,'approved');call("INSERT INTO comments(id,article,name,body,state) VALUES(?,?,?,?, 'pending')",[randomUUID(),'story-2027','Private','Old pending'],'run');const state=(await req('state?article=story-2027')).body;assert.equal(state.comments.length,1);assert.equal(state.comments[0].body,body.body);assert.equal(state.comments[0].name,body.name);assert.equal((await req('state?article=another-story')).body.comments.length,0);});
 await t.test('invalid comment challenge never publishes',async()=>{const body={article:'story-2027',name:'Spam',body:'wrong challenge',token:good('heart')};assert.equal((await req('comment',{body})).status,400);assert.equal(call("SELECT COUNT(*) AS n FROM comments WHERE name='Spam'").n,0);});
 await t.test('rejected comments never exposed',async()=>{call("UPDATE comments SET state='rejected' WHERE article=?",['story-2027'],'run');assert.deepEqual((await req('state?article=story-2027')).body.comments,[]);});
 await t.test('rate limit prevents repeated valid submissions',async()=>{const body={article:'story-2027',name:'reader',body:'hello',token:good('comment')};for(let i=0;i<8;i++)assert.equal((await req('comment',{body,ip:'192.0.2.22'})).status,201);assert.equal((await req('comment',{body,ip:'192.0.2.22'})).status,429);assert.equal((await req('comment',{body,ip:'192.0.2.22'})).status,429);assert.equal(call('SELECT MAX(n) AS n FROM limits').n,8);});
 await t.test('stored pseudonyms not raw visitor or IP',()=>{const h=call('SELECT visitor FROM hearts WHERE article=?',['another-story']);assert.notEqual(h.visitor,visitor);assert.match(h.visitor,/^[a-f0-9]{64}$/);for(const b of call('SELECT bucket FROM limits',[],'all').results)assert.match(b.bucket,/^[a-f0-9]{64}$/);assert.ok(calls>0);});
});
test.after(()=>rmSync(dir,{recursive:true,force:true}));
