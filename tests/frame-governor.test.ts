import test from 'node:test';
import assert from 'node:assert/strict';
import {FrameGovernor} from '../app/frame-governor.ts';
import {PerformanceBudget} from '../app/performance-budget.ts';
import {FramePacer} from '../app/frame-pacer.ts';
import {programGuard} from '../app/warm-up.ts';

/** A display that shows a finished picture at its next refresh. `cost` is the graphics card's time for one frame. */
const run=(g:FrameGovernor,seconds:number,cost:(g:FrameGovernor)=>number,calm=true,hz=60,seen?:(ms:number)=>void)=>{
 const beat=1000/hz;for(let t=0;t<seconds*1000;){const ms=Math.max(1,Math.ceil(cost(g)/beat-1e-6))*beat;g.observe(ms,true,calm);seen?.(ms);t+=ms;}
};
const card=(full:number,fixed=3)=>(g:FrameGovernor)=>fixed+(full-fixed)*g.scale**2-g.tier;

test('fast frames never lower anything, on displays of any speed',()=>{
 for(const ms of [2,4.17,6.94,8,8.33,11.1,16.67]){const g=new FrameGovernor();for(let i=0;i<20000;i++)assert.equal(g.observe(ms),false);assert.equal(g.scale,1);assert.equal(g.tier,0);}
});

test('a slow graphics card gives up sharpness first, then passes in order, and finds its pace',()=>{
 const g=new FrameGovernor(),seen:number[]=[];for(let i=0;i<4000;i++){g.observe(16.7*(g.scale>.7?2:g.tier<2?1.5:1));if(seen.at(-1)!==g.tier)seen.push(g.tier);if(g.tier>0&&seen.length<3)assert.equal(g.scale,.7);}
 assert.deepEqual(seen.slice(0,3),[0,1,2]);
 for(const full of [22,26,30]){const own=new FrameGovernor();let late=0,all=0;run(own,60,card(full));run(own,300,card(full),true,60,ms=>{all++;if(ms>17)late++;});assert.ok(late/all<.03,full+' ms: '+late/all);assert.ok(own.scale>=.7);}
});

test('a hunt holds quality where it is or lower; calm play brings it back',()=>{
 const g=new FrameGovernor();run(g,10,card(24));const scale=g.scale;assert.ok(scale<1);
 run(g,120,()=>8,false);assert.equal(g.scale,scale);assert.equal(g.tier,0);
 run(g,2,()=>40,false);assert.ok(g.scale<scale,'a slow chase may still be made lighter');
 run(g,200,()=>8);assert.equal(g.scale,1);
 const tired=new FrameGovernor();while(!tired.tier)tired.observe(tired.scale>.7?33:25);const tier=tired.tier;run(tired,60,()=>8,false);assert.equal(tired.tier,tier);run(tired,60,()=>8);assert.equal(tired.tier,0);
});

test('no hunt ever sharpens the picture, not even on a machine that shrinking does not help',()=>{
 for(const cost of [()=>25,()=>33.3,()=>50,(g:FrameGovernor)=>3+60*g.scale**2,(_g:FrameGovernor,i=0)=>8+i*7919%43]){
  const g=new FrameGovernor();let lowered=false;for(let i=0;i<20000;i++){const {scale,tier}=g;g.observe(cost(g,i),true,false);assert.ok(g.scale<=scale&&g.tier>=tier,'step up at frame '+i);lowered||=g.scale<scale;}assert.ok(lowered);
 }
 const g=new FrameGovernor();for(let i=0;i<2000;i++)g.observe(25,true,false);assert.ok(g.scale<.9);for(let i=0;i<200;i++)g.observe(25);assert.ok(g.scale>=.9,'what it gave up for nothing comes back after the hunt');
});

test('a machine held up elsewhere keeps its picture',()=>{
 for(const ms of [25,33.3,50]){const g=new FrameGovernor();let soft=0,n=0;for(let t=0;t<600000;t+=ms){g.observe(ms);n++;if(g.scale<.9||g.tier)soft++;}
  // It has to try before it can know; after that a short look every few minutes.
  assert.ok(g.scale>=.9);assert.equal(g.tier,0);assert.ok(soft/n<.02,ms+' ms: '+soft/n);}
});

test('what helped stays when the last steps no longer do',()=>{
 const g=new FrameGovernor();run(g,60,card(70));assert.ok(g.scale<.75,'an overloaded card is not handed the full picture again');
});

test('steps up that fail become rare',()=>{
 const g=new FrameGovernor();run(g,120,card(20));let changes=0,last=g.scale;run(g,300,card(20),true,60,()=>{if(g.scale!==last){changes++;last=g.scale;}});assert.ok(changes<=16,String(changes));
});

test('pauses, background tabs and broken clocks count for nothing',()=>{
 const g=new FrameGovernor();for(let i=0;i<500;i++){g.observe(5000,false);g.observe(5000);g.observe(NaN);g.observe(50,false);}
 assert.equal(g.scale,1);const budget=new PerformanceBudget();for(let i=0;i<60;i++)budget.observe(24,true,true);const low=budget.scale;assert.ok(low<1);
 for(let i=0;i<4000;i++)budget.observe(8,true,false);assert.equal(budget.scale,low);
});

test('the pacer keeps its rate on every display and starts at once',()=>{
 for(const hz of [60,75,90,120,144])for(const rate of [12,30,60]){const p=new FramePacer();let n=0;for(let i=0;i<hz*20;i++)if(p.due(1000+i*1000/hz+(i%3-1)*.2,rate))n++;assert.ok(Math.abs(n/20-Math.min(rate,hz))<=.6,hz+' Hz at '+rate+': '+n/20);}
 const p=new FramePacer();assert.equal(p.due(5,0),false);assert.equal(p.due(6,12),true);assert.equal(p.due(20,12),false);assert.equal(p.due(21,Infinity),true);assert.equal(p.due(22,Infinity),true);
 assert.equal(p.due(23,12),true);assert.equal(p.due(24,12),false);assert.equal(p.due(90000,12),true);assert.equal(p.due(90010,12),false,'a long absence is not made up for');assert.equal(p.due(10,12),true,'a clock that starts over does not freeze the picture');
 p.due(NaN,12);assert.equal(p.due(20,12),true);assert.equal(p.due(30,12),false,'one broken time does not open the gate for good');
});

test('the guard names each late shader once',()=>{
 const programs=[{name:'a',cacheKey:'1'},{name:'b',cacheKey:'2'}],guard=programGuard({info:{programs}} as never);
 assert.deepEqual(guard.check(),[]);guard.arm();assert.deepEqual(guard.check(),[]);
 programs.push({name:'c',cacheKey:'3'});assert.deepEqual(guard.check(),['c']);assert.deepEqual(guard.check(),[]);
 programs.pop();programs.push({name:'d',cacheKey:'4'});assert.deepEqual(guard.check(),['d'],'one freed and one built in the same frame');
 programs.shift();assert.deepEqual(guard.check(),[]);programs.push({name:'a',cacheKey:'1'});assert.deepEqual(guard.check(),['a'],'thrown away and built a second time');
 // The renderer fills the place of a freed program with the last one, so the end of the list can look untouched.
 programs.push({name:'e',cacheKey:'5'});programs[0]=programs.pop()!;assert.deepEqual(guard.check(),['e']);guard.arm();assert.deepEqual(guard.check(),[]);
 assert.deepEqual(programGuard({info:{programs:null}} as never).check(),[]);
});
