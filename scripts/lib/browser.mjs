/** What the robots share: a headless browser with a software renderer, and a probe that sits in the page before the game.
 *
 * The probe owns the clock. Drawn in software the game makes about one frame a second, so the robot does not wait for it:
 * it hands the page as many frames of 1/60 s as it wants, one after another, and draws only now and then. Timers, animation
 * frames and CSS animations all follow this clock; input events, the game's code and React are the real ones. */
import {spawnSync} from 'node:child_process';
import {existsSync} from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';

const require=createRequire(import.meta.url);
/** The game has no browser among its dependencies; the one of the machine is good enough. */
const playwright=()=>{
 const beside=path.join(path.dirname(process.execPath),'..','lib','node_modules','playwright');
 for(const place of [process.env.PLAYWRIGHT,'playwright',beside,'/opt/node22/lib/node_modules/playwright'])if(place)try{return require(place);}catch{/* try the next */}
 const root=spawnSync('npm',['root','-g'],{encoding:'utf8'}).stdout?.trim(),global=root&&path.join(root,'playwright');
 if(global&&existsSync(global))return require(global);
 throw new Error('No playwright found. Set PLAYWRIGHT to its folder.');
};
const ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--mute-audio','--js-flags=--expose-gc','--enable-precise-memory-info'];
const PHONE='Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
/** Notches and home bars of the phones the layout was drawn for. */
const insetsOf=(w,h)=>w===390&&h===844?{top:47,bottom:34}:w===844&&h===390?{left:47,right:47,bottom:21}:w>=800&&h>=800?{top:24,bottom:20}:null;

/** options: width, height, touch, base, storage (localStorage entries), seed (of Math.random), scale (share of the canvas
 * that is drawn), clock (whether the probe takes the clock over),
 * blind (the world is never drawn, for tests of the rules alone). Returns the page with a log of everything that went wrong in it. */
export async function openBrowser({width=1280,height=720,touch=false,base='http://localhost:5176',storage={},seed=17,scale=.12,clock=true,blind=false}={}){
 const browser=await playwright().chromium.launch({args:ARGS,handleSIGINT:false,handleSIGTERM:false,handleSIGHUP:false});
 try{
  const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,...(touch?{isMobile:true,hasTouch:true,userAgent:PHONE}:{})}),page=await context.newPage(),cdp=await context.newCDPSession(page),troubles=[];
  page.on('pageerror',e=>troubles.push({kind:'error',text:String(e?.stack??e).slice(0,400)}));
  page.on('console',m=>{const text=m.text().slice(0,400);if(m.type()==='error')troubles.push({kind:'console',text,at:m.location()?.url?.replace(base,'')});else if(m.type()==='warning'&&/THREE|WebGL|shader|programGuard/i.test(text)&&!/GPU stall due to ReadPixels|software WebGL|KHR_parallel_shader_compile/i.test(text))troubles.push({kind:'warning',text});});
  page.on('response',r=>{if(r.status()>=400&&!/favicon/.test(r.url()))troubles.push({kind:'request',text:r.status()+' '+r.url().replace(base,'')});});
  page.on('crash',()=>troubles.push({kind:'error',text:'the page crashed'}));
  // Thread time, not wall time: on a busy machine half of a wall millisecond belongs to somebody else.
  await cdp.send('Performance.enable',{timeDomain:'threadTicks'});
  const insets=touch?insetsOf(width,height):null;if(insets)await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets}).catch(()=>{});
  await page.addInitScript(probe,{seed,scale,clock,storage,blind});
  return {browser,context,page,cdp,troubles,base,width,height,touch,insets,cpu:cpuMeter(cdp),close:()=>browser.close()};
 }catch(e){await browser.close();throw e;}
}
/** Milliseconds the page's main thread has really worked since the last call. */
export const cpuMeter=cdp=>{let last=0;return async()=>{const {metrics}=await cdp.send('Performance.getMetrics'),now=metrics.find(m=>m.name==='TaskDuration').value*1000,spent=now-last;last=now;return spent;};};
export const metricsOf=async cdp=>Object.fromEntries((await cdp.send('Performance.getMetrics')).metrics.map(m=>[m.name,m.value]));
/** An empty page on the game's own server, to load single modules without the game's shell. */
export async function openBench(o){
 const it=await openBrowser({...o,clock:false,scale:1});
 try{
  await it.page.route('**/__bench',r=>r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset=utf-8><script>window.process={env:{}}</script><body style="margin:0;background:#000"></body>'}));
  await it.page.goto(it.base+'/__bench',{timeout:600000});return it;
 }catch(e){await it.close();throw e;}
}
/** Lays pictures out in a labelled grid, drawn by the browser itself. pictures: {label, data (png buffer)}[]. */
export async function contactSheet(context,pictures,{columns=3,width=480,file}){
 const page=await context.newPage();
 try{
  const rows=Math.ceil(pictures.length/columns),text=s=>s.replace(/[&<>]/g,c=>'&#'+c.charCodeAt(0)+';');
  await page.setViewportSize({width:columns*width,height:Math.max(200,Math.min(8000,rows*Math.round(width*.6)))});
  await page.setContent('<!doctype html><meta charset=utf-8><style>body{margin:0;background:#111;display:grid;grid-template-columns:repeat('+columns+',1fr)}figure{margin:0;position:relative}img{display:block;width:100%}figcaption{position:absolute;left:0;top:0;padding:2px 6px;background:#000c;color:#ffc;font:12px monospace}</style>'+pictures.map(p=>'<figure><img src="data:image/png;base64,'+p.data.toString('base64')+'"><figcaption>'+text(p.label)+'</figcaption></figure>').join(''),{waitUntil:'load'});
  await page.screenshot({path:file,fullPage:true});return file;
 }finally{await page.close();}
}

/** Runs in the page before anything else. It must not refer to anything outside itself. */
export function probe({seed,scale,clock,storage,blind}){
 const STEP=1000/60,real={now:performance.now.bind(performance),raf:window.requestAnimationFrame.bind(window),caf:window.cancelAnimationFrame.bind(window),setTimeout:window.setTimeout.bind(window),clearTimeout:window.clearTimeout.bind(window),setInterval:window.setInterval.bind(window),clearInterval:window.clearInterval.bind(window)};
 try{if(!sessionStorage.getItem('qa-stored')){for(const [k,v] of Object.entries(storage??{}))localStorage.setItem(k,typeof v==='string'?v:JSON.stringify(v));sessionStorage.setItem('qa-stored','1');}}catch{/* no storage, no settings */}
 // Whoever saves a file while the robot plays would reload its page: the development server's line stays silent.
 const Socket=window.WebSocket;window.WebSocket=function(url,protocols){if([protocols].flat().some(p=>/^vite-/.test(p??'')))return Object.assign(new EventTarget(),{readyState:0,url,send(){},close(){}});return new Socket(url,protocols);};Object.assign(window.WebSocket,{CONNECTING:0,OPEN:1,CLOSING:2,CLOSED:3});
 let dice=seed>>>0;Math.random=()=>{dice=(dice+0x6d2b79f5)>>>0;let t=Math.imul(dice^dice>>>15,1|dice);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296;};

 // Nobody listens. A low rate leaves the sound's own code as it is and saves the time of mixing it.
 if(clock&&window.AudioContext){const Sound=window.AudioContext;window.AudioContext=class extends Sound{constructor(o){super({...o,sampleRate:8000});}};}

 // --- What the graphics card is asked to build, whoever asks -------------------------------------------------------
 const links=[];let where='start';
 // Blind means blind: warming the shaders up behind the veil costs a software renderer minutes, and nobody would see the picture.
 if(blind&&window.WebGL2RenderingContext)for(const name of ['drawArrays','drawElements','drawRangeElements','drawArraysInstanced','drawElementsInstanced'])WebGL2RenderingContext.prototype[name]=()=>{};
 if(window.WebGL2RenderingContext){const link=WebGL2RenderingContext.prototype.linkProgram;WebGL2RenderingContext.prototype.linkProgram=function(p){
  let name='';try{for(const s of this.getAttachedShaders(p)??[]){const source=this.getShaderSource(s)??'';name=/#define SHADER_NAME (.+)/.exec(source)?.[1]||(/#define SHADER_TYPE (.+)/.exec(source)?.[1]??name);}}catch{/* a lost context has no shaders */}
  links.push({name:name||'unnamed',where,at:Math.round(now())});return link.call(this,p);};}
 const tasks=[];try{new PerformanceObserver(l=>{for(const e of l.getEntries())tasks.push({ms:e.duration,where});}).observe({type:'longtask'});}catch{/* not every browser counts them */}
 // A rejection nobody handles also reaches the test through the browser; the page's own list tells the order of things.
 const rejections=[];addEventListener('unhandledrejection',e=>rejections.push(String(e.reason?.stack??e.reason).slice(0,300)));

 // --- The clock -----------------------------------------------------------------------------------------------------
 let driven=false,T=0,offset=0;const now=()=>driven?T:real.now()+offset;
 const timers=new Map(),frames=new Map();let nextId=1e6;
 if(clock){
  const birth=Date.now()-real.now(),stamps=new WeakMap(),stamp=Object.getOwnPropertyDescriptor(Event.prototype,'timeStamp').get;
  performance.now=now;Date.now=()=>Math.round(birth+now());
  // Events are stamped by the browser's own clock; the game compares them with frame times.
  Object.defineProperty(Event.prototype,'timeStamp',{configurable:true,get(){let t=stamps.get(this);if(t===undefined){t=driven?T:stamp.call(this)+offset;stamps.set(this,t);}return t;}});
  const arm=(id,fn,ms,args,every)=>{timers.set(id,{at:T+Math.max(ms,every?1:0),fn,args,every:every?Math.max(ms,1):0});return id;};
  window.setTimeout=(fn,ms=0,...args)=>typeof fn!=='function'?0:driven?arm(nextId++,fn,Number(ms)||0,args,false):real.setTimeout(fn,ms,...args);
  window.setInterval=(fn,ms=0,...args)=>driven?arm(nextId++,fn,Number(ms)||0,args,true):real.setInterval(fn,ms,...args);
  window.clearTimeout=window.clearInterval=id=>{if(!timers.delete(id))real.clearTimeout(id);};
  window.requestAnimationFrame=fn=>{const id=nextId++;frames.set(id,fn);return id;};
  window.cancelAnimationFrame=id=>{frames.delete(id);};
  const pump=()=>{if(!driven)turn(now(),true);real.raf(pump);};real.raf(pump);
 }
 const slow=[],lengths=[];let count=0;
 const turn=(time,drawn)=>{
  hook();const due=[...frames.values()];frames.clear();count++;const from=real.now(),built=links.length;
  for(const fn of due)try{fn(time);}catch(e){reportError(e);}
  const ms=real.now()-from;if(due.length){lengths.push({ms,drawn,where});if(ms>50)slow.push({ms:Math.round(ms),drawn,where,programs:links.length-built,at:Math.round(time)});}return ms;
 };
 const fire=()=>{for(let guard=0;guard<500;guard++){let first=null,id=0;for(const [k,t] of timers)if(t.at<=T&&(!first||t.at<first.at)){first=t;id=k;}if(!first)return;if(first.every)first.at+=first.every;else timers.delete(id);try{first.fn(...first.args);}catch(e){reportError(e);}}};
 const {port1,port2}=new MessageChannel();let wake=null;port1.onmessage=()=>{const w=wake;wake=null;w?.();};
 /** Lets React and promises run as they would between two frames. */
 const between=()=>new Promise(r=>{wake=r;port2.postMessage(0);});
 const moving=new Map();
 const animate=ms=>{for(const a of document.getAnimations()){try{if(!moving.has(a)){moving.set(a,1);a.pause();}if(a.playState==='paused')a.currentTime=Number(a.currentTime??0)+ms;}catch{/* gone meanwhile */}}};
 let draw=true;
 /** Plays n frames; the last one is drawn when asked for. */
 const advance=async(n,{render=false}={})=>{
  if(!driven){T=now();driven=true;}
  const first=lengths.length;for(let i=0;i<n;i++){T+=STEP;draw=render&&i===n-1;fire();turn(T,draw);await between();}
  draw=true;animate(n*STEP);await between();
  // What the frames that were not slow will have taken: on a busy machine their own length says too much, so none counts for more than the usual.
  const usual=lengths.slice(-200).map(l=>l.ms).sort((a,b)=>a-b)[Math.min(100,lengths.length>>1)]??0;return {...snapshot(),others:lengths.slice(first).reduce((sum,l)=>sum+(l.ms>50?0:Math.min(l.ms,usual)),0)};
 };
 /** Real time again, going on where the game's clock stands. Used while modules load and a world is being built. */
 const release=()=>{if(!driven)return;offset=T-real.now();driven=false;for(const [id,t] of [...timers]){timers.delete(id);const wait=Math.max(0,t.at-T);if(t.every)real.setInterval(()=>t.fn(...t.args),t.every);else real.setTimeout(()=>t.fn(...t.args),wait);}for(const a of moving.keys())try{if(a.playState==='paused')a.play();}catch{/* gone */}moving.clear();};

 // --- The canvas ----------------------------------------------------------------------------------------------------
 let world=null,share=scale;const shell=()=>window.__yukyo??null,find=()=>shell()?.world??window.__yukyoWorld??null;
 const hook=()=>{
  const w=find();if(!w||w===world)return;world=w;route=null;watch();
  const {render}=w;w.render=function(...a){if(blind||driven&&!draw)return;return render.apply(w,a);};
  const {renderer}=w,ratio=renderer.setPixelRatio;renderer.setPixelRatio=function(r){return ratio.call(renderer,r*share);};w.resize?.();
 };
 /** Bodies are only moved when they are drawn, which the robot mostly skips, so it asks the rules where the masks are. The
  * development server gives a file that was saved in the meantime another address: only the game's own copy knows them. */
 let hunters=null,watched=null;performance.setResourceTimingBufferSize?.(5000);
 const watch=()=>{const url=performance.getEntriesByType('resource').map(e=>e.name).filter(n=>n.includes('/app/shrine-gameplay.ts')).at(-1);if(!url||url===watched)return;watched=url;
  import(url).then(({Enemies})=>{const {update}=Enemies.prototype;Enemies.prototype.update=function(...a){hunters=this;return update.apply(this,a);};},()=>{});};
 const canvasShare=s=>{share=s;world?.resize?.();};

 // --- The virtual pad -----------------------------------------------------------------------------------------------
 let pad=null,shakes=0;
 const padOn=(id='DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)')=>{pad={id,index:0,connected:true,mapping:'standard',timestamp:now(),axes:[0,0,0,0],buttons:Array.from({length:18},()=>({pressed:false,touched:false,value:0})),vibrationActuator:{type:'dual-rumble',playEffect:()=>{shakes++;return Promise.resolve('complete');},reset:()=>Promise.resolve('complete')}};dispatchEvent(Object.assign(new Event('gamepadconnected'),{gamepad:pad}));};
 const padOff=()=>{const gone=pad;pad=null;if(gone)dispatchEvent(Object.assign(new Event('gamepaddisconnected'),{gamepad:{...gone,connected:false}}));};
 /** A browser hands out a new record for every report, so a game that keeps the old one must not see it change. */
 const padSet=({axes,buttons})=>{if(!pad)return;pad={...pad,timestamp:now(),axes:axes?[...axes]:pad.axes,buttons:pad.buttons.map((b,i)=>buttons&&i in buttons?{pressed:buttons[i]>0,touched:buttons[i]>0,value:buttons[i]}:b)};};
 try{Object.defineProperty(navigator,'getGamepads',{configurable:true,value:()=>[pad,null,null,null]});}catch{/* the pad runs need it, the others do not */}

 // --- What the robot sees -------------------------------------------------------------------------------------------
 const NONE={blue:0,red:0,gold:0},call=(name,fallback=null)=>{try{return typeof world?.[name]==='function'?world[name]():fallback;}catch{return fallback;}};
 const phase=()=>{
  const s=shell()?.flow?.phase??shell()?.store?.get?.()?.phase;if(s)return s;const q=c=>document.querySelector(c);
  return q('.notice[role=alert]')?'fault':q('.clear-screen')?'result':q('.settings-dialog')?'pause':q('.archive')?'archive':q('.title-splash')?'title':q('.stage-select')?q('button[data-mode]:not(:disabled)')?'select':'veil':document.documentElement.dataset.shrinePlaying==='true'?'play':'veil';
 };
 const snapshot=()=>{
  hook();const s=shell()?.store?.get?.()??null,out={t:Math.round(now()),frames:count,phase:phase(),device:document.documentElement.dataset.device??s?.device??null,locked:!!document.pointerLockElement,share,links:links.length,shakes};
  if(!world)return out;const p=world.camera.position,r=world.camera.rotation,run=call('runStatus',{}),bag=call('collection',{...NONE}),focus=call('focus'),tools=call('abilities');
  return {...out,x:p.x,y:p.y,z:p.z,yaw:r.y,pitch:r.x,stage:world.stage,seed:world.seed,mode:world.playMode,threat:run.state,pressure:run.pressure,deaths:run.deaths,elapsed:run.elapsed,escapes:run.escapes,held:{blue:bag.blue,red:bag.red,gold:bag.gold},offered:{blue:bag.blueOffered,red:bag.redOffered},dropped:bag.dropped??0,unlocked:!!bag.unlocked,
   finale:world.finale??null,omen:call('omenRemaining',0),rite:call('riteStatus'),completed:!!world.completed,riding:!!world.riding,light:!!(world.lit??world.flashlight?.visible),crouching:!!world.crouching,burst:tools?.burst.left??world.burstCooldown,stop:tools?.stop.active??world.timeStopRemaining,stopWait:tools?.stop.left??world.timeStopCooldown,items:call('itemStatus',{}),mirror:tools?{count:tools.mirror.count,remaining:tools.mirror.active}:call('mirrorStatus',{}),told:!!call('marks')?.reading,notes:call('noteStatus',{found:[]}).found.length,
   focus:focus?.kind??(call('nearAltar',false)?'altar':call('nearDoor',false)?'door':null),mechanism:call('mechanismNear','')||'',steer:steer()};
 };

 // --- Finding the way -----------------------------------------------------------------------------------------------
 const GRID=.4,BODY=.46;let route=null,stairs=[];
 if(clock)Promise.all([import('/app/annex.ts'),import('/app/vertical-layout.ts')]).then(([a,v])=>{stairs=[...a.STAIRS,...v.HIGH_STAIRS];},()=>{});
 const doorBox=(o,d)=>Math.abs((o.minX+o.maxX)/2-d.x)<.75&&Math.abs((o.minZ+o.maxZ)/2-d.z)<.75;
 const shut=d=>(world.doorStates?.find?.(s=>s.spec===d)?.progress??(world.obstacles.some(o=>o.minY===undefined&&doorBox(o,d))?0:1))<.92;
 /** Shortest comfortable way over a fine grid of what the visitor may walk on. Doors count as open, stairs as walls. */
 const plan=(goal,{open=[],near=.5}={})=>{
  const p=world.camera.position,cells=world.layout.grid,doors=world.layout.doors.filter(d=>!(d.floor>0));let x1=Infinity,x2=-Infinity,z1=Infinity,z2=-Infinity;
  for(const c of world.layout.cells){x1=Math.min(x1,c.x*4-2);x2=Math.max(x2,c.x*4+2);z1=Math.min(z1,c.z*4-2);z2=Math.max(z2,c.z*4+2);}
  const W=Math.ceil((x2-x1)/GRID),H=Math.ceil((z2-z1)/GRID),wall=new Uint8Array(W*H).fill(1),gx=x=>Math.floor((x-x1)/GRID),gz=z=>Math.floor((z-z1)/GRID),px=i=>x1+(i+.5)*GRID,pz=j=>z1+(j+.5)*GRID;
  for(const c of world.layout.cells)for(let j=Math.max(0,gz(c.z*4-2)-1);j<=Math.min(H-1,gz(c.z*4+2));j++)for(let i=Math.max(0,gx(c.x*4-2)-1);i<=Math.min(W-1,gx(c.x*4+2));i++)if(cells.has(Math.round(px(i)/4)+','+Math.round(pz(j)/4)))wall[j*W+i]=0;
  const block=(a,b,c,d)=>{for(let j=Math.max(0,gz(c));j<=Math.min(H-1,gz(d));j++)for(let i=Math.max(0,gx(a));i<=Math.min(W-1,gx(b));i++){const x=px(i),z=pz(j);if(x>a&&x<b&&z>c&&z<d)wall[j*W+i]=1;}};
  const near4=new Map();for(const d of doors){const k=Math.round(d.x/8)+','+Math.round(d.z/8);(near4.get(k)??near4.set(k,[]).get(k)).push(d);}
  const isDoor=o=>{const x=(o.minX+o.maxX)/2,z=(o.minZ+o.maxZ)/2;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(const d of near4.get(Math.round(x/8)+a+','+(Math.round(z/8)+b))??[])if(doorBox(o,d))return true;return false;};
  for(const o of world.obstacles)if(!isDoor(o)&&!open.some(b=>o.minX>=b.minX&&o.maxX<=b.maxX&&o.minZ>=b.minZ&&o.maxZ<=b.maxZ))block(o.minX-BODY,o.maxX+BODY,o.minZ-BODY,o.maxZ+BODY);
  for(const s of stairs)block(s.minX-1,s.maxX+1,s.minZ-1,s.maxZ+1);
  // A grid can miss an opening hardly wider than the body: the middle line of every door is free by definition.
  for(const d of doors)for(let t=-1.2;t<=1.2;t+=.2){const i=gx(d.x+(d.alongX?0:t)),j=gz(d.z+(d.alongX?t:0));if(i>=0&&j>=0&&i<W&&j<H)wall[j*W+i]=0;}
  const at=(x,z)=>{let best=-1,least=9;const ci=gx(x),cj=gz(z);for(let r=0;r<6&&best<0;r++)for(let j=cj-r;j<=cj+r;j++)for(let i=ci-r;i<=ci+r;i++)if(i>=0&&j>=0&&i<W&&j<H&&!wall[j*W+i]){const d=Math.hypot(px(i)-x,pz(j)-z);if(d<least){least=d;best=j*W+i;}}return best;};
  const from=at(p.x,p.z),to=at(goal.x,goal.z);if(from<0||to<0)return null;
  const cost=new Float32Array(W*H).fill(Infinity),back=new Int32Array(W*H).fill(-1),heap=[],tx=to%W,tz=to/W|0,far=i=>Math.hypot(i%W-tx,(i/W|0)-tz);
  const push=(f,i)=>{heap.push([f,i]);let k=heap.length-1;while(k){const u=k-1>>1;if(heap[u][0]<=heap[k][0])break;[heap[u],heap[k]]=[heap[k],heap[u]];k=u;}},pop=()=>{const top=heap[0],last=heap.pop();if(heap.length){heap[0]=last;let k=0;for(;;){let c=2*k+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[k][0]<=heap[c][0])break;[heap[c],heap[k]]=[heap[k],heap[c]];k=c;}}return top;};
  cost[from]=0;push(far(from),from);let found=false;
  while(heap.length){
   const [f,i]=pop();if(i===to){found=true;break;}if(f>cost[i]+far(i)+1e-3)continue;const cx=i%W,cz=i/W|0;
   for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){if(!dx&&!dz)continue;const nx=cx+dx,nz=cz+dz;if(nx<0||nz<0||nx>=W||nz>=H)continue;const n=nz*W+nx;if(wall[n]||dx&&dz&&(wall[cz*W+nx]||wall[nz*W+cx]))continue;
    // Close to a wall costs more, so that a running body keeps to the middle.
    let tight=0;for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]){const u=nx+a*2,v=nz+b*2;if(u<0||v<0||u>=W||v>=H||wall[v*W+u])tight++;}
    const c=cost[i]+Math.hypot(dx,dz)*(1+.45*tight);if(c<cost[n]-1e-4){cost[n]=c;back[n]=i;push(c+far(n),n);}}
  }
  if(!found)return null;
  const cellsOf=[];for(let i=to;i>=0;i=back[i])cellsOf.push(i);cellsOf.reverse();
  const free=(a,b)=>{const ax=a%W,az=a/W|0,bx=b%W,bz=b/W|0,n=Math.max(1,Math.ceil(Math.hypot(bx-ax,bz-az)*2.5));let last=a;for(let k=0;k<=n;k++){const i=Math.round(az+(bz-az)*k/n)*W+Math.round(ax+(bx-ax)*k/n);if(wall[i])return false;const sx=i%W-last%W,sz=(i/W|0)-(last/W|0);if(sx&&sz&&(wall[last+sx]||wall[last+sz*W]))return false;last=i;}return true;};
  const points=[{x:p.x,z:p.z}];let k=0;while(k<cellsOf.length-1){let n=Math.min(cellsOf.length-1,k+60);while(n>k+1&&!free(cellsOf[k],cellsOf[n]))n--;
   // Through a door the way is square: straight before it, straight behind it.
   const a=points.at(-1),b={x:px(cellsOf[n]%W),z:pz(cellsOf[n]/W|0)};
   for(const [d,s] of doors.map(d=>{const u=d.alongX?a.z-d.z:a.x-d.x,v=d.alongX?b.z-d.z:b.x-d.x;if(u*v>=0)return null;const s=u/(u-v),off=d.alongX?a.x+(b.x-a.x)*s-d.x:a.z+(b.z-a.z)*s-d.z;return Math.abs(off)<1.7?[d,s,Math.sign(v)]:null;}).filter(Boolean).sort((q,w)=>q[1]-w[1])){void s;const dir=Math.sign((d.alongX?b.z:b.x)-(d.alongX?d.z:d.x));for(const t of [-1.1,1.1])points.push({x:d.x+(d.alongX?0:t*dir),z:d.z+(d.alongX?t*dir:0),...(t<0?{door:d}:{})});}
   points.push(b);k=n;}
  const metres=points.reduce((m,q,i)=>i?m+Math.hypot(q.x-points[i-1].x,q.z-points[i-1].z):0,0);
  route={points,at:0,goal,near,metres,best:Infinity,stuck:0,seen:now()};return {metres,points:points.length,end:points.at(-1)};
 };
 const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
 /** Where to look now to keep to the way, and what stands in it. */
 const steer=()=>{
  if(!route||!world)return null;const p=world.camera.position,q=route.points,AHEAD=1.5;
  // Forward only: the nearest of the next few legs, so that a loop never pulls the robot back.
  let leg=route.at,least=Infinity,along=0;for(let i=route.at;i<Math.min(q.length-1,route.at+3);i++){const a=q[i],b=q[i+1],l=Math.hypot(b.x-a.x,b.z-a.z)||1e-6,s=Math.max(0,Math.min(1,((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/l/l)),d=Math.hypot(a.x+(b.x-a.x)*s-p.x,a.z+(b.z-a.z)*s-p.z);if(d<least-.15){least=d;leg=i;along=s*l;}}
  route.at=leg;let rest=-along;for(let i=leg;i<q.length-1;i++)rest+=Math.hypot(q[i+1].x-q[i].x,q[i+1].z-q[i].z);
  let left=along+AHEAD,i=leg;while(i<q.length-2){const l=Math.hypot(q[i+1].x-q[i].x,q[i+1].z-q[i].z);if(left<=l)break;left-=l;i++;}
  const a=q[i],b=q[Math.min(i+1,q.length-1)],l=Math.hypot(b.x-a.x,b.z-a.z)||1e-6,s=Math.min(1,left/l),aim={x:a.x+(b.x-a.x)*s,z:a.z+(b.z-a.z)*s};
  const away=Math.hypot(route.goal.x-p.x,route.goal.z-p.z);if(rest<route.best-.25){route.best=rest;route.seen=now();}
  const door=q.slice(leg,leg+3).map(o=>o.door).find(d=>d&&Math.hypot(d.x-p.x,d.z-p.z)<3.4)??null;
  return {turn:angle(Math.atan2(-(aim.x-p.x),-(aim.z-p.z))-world.camera.rotation.y),rest,off:least,away,done:away<route.near||rest<.35,still:now()-route.seen,door:door?{shut:shut(door),away:Math.hypot(door.x-p.x,door.z-p.z),turn:angle(Math.atan2(-(door.x-p.x),-(door.z-p.z))-world.camera.rotation.y)}:null};
 };
 const turnTo=v=>angle(Math.atan2(-(v.x-world.camera.position.x),-(v.z-world.camera.position.z))-world.camera.rotation.y);
 /** Beads still lying about. The world tells if it can; its scene knows them by name. */
 const beads=()=>{
  if(world.beads)return [...world.beads].filter(b=>!b.collected&&b.floor<1).map(b=>({id:b.id,color:b.color,dropped:!!b.dropped,x:b.position.x,z:b.position.z}));
  const out=[];world.scene.traverse(o=>{const m=/^magatama-(?!drop-glow)(.+)$/.exec(o.name);if(!m)return;const v=o.getWorldPosition(o.position.clone()),lift=world.terrainHeight?.(v.z)??0;if(v.y-lift<4)out.push({id:m[1],color:m[1].startsWith('gold')?'gold':m[1].startsWith('red')?'red':'blue',dropped:false,x:v.x,z:v.z});});{const p=world.camera.position;if(!p.__spot){p.__spot={};const set=p.set;p.set=function(x,y,z){if(Math.hypot(x-p.x,z-p.z)>2)Object.assign(p.__spot,{x:p.x,z:p.z});return set.call(p,x,y,z);};}if(p.__spot.x!==undefined&&(call('collection')?.dropped??0)>0)out.push({id:'bundle',color:'gold',dropped:true,x:p.__spot.x,z:p.__spot.z});}return out;
 };
 const foes=()=>{
  const list=(world.enemies??hunters)?.actors;if(list)return list.map(e=>({kind:e.kind,x:e.position.x,z:e.position.z,floor:e.floor,mode:e.brain?.mode,dormant:!!e.dormant})).filter(e=>Math.abs(e.floor-0)<1);
  return world.figures.enemies.actors.filter((e,i)=>world.figures.shown().some(b=>b.root.visible&&b.root.name==='horror-'+e.kind&&Math.hypot(b.root.position.x-e.position.x,b.root.position.z-e.position.z)<.01)&&e.floor<4).map(e=>({kind:e.kind,x:e.position.x,z:e.position.z,floor:e.floor}));
 };
 /** Crossing lanterns. A world that does not name them still has them as walls of one size; whether they burn it then only tells by what they have said. */
 const lanterns=()=>(world.lanternStatus?.()??world.obstacles.filter(o=>o.maxY===1.25&&Math.abs(o.maxX-o.minX-.44)<.01&&Math.abs(o.maxZ-o.minZ-.44)<.01).map(o=>({x:(o.minX+o.maxX)/2,z:(o.minZ+o.maxZ)/2}))).map(l=>({x:l.x??l.position?.x,z:l.z??l.position?.z,lit:!!(l.lit??l.burning)})).filter(l=>Number.isFinite(l.x));

 // --- What a visitor can read and press ----------------------------------------------------------------------------
 const labelOf=e=>(e.getAttribute?.('aria-label')||e.textContent||'').replace(/\s+/g,' ').trim();
 const pathOf=e=>{const own=x=>x.tagName.toLowerCase()+(x.id?'#'+x.id:'')+(typeof x.className==='string'&&x.className.trim()?'.'+x.className.trim().split(/\s+/)[0]:'');const parts=[];for(let x=e;x&&x!==document.body&&parts.length<3;x=x.parentElement)parts.unshift(own(x));return parts.join('>');};
 const CONTROLS='button,a[href],input,select,summary,[role=button],[role=slider],[role=switch],[role=radio],[role=tab],[role=menuitem]';
 /** Checks the page as it stands: type size, touch targets, the edges of the window, things lying on each other. */
 const audit=({touch=false}={})=>{
  // Labels of the HUD let the mouse through, which also hides them from hit tests.
  const style=document.createElement('style');style.textContent='*{pointer-events:auto!important}';document.head.append(style);
  try{
   const W=innerWidth,H=innerHeight,faults=[],shade=new Map(),opacity=e=>{if(!e||e===document)return 1;let v=shade.get(e);if(v===undefined){const s=getComputedStyle(e);v=s.visibility==='hidden'&&e.children.length===0||s.display==='none'?0:Number(s.opacity)*opacity(e.parentElement);shade.set(e,v);}return v;};
   const solid=e=>{if(e instanceof HTMLCanvasElement)return e.width>0&&!e.closest('[aria-hidden=true]');const s=getComputedStyle(e),m=/rgba?\(([^)]+)\)/.exec(s.backgroundColor),p=m?m[1].split(/[ ,/]+/).map(Number):[0,0,0,0];return (p.length<4||p[3]>.85)&&!!m&&opacity(e)>.85;};
   /** Whether the point really shows this element, and not something painted over it. */
   const shown=(e,x,y)=>{for(const o of document.elementsFromPoint(x,y)){if(o===e||e.contains(o)||o.contains(e))return true;if(solid(o))return false;}return false;};
   const clipped=e=>{for(let x=e.parentElement;x&&x!==document.body;x=x.parentElement){const s=getComputedStyle(x);if(/auto|scroll/.test(s.overflowX+s.overflowY)&&(x.scrollHeight>x.clientHeight+1||x.scrollWidth>x.clientWidth+1))return x;}return null;};
   const inside=(r,box)=>r.right>box.left+1&&r.left<box.right-1&&r.bottom>box.top+1&&r.top<box.bottom-1;
   const say=(kind,e,text,detail)=>faults.push({kind,at:pathOf(e),text:text.slice(0,40),detail});
   const words=[],walk=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);
   for(let n=walk.nextNode();n;n=walk.nextNode()){
    const text=n.nodeValue.replace(/\s+/g,' ').trim(),e=n.parentElement;if(!text||!e||/^(SCRIPT|STYLE|NOSCRIPT|TITLE)$/.test(e.tagName)||e.closest('.sr-only,[hidden],vite-error-overlay')||opacity(e)<.05)continue;
    const s=getComputedStyle(e);if(s.visibility==='hidden'||parseFloat(s.fontSize)===0)continue;const range=document.createRange();range.selectNodeContents(n);const r=range.getBoundingClientRect();if(r.width<1||r.height<1)continue;
    // One pixel of text is how screen readers are spoken to.
    const own=e.getBoundingClientRect();if(own.width<=2&&own.height<=2)continue;
    const scroller=clipped(e);if(scroller&&!inside(r,scroller.getBoundingClientRect()))continue;
    const cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2,inWindow=cx>=0&&cy>=0&&cx<W&&cy<H;if(inWindow&&![.5,.2,.8].some(k=>shown(e,r.left+r.width*k,cy)))continue;
    // offsetHeight is rounded: less than a pixel of difference is no scale.
    const stretch=e.offsetHeight>0&&!(e instanceof SVGElement)&&Math.abs(own.height-e.offsetHeight)>=1?own.height/e.offsetHeight:1,px=parseFloat(s.fontSize)*(e instanceof SVGElement?(e.getScreenCTM?.()?.a??1):Math.abs(stretch-1)<.02?1:stretch);
    if(px<11.95)say('small text',e,text,px.toFixed(1)+' px');
    // A strip that slides under its own frame cuts its words on purpose.
    let frame=e;while(frame&&frame!==document.body&&getComputedStyle(frame).overflowX==='visible')frame=frame.parentElement;const cutter=frame&&frame!==document.body&&frame!==document.documentElement?frame:null;
    const visible=cutter?{left:Math.max(r.left,cutter.getBoundingClientRect().left),right:Math.min(r.right,cutter.getBoundingClientRect().right),top:r.top,bottom:r.bottom}:r;
    if(!scroller&&visible.right>visible.left&&(visible.left<-1||visible.right>W+1||visible.top<-1||visible.bottom>H+1))say('outside the window',e,text,[visible.left,visible.top,visible.right,visible.bottom].map(Math.round).join(' '));
    if(cutter&&!scroller&&!cutter.closest('[aria-hidden=true]')&&s.textOverflow!=='ellipsis'){const c=cutter.getBoundingClientRect();if(r.right>c.right+2||r.left<c.left-2||r.bottom>c.bottom+r.height*.45)say('cut off',e,text,'by '+pathOf(cutter));}
    if(visible.right-visible.left<2)continue;
    // The box of a line is nearly half as high again as its letters: what lies in that margin covers nothing.
    const air=parseFloat(s.fontSize)*.2,flat=s.writingMode==='horizontal-tb';
    words.push({e,text,r:flat?{left:visible.left,right:visible.right,top:r.top+air,bottom:r.bottom-air,width:visible.right-visible.left,height:r.height-2*air}:{left:r.left+air,right:r.right-air,top:r.top,bottom:r.bottom,width:r.width-2*air,height:r.height},alpha:opacity(e)});
   }
   const presses=[...document.querySelectorAll(CONTROLS)].filter(e=>!e.disabled&&opacity(e)>.05&&getComputedStyle(e).visibility!=='hidden'&&e.getClientRects().length&&!e.closest('[hidden],.sr-only')).map(e=>({e,r:e.getBoundingClientRect(),text:labelOf(e)})).filter(o=>o.r.width>2&&o.r.height>2);
   for(const o of presses){
    const {e,r,text}=o,cx=(r.left+r.right)/2,cy=(r.top+r.bottom)/2,scroller=clipped(e);if(scroller&&!inside(r,scroller.getBoundingClientRect()))continue;
    o.live=cx>=0&&cy>=0&&cx<W&&cy<H&&shown(e,cx,cy);if(!scroller&&(r.left<-1||r.top<-1||r.right>W+1||r.bottom>H+1)&&(o.live||cx<0||cy<0||cx>=W||cy>=H))say('outside the window',e,text,[r.left,r.top,r.right,r.bottom].map(Math.round).join(' '));
    if(!o.live||!touch||scroller)continue;
    // A target may be larger than it looks: what counts is what a finger 21.5 px off the middle still hits.
    const hits=(dx,dy)=>{const h=document.elementFromPoint(cx+dx,cy+dy),l=e.closest('label');return !!h&&(h===e||e.contains(h)||!!l&&l.contains(h));};
    // Here the layers have to let the finger through as they really do.
    style.disabled=true;const wide=r.width>=43.5||hits(-21.5,0)&&hits(21.5,0),tall=r.height>=43.5||hits(0,-21.5)&&hits(0,21.5);style.disabled=false;if(!wide||!tall)say('small target',e,text,Math.round(r.width)+' x '+Math.round(r.height)+' px');
   }
   // The box of a line reaches beyond its ink above and below, in vertical writing to the sides: boxes may touch where the words do not.
   const ink=o=>{const upright=/^vertical/.test(getComputedStyle(o.e).writingMode),{left,right,top,bottom,width,height}=o.r,x=upright?width*.13:0,y=upright?0:height*.13;return {left:left+x,right:right-x,top:top+y,bottom:bottom-y,width:width-2*x,height:height-2*y};};
   const things=[...words.map(o=>({...o,r:ink(o),word:true})),...presses.filter(o=>o.live).map(o=>({...o,word:false}))];
   for(let i=0;i<things.length;i++)for(let j=i+1;j<things.length;j++){
    const a=things[i],b=things[j];if(a.e===b.e||a.e.contains(b.e)||b.e.contains(a.e)||!a.word&&!b.word&&a.e.parentElement===b.e.parentElement&&a.r.width*a.r.height===0)continue;
    const w=Math.min(a.r.right,b.r.right)-Math.max(a.r.left,b.r.left),h=Math.min(a.r.bottom,b.r.bottom)-Math.max(a.r.top,b.r.top);if(w<3||h<3)continue;
    const least=Math.min(a.r.width*a.r.height,b.r.width*b.r.height);if(w*h<.12*least)continue;
    const x=(Math.max(a.r.left,b.r.left)+Math.min(a.r.right,b.r.right))/2,y=(Math.max(a.r.top,b.r.top)+Math.min(a.r.bottom,b.r.bottom))/2;if(x<0||y<0||x>=W||y>=H||!shown(a.e,x,y)||!shown(b.e,x,y))continue;
    say('overlap',a.e,a.text+' / '+b.text,pathOf(b.e)+' '+Math.round(w)+' x '+Math.round(h));
   }
   const page=document.scrollingElement;if(page&&(page.scrollWidth>W+1||page.scrollHeight>H+1)&&getComputedStyle(document.body).overflow!=='hidden'&&getComputedStyle(page).overflow!=='hidden')faults.push({kind:'page scrolls',at:'html',text:'',detail:page.scrollWidth+' x '+page.scrollHeight});
   return {faults,words:words.length,controls:presses.filter(o=>o.live).length,nodes:document.querySelectorAll('body *:not(script,style,link,template)').length};
  }finally{style.remove();}
 };
 /** Finds a control by selector or by what it says; the middle of what is visible of it. */
 const locate=({css,text,last=false})=>{
  let all;try{all=[...document.querySelectorAll(css??CONTROLS)];}catch{return null;}
  const re=text?new RegExp(text):null;all=all.filter(e=>e.getClientRects().length&&!e.disabled&&e.getAttribute('aria-disabled')!=='true'&&getComputedStyle(e).visibility!=='hidden'&&(!re||re.test(labelOf(e))||re.test((e.textContent??'').trim())));
  const e=last?all.at(-1):all[0];if(!e)return null;let r=e.getBoundingClientRect();if(r.top<0||r.bottom>innerHeight||r.left<0||r.right>innerWidth){e.scrollIntoView({block:'center',inline:'center'});r=e.getBoundingClientRect();}
  return {x:(Math.max(0,r.left)+Math.min(innerWidth,r.right))/2,y:(Math.max(0,r.top)+Math.min(innerHeight,r.bottom))/2,text:labelOf(e).slice(0,40),focused:document.activeElement===e||e.contains(document.activeElement),label:pathOf(e)};
 };
 /** For a pad or the arrow keys: which way the wanted control lies from the one that has the focus. */
 const bearing=o=>{const t=locate(o),a=document.activeElement;if(!t)return null;if(t.focused)return 'here';if(!a||a===document.body)return 'down';const r=a.getBoundingClientRect(),dx=t.x-(r.left+r.right)/2,dy=t.y-(r.top+r.bottom)/2;return Math.abs(dy)>=Math.min(24,r.height*.6)?dy>0?'down':'up':dx>0?'right':'left';};
 window.__qa={advance,release,snapshot,plan,steer,beads,foes,lanterns,audit,locate,bearing,turnTo,canvasShare,padOn,padOff,padSet,links,slow,lengths,tasks,rejections,between,forget:()=>{route=null;if(!find())world=null;},mark:w=>{where=w;},get driven(){return driven;},get world(){hook();return world;}};
}
