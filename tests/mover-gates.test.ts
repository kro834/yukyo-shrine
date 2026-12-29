import test from 'node:test';
import assert from 'node:assert/strict';
import {STAIRS} from '../app/annex.ts';
import {GATE,LEAF,MoverRuntime,type Body,type NightState} from '../app/mover-motion.ts';
import {openColour,passageShut,passages} from '../app/movers.ts';
import type {Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {Doors,Enemies,type Enemy} from '../app/shrine-gameplay.ts';
import {combineObstacles,pointHits} from '../app/spatial.ts';
import type {StageId} from '../app/stage-profile.ts';
import {layoutOf} from './house-bench.ts';

// Bell gates and moon doors on the masks' own graph and with their own steps. A gate holds back ways, not errands.
const R=LEAF.radius,FAR={x:900,z:0},DT=1/30;
const night=(o:Partial<NightState>={}):NightState=>({live:999,firstNight:false,tolls:0,phase:0,warning:false,origin:null,chased:false,finale:false,...o});
const at=(k:string):Position=>{const [x,z]=k.split(',').map(Number);return {x:x*4,z:z*4};},cellOf=(p:Position)=>Math.round(p.x/4)+','+Math.round(p.z/4),apart=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
type Visit={seconds:number;tolls:number|((t:number)=>number);until?:(t:number)=>boolean;dt?:number};
/** One mask, the leaves, and somebody who stands still; the doors of the rooms are out of the way. */
function scene(stage:StageId,seed:number){
 const layout=layoutOf(stage,seed),{movers,plan}=layout,list=passages(movers,plan),walls=[...layout.obstacles,...new Doors(layout.doors).frames,...STAIRS],enemies=new Enemies(layout.walked,walls);
 enemies.setPassages(list);enemies.addPatrolTargets([]);const actor=enemies.actors.find(e=>e.homeFloor===0)!;enemies.actors=[actor];
 const inside=new Map<string,number>();list.forEach((cells,p)=>{for(const k of cells)inside.set(k,p);});const passageOf=(p:Position)=>inside.get(cellOf(p))??-1;
 const state=(open:'white'|'black'|'both')=>enemies.shutPassages(p=>passageShut(p,open),list.length);
 const put=(k:string)=>{enemies.reset();actor.brain.reacquireDelay=0;actor.position=at(k);};
 /** The house as it stands long after so many bells. */
 const settled=(tolls:number)=>{const run=new MoverRuntime(movers);for(let t=0;t<9;t+=.05)run.step(.05,.05,[{...FAR,vx:0,vz:0,visitor:true}],night({tolls}));return run;};
 const play=(run:MoverRuntime,visitor:Position,o:Visit)=>{
  const blockers=combineObstacles(walls,run.walls),me:Body={...visitor,vx:0,vz:0,visitor:true},it:Body={x:0,z:0,vx:0,vz:0,visitor:false},dt=o.dt??DT;enemies.leaves=run.walls;let was='',t=0;
  for(;t<o.seconds;t+=dt){
   it.x=actor.position.x;it.z=actor.position.z;it.vx=Math.sin(actor.facing);it.vz=Math.cos(actor.facing);it.into=enemies.boundFor(actor);
   for(const c of run.step(dt,dt,[me,it],night({tolls:typeof o.tolls==='number'?o.tolls:o.tolls(t)})))assert.equal(c.by,'bell','a mask at a leaf is never told of');
   if(run.open!==was){was=run.open;state(run.open);}
   assert.ok(!pointHits(run.walls,actor.position.x,actor.position.z,R-1e-6),`the mask stands in a leaf at ${cellOf(actor.position)}`);
   if(enemies.update(dt,visitor,blockers,0))return {t,caught:true};if(o.until?.(t))break;
  }
  return {t,caught:false};
 };
 return {layout,movers,plan,list,enemies,actor,passageOf,state,put,settled,play};
}
const WORLDS:readonly (readonly [StageId,number])[]=[['shrine',17],['abyss',3],['error',42]];

test('no way leads through a shut passage, and none is missing because of one',()=>{
 let round=0;
 for(const [stage,seed] of WORLDS){
  const {enemies,list,passageOf,state}=scene(stage,seed),random=seededRandom(seed^0x6a7e),points=[...enemies.nodes.values()],one=()=>points[Math.floor(random()*points.length)],actor=enemies.actors[0];assert.ok(list.length>0,stage);
  // The class is asked as the rules ask it: sent somewhere, it plans, and its route is read.
  const way=(p:Position,q:Position)=>{enemies.reset();actor.position={...p};enemies.attend(actor,q,0,60,0);actor.planIn=0;actor.manner=null;enemies.update(1e-3,FAR,[{minX:-500,maxX:500,minZ:-500,maxZ:500}]);return [...actor.route];};
  for(let n=0;n<60;n++){
   const p=one(),q=one();if(apart(p,q)<9)continue;state('both');const free=way(p,q);assert.ok(free.length,'there is a way at all');
   for(const open of ['white','black'] as const){
    state(open);const held=way(p,q);assert.ok(held.length,`${stage}: no way from ${cellOf(p)} to ${cellOf(q)} while ${open} is open`);if(held.length>free.length+2)round++;
    for(const v of held){const i=passageOf(v);assert.ok(i<0||!passageShut(i,open)||i===passageOf(p)||i===passageOf(q),`${stage}: through shut passage ${i}`);}
   }
  }
 }
 assert.ok(round>5,'and some of them went round a gate: '+round);
});

test('a visitor on a shut bridge is reached; whoever only wants across walks round; whoever is inside walks out; a bell on the way strands nobody',()=>{
 const reached:number[]=[];
 for(const [stage,seed] of WORLDS){
  const {movers,plan,list,enemies,actor,passageOf,put,settled,play}=scene(stage,seed);
  for(let p=0;p<Math.min(4,list.length);p++){
   const pair=movers.pairs[p>>1],bridge=plan.bridges[p%2?pair.black:pair.white],middle=list[p][list[p].length>>1],outside=cellOf({x:bridge.from[0]*4,z:bridge.from[1]*4}),beyond=cellOf({x:bridge.to[0]*4,z:bridge.to[1]*4}),shut=p%2?0:1,name=`${stage} passage ${p}`;
   assert.ok(passageShut(p,openColour(shut,false)));for(const g of settled(shut).gates)if(g.gate.passage===p)assert.equal(g.pair.p,0,name+' is shut');
   put(outside);enemies.attend(actor,at(middle),0,60,1);const hunt=play(settled(shut),at(middle),{seconds:30,tolls:shut});assert.ok(hunt.caught,name+' is a hiding place');reached.push(hunt.t);
   put(outside);enemies.attend(actor,at(beyond),0,90,0);let through=false;
   const across=play(settled(shut),FAR,{seconds:90,tolls:shut,until:()=>{through||=passageOf(actor.position)===p;return apart(actor.position,at(beyond))<1;}});assert.ok(!through,name+' lets somebody through');assert.ok(across.t<89,name+' has no way round');
   put(middle);enemies.attend(actor,at(outside),0,60,0);assert.ok(play(settled(shut),FAR,{seconds:30,tolls:shut,until:()=>apart(actor.position,at(outside))<.6}).t<29,name+' locks a mask in');
   put(outside);enemies.attend(actor,at(beyond),0,90,0);const ring=.5+p*.8;assert.ok(play(settled(1-shut),FAR,{seconds:90,tolls:t=>t<ring?1-shut:2-shut,until:()=>apart(actor.position,at(beyond))<1}).t<89,name+': the bell strands a mask');
  }
 }
 assert.ok(Math.max(...reached)<12,'slowest '+Math.max(...reached).toFixed(1));
});

test('a mask without any errand is not shut in between two moon doors, and enters no shut bridge',()=>{
 const {movers,layout,enemies,actor,passageOf,put,settled,play,list}=scene('shrine',17),x=movers.moons[0].x/4;enemies.addPatrolTargets=()=>{};
 // Nobody has rounds here: with every stop gone it can only wander.
 enemies.patrolTargets.length=0;enemies.addPatrolTargets([]);enemies.patrolTargets.length=0;
 const from=(movers.moons[5].z+movers.moons[6].z)/8;assert.ok(layout.grid.has(x+','+from));put(x+','+from);let far=0;
 play(settled(0),FAR,{seconds:40,tolls:0,until:()=>{far=Math.max(far,Math.abs(actor.position.z-from*4));return far>9;}});assert.ok(far>9,'it got '+far.toFixed(1)+' m far');
 const p=list.findIndex((_,i)=>i%2===1),pair=movers.pairs[p>>1],bank=layout.plan.bridges[pair.black].from;put(bank[0]+','+bank[1]);
 play(settled(0),FAR,{seconds:40,tolls:0,until:()=>{assert.notEqual(passageOf(actor.position),p,'it wanders through a shut gate');return false;}});
});

test('the one that comes last waits no longer at a leaf than at a door',()=>{
 for(const [wait,most] of [[undefined,.36],[.18,.2],[.12,.14]] as const){
  const {movers}=layoutOf('shrine',17),run=new MoverRuntime(movers),d=movers.moons[4],it:Body={x:d.x,z:d.z+.9,vx:0,vz:-1,visitor:false,wait};let t=0;while(run.moons[4].pair.p===0&&t<2){run.step(1/120,1/120,[it],night());t+=1/120;}assert.ok(t<=most+.02&&t>=most-.03,`${wait} s: ${t.toFixed(3)}`);
 }
});

test('beside a chased visitor the swap waits, everywhere else it does not, and ways change over only when the new ones are open',()=>{
 const {movers}=layoutOf('shrine',17),run=new MoverRuntime(movers),g=movers.gates[0],me:Body={x:g.x+g.out[0]*2,z:g.z+g.out[1]*2,vx:0,vz:0,visitor:true},near=run.gates.filter(q=>apart(q.gate,me)<GATE.calm),was=near.map(q=>q.pair.p);assert.ok(near.length);
 for(let t=0;t<12;t+=.05)run.step(.05,.05,[me],night({tolls:1,chased:true}));assert.deepEqual(near.map(q=>q.pair.p),was);
 assert.ok(run.gates.some(q=>q.gate.colour==='black'&&q.pair.p===1),'far away the new colour stands open');
 for(let t=0;t<9;t+=.05){run.step(.05,.05,[me],night({tolls:1}));if(run.open==='black')assert.ok(run.gates.every(q=>q.gate.colour==='white'||q.pair.p>=GATE.free));else assert.ok(run.gates.every(q=>q.gate.colour==='black'||q.pair.p>=GATE.free),'the old way is still there');}
 assert.equal(run.open,'black');for(const q of run.gates)assert.equal(q.pair.p,q.gate.colour==='black'?1:0);
});

test('a mask that holds a gate open while the bell shuts it, or slips through it, is told of by nobody, neither then nor afterwards',()=>{
 const {movers}=layoutOf('shrine',17),g=movers.gates.find(q=>q.colour==='white')!,me:Body={x:g.x+g.out[0]*20,z:g.z+g.out[1]*20,vx:0,vz:0,visitor:true};
 const night1=(who:'nobody'|'slips through'|'sleeps in it'|'the visitor')=>{
  const run=new MoverRuntime(movers),it:Body={x:g.x,z:g.z,vx:0,vz:0,visitor:who==='the visitor',into:-1,still:who==='sleeps in it'},told:string[]=[];
  for(let t=0;t<18;t+=.05){
   const there=who==='slips through'?t>4&&t<6:who!=='nobody'&&t<10,s=who==='slips through'?(t-4)*2-1.6:0;it.x=g.x+g.out[0]*s;it.z=g.z+g.out[1]*s;it.vx=s?g.out[0]*2:0;it.vz=s?g.out[1]*2:0;
   for(const c of run.step(.05,.05,it.visitor?[there?it:me]:there?[me,it]:[me],night({tolls:1})))if(c.what==='gate'&&apart(c,g)<.1)told.push(c.by);
  }
  assert.equal(run.gates.find(q=>q.gate===g)!.pair.p,0,who+': it shuts in the end');return told;
 };
 assert.deepEqual(night1('nobody'),['bell']);assert.deepEqual(night1('slips through'),['bell'],'a second closing gives the mask away');assert.deepEqual(night1('sleeps in it'),[],'a gate that shuts long after all the others gives the mask away');
 assert.deepEqual(night1('the visitor'),['house'],'what he held himself he hears');
});

test('stopped time holds a gate that is shutting as well as one that is opening, and what a hand has opened shuts all the same',()=>{
 const {movers}=layoutOf('shrine',17),run=new MoverRuntime(movers),far:Body={...FAR,vx:0,vz:0,visitor:true},shares=()=>run.gates.map(q=>q.pair.p),rung=night({tolls:1}),wait=(seconds:number,live:number,b=far)=>{for(let t=0;t<seconds;t+=.05)run.step(.05,live,[b],rung);};
 wait(1.2,.05);let was=shares();assert.ok(was.some(p=>p>0&&p<1));wait(3,0);assert.deepEqual(shares(),was,'while the new way opens');
 wait(2.6,.05);was=shares();assert.equal(run.open,'black');assert.ok(run.gates.some(q=>q.gate.colour==='white'&&q.pair.p>0&&q.pair.p<GATE.free),'the old one is on its way');wait(3,0);assert.deepEqual(shares(),was,'while the old one shuts');
 wait(9,.05);const q=run.gates.find(q=>q.gate.colour==='white')!,{x,z,out}=q.gate;wait(.8,0,{x:x-out[0],z:z-out[1],vx:out[0]*3,vz:out[1]*3,visitor:true});assert.equal(q.pair.p,1);wait(2,0);assert.equal(q.pair.p,0);
});

test('a mask that only strolls never sets out for a shut bridge, whichever bank it starts from',()=>{
 const {actor,enemies,movers,plan,passageOf,put,settled,play}=scene('shrine',17);let steps=0;enemies.addPatrolTargets=()=>{};enemies.patrolTargets.length=0;
 for(const tolls of [0,1]){
  const run=settled(tolls);assert.notEqual(run.open,'both');
  for(const pair of movers.pairs){const bridge=plan.bridges[run.open==='white'?pair.black:pair.white];
   for(const bank of [bridge.from,bridge.to])for(let n=0;n<4;n++){put(bank[0]+','+bank[1]);
    play(run,FAR,{seconds:6,tolls,until:()=>{const goal=actor.waypoint;if(goal){steps++;const p=passageOf(goal as Position);assert.ok(p<0||!passageShut(p,run.open),`from ${bank} it sets out for ${cellOf(goal as Position)}`);}return false;}});
   }
  }
 }
 assert.ok(steps>500,'it strolls: '+steps);
});
