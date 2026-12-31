import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Liquid} from './browser-deps/node_modules/liquidjs/dist/liquid.node.mjs';
import {chromium} from './browser-deps/node_modules/playwright/index.mjs';
const root=new URL('../../',import.meta.url);
const read=p=>readFileSync(new URL(p,root),'utf8');
const engine=new Liquid();
engine.registerFilter('relative_url',v=>v);
engine.registerFilter('absolute_url',v=>'https://huiyu.dev'+v);
const html=async(lang,active=true)=>{
 const page={lang,url:lang==='en'?'/essays/test-en/':'/essays/test-ko/',title:lang==='en'?'A small journal':'새해의 작은 기록',engagement_id:'fixture-story'};
 let body=await engine.parseAndRender(read('_includes/reader-engagement.html'),{page,site:{time:new Date(),engagement:{api:active?'https://test-api.invalid':'',sitekey:active?'mock-only':''}}});
 return '<!doctype html><html lang="'+lang+'"><head><meta name="viewport" content="width=device-width, initial-scale=1"><style>'+read('assets/style.css')+'</style></head><body><main class="wrap"><article class="article"><h1>'+page.title+'</h1><div class="prose"><p>Test fixture, not a published article.</p></div>'+body+'</article></main></body></html>';
};
const browser=await chromium.launch({executablePath:'/usr/bin/google-chrome',headless:true,args:['--disable-dev-shm-usage','--no-sandbox']});
try{
 for(const [name,viewport] of [['desktop',{width:1280,height:900}],['mobile',{width:390,height:844}]]){
  const ctx=await browser.newContext({viewport,isMobile:name==='mobile',hasTouch:name==='mobile',permissions:['clipboard-read','clipboard-write']});
  const page=await ctx.newPage(), hits=[];
  let hearts=0,commentCount=0, apiDown=false;const comments=[{id:1,name:'Fixture',body:'<img src=x onerror=alert(1)>',created_at:'2027-01-01'}];
  await page.route('https://huiyu.dev/**',async route=>{
   const url=new URL(route.request().url());
   if(url.pathname==='/assets/engagement.js')return route.fulfill({contentType:'application/javascript',body:read('assets/engagement.js')});
   return route.fulfill({contentType:'text/html; charset=utf-8',body:await html(url.pathname.endsWith('en/')?'en':'ko',!url.pathname.includes('static'))});
  });
  await page.route('https://challenges.cloudflare.com/**',route=>route.fulfill({contentType:'application/javascript',body:'window.turnstile={render:(e,o)=>{window.fixtureOpts=o;return 1},execute:()=>window.fixtureOpts.callback("test-token"),remove:()=>{}};'}));
  await page.route('https://test-api.invalid/**',async route=>{
   const r=route.request(), url=new URL(r.url());
   if(apiDown)return route.abort('failed');
   const headers={'access-control-allow-origin':'https://huiyu.dev','access-control-allow-methods':'GET, POST, OPTIONS','access-control-allow-headers':'Content-Type'};
   if(r.method()==='OPTIONS')return route.fulfill({status:204,headers});
   if(url.pathname.endsWith('state'))return route.fulfill({json:{hearts,comments},headers});
   const data=r.postDataJSON();hits.push(data);
   if(url.pathname.endsWith('heart')){hearts=data.liked?1:0;return route.fulfill({json:{hearts,liked:data.liked},headers});}
   commentCount++;comments.unshift({id:commentCount+1,name:data.name,body:data.body,created_at:'2027-01-01'});return route.fulfill({status:201,json:{status:'published'},headers});
  });
  await page.goto('https://huiyu.dev/essays/test-ko/');
  const heart=page.locator('[data-heart]');
  await heart.waitFor({state:'visible'});assert.equal(await heart.getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('[data-comment-list] img').count(),0);assert.match(await page.locator('[data-comment-list]').innerText(),/<img/);
  await heart.click();await page.waitForFunction(()=>document.querySelector('[data-heart]').getAttribute('aria-pressed')==='true');assert.equal(await page.locator('[data-heart-count]').innerText(),'1');
  await page.goto('https://huiyu.dev/essays/test-en/');await heart.waitFor({state:'visible'});assert.equal(await heart.getAttribute('aria-pressed'),'true');assert.equal(await page.locator('[data-heart-count]').innerText(),'1');
  await heart.click();await page.waitForFunction(()=>document.querySelector('[data-heart]').getAttribute('aria-pressed')==='false');
  await page.locator('input[name=name]').fill('Reader');await page.locator('textarea[name=body]').fill('A sample response');await page.locator('button[type=submit]').click();
  await page.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('Comment published.'));
  await page.locator('[data-comment-list]').getByText('A sample response').waitFor();assert.equal(commentCount,1);assert.equal(hits[0].article,hits[1].article);await page.goto('https://huiyu.dev/essays/test-ko/');await page.locator('[data-comment-list]').getByText('A sample response').waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth+1));
  await page.goto('https://huiyu.dev/essays/static-ko/');assert.equal(await heart.isVisible(),false);assert.ok(await page.locator('[data-share]').isVisible());
  if(name==='desktop'){await page.locator('[data-share]').click();await page.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('복사'));assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),'https://huiyu.dev/essays/test-ko/');}
  apiDown=true;await page.goto('https://huiyu.dev/essays/test-ko/');
  await page.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('불러올 수'));
  assert.equal(await heart.isVisible(),false);assert.ok(await page.locator('[data-share]').isVisible());
  assert.ok(await page.getByText('Test fixture, not a published article.').isVisible());
  if(name==='desktop'){await page.locator('[data-share]').click();await page.waitForFunction(()=>document.querySelector('[data-feedback]').textContent.includes('복사'));}
  await ctx.close();console.log(name,'UI passed: heart toggle, bilingual persistence, immediate comment and bilingual visibility, escaped text, static and API-outage fallback, no overflow');
 }
}finally{await browser.close();}
