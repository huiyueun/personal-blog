(() => {
  'use strict';
  const root=document.querySelector('[data-reader-engagement]');if(!root)return;
  const q=s=>root.querySelector(s), en=root.dataset.lang==='en';
  const say=(ko,eng)=>q('[data-feedback]').textContent=en?eng:ko;
  const article=root.dataset.article, api=root.dataset.api.replace(/\/$/,''), sitekey=root.dataset.sitekey;
  const heart=q('[data-heart]'), form=q('[data-comment-form]');
  let visitor, liked=false, widget, verification, busy=false, captchaLoader;
  const shareUrl=root.dataset.url.startsWith('https://huiyu.dev/')?root.dataset.url:location.href;
  q('[data-share]').addEventListener('click',async()=>{
    try {
      if(navigator.share){await navigator.share({title:root.dataset.title,url:shareUrl});return;}
      if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(shareUrl);say('링크를 복사했어요.','Link copied.');return;}
      window.prompt(en?'Copy this link':'링크 복사',shareUrl);
    }catch(e){if(e.name!=='AbortError'){window.prompt(en?'Copy this link':'링크 복사',shareUrl);}}
  });
  // Not configured? Static sharing still works; no fabricated like count or fake comment form.
  if(!/^[a-z0-9][a-z0-9_-]{0,95}$/.test(article)||!api.startsWith('https://')||!sitekey)return;
  try{
    visitor=localStorage.getItem('huiyu-reader-id');
    if(!visitor||!/^[a-f0-9-]{36}$/.test(visitor)){visitor=crypto.randomUUID();localStorage.setItem('huiyu-reader-id',visitor);}
    liked=localStorage.getItem('huiyu-liked:'+article)==='1';
  }catch{say('브라우저 저장소를 사용할 수 없어 공감은 제한돼요.','Likes need browser storage.');}
  async function request(path,body){
    const response=await fetch(api+'/v1/'+path,{method:body?'POST':'GET',credentials:'omit',headers:body?{'content-type':'application/json'}:{},body:body?JSON.stringify(body):undefined});
    if(!response.ok)throw new Error('request');return response.json();
  }
  function showHearts(n){q('[data-heart-count]').textContent=String(n);heart.setAttribute('aria-pressed',String(liked));heart.querySelector('span').textContent=liked?'♥':'♡';}
  function renderComments(items){
    const list=q('[data-comment-list]');list.replaceChildren();
    if(!items.length){const p=document.createElement('p');p.className='reader-note';p.textContent=en?'Be the first to leave a comment.':'첫 댓글을 남겨보세요.';list.append(p);return;}
    for(const item of items){const el=document.createElement('article');el.className='reader-comment';
      const title=document.createElement('strong');title.textContent=item.name;
      const date=document.createElement('time');date.textContent=String(item.created_at).slice(0,10);
      const p=document.createElement('p');p.textContent=item.body;
      el.append(title,date,p);list.append(el);}
  }
  function loadCaptcha(){
    if(window.turnstile)return Promise.resolve();
    if(captchaLoader)return captchaLoader;
    captchaLoader=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.async=true;s.defer=true;s.onload=resolve;s.onerror=reject;document.head.append(s);});
    return captchaLoader;
  }
  async function token(action){
    await loadCaptcha();
    return new Promise((resolve,reject)=>{
      if(widget!==undefined)window.turnstile.remove(widget);
      const done=(fn,value)=>{if(verification)clearTimeout(verification);verification=undefined;fn(value);};
      verification=setTimeout(()=>done(reject,new Error('captcha_timeout')),120000);
      widget=window.turnstile.render(q('[data-captcha]'),{
        sitekey,action,execution:'execute',appearance:'interaction-only',
        callback:t=>done(resolve,t),'error-callback':()=>done(reject,new Error('captcha')),
        'expired-callback':()=>done(reject,new Error('captcha_expired'))});
      window.turnstile.execute(widget);
    });
  }
  const wrap=async fn=>{if(busy)return;busy=true;heart.disabled=true;form.querySelector('[type=submit]').disabled=true;
    try{await fn();}catch{say('지금은 처리하지 못했어요. 다시 시도해 주세요.','Could not complete this. Please try again.');}
    finally{busy=false;heart.disabled=false;form.querySelector('[type=submit]').disabled=false;if(widget!==undefined&&window.turnstile){window.turnstile.remove(widget);widget=undefined;}}};
  heart.addEventListener('click',()=>wrap(async()=>{
    const result=await request('heart',{article,visitor,liked:!liked,token:await token('heart')});
    liked=result.liked;try{localStorage.setItem('huiyu-liked:'+article,liked?'1':'0');}catch{}
    showHearts(result.hearts);say(liked?'공감했어요.':'공감을 취소했어요.',liked?'Liked.':'Like removed.');
  }));
  form.addEventListener('submit',e=>{e.preventDefault();wrap(async()=>{
    const values=new FormData(form);const result=await request('comment',{article,name:values.get('name'),body:values.get('body'),token:await token('comment')});
    form.reset();
    if(result.status==='published'){
      say('댓글이 등록됐어요.','Comment published.');
      try{const state=await request('state?article='+encodeURIComponent(article));renderComments(state.comments);}
      catch{say('댓글이 등록됐어요. 새로고침하면 확인할 수 있어요.','Comment published. Refresh to see it.');}
    }else{say('댓글을 접수했어요.','Comment received.');}
  });});
  request('state?article='+encodeURIComponent(article)).then(state=>{
    showHearts(state.hearts);heart.hidden=!visitor;q('[data-comment-link]').hidden=false;q('[data-comments]').hidden=false;renderComments(state.comments);
  }).catch(()=>say('공감·댓글을 불러올 수 없어요.','Likes and comments are temporarily unavailable.'));
})();
