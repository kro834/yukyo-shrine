import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameGovernor} from '../app/frame-governor.ts';
import {PerformanceBudget} from '../app/performance-budget.ts';

const REFRESH=1000/60;
type Cost=(scale:number,tier:number)=>number;
/** A graphics card that needs `full` ms for the whole picture with every pass; 3 ms of them do not depend on its size. */
const card=(full:number):Cost=>(s,t)=>3+(full-3)*s*s*(1-.08*t);
/** The same card in front of a screen that shows a late frame only at its next refresh. */
const synced=(cost:Cost):Cost=>(s,t)=>Math.ceil(cost(s,t)/REFRESH-1e-6)*REFRESH;
function play(g:Pick<FrameGovernor,'scale'|'tier'|'observe'>,seconds:number,cost:Cost){
 const frames:{at:number;ms:number;scale:number;tier:number}[]=[],changes:number[]=[];let at=0;
 while(at<seconds){const {scale,tier}=g,ms=cost(scale,tier),told=g.observe(ms);at+=ms/1000;assert.equal(told,g.scale!==scale||g.tier!==tier,'a change that is not reported never reaches the picture');if(told)changes.push(at);frames.push({at,ms,scale:g.scale,tier:g.tier});}
 const span=(from:number,to=seconds)=>frames.filter(f=>f.at>from&&f.at<=to),time=(list:typeof frames)=>list.reduce((n,f)=>n+f.ms,0);
 return {frames,changes,mean:(from:number,to?:number)=>time(span(from,to))/span(from,to).length,share:(ok:(f:(typeof frames)[number])=>boolean)=>time(frames.filter(ok))/time(frames)};
}

test('a machine that keeps up is never touched, whatever its screen and even if it drops a frame every second',()=>{
 for(const hertz of [48,50,60,75,90,120,144,165,240]){const g=new FrameGovernor();assert.equal(play(g,60,()=>1000/hertz).changes.length,0,hertz+' Hz');assert.equal(g.scale,1);assert.equal(g.tier,0);}
 const g=new FrameGovernor();let n=0;assert.equal(play(g,60,()=>++n%60?REFRESH:2*REFRESH).changes.length,0);
});

test('a card too slow for the whole picture reaches its pace within four seconds, keeps it, and gives up no more picture than it must',()=>{
 for(const full of [24,27,30,35,40,45,50]){
  const g=new FrameGovernor(),cost=card(full),run=play(g,120,(s,t)=>Math.max(REFRESH,cost(s,t)));
  for(let s=4;s<119;s++)assert.ok(run.mean(s,s+1)<=21,`a card of ${full} ms still takes ${run.mean(s,s+1).toFixed(1)} ms in second ${s}`);
  assert.ok(run.changes.length<=6&&run.changes.every(at=>at<4),'the picture must not keep changing size');
  assert.ok(g.tier||cost(Math.min(1,g.scale+.16),0)>21,`scale ${g.scale} is smaller than a card of ${full} ms needs`);
 }
});

test('in front of a synchronised screen the picture is tried larger ever more rarely instead of pumping',()=>{
 for(const full of [18,20,22,25,28,30]){
  const run=play(new FrameGovernor(),600,synced(card(full)));
  assert.ok(run.mean(4)<17.2,`a card of ${full} ms must run at the pace of the screen, not at ${run.mean(4).toFixed(1)} ms`);
  const within=(from:number,to:number)=>run.changes.filter(at=>at>from&&at<=to).length;
  assert.ok(within(0,120)<=12);for(const from of [120,240,360,480])assert.ok(within(from,from+120)<=4,`${within(from,from+120)} changes between ${from} and ${from+120} s`);
 }
 const g=new FrameGovernor(),cost=synced(card(22));for(let ms=0;ms<36e5;ms+=cost(g.scale,g.tier))g.observe(cost(g.scale,g.tier));assert.ok(g.scale<1);
 for(let ms=0;ms<9e5;ms+=REFRESH)g.observe(REFRESH);assert.deepEqual([g.scale,g.tier],[1,0],'even after an hour of trouble the whole picture must come back');
});

test('a machine held up by its processor, a slow panel or a battery saver keeps the whole picture',()=>{
 for(const [name,cost] of [['30 Hz panel',()=>2*REFRESH],['25 ms of game logic',()=>25],['50 ms of game logic',()=>50],['100 ms of game logic',()=>100],['31 ms of game logic, 2 ms of drawing',(s:number,t:number)=>31+2*s*s*(1-.08*t)]] as const){
  const run=play(new FrameGovernor(),180,cost);
  const whole=run.share(f=>f.scale>=.9&&f.tier===0);assert.ok(whole>.9,`${name}: whole picture for only ${(whole*100).toFixed(0)} % of the time`);
 }
});

test('a verdict does not last for ever: once the processor has caught up, a card that is too slow is helped within minutes',()=>{
 const g=new FrameGovernor(),cost=card(35);play(g,10,()=>50);assert.ok(g.scale>=.9&&g.tier===0,'nothing to win while the processor is busy');
 const run=play(g,240,(s,t)=>Math.max(REFRESH,cost(s,t)));assert.ok(run.mean(180)<=21,`still ${run.mean(180).toFixed(1)} ms a frame`);
});

test('a slow second long after a step up is not blamed on it: the next steps follow as fast as the first ones',()=>{
 const g=new FrameGovernor(),pace=()=>{play(g,1.3,()=>33);assert.ok(g.scale<1);let ms=0,steps=0;while((g.scale<1||g.tier)&&ms<6e5){if(g.observe(REFRESH))steps++;ms+=REFRESH;}play(g,5,()=>REFRESH);return ms/steps/1000;},first=pace();
 assert.ok(first<12,`${first.toFixed(0)} s for a step`);for(let i=0;i<6;i++){const again=pace();assert.ok(again<first*1.5,`${again.toFixed(0)} s for a step instead of ${first.toFixed(0)} s`);}
});

test('a slow second in every five is no calm: a larger picture is tried once and then not again',()=>{
 const g=new FrameGovernor();play(g,20,card(50));let clock=0;const run=play(g,120,()=>{const ms=clock%5000<1000?34:REFRESH;clock+=ms;return ms;});assert.ok(run.changes.length<=2,String(run.changes.length));
});

test('phones may draw a smaller picture than computers, and the budget passes on dropped extras and pauses',()=>{
 for(const [touch,full,least] of [[true,68,.6],[false,50,.7]] as const){
  const budget=new PerformanceBudget({touch,cores:8,memory:8});for(let i=0;i<300;i++)assert.equal(budget.observe(40,false),false);assert.equal(budget.scale,1);
  const {frames}=play(budget,20,card(full));assert.deepEqual([budget.scale,budget.tier],[least,3]);assert.equal(Math.min(...frames.map(f=>f.scale)),least);
 }
});

test('pauses, menus and hidden tabs are not slow frames and never add up to one',()=>{
 const g=new FrameGovernor();
 for(let i=0;i<600;i++)assert.equal(g.observe(40,false),false);
 // Somebody who looks away comes back after one long frame; a machine that crawls has one after the other.
 for(const ms of [251,1000,5000,3600000])for(let i=0;i<5;i++){assert.equal(g.observe(ms),false);for(let k=0;k<3;k++)assert.equal(g.observe(REFRESH),false);}
 for(const ms of [2001,5000,3600000])for(let i=0;i<50;i++)assert.equal(g.observe(ms),false);
 for(const pause of [()=>g.observe(16,false),()=>g.observe(4000)])for(let round=0;round<40;round++){for(let i=0;i<17;i++)assert.equal(g.observe(34),false,'half a second of slow frames before a pause is no verdict');pause();}
 assert.equal(g.scale,1);assert.equal(g.tier,0);
});

test('when the trouble has passed, every pass and the whole picture come back in steps too small to notice',()=>{
 const g=new FrameGovernor();play(g,20,card(50));assert.equal(g.scale,.7);assert.equal(g.tier,3);
 const run=play(g,120,card(14)),whole=run.frames.find(f=>f.scale===1&&f.tier===0);
 assert.ok(whole&&whole.at<30,'the whole picture must be back within half a minute');assert.equal(g.scale,1);assert.equal(g.tier,0);
 run.frames.reduce((a,b)=>{assert.ok(b.scale>=a.scale&&b.scale-a.scale<=.0501&&b.tier<=a.tier&&a.tier-b.tier<=1);return b;});
});

test('the picture shrinks before any pass is dropped, and neither goes further than the device allows',()=>{
 for(const min of [.7,.6]){
  const g=new FrameGovernor(min),seen=new Set<number>();let seed=7,pace=10;const random=()=>(seed=(seed*16807)%2147483647)/2147483647;
  for(let i=0;i<60000;i++){
   if(i%400===0)pace=8+random()*40;
   g.observe(pace*(.8+.4*random())*(random()<.01?6:1)*(1-.1*g.tier)*(.4+.6*g.scale),random()>.001);seen.add(g.tier);
   assert.ok(g.scale>=min&&g.scale<=1&&Number.isInteger(g.tier)&&g.tier>=0&&g.tier<=3);assert.ok(g.tier===0||g.scale===min,`tier ${g.tier} at scale ${g.scale}`);
  }
  assert.equal(seen.size,4,'every step was really taken');
 }
});

test('on a screen of any speed the whole picture is back within half a minute of a slow second, once a book has been open',()=>{
 for(const hertz of [48,50,55,57,60,75,90,120,144,165,240,251,360,500]){
  const g=new FrameGovernor(),pace=1000/hertz;for(let i=0;i<60;i++)g.observe(pace,false);play(g,1.3,()=>33);assert.ok(g.scale<1);
  const back=play(g,30,()=>pace).frames.find(f=>f.scale===1&&f.tier===0);assert.ok(back,`${hertz} Hz: still ${g.scale} after half a minute`);
  // Nobody has opened a book yet: a screen between 48 and 57 Hz looks like a card that is a little too slow, but not for ever.
  const alone=new FrameGovernor();play(alone,1.3,()=>33);play(alone,180,()=>pace);assert.deepEqual([alone.scale,alone.tier],[1,0],hertz+' Hz without a pause');
 }
});

test('a machine that cannot even idle does not teach a slow pace: it is helped like any other',()=>{
 const g=new FrameGovernor();for(let i=0;i<300;i++)g.observe(34,false);play(g,10,card(40));assert.ok(g.scale<.85);
});

test('one hitch, however long, changes nothing',()=>{
 for(const hitch of [40,120,200,249,900]){const g=new FrameGovernor();let clock=0;assert.equal(play(g,300,()=>{const ms=clock%10000<REFRESH?hitch:REFRESH;clock+=ms;return ms;}).changes.length,0,hitch+' ms every ten seconds');}
});

test('a machine that crawls is helped within its first frames, all at once',()=>{
 for(const [full,seconds] of [[260,1.5],[600,3],[1200,6]]){const g=new FrameGovernor(),{changes}=play(g,seconds,card(full));assert.deepEqual([g.scale,g.tier],[.7,3],full+' ms');assert.equal(changes.length,1,'in one step, for each costs seconds');}
});

test('a descent that wins only at its last step is not given up half-way',()=>{
 // Behind a synchronised screen 33 to 39 ms stay 33.3 until the very step that brings them below 16.7.
 for(const full of [33,35,37,39]){const run=play(new FrameGovernor(),600,synced(card(full)));assert.ok(run.mean(4)<17.2,`${full} ms: ${run.mean(4).toFixed(1)}`);assert.ok(run.changes.length<=24);}
});

test('a card too slow even for the smallest picture gets back whatever costs it no refresh',()=>{
 for(const full of [45,55]){
  const g=new FrameGovernor(),cost=synced(card(full)),run=play(g,300,cost),least=cost(.7,3);
  assert.ok(run.mean(60)<least*1.03,'the pace that was won stays');assert.equal(g.tier,0,'no pass is missing for nothing');assert.ok(cost(Math.min(1,g.scale+.1),0)>least,`${full} ms: ${g.scale} could be larger`);
 }
});

/** Frames as they really come: each a little longer or shorter than the last, and always the same ones. */
const uneven=(by:number)=>{let seed=11;return ()=>1+by*(2*((seed=(seed*16807)%2147483647)/2147483647)-1);};

test('where everything is slow, passes do not come and go: what turned out too much is tried ever more rarely, however late it showed',()=>{
 for(const [hertz,full,by,min] of [[120,45.2,.03,.7],[60,79.5,.14,.6],[50,83.6,.12,.6],[75,44.6,.12,.7],[30,56,.08,.7]] as const){
  const beat=1000/hertz,shake=uneven(by),cost=(s:number,t:number)=>Math.max(1,Math.ceil(full*(.12+.88*s*s)*(1-.06*t)*shake()/beat-.02))*beat;
  const {frames,changes}=play(new FrameGovernor(min),900,cost);let flips=0;frames.reduce((a,b)=>{if(a.at>60&&a.tier!==b.tier)flips++;return b;});
  assert.ok(flips<=14,`${hertz} Hz, ${full} ms: ${flips} passes came or went in a quarter of an hour`);assert.ok(changes.filter(at=>at>120).length<=30,`${changes.length} changes`);
 }
});

test('a processor that is a hair too slow, or hitches on a slow screen, never cost the picture its sharpness for long',()=>{
 for(const [name,frame,every,hitch] of [['20.5 ms of game logic',20.5,3000,124],['20.8 ms without a hitch',20.8,Infinity,0],['48 Hz, a hitch every three seconds',1000/48,3000,64]] as const){
  const shake=uneven(name.startsWith('48')?0:.13);let clock=0,due=every;
  const run=play(new FrameGovernor(),900,()=>{let ms=frame*shake();if(clock>due){due+=every*shake();ms+=hitch;}clock+=ms;return ms;}),whole=run.share(f=>f.scale>=.9&&!f.tier);
  assert.ok(whole>.9,`${name}: whole picture for only ${(whole*100).toFixed(0)} % of the time`);
 }
});

test('a pace learned from a busy processor is not taken for that of the screen: a card that is too slow later is still helped',()=>{
 const g=new FrameGovernor(),both=(full:number,busy:number):Cost=>(s,t)=>Math.max(busy,card(full)(s,t));
 for(const busy of [20.5,25]){play(g,15,both(busy*1.7,busy));play(g,200,both(8,busy));assert.ok(g.scale===1&&!g.tier,`${busy} ms of game logic: ${g.scale}/${g.tier}`);}
 for(const full of [31,31.4]){const run=play(g,90,card(full));assert.ok(run.mean(45)<27,`a card of ${full} ms: ${run.mean(45).toFixed(1)} ms a frame`);}
});
