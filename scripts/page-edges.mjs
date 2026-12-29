/** Every way in which a night can be disturbed, one after another in one visit, each with real events: a second press on the
 * start, a build called off, a window left with a key held down, the cursor lost, a pad pulled out, a phone turned, a restart
 * in the middle of a chase, a lost graphics context, the same night again, a walk without enemies, a reload.
 *
 *   node scripts/page-edges.mjs [--device kbm|touch] [--view 1280x720] [--stage shrine] [--only start,lock,…]
 *        [--base http://localhost:5176] [--out folder]
 *
 * It needs a development server. Exit code 1 = something is broken. playthrough.mjs plays whole nights; this one breaks them. */
import {mkdirSync} from 'node:fs';
import {metricsOf,openBrowser} from './lib/browser.mjs';
const args=process.argv.slice(2),opt=(n,d)=>{const i=args.indexOf('--'+n);return i<0||i+1>=args.length?d:args[i+1];};
const base=opt('base',process.env.BASE??'http://localhost:5176').replace(/\/$/,''),device=opt('device','kbm'),stage=opt('stage','shrine'),only=opt('only','').split(',').filter(Boolean),out=opt('out','work/page-edges');
if(!['kbm','touch'].includes(device)){console.error('Unknown device '+device+'.');process.exit(2);}
const finger=device==='touch',[W,H]=opt('view',finger?'390x844':'1280x720').split('x').map(Number);mkdirSync(out,{recursive:true});
const LAST='yukyo-last-v1',RECORDS='yukyo-records-v1',PREFS='yukyo-preferences-v1';
const browser=await openBrowser({width:W,height:H,touch:finger,base,storage:{[PREFS]:{revision:2,quality:'low'},[LAST]:{stage,mode:'normal'},'yukyo-guidance-v1':{v:1,nights:2,lived:[],hints:{}}}}),{page,cdp}=browser;

// --- Hands and eyes --------------------------------------------------------------------------------------------------
const began=Date.now(),say=(...a)=>console.log(((Date.now()-began)/1000).toFixed(1).padStart(6),...a);
let s={},broken=0;
const ok=(name,good,detail='')=>{if(!good)broken++;say(good?'ok  ':'FAIL',name,good?'':JSON.stringify(detail));return good;};
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),qa=(n,...a)=>page.evaluate(({n,a})=>window.__qa[n](...a),{n,a});
/** The clock belongs to the robot, but a world is built and a window is turned in real time: `release` lets it run. */
const step=async(n=1,render=false)=>(s=await page.evaluate(({n,render})=>window.__qa.advance(n,{render}),{n,render}));
const flow=()=>page.evaluate(()=>{const f=window.__yukyo.flow;return {phase:f.phase,seed:f.session.seed,replay:f.session.replay,fault:f.fault};});
const stored=key=>page.evaluate(k=>localStorage.getItem(k),key),canvases=()=>page.evaluate(()=>document.querySelectorAll('canvas[data-run]').length);
const shot=async name=>{await step(1,true);await page.screenshot({path:`${out}/${device}-${name}.png`}).catch(()=>{});};
const press=at=>finger?page.touchscreen.tap(at.x,at.y):page.mouse.click(at.x,at.y);
const find=async(text,css='button')=>{const at=await qa('locate',{css,text});if(!at)throw new Error('no button '+text+' in: '+await page.evaluate(()=>document.body.innerText.slice(0,160)));return at;};
const button=async(text,css)=>{await press(await find(text,css));await step(4);};
const until=async(test,ms=150000)=>{await qa('release');for(const from=Date.now();Date.now()-from<ms;){const f=await flow();if(test(f)){await step(2);return f;}await sleep(150);}await step(1);ok('it takes too long',false,await flow());return flow();};
/** A press after which a world is built. */
const go=async(text,behind)=>{const at=await find(text);await qa('release');await press(at);await sleep(300);const f=await flow();ok('the curtain falls',['veil','ready'].includes(f.phase),f);await behind?.();return until(f=>f.phase==='ready'||f.phase==='fault');};
/** Another shape of the screen. The page may be in full screen, where a window cannot be resized; its metrics can. */
const size=(width,height)=>cdp.send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:finger,screenOrientation:{type:width>height?'landscapePrimary':'portraitPrimary',angle:width>height?90:0}});
/** Canvas, window and camera have to agree about it. */
const fits=async name=>{const c=await page.evaluate(()=>{const r=document.querySelector('canvas[data-run]').getBoundingClientRect();return [Math.round(r.width),Math.round(r.height),innerWidth,innerHeight,window.__yukyo.world.camera.aspect];});return ok(name,c[0]===c[2]&&c[1]===c[3]&&Math.abs(c[4]-c[2]/c[3])<.03,c);};
/** The first movement of a night. */
const enter=async()=>{
 for(let i=0;i<6&&s.phase!=='play';i++){
  if(finger){await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:W*.2,y:H*.8,id:1}]});await step(3);await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await step(2);}
  else{await page.mouse.click(W/2,H/2);await sleep(200);await step(3);if(s.phase!=='play'){await page.keyboard.press('KeyW');await step(3);}}
 }
 await page.evaluate(()=>{const all=window.__worlds??=[],w=window.__yukyo.world;if(w&&!all.some(r=>r.deref()===w))all.push(new WeakRef(w));});
 return ok('play begins',s.phase==='play',s.phase);
};
const menu=async()=>{if(finger)await press(await qa('locate',{css:'[data-slot=menu]'}));else await page.keyboard.press('KeyP');await step(6);ok('the book opens',s.phase==='pause',s.phase);};
/** The browser gives the cursor back only after a moment; the book waits for it. */
const closed=async()=>{for(let i=0;i<20&&s.phase==='pause';i++){await sleep(120);await step(10);}ok('the book closes',s.phase!=='pause',s.phase);await enter();};
const back=async()=>{await button('探索に戻る');await closed();};
const stands=async(name,n=30)=>{const at={x:s.x,z:s.z};await step(n);ok(name,Math.hypot(s.x-at.x,s.z-at.z)<.05,[at,s.x,s.z]);};
/** The second question of the book refuses the second half of a double click. */
const twice=async first=>{await button(first);await step(20);return find('もう一度押すと');};

// --- What can happen -------------------------------------------------------------------------------------------------
const cases={
 async twice(){
  const at=await find('^はじめる');await qa('release');if(finger){await press(at);await press(at);}else await page.mouse.dblclick(at.x,at.y);await sleep(1200);
  const f=await flow();ok('two presses start one night',f.phase==='veil'&&await canvases()===1,[f,await canvases()]);
  if(finger)await press(await qa('locate',{css:'.veil-back'}));else await page.keyboard.press('Escape');await sleep(400);ok('the build can be called off',(await flow()).phase==='select',await flow());
  await sleep(2500);ok('and stays off',(await flow()).phase==='select'&&!await canvases(),await flow());await step(2);
 },
 /** Behind the curtain nobody hears a window change yet: a phone that is turned while it waits must not come up stretched. */
 async start(){await go('踏み入れる',async()=>{await sleep(400);await size(H,W);});await fits('a screen turned behind the curtain');await size(W,H);await step(6);await shot('ready');await enter();await step(30);await shot('play');},
 /** The key goes down in the night and comes up over the book, which the mouse then closes. */
 async key(){
  if(finger)return;const tap=async()=>{await page.keyboard.down('KeyP');await step(4);await page.keyboard.up('KeyP');await step(4);};
  await tap();ok('the key opens the book',s.phase==='pause',s.phase);await back();await tap();ok('and opens it again at once',s.phase==='pause',s.phase);if(s.phase==='pause')await back();
 },
 async held(){
  if(finger)return;
  await page.keyboard.down('KeyW');await step(40);const at={x:s.x,z:s.z};await step(20);ok('W walks',Math.hypot(s.x-at.x,s.z-at.z)>.3,s);
  await menu();await page.keyboard.up('KeyW');await step(3);await page.keyboard.press('Escape');await step(3);await closed();await stands('no step without a key');
  await page.keyboard.down('KeyW');await step(10);await page.evaluate(()=>dispatchEvent(new Event('blur')));await step(4);ok('a left window pauses',s.phase==='pause',s.phase);
  await page.keyboard.up('KeyW');await back();await stands('no key stays down behind a left window');
 },
 async lock(){
  if(finger)return;
  ok('the cursor is held',s.locked,s.locked);await page.evaluate(()=>document.exitPointerLock());await sleep(200);await step(4);ok('losing the cursor pauses',s.phase==='pause',s.phase);
  await step(60);ok('and stays paused',s.phase==='pause',s.phase);await back();ok('the cursor is held again',s.locked,s.locked);
 },
 async gesture(){if(!finger)return;await page.evaluate(()=>history.back());await sleep(400);await step(6);ok('the back gesture opens the book',s.phase==='pause',s.phase);await back();},
 async hidden(){
  await page.evaluate(()=>{Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'));});await step(3);ok('a hidden page pauses',s.phase==='pause',s.phase);
  const t=s.elapsed;await step(120);ok('the night stands still',s.elapsed===t,[t,s.elapsed]);await page.evaluate(()=>{delete document.hidden;document.dispatchEvent(new Event('visibilitychange'));});await back();
 },
 async pad(){
  await qa('padOn');await step(10);await qa('padSet',{buttons:{5:1}});await step(3);await qa('padSet',{buttons:{5:0}});await step(3);ok('a pad takes over',s.device==='pad',s.device);
  await qa('padOff');await step(6);ok('a lost pad pauses',s.phase==='pause',s.phase);ok('and the book says so',await page.evaluate(()=>document.body.innerText.includes('接続が切れました')));await shot('lost-pad');await back();
 },
 async turned(){
  await size(H,W);await step(6);await fits('the picture follows the turned screen');ok('play goes on',s.phase==='play',s.phase);await shot('turned');await size(W,H);await step(6);
 },
 async quality(){await menu();await button('^設定','.pause-tabs button');await button('^標準','.pause label,.pause button');await sleep(500);await step(4);ok('another quality is kept',JSON.parse(await stored(PREFS)).quality==='medium',await stored(PREFS));await button('^絵図','.pause-tabs button');await back();await step(30);},
 async restart(){await menu();const old=(await flow()).seed;await twice('最初からやり直す');await shot('sure');const f=await go('もう一度押すと');ok('another night',f.seed!==old,[old,f.seed]);ok('time starts anew',s.elapsed<1,s.elapsed);ok('one canvas',await canvases()===1);await enter();},
 async chase(){
  // The world says that it hunts; what the page makes of a hunt that ends in a restart is the question.
  await page.evaluate(()=>{const w=window.__yukyo.world,known=w.known.bind(w),run=w.runStatus.bind(w);w.known=()=>({...known(),state:'chase'});w.runStatus=()=>({...run(),state:'chase',pressure:.9});});await step(40);await shot('chase');
  await menu();await twice('最初からやり直す');await go('もう一度押すと');await step(20);ok('nobody hunts any more',await page.evaluate(()=>window.__yukyo.store.get().threat!=='chase'));await enter();
 },
 /** The page with the result takes no press before it has been seen for a moment, and that moment is measured by the clock of the robot. */
 async again(){
  const {seed}=await flow();await page.evaluate(()=>{Object.defineProperty(window.__yukyo.world,'completed',{configurable:true,value:true});});await step(4);ok('the gate leads to the result',s.phase==='result',s.phase);await step(150);await shot('result');
  const kept=await stored(RECORDS),last=await stored(LAST);ok('the night is written down',!!kept,kept);const f=await go('同じ夜をもう一度');ok('the same night again',f.seed===seed&&f.replay===true,[seed,f]);await enter();
  await page.evaluate(()=>{Object.defineProperty(window.__yukyo.world,'completed',{configurable:true,value:true});});await step(154);ok('a night played again changes no record',await stored(RECORDS)===kept&&await stored(LAST)===last);
  await button('ほかの場所へ');ok('and leads to the places',s.phase==='select',s.phase);
 },
 async gallery(){
  await button('^ギャラリー','.modes [data-mode],[data-mode]');await go('踏み入れる');await enter();await step(60);ok('nobody is there',await page.evaluate(()=>window.__yukyo.store.get().mode==='gallery'&&window.__yukyo.store.get().threat!=='chase'));await shot('gallery');
  await menu();await press(await twice('タイトルへ戻る'));await step(4);ok('back to the title',s.phase==='title',s.phase);ok('no canvas is left',!await canvases());
 },
 /** A phone has no memory for the nights before. */
 async forgotten(){
  await qa('release');await qa('forget');await sleep(600);for(let i=0;i<3;i++){await cdp.send('HeapProfiler.collectGarbage');await sleep(200);}
  const [all,alive]=await page.evaluate(()=>[window.__worlds.length,window.__worlds.filter(r=>r.deref()).length]);say('heap',Math.round((await metricsOf(cdp)).JSHeapUsedSize/1048576)+' MB after '+all+' nights');ok('nights that are over leave the memory',!alive,alive+' of '+all);await step(2);
 },
 async context(){
  await go('^はじめる');await enter();await page.evaluate(()=>window.__yukyo.world.renderer.getContext().getExtension('WEBGL_lose_context').loseContext());await sleep(300);await step(4);ok('a lost picture is a fault',s.phase==='fault',s.phase);await shot('fault');
  await button('場所を選び直す');ok('and leads to the places',s.phase==='select',s.phase);ok('no canvas is left',!await canvases());
 },
 async reload(){const before=await stored(PREFS);await page.reload();await arrived();ok('the page remembers its visitor',await stored(PREFS)===before&&!!await qa('locate',{css:'button',text:'^はじめる'}),before);await shot('title');},
};
const arrived=async()=>{for(let i=0;i<150&&!await page.evaluate(()=>!!window.__yukyo&&!!document.querySelector('button'));i++)await sleep(200);await step(4);};
try{
 await page.goto(base+'/',{timeout:90000});await arrived();
 for(const [name,run] of Object.entries(cases)){if(only.length&&!only.includes(name))continue;say('--',name);try{await run();}catch(e){ok(name,false,String(e).slice(0,300));}}
}finally{
 const rejections=await page.evaluate(()=>window.__qa.rejections).catch(()=>[]),errors=browser.troubles.filter(t=>t.kind!=='warning'),warnings=[...new Set(browser.troubles.filter(t=>t.kind==='warning').map(t=>t.text.slice(0,160)))];
 ok('no unhandled rejection',!rejections.length,rejections.slice(0,3));ok('no error in the console',!errors.length,[...new Set(errors.map(t=>t.kind+' '+t.text.slice(0,240)))].slice(0,8));if(warnings.length)say('warnings',JSON.stringify(warnings.slice(0,5)));
 await browser.close();
}
say(broken+' broken');process.exit(broken?1:0);
