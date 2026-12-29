/** Counts what a frame costs at the ten viewpoints of the baseline, and holds it against the budgets of the release.
 *
 *   node scripts/bench-views.mjs [--stage shrine,outer|all] [--quality high,low] [--base http://localhost:5176]
 *        [--before http://localhost:5173|before.json] [--save now.json] [--seed 17] [--views 10] [--steps 600] [--counts] [--verbose]
 *   node scripts/bench-views.mjs --sheet nine.png [--stage all] [--quality high] [--set stages|gate] [--width 640]
 *
 * Counts do not depend on the machine. Times are thread times, so a busy machine changes them little; the load is printed
 * beside them. With --counts the graphics driver is asked for nothing: the counts stay exact and come sooner, but render()
 * then lacks the driver's share and is not judged. The exit code is 1 when a budget is broken.
 * --sheet photographs the stages instead: three views of each, or with --set gate the 22 views that scripts/picture-gate.py
 * judges; the single pictures land in a folder beside the sheet, and --stage takes some of them again. */
import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {cpus,loadavg} from 'node:os';
import path from 'node:path';
import {contactSheet,metricsOf,openBench} from './lib/browser.mjs';

const args=process.argv.slice(2),flag=n=>args.includes('--'+n),opt=(n,d)=>{const i=args.indexOf('--'+n);return i<0||i+1>=args.length?d:args[i+1];};
if(flag('help')){console.log('See the head of scripts/bench-views.mjs.');process.exit(0);}
const STAGES=['shrine','outer','abyss','circus','orchestra','mountain','parallel','ultrareal','error'],LEVELS=['low','medium','high','ultra'];
const list=(v,all)=>v==='all'?all:v.split(','),sheet=opt('sheet',null),stages=list(opt('stage',sheet?'all':'shrine'),STAGES),levels=list(opt('quality','high'),LEVELS),seed=Number(opt('seed','17')),base=opt('base',process.env.BASE??'http://localhost:5176').replace(/\/$/,''),beforeFrom=opt('before',null),count=Number(opt('views','10')),steps=Number(opt('steps','600'));
for(const s of stages)if(!STAGES.includes(s)){console.error('Unknown stage '+s+'.');process.exit(2);}
for(const q of levels)if(!LEVELS.includes(q)){console.error('Unknown quality '+q+'.');process.exit(2);}
/** §5.1 of the specification. Scene passes: the picture itself, the torch's shadow, and one more at most. */
const BUDGET={low:{calls:[90,140],triangles:.20,scene:1,screen:7},medium:{calls:[120,200],triangles:.35,scene:2,screen:12},high:{calls:[200,320],triangles:.60,scene:3,screen:14,render:[6,12]},ultra:{calls:[320,480],triangles:1,scene:3,screen:14}},STEP={mean:.25,p99:1.6,garbage:120};
const prefs=quality=>({revision:2,stickSensitivity:1,touchSensitivity:1,mouseSensitivity:1,fov:70,brightness:1.15,quality,invertY:false,motion:false,stamina:false,masterVolume:.8,ambienceVolume:.7,effectsVolume:.85,grain:true,hud:'auto',textScale:1,hints:true,vibration:.7,softFlash:false,lessMotion:false,sprintMode:'hold',crouchMode:'toggle',touchMirror:false,touchScale:1,touchRun:'ring',padGlyphs:'auto'});
const load=()=>loadavg()[0]/cpus().length;

/** Raises one stage in an empty page and warms it up as the game does. */
async function raise(b,stage,quality,mode){
 const c0=(await metricsOf(b.cdp)).TaskDuration,r=await b.page.evaluate(async({stage,seed,mode,prefs})=>{
  const {createWorld}=await import('/app/shrine-world.ts');window.w?.dispose();document.querySelectorAll('canvas').forEach(c=>c.remove());window.w=null;window.gc?.();
  const canvas=document.createElement('canvas');document.body.appendChild(canvas);const a=performance.now(),w=window.w=createWorld(canvas,undefined,seed,stage),built=performance.now()-a;
  w.configure(prefs);w.setMode(mode);window.t=1000;w.camera.updateMatrixWorld();if(w.prepare)await w.prepare();await w.scannedReady?.catch?.(()=>{});await new Promise(r=>setTimeout(r,600));
  w.render(window.t+=16);const gl=w.renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));return {built:Math.round(built),programs:w.renderer.info.programs.length};
 },{stage,seed,mode,prefs:prefs(quality)});
 return {...r,cpu:Math.round(((await metricsOf(b.cdp)).TaskDuration-c0)*1000)};
}
/** Counts passes by looking at what the renderer is asked to draw. */
const instrument=page=>page.evaluate(()=>{
 const w=window.w,{renderer}=w,info=renderer.info,tally=window.tally={scene:0,shadow:0,screen:0,shadowCalls:0,shadowTriangles:0};info.autoReset=false;
 const draw=renderer.render;renderer.render=function(scene,...a){if(scene===w.scene)tally.scene++;else tally.screen++;return draw.call(renderer,scene,...a);};
 // The shadow of the torch and of a lamp are passes over the scene as well; refreshes that draw nothing are not.
 const map=renderer.shadowMap,shade=map.render;map.render=function(lights,...a){const c=info.render.calls,t=info.render.triangles,due=map.enabled&&(map.autoUpdate||map.needsUpdate)?lights.filter(l=>l.shadow&&(l.shadow.autoUpdate||l.shadow.needsUpdate)).length:0;const r=shade.call(map,lights,...a);if(info.render.calls>c){tally.shadow+=Math.max(1,due);tally.shadowCalls+=info.render.calls-c;tally.shadowTriangles+=info.render.triangles-t;}return r;};
});
/** The recipe of the baseline: ten cells and headings drawn from one fixed stream, or a list to be repeated elsewhere. */
const viewpoints=(page,count,wanted)=>page.evaluate(({count,wanted})=>{
 const w=window.w,shut=c=>w.obstacles.some(o=>c.x*4>o.minX-.5&&c.x*4<o.maxX+.5&&c.z*4>o.minZ-.5&&c.z*4<o.maxZ+.5),cells=w.layout.cells.filter(c=>!shut(c));
 if(wanted)return wanted.map(v=>{const near=cells.reduce((a,c)=>Math.hypot(c.x*4-v.x,c.z*4-v.z)<Math.hypot(a.x*4-v.x,a.z*4-v.z)?c:a);return {x:near.x*4,z:near.z*4,yaw:v.yaw,kind:near.kind,moved:Math.round(Math.hypot(near.x*4-v.x,near.z*4-v.z))};});
 let s=12345;const rnd=()=>{s=(s*1103515245+12345)&0x7fffffff;return s/0x7fffffff;};
 return Array.from({length:count},()=>{const c=cells[Math.floor(rnd()*cells.length)];return {x:c.x*4,z:c.z*4,yaw:rnd()*Math.PI*2,kind:c.kind,moved:0};});
},{count,wanted});

/** On a crowded machine the kernel ends the browser first; that is no result, so the work starts again. */
async function patient(work){for(let i=0;;i++)try{return await work();}catch(e){if(i===2||!/crashed|closed/.test(e.message))throw e;console.log('  the browser was killed, once more');await new Promise(r=>setTimeout(r,8000));}}
async function measure(url,stage,quality,wanted){
 const b=await openBench({base:url,width:960,height:540,blind:flag('counts')});
 try{
  const made=await raise(b,stage,quality,'normal');await instrument(b.page);const spots=await viewpoints(b.page,count,wanted),views=[],cpu=async(fn,arg)=>{const a=(await metricsOf(b.cdp)).TaskDuration,v=await b.page.evaluate(fn,arg);return [v,((await metricsOf(b.cdp)).TaskDuration-a)*1000];};
  let idle=Infinity;for(let i=0;i<4;i++)idle=Math.min(idle,(await cpu(()=>0))[1]);
  for(const v of spots){
   await b.page.evaluate(v=>{const w=window.w;w.camera.position.set(v.x,1.68,v.z);w.camera.rotation.set(0,v.yaw,0);for(let i=0;i<3;i++){w.step(1/60);w.render(window.t+=300);}const gl=w.renderer.getContext();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));},v);
   const N=6,[q,ms]=await cpu(N=>{const w=window.w,info=w.renderer.info,tally=window.tally,keys=Object.keys(tally),out=[];for(let i=0;i<N;i++){info.reset();for(const k of keys)tally[k]=0;w.render(window.t+=16.7);out.push({calls:info.render.calls,triangles:info.render.triangles,...tally});}
    // Passes that take turns must be judged by the frame that has most of them.
    const most=k=>Math.max(...out.map(o=>o[k]));return {calls:most('calls'),triangles:most('triangles'),scene:Math.max(...out.map(o=>o.scene+o.shadow)),shadow:most('shadow'),shadowCalls:most('shadowCalls'),screen:most('screen')};},N);
   views.push({...v,...q,ms:Math.max(0,ms-idle)/N});
  }
  // Steps are taken where the last view stands, with the masks awake and the visitor walking on the spot.
  // The heap is read over the protocol, since the page's own number stands still for 50 ms at a time.
  const pace=n=>b.page.evaluate(n=>{const w=window.w;for(let i=0;i<n;i++){w.move(0,i%2?1:-1,0,false,1/60);w.step(1/60);}w.drainCues();},n),heap=async()=>(await b.cdp.send('Runtime.getHeapUsage')).usedSize/1024;
  await pace(120);await b.page.evaluate(()=>window.gc?.());const h0=await heap();await pace(60);const garbage=Math.max(0,await heap()-h0)/60;
  const [walk,all]=await cpu(n=>{const w=window.w,ms=new Float64Array(n);
   for(let i=0;i<n;i++){const t=performance.now();w.move(0,i%2?1:-1,0,false,1/60);w.step(1/60);ms[i]=performance.now()-t;if(i%60===59)w.drainCues();}const wall=ms.reduce((a,b)=>a+b,0);ms.sort();return {wall,p50:ms[n>>1],p99:ms[Math.floor(n*.99)],programs:w.renderer.info.programs.length};},steps);
  const mean=k=>views.reduce((s,v)=>s+v[k],0)/views.length,max=k=>Math.max(...views.map(v=>v[k]));
  const row={stage,quality,counts:flag('counts'),built:made.built,cpu:made.cpu,programs:made.programs,later:walk.programs-made.programs,calls:[mean('calls'),max('calls')],triangles:mean('triangles')/1e6,scene:max('scene'),screen:max('screen'),render:[mean('ms'),max('ms')],step:{mean:Math.max(0,all-idle)/steps,p99:walk.p99,p50:walk.p50,garbage},load:load(),views};
  if(b.troubles.length)row.troubles=b.troubles.slice(0,6);return row;
 }finally{await b.close();}
}
const n1=v=>v.toFixed(v<10?2:1),k=v=>Math.round(v).toString(),cell=(s,w)=>String(s).padStart(w);
/** One line per number: what it was, what it is, what it may be. */
function report(now,was){
 const g=BUDGET[now.quality],s=now.stage==='shrine',rows=[],add=(name,get,limit,show,hard=true)=>{const v=get(now),over=limit!==undefined&&v>limit*1.0005;rows.push({name,was:was?show(get(was)):'',now:show(v),limit:limit===undefined?'':show(limit),mark:limit===undefined?'':!over?'ok':hard?'OVER':'over, not judged here',bad:over&&hard,part:was&&get(was)>0?Math.round(v/get(was)*100)+' %':''});};
 add('draw calls, mean',r=>r.calls[0],g.calls[0],k);add('draw calls, most',r=>r.calls[1],g.calls[1],k);add('triangles, mean (M)',r=>r.triangles,g.triangles,v=>v.toFixed(2));add('scene passes, most',r=>r.scene,g.scene,k);add('screen passes, most',r=>r.screen,g.screen,k);
 add('render() JS, mean ms',r=>r.render[0],g.render?.[0],n1,!now.counts);add('render() JS, most ms',r=>r.render[1],g.render?.[1],n1,!now.counts);add('step(), mean ms',r=>r.step.mean,STEP.mean,n1);
 // The slowest hundredth is wall time and means nothing while other programs take the processor away.
 add('step(), p99 ms',r=>r.step.p99,STEP.p99,n1,now.load<.6);add('garbage per step (KB)',r=>r.step.garbage,STEP.garbage,k);add('programs',r=>r.programs,undefined,k);add('programs built while looking',r=>r.later,0,k);add('building, thread ms',r=>r.cpu,undefined,k);
 console.log('\n'+now.stage+', '+now.quality+(s?'':' (budgets are those of the shrine)')+(now.counts?', counts only':'')+', load '+now.load.toFixed(1)+' per core');console.log(cell('',30)+(was?cell('before',10):'')+cell('now',10)+(was?cell('of it',8):'')+cell('budget',10));
 for(const r of rows)console.log(cell(r.name,30)+(was?cell(r.was,10):'')+cell(r.now,10)+(was?cell(r.part,8):'')+cell(r.limit,10)+(r.mark?'  '+r.mark:''));
 const moved=now.views.filter(v=>v.moved);if(moved.length)console.log('  '+moved.length+' views had to move by up to '+Math.max(...moved.map(v=>v.moved))+' m, the plan of the place has changed');
 if(flag('verbose'))for(const v of now.views)console.log('   '+cell(v.kind,9)+cell(Math.round(v.x),6)+cell(Math.round(v.z),6)+cell(v.calls,7)+' calls'+cell((v.triangles/1e6).toFixed(2),7)+' M '+cell(v.scene,3)+' scene '+cell(v.shadowCalls,4)+' shadow calls '+cell(v.screen,3)+' screen '+cell(n1(v.ms),7)+' ms');
 for(const t of now.troubles??[])console.log('  ! '+t.kind+' '+t.text);
 return rows.filter(r=>r.bad).length;
}

// --- Pictures ----------------------------------------------------------------------------------------------------------
const THREE_EACH={shrine:[['passage',0],['room',0],['yokocho',0,true]],outer:[['field',0],['yokocho',0],['field',2,true]],abyss:[['cave',0],['cistern',0],['cave',2,true]],circus:[['field',0],['room',2],['hall',0,true]],orchestra:[['passage',0],['hall',0],['room',2,true]],mountain:[['field',0],['cave',0],['hall',1,true]],parallel:[['passage',0],['hall',1],['field',0,true]],ultrareal:[['passage',0],['hall',1],['room',3,true]],error:[['passage',0],['hall',0],['room',0,true]]};
const GATE={shrine:['bath','cave','passage','room','shop','yokocho'],outer:['field','yokocho'],abyss:['cave','cistern'],circus:['field','room'],orchestra:['passage','room'],mountain:['cave','field'],parallel:['field','hall'],ultrareal:['passage','room'],error:['passage','room']};
async function photograph(file){
 const wide=Number(opt('width','640')),quality=levels[0],gate=opt('set','stages')==='gate',folder=file.replace(/\.png$/,'')+'-views';mkdirSync(folder,{recursive:true});
 // Stages that are not asked for keep the pictures of an earlier call, so a single one can be taken again.
 const stageOf=p=>STAGES.indexOf(p.label.split('-')[0]),pictures=readdirSync(folder).filter(f=>f.endsWith('.png')).sort().map(f=>({label:f.slice(0,-4),file:path.join(folder,f)})).filter(p=>stageOf(p)>=0&&!stages.includes(STAGES[stageOf(p)])).map(p=>({...p,data:readFileSync(p.file)}));let faults=0;
 const shoot=async stage=>{
  const began=Date.now(),got=[],b=await openBench({base,width:wide,height:Math.round(wide*9/16)});
  try{
   const made=await raise(b,stage,quality,'gallery');
   for(const [kind,nth,light=false] of gate?GATE[stage].map(k=>[k,0]):THREE_EACH[stage]){
    const at=await b.page.evaluate(async({kind,nth,light})=>{
     // The longest straight run of one kind of area, or the corner of a room: the views the look was judged by.
     const w=window.w,grid=w.layout.grid,all=[];
     if(kind==='room')w.layout.rooms.forEach((r,i)=>all.push({score:(i*7919)%97,x:r.x1*4-.6,z:r.z1*4-.6,yaw:Math.atan2(-(r.x2-r.x1),-(r.z2-r.z1))}));
     else w.layout.cells.filter(c=>c.kind===kind).forEach((c,i)=>{for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){let m=0;while(grid.get((c.x+dx*(m+1))+','+(c.z+dz*(m+1)))?.kind===kind&&m<9)m++;all.push({score:m+((i*31+dx*7+dz*13)%17)/20,x:c.x*4,z:c.z*4,yaw:Math.atan2(-dx,-dz)});}});
     all.sort((a,b)=>b.score-a.score);const picked=[];for(const v of all){if(picked.every(o=>Math.hypot(o.x-v.x,o.z-v.z)>14))picked.push(v);if(picked.length>nth)break;}const v=picked[nth]??picked.at(-1);if(!v)return null;
     w.flashlight.visible=light;w.camera.position.set(v.x,1.68,v.z);w.camera.rotation.set(-.03,v.yaw+.12,0);for(let i=0;i<3;i++){w.step(1/30);w.render(window.t+=300);}return v;
    },{kind,nth,light});
    if(!at){console.log('  '+stage+' has no '+kind);continue;}
    const name=stage+'-'+kind+(nth?nth:'')+(light?'-torch':''),data=await b.page.screenshot({path:path.join(folder,name+'.png'),timeout:600000});got.push({label:name,data});
   }
   console.log(stage+': built in '+(made.built/1000).toFixed(1)+' s, '+made.programs+' programs, '+Math.round((Date.now()-began)/1000)+' s in all'+(b.troubles.length?', ! '+b.troubles[0].text:''));return {got,bad:b.troubles.some(t=>t.kind!=='warning')};
  }finally{await b.close();}
 };
 for(const stage of stages){
  try{const {got,bad}=await patient(()=>shoot(stage));pictures.push(...got);if(bad)faults++;}catch(e){faults++;console.log(stage+': '+e.message.split('\n')[0]);}
  // The sheet grows stage by stage: whoever waits can look at it, and a crash later on loses nothing.
  if(pictures.length){const s=await openBench({base,width:200,height:200});try{await contactSheet(s.context,pictures.sort((a,b)=>stageOf(a)-stageOf(b)),{columns:gate?4:3,width:Math.min(wide,560),file});}finally{await s.close();}}
 }
 console.log(pictures.length+' pictures, '+file);return faults;
}

let broken=0;
if(sheet)broken=await photograph(path.resolve(sheet));
else{
 const saved=beforeFrom&&!/^https?:/.test(beforeFrom)?JSON.parse(readFileSync(beforeFrom,'utf8')):null,rows=[];
 for(const stage of stages)for(const quality of levels){
  try{
   const was=saved?saved.find(r=>r.stage===stage&&r.quality===quality):beforeFrom?await patient(()=>measure(beforeFrom.replace(/\/$/,''),stage,quality)):null;if(beforeFrom&&!was)console.log(stage+', '+quality+': nothing to compare with');
   const now=await patient(()=>measure(base,stage,quality,was?.views));rows.push(now);broken+=report(now,was);
  }catch(e){broken++;console.log(stage+', '+quality+': '+e.message.split('\n')[0]);}
 }
 const file=opt('save',null);if(file)writeFileSync(file,JSON.stringify(rows,null,1));
 console.log(broken?'\n'+broken+' over budget':'\nall within budget');
}
process.exit(broken?1:0);
