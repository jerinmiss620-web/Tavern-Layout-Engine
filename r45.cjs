const {chromium,webkit}=require('playwright-core'), fs=require('node:fs'),assert=require('node:assert/strict');
(async()=>{
 const browser=process.env.WEBKIT ? await webkit.launch() : await chromium.launch({executablePath:process.env.CHROME_BIN,args:['--no-sandbox']});
 try {
  for(const mode of ['old-on','off','on']){
   const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
   const errors=[];page.on('pageerror',e=>errors.push(e.message));
   await page.setContent('<meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0}#sheld{display:flex;flex-direction:column;height:100dvh}#chat{flex:1 1 0px;min-height:0;overflow:auto;overflow-anchor:none;padding-top:48px}.mes{box-sizing:border-box;padding:10px;line-height:26px}.mes_text{padding:5px}.mes_text p{margin:0}#form_sheld{position:relative;height:110px}#form_sheld:has(#tle-scroll-bottom[data-mode="generating"]:disabled){height:124px}</style><section id=sheld><main id=chat>'+('<div class="mes">历史消息</div>'.repeat(1800))+'<div class="mes last_mes" is_user="true">玩家消息</div></main><div id=form_sheld><button id=mes_stop>停止</button></div></section>');
   const file=mode==='old-on'?'before.js':'runtime/features/chat-scroll-bottom/engine.js';
   await page.addScriptTag({content:fs.readFileSync(file,'utf8').replace('export function','function')});
   const result=await page.evaluate(async mode=>{
    const chat=document.getElementById('chat');
    const frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
    const events=new Map();
    window.SillyTavern={getContext:()=>({eventSource:{on:(k,fn)=>events.set(k,fn),off:k=>events.delete(k)},eventTypes:{GENERATION_STARTED:'start',GENERATION_ENDED:'end'}})};
    const engine=createTLEChatScrollBottomEngine(window,document,{enabled:mode!=='off',mobileTT:true,isGenerating:()=>document.body.dataset.generating==='true'});
    chat.scrollTop=chat.scrollHeight;engine.start();events.get('start')?.('normal',{},false);document.body.dataset.generating='true';
    await frame();
    const user=chat.lastElementChild;
    if (user.style.minBlockSize) throw new Error('user height changed');
    user.classList.remove('last_mes');
    chat.insertAdjacentHTML('beforeend','<div class="mes last_mes" is_user="false"><div>AI</div><details class="mes_reasoning_details" hidden><div class="mes_reasoning"></div></details><div class="mes_text"><p>...</p></div></div>');
    const row=chat.lastElementChild, text=row.querySelector('.mes_text');
    const top=()=>row.getBoundingClientRect().top;
    await frame();await frame();
    // Stress fixture only: allow a theme to resize the composer in response
    // to the waiting control. Simulate small host scroll corrections.
    const positions=[],dots=[],forms=[];
    const form=document.getElementById('form_sheld');
    const button=()=>document.getElementById('tle-scroll-bottom');
    const mutations=[];
    const observer=new MutationObserver(rs=>mutations.push(...rs));
    observer.observe(form,{attributes:true,subtree:true,childList:true});
    
    for(let i=0;i<8;i++){
     text.innerHTML=i%2?'':'<p>...</p>';await frame();
     chat.scrollTop=chat.scrollHeight-chat.clientHeight-(i%2 ? 7 : 0);
     engine.refresh();await frame();
     chat.scrollTop=chat.scrollHeight;
     positions.push(top());dots.push(!!button());forms.push(form.offsetHeight);
    }
    observer.disconnect();
    row.querySelector('details').dataset.hasContent='true';
    row.querySelector('details').hidden=false;
    row.querySelector('.mes_reasoning').textContent='开始思考';
    await frame();
    const restored=row.style.minBlockSize==='';
    chat.scrollTop=chat.scrollHeight;await frame();await frame();
    const start=chat.scrollTop;
    const pan=(type,y)=>row.dispatchEvent(Object.assign(new Event('touch'+type,{bubbles:true}),{touches:y?[{identifier:1,clientX:55,clientY:y}]:[]}));
    let paused=false;
    chat.addEventListener('scroll',()=>{paused=chat.scrollHeight-chat.clientHeight-chat.scrollTop>=5},{passive:true});
    pan('start',100);
    await new Promise(resolve=>{requestAnimationFrame(()=>{pan('move',190);chat.scrollTop-=90;});requestAnimationFrame(()=>{chat.scrollTop=chat.scrollHeight;resolve()})});
    pan('end');await frame();await frame();await frame();
    const kept=start-chat.scrollTop;
    for(let i=0;i<15;i++){text.insertAdjacentHTML('beforeend','正文<br>');if(!paused)requestAnimationFrame(()=>chat.scrollTop=chat.scrollHeight);await frame()}
    const out={positions,dots,forms,writes:mutations.length,kept,after:start-chat.scrollTop,restored,button:!!document.querySelector('#tle-scroll-bottom'),clean:!Object.hasOwn(chat,'scrollTop')};
    delete document.body.dataset.generating;events.get('end')?.();await frame();engine.destroy();return out;
   },mode);
   console.log(mode,JSON.stringify(result));assert.deepEqual(errors,[]);
   assert.equal(result.restored,true);assert.equal(result.clean,true);assert.equal(result.button,mode!=='off');
   if(mode==='old-on'){assert.ok(result.dots.every(Boolean));assert.ok(result.writes>0);assert.ok(new Set(result.forms).size>1)}
   else {assert.equal(result.writes,0);assert.ok(!result.dots.some(Boolean));assert.equal(new Set(result.forms).size,1);assert.equal(new Set(result.positions).size,1);assert.equal(result.kept,90);assert.equal(result.after,90)}
   await page.close();
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
