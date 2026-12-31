const MAX_BODY = 8192;
const idOkay = x => typeof x === 'string' && /^[a-z0-9][a-z0-9_-]{0,95}$/.test(x);
const visitorOkay = x => typeof x === 'string' && /^[a-f0-9-]{36}$/.test(x);
const clean = (x,max) => typeof x === 'string' && x.trim().length > 0 && x.trim().length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(x) ? x.trim() : null;
const enc = new TextEncoder();
async function keyed(secret, value) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), {name:'HMAC',hash:'SHA-256'}, false, ['sign']);
  return [...new Uint8Array(await crypto.subtle.sign('HMAC',key,enc.encode(value)))].map(b=>b.toString(16).padStart(2,'0')).join('');
}
async function boundedJson(request) {
  if (!request.headers.get('content-type')?.toLowerCase().startsWith('application/json')) throw new Error('type');
  if (+request.headers.get('content-length') > MAX_BODY || !request.body) throw new Error('size');
  const reader = request.body.getReader(); const chunks = []; let size=0;
  try { while(true){ const {done,value}=await reader.read(); if(done)break; size+=value.length; if(size>MAX_BODY){await reader.cancel();throw new Error('size');} chunks.push(value); } }
  finally {reader.releaseLock();}
  const bytes = new Uint8Array(size); let i=0; for(const x of chunks){bytes.set(x,i);i+=x.length;}
  const obj=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
  if(!obj || typeof obj !== 'object' || Array.isArray(obj))throw new Error('object'); return obj;
}
async function verifyCaptcha(env,token,action,verifyFetch) {
  if(typeof token!=='string'||token.length<1||token.length>2048)return false;
  const form=new URLSearchParams({secret:env.TURNSTILE_SECRET,response:token});
  const res=await verifyFetch('https://challenges.cloudflare.com/turnstile/v0/siteverify',{method:'POST',body:form});
  if(!res.ok)return false;
  const data=await res.json();
  return data.success===true && data.hostname===env.TURNSTILE_HOSTNAME && data.action===action;
}
export async function handle(request,env,ctx,verifyFetch=fetch) {
  const origin=request.headers.get('origin'), allow=env.ALLOWED_ORIGIN;
  const headers={'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff','vary':'Origin'};
  if(origin===allow){headers['access-control-allow-origin']=allow;headers['access-control-allow-methods']='GET, POST, OPTIONS';headers['access-control-allow-headers']='Content-Type';}
  const reply=(status,data)=>new Response(JSON.stringify(data),{status,headers});
  const fail=(status,error)=>reply(status,{error});
  if(!allow||!env.DB||!env.HMAC_SECRET||!env.TURNSTILE_SECRET||!env.TURNSTILE_HOSTNAME)return fail(503,'not_configured');
  if(origin!==allow)return fail(403,'origin');
  if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
  const url=new URL(request.url), path=url.pathname.replace(/\/$/,'');
  if(path!=='/v1/state'&&path!=='/v1/heart'&&path!=='/v1/comment')return fail(404,'route');
  const write=path!=='/v1/state';
  if(request.method!==(write?'POST':'GET'))return fail(405,'method');
  try {
    let data;
    if(write){try{data=await boundedJson(request);}catch{return fail(400,'invalid_body');}}
    const article=write?data.article:url.searchParams.get('article');
    if(!idOkay(article))return fail(400,'article');
    const enabled=await env.DB.prepare('SELECT id FROM articles WHERE id=? AND enabled=1').bind(article).first();
    if(!enabled)return fail(404,'unknown_article');
    const state=async()=> {
      const h=await env.DB.prepare('SELECT COUNT(*) AS n FROM hearts WHERE article=?').bind(article).first();
      const c=await env.DB.prepare("SELECT id,name,body,created_at FROM comments WHERE article=? AND state='approved' ORDER BY created_at DESC,id DESC LIMIT 100").bind(article).all();
      return {hearts:Number(h.n),comments:c.results};
    };
    if(!write)return reply(200,await state());
    if(path==='/v1/heart'&&(!visitorOkay(data.visitor)||typeof data.liked!=='boolean'))return fail(400,'invalid_reaction');
    const name=path==='/v1/comment'?clean(data.name,48):null, body=path==='/v1/comment'?clean(data.body,1500):null;
    if(path==='/v1/comment'&&(!name||!body))return fail(400,'invalid_comment');
    // HMAC IP with hourly bucket: no raw IP or identifier exposed to clients or stored.
    const ip=request.headers.get('cf-connecting-ip');
    if(!ip)return fail(403,'client');
    const hour=Math.floor(Date.now()/3600000), action=path==='/v1/heart'?'heart':'comment';
    const bucket=await keyed(env.HMAC_SECRET,`limit:${action}:${hour}:${ip}`);
    const maximum=action==='comment'?8:40;
    const rate=await env.DB.prepare('INSERT INTO limits(bucket,n,expires) VALUES(?,1,?) ON CONFLICT(bucket) DO UPDATE SET n=n+1 WHERE n<? RETURNING n').bind(bucket,(hour+2)*3600,maximum).first();
    if(!rate)return fail(429,'rate');
    // Clean expired rate-limit rows without retaining historic IP pseudonyms.
    if(rate.n===1)ctx?.waitUntil(env.DB.prepare('DELETE FROM limits WHERE expires<?').bind(Math.floor(Date.now()/1000)).run().catch(()=>{}));
    if(!await verifyCaptcha(env,data.token,action,verifyFetch))return fail(400,'captcha');
    if(action==='heart'){
      const key=await keyed(env.HMAC_SECRET,`heart:${article}:${data.visitor}`);
      if(data.liked)await env.DB.prepare('INSERT OR IGNORE INTO hearts(article,visitor) VALUES(?,?)').bind(article,key).run();
      else await env.DB.prepare('DELETE FROM hearts WHERE article=? AND visitor=?').bind(article,key).run();
      const h=await env.DB.prepare('SELECT COUNT(*) AS n FROM hearts WHERE article=?').bind(article).first();
      return reply(200,{hearts:Number(h.n),liked:data.liked});
    }
    await env.DB.prepare('INSERT INTO comments(id,article,name,body,state) VALUES(?,?,?,?,?)').bind(crypto.randomUUID(),article,name,body,'approved').run();
    return reply(201,{status:'published'});
  } catch {return fail(503,'temporarily_unavailable');}
}
export default {fetch:handle};
