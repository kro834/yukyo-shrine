import test from 'node:test';
import assert from 'node:assert/strict';
import {RESTARTLE,SWEEP,enemyRead,freshManner,heading,leaveStop,mannerArrived,mannerLost,mannerRules,mannerSearching,mannerSeen,mannerSpent,mannerSpotted,mannerStands,mannerTired,mannerWeary,startleSeconds,stepManner,traceHop} from '../app/enemy-manner.ts';
import {CHASE_CAP} from '../app/enemy-rules.ts';
import {traitSpeed} from '../app/enemy-traits.ts';
import {SPRINT_SPEED} from '../app/movement.ts';
const MODES=['normal','hard','nightmare'] as const,close=(a:number,b:number,e=1e-9)=>assert.ok(Math.abs(a-b)<=e,`${a} is not ${b}`);

test('the pose lasts longer the closer it happens',()=>{
 MODES.forEach((mode,i)=>{const r=mannerRules(mode);close(startleSeconds(r,3.5),[.955,.805,.685][i]);close(startleSeconds(r,12),[.55,.4,.28][i]);close(startleSeconds(r,NaN),r.startle);assert.ok(startleSeconds(r,0)<=1.1);});
 assert.equal(startleSeconds(mannerRules('normal'),0),1.1);
});

test('it stands and faces the visitor for exactly that long, at every frame rate',()=>{
 for(const dt of [1/20,1/60,1/144]){const r=mannerRules('normal'),m=freshManner();mannerSpotted(m,r,10,3.5);let t=0;while(mannerStands(m)){const s=stepManner(m,r,dt);assert.ok(s.hold&&s.face&&!s.deaf);t+=dt;}assert.ok(Math.abs(t-.955)<=dt+1e-6,String(t));const s=stepManner(m,r,dt);assert.ok(!s.hold&&s.pace===null);}
});

test('a mask that has only just lost you does not introduce itself twice',()=>{
 const r=mannerRules('normal'),m=freshManner();mannerSpotted(m,r,0,12);assert.equal(m.phase,'startle');
 mannerLost(m,r,5);mannerSpotted(m,r,5+RESTARTLE-.01,4);assert.equal(m.phase,'none');mannerLost(m,r,20);mannerSpotted(m,r,20+RESTARTLE,4);assert.equal(m.phase,'startle');
});

test('the trace is over after five seconds and knows nothing that happened after sight was lost',()=>{
 for(const mode of MODES){
  const r=mannerRules(mode),m=freshManner();mannerSpotted(m,r,0,12);for(let t=0;t<2;t+=.05)mannerSeen(m,{x:t*8,z:0},t);
  mannerLost(m,r,2.6);const seen=JSON.stringify(m.seen),way=heading(m)!;close(way.x,1);close(way.z,0);let t=0;
  while(m.phase==='trace'&&t<10){assert.equal(stepManner(m,r,.05).pace,.9);t+=.05;}
  assert.ok(t<=5+1e-6&&t>4.9,String(t));assert.equal(JSON.stringify(m.seen),seen);assert.ok(m.seen.every(s=>s.t<2));
  const hops=freshManner();mannerSpotted(hops,r,0,9);mannerLost(hops,r,1);let n=0;while(mannerArrived(hops,r)==='hop')n++;assert.equal(n,{normal:2,hard:3,nightmare:4}[mode]);assert.equal(hops.phase,'look');
 }
});

test('it follows the way you ran and never guesses round a corner',()=>{
 const nodes=new Map<string,{x:number;z:number}>(),graph=new Map<string,string[]>(),join=(a:string,b:string)=>{for(const [f,t] of [[a,b],[b,a]])graph.set(f,[...graph.get(f)??[],t]);};
 for(const [x,z] of [[0,0],[1,0],[2,0],[3,0],[0,1],[3,1]])nodes.set(x+','+z,{x:x*4,z:z*4});join('0,0','1,0');join('1,0','2,0');join('2,0','3,0');join('0,0','0,1');join('3,0','3,1');
 assert.deepEqual(traceHop('0,0',{x:1,z:0},nodes,graph),{x:8,z:0},'two cells where the corridor runs on');assert.deepEqual(traceHop('2,0',{x:1,z:0},nodes,graph),{x:12,z:0},'one where it bends');
 assert.equal(traceHop('3,0',{x:1,z:0},nodes,graph),null);assert.equal(traceHop('0,0',null,nodes,graph),null);assert.equal(traceHop('9,9',{x:1,z:0},nodes,graph),null);
 nodes.set('4,1',{x:17,z:9});join('3,0','4,1');assert.deepEqual(traceHop('2,0',{x:1,z:0},nodes,graph),{x:12,z:0},'a slanting way on is not straight on');
 const near=freshManner();mannerSeen(near,{x:0,z:0},0);mannerSeen(near,{x:.2,z:0},.2);assert.equal(heading(near),null,'a sway is no direction');
 const still=freshManner();for(let t=0;t<1;t+=.1)mannerSeen(still,{x:1,z:1},t);assert.equal(heading(still),null);
});

test('samples stay few and refuse nonsense',()=>{const m=freshManner();for(let t=0;t<60;t+=.05)mannerSeen(m,{x:t,z:0},t);assert.equal(m.seen.length,6);assert.ok(m.seen[5].t-m.seen[0].t>=.5-1e-6,'half a second of the way');mannerSeen(m,{x:NaN,z:0},99);assert.ok(m.seen.every(s=>Number.isFinite(s.x)));});

test('the search owes nine seconds, looks to both sides at each stop, and ends in a deaf, bowed two seconds',()=>{
 const r=mannerRules('normal'),m=freshManner();mannerSpotted(m,r,0,9);mannerLost(m,r,1);m.hops=0;assert.equal(mannerArrived(m,r),'look');
 let least=0,most=0,t=0,held=0;while(m.phase==='look'){const s=stepManner(m,r,.02);assert.ok(s.hold&&!s.face&&!s.deaf);least=Math.min(least,s.sweep);most=Math.max(most,s.sweep);held+=.02;t+=.02;}
 close(held,1.4,.03);close(most,SWEEP,.01);close(least,-SWEEP,.01);
 while(mannerSearching(m,r)){stepManner(m,r,.02);t+=.02;}assert.ok(t>=9-1e-6&&t<9.1,String(t));
 mannerSpent(m,r,30);assert.equal(m.phase,'giveup');let bowed=0;while(m.phase==='giveup'){const s=stepManner(m,r,.02);assert.ok(s.hold&&s.deaf&&!s.face);bowed+=.02;}close(bowed,2,.03);
 assert.equal(m.chased,false);assert.equal(mannerArrived(m,r),'none','an ordinary investigation has no manner');mannerSpent(m,r,40);assert.equal(m.phase,'none');
});

test('a mask that has given up leaves mere noise alone for a while',()=>{
 for(const mode of MODES){const r=mannerRules(mode),m=freshManner();assert.equal(mannerWeary(m,r,0),false);mannerSpotted(m,r,0,9);mannerSpent(m,r,30);assert.ok(mannerWeary(m,r,30));assert.ok(mannerWeary(m,r,30+r.weary-.1));while(m.phase!=='none')stepManner(m,r,.1);assert.equal(mannerWeary(m,r,30+r.weary),false);}
 assert.equal(mannerWeary(null,mannerRules('normal'),0),false);assert.equal(mannerWeary(freshManner(),null,0),false);
});

test('a broken clock changes nothing',()=>{const r=mannerRules('hard'),m=freshManner();mannerSpotted(m,r,0,9);const before=m.left;for(const dt of [0,-3,NaN])assert.ok(stepManner(m,r,dt).hold);assert.equal(m.left,before);});

test('it leaves for a quiet place, well away but not across the house',()=>{
 const stop=(id:string,x:number,visits=0,floor=0)=>({id,point:{x,z:0},floor,visits}),stops=[stop('here',10),stop('far',120),stop('often',60,3),stop('b',80,1),stop('a',55,1),stop('above',70,0,4.8)];
 assert.equal(leaveStop(stops,{x:0,z:0},0)!.id,'a');assert.equal(leaveStop(stops.slice(0,2),{x:0,z:0},0),null);
});

test('what a mask is doing reads the same for poses, bar and director',()=>{
 const at=(mode:string,phase:string|null,more={})=>enemyRead({investigate:null,brain:{mode},manner:phase?{...freshManner(),phase:phase as 'none'}:null,...more});
 assert.equal(at('patrol',null),'patrol');assert.equal(at('patrol',null,{alert:.35}),'suspect');assert.equal(at('patrol','none',{investigate:{x:0,z:0}}),'search');assert.equal(at('patrol','look',{investigate:{x:0,z:0}}),'look');assert.equal(at('patrol','trace',{alert:.5}),'trace');assert.equal(at('patrol','giveup'),'giveup');
 assert.equal(at('chase','startle'),'startle');assert.equal(at('chase','none'),'chase');assert.equal(at('chase','none',{trail:2}),'suspect','a follower that has not shown itself hunts nobody yet');assert.equal(at('stunned','trace'),'stunned');assert.equal(at('chase','startle',{dormant:true}),'sleep');
});

test('nobody outruns a runner in a straight lane, neither at the ceiling of the chase nor in the slide of 圧壊: what catches is hesitation, a corner, a dead end',()=>{
 for(const [kind,cap] of Object.entries(CHASE_CAP))assert.ok(cap<SPRINT_SPEED,kind);
 /** Least distance over twenty seconds, if he runs `late` seconds after it has begun to slide up. */
 const least=(gap:number,late:number)=>{let near=gap;for(let t=0;t<20;t+=1/60){gap+=((t>=late?SPRINT_SPEED:0)-traitSpeed('crusher',true,t,CHASE_CAP.crusher))/60;near=Math.min(near,gap);}return near;};
 // Its 12.4 m/s stand over the ceiling on purpose: 1.3 s of warning before them and 2.7 s of rest after them, 4.6 m/s in the mean.
 for(let gap=3;gap<=20;gap++)assert.ok(least(gap,.3)>.8,'from '+gap+' m');
 assert.ok(least(12,2)<.8,'whoever stands and stares is reached from twelve metres');
});
test('the seconds of weariness, of following noise and of keenness go with the mode',()=>{
 const [n,h,x]=MODES.map(mannerRules);assert.ok(n.weary>h.weary&&h.weary>x.weary);assert.ok(n.follow<h.follow&&h.follow<x.follow);assert.ok(n.keen<h.keen&&h.keen<x.keen);
 const m=freshManner();assert.equal(mannerWeary(m,n,5),false);mannerTired(m,5);assert.equal(mannerWeary(m,n,5+n.weary-1),true);assert.equal(mannerWeary(m,n,5+n.weary+1),false);assert.equal(m.phase,'none');
});
test('whoever leaves turns its back on the visitor while there is another side to go to',()=>{
 const stops=[{id:'to him',point:{x:60,z:0},floor:0,visits:0},{id:'away',point:{x:-70,z:0},floor:0,visits:3}],at={x:0,z:0};
 assert.equal(leaveStop(stops,at,0)!.id,'to him');assert.equal(leaveStop(stops,at,0,{x:20,z:0})!.id,'away');assert.equal(leaveStop([stops[0]],at,0,{x:20,z:0})!.id,'to him','one side only');
});
