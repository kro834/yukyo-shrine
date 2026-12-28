import test from 'node:test';
import assert from 'node:assert/strict';
import {KEEP_STEPS,LAMP_FATE,LampFate,TOLL_SHARE,fateOrder,type FateLamp,type NightBreath} from '../app/lamp-fate.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {Doors,Enemies} from '../app/shrine-gameplay.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {STAIRS,stairRails} from '../app/annex.ts';
import type {StageId} from '../app/stage-profile.ts';

const stages=Object.keys(LAMP_FATE) as StageId[];
/** Lamps hung the way the stages hang them: every few cells of a run, two in a room, some upstairs. */
const plan=(stage:StageId,seed=17)=>{
 const layout=createSectorLayout(seed,stage),doors=new Doors(layout.doors),nav=new Enemies(layout.walked,[...layout.obstacles,...doors.frames,...STAIRS,...stairRails]);
 const spots=[...layout.cells.filter(c=>c.kind==='passage'?(c.x+c.z)%3===0:(c.x+c.z)%5===0).map(c=>({x:c.x*4+.9,z:c.z*4,floor:0})),...layout.rooms.flatMap(r=>[-1,1].map(s=>({x:(r.x1+r.x2)*2+s*1.5,z:(r.z1+r.z2)*2,floor:0}))),{x:40,z:80,floor:4.8},{x:40,z:80,floor:9.6}];
 const lamps:FateLamp[]=spots.map((s,id)=>({id,...s,keep:Math.hypot(s.x-SPAWN.x,s.z-SPAWN.z)<10||STAIRS.some(t=>s.x>t.minX-10&&s.x<t.maxX+10&&s.z>t.minZ-10&&s.z<t.maxZ+10)}));
 return {layout,nav,lamps,order:fateOrder(lamps,nav.nodes,nav.graph,seededRandom(seed^0x1a4b7))};
};
/** Every node within the allowed walk of a burning ground lamp. */
const reached=(nav:Enemies,lamps:readonly FateLamp[],dead:ReadonlySet<number>)=>{
 const steps=new Map<string,number>();
 for(const l of lamps){if(dead.has(l.id)||l.floor>1)continue;const own=Math.round(l.x/4)+','+Math.round(l.z/4),key=nav.nodes.has(own)?own:[...nav.nodes].reduce((a,b)=>Math.hypot(a[1].x-l.x,a[1].z-l.z)<=Math.hypot(b[1].x-l.x,b[1].z-l.z)?a:b)[0];steps.set(key,0);}
 for(const [key,step] of steps)if(step<KEEP_STEPS)for(const n of nav.graph.get(key)??[])if(!steps.has(n))steps.set(n,step+1);
 return steps;
};

test('with the whole order dead, whoever had a lamp within five steps still has one, on nine stages',()=>{
 for(const stage of stages){
  const {nav,lamps,order}=plan(stage),dead=new Set(order),before=reached(nav,lamps,new Set()),after=reached(nav,lamps,dead);
  assert.equal(dead.size,order.length);assert.ok(before.size>nav.nodes.size*.9,stage);for(const key of before.keys())assert.ok(after.has(key),`${stage} ${key}`);
  assert.ok(order.length>=lamps.length*LAMP_FATE[stage].cap,`${stage} can afford the night: ${order.length}/${lamps.length}`);
  for(const id of order){const l=lamps[id];assert.equal(l.keep,false);assert.equal(l.floor,0);}
 }
 const a=plan('shrine').order;assert.deepEqual(plan('shrine').order,a);assert.notDeepEqual(plan('shrine',18).order,a);
});

test('the night starts with its share, tolls take five in a hundred up to the cap, and at most three die in view each time',()=>{
 for(const stage of ['shrine','abyss'] as const){
  const {lamps,order}=plan(stage),{dead,cap}=LAMP_FATE[stage],fate=new LampFate({lamps,order,dead,cap}),N=lamps.length;
  assert.equal(fate.start().length,Math.round(N*dead));assert.deepEqual([...fate.dead],[...order.slice(0,fate.dead.size)]);
  assert.deepEqual(fate.step(1,()=>true),[]);
  for(let toll=1;toll<=6;toll++){
   const before=fate.dead.size;fate.toll();let shown=0;const at:number[]=[];
   for(let i=0;i<600;i++)for(const d of fate.step(.05,()=>true)){shown++;at.push(i*.05);assert.equal(d.seconds,1.6);assert.ok(fate.dead.has(d.id));}
   assert.ok(shown<=3);for(let i=1;i<at.length;i++)assert.ok(at[i]-at[i-1]>=.15-1e-9);
   let hidden=0,last=-1;for(let i=0;i<4000;i++)for(const d of fate.step(.05,()=>false)){hidden++;assert.ok(d.seconds<1);if(last>=0)assert.ok((i-last)*.05>=.15-1e-9);last=i;}
   assert.equal(fate.dead.size,Math.min(Math.round(N*cap),before+Math.round(N*TOLL_SHARE)));assert.equal(shown+hidden,fate.dead.size-before);
  }
  assert.equal(fate.dead.size,Math.round(N*cap));fate.start();assert.equal(fate.dead.size,Math.round(N*dead));
 }
});

test('frames of a frozen world kill nothing, and what stays in view keeps burning',()=>{
 const {lamps,order}=plan('shrine'),fate=new LampFate({lamps,order,dead:0,cap:.25});fate.start();fate.toll();
 assert.deepEqual(fate.step(0,()=>false),[]);assert.deepEqual(fate.step(NaN,()=>false),[]);
 for(let i=0;i<100;i++)fate.step(.1,()=>true);assert.equal(fate.dead.size,3);
});

test('taking a bead darkens the room beside it, unless that would leave somebody without a light',()=>{
 const lamps:FateLamp[]=[{id:0,x:0,z:0,floor:0,keep:false},{id:1,x:4,z:0,floor:0,keep:false},{id:2,x:8,z:0,floor:0,keep:false},{id:3,x:40,z:0,floor:0,keep:false}],room={x1:0,x2:2,z1:-1,z2:1};
 const fate=new LampFate({lamps,order:[2,1],dead:0,cap:.5});fate.start();
 fate.takeRoom(room,{x:0,z:0});assert.deepEqual(fate.step(.1,()=>true),[{id:1,seconds:1.6}],'lamp 0 is nearer but may not go');
 fate.takeRoom(room,{x:0,z:0});fate.step(.2,()=>false);assert.deepEqual([...fate.dead],[1,2]);fate.takeRoom(room,{x:0,z:0});fate.takeRoom(null,{x:0,z:0});assert.deepEqual(fate.step(1,()=>false),[]);
 assert.equal(fate.nearest({x:5,z:0},0,2.5),null);assert.equal(fate.nearest({x:2,z:0},0,2.5)?.id,0);assert.equal(fate.nearest({x:0,z:0},4.8,2.5),null);
});

test('no lamp dies near what must stay lit',()=>{
 for(const stage of stages){const {lamps,order}=plan(stage),near=new Set(order);for(const l of lamps)if(Math.hypot(l.x-SPAWN.x,l.z-SPAWN.z)<10)assert.ok(!near.has(l.id));}
});

test('the lamps breathe with the bell',()=>{
 const fate=new LampFate({lamps:[],order:[],dead:0,cap:0}),night=(o:Partial<NightBreath>={}):NightBreath=>({state:'calm',left:0,phase:0,finale:false,still:false,...o}),run=(seconds:number,at:(t:number)=>NightBreath)=>{const out:number[]=[];for(let t=0;t<seconds-1e-9;t+=1/60)out.push(fate.breath(1/60,at(t)));return out;};
 let all=run(3,()=>night());assert.ok(all.every(v=>v===1));
 all=run(12,t=>night({state:'warning',left:12-t}));assert.ok(all.at(-1)!<.80&&all.at(-1)!>.64);assert.ok(all.slice(0,120).every(v=>v>.9));
 const short=new LampFate({lamps:[],order:[],dead:0,cap:0});let low=1;for(let t=0;t<7;t+=1/60)low=short.breath(1/60,night({state:'warning',left:7-t,lessMotion:true}));assert.ok(low<.78,'a short warning sinks as deep');
 fate.tolled();const dip=run(4,()=>night({state:'hunt',phase:1}));assert.ok(Math.abs(Math.min(...dip)-.35)<.01);assert.ok(Math.abs(dip.indexOf(Math.min(...dip))/60-.4)<.05);assert.ok(Math.abs(dip.at(-1)!-.94)<.02);
 const held=fate.breath(1/60,night({state:'warning',left:3}));for(let i=0;i<50;i++)assert.equal(fate.breath(.05,night({state:'warning',left:3-i*.05,still:true})),held);
 const last=run(8,()=>night({finale:true,phase:2})).slice(240);assert.ok(Math.min(...last)<.74&&Math.max(...last)>.86);
 const quiet=run(8,()=>night({finale:true,phase:2,lessMotion:true})).slice(240);assert.ok(Math.max(...quiet)-Math.min(...quiet)<.002);
 const random=seededRandom(5);for(let i=0;i<4000;i++){if(random()<.01)fate.tolled();const v=fate.breath(random()*.2,night({state:(['calm','warning','hunt','lull'] as const)[Math.floor(random()*4)],left:random()*40-5,phase:Math.floor(random()*3) as 0|1|2,finale:random()<.3,still:random()<.1}));assert.ok(v>=.3&&v<=1.05);}
 fate.breath(NaN,night({left:NaN,state:'warning'}));assert.ok(Number.isFinite(fate.breath(.1,night({left:NaN,state:'warning'}))));
});
