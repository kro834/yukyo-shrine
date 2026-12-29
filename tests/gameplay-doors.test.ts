import test from 'node:test';
import assert from 'node:assert/strict';
import {Doors,Enemies,advance,openPursuedDoor,segmentBlocked,type Enemy} from '../app/shrine-gameplay.ts';
import {freshManner} from '../app/enemy-manner.ts';
import {createLayout,type DoorSpec} from '../app/shrine-layout.ts';
import {STAIRS} from '../app/annex.ts';
import {combineObstacles} from '../app/spatial.ts';
import {movePlayer,SPRINT_SPEED,type Obstacle,type Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';

const layout=createLayout(),doors=()=>new Doors(layout.doors),somewhere=(random:()=>number):Position=>({x:(random()-.5)*300,z:(random()-.5)*380});
/** What the class did before it had an index: every wall, every door, in the order given. */
const crosses=(o:Obstacle,a:Position,b:Position)=>{let lo=0,hi=1;for(const [from,way,min,max] of [[a.x,b.x-a.x,o.minX,o.maxX],[a.z,b.z-a.z,o.minZ,o.maxZ]]){if(Math.abs(way)<1e-9){if(from<min||from>max)return false;continue;}const t=(min-from)/way,u=(max-from)/way;lo=Math.max(lo,Math.min(t,u));hi=Math.min(hi,Math.max(t,u));if(lo>hi)return false;}return true;};
const blockedSlowly=(a:Position,b:Position,walls:Obstacle[])=>walls.some(o=>crosses(o,a,b));
const nearestSlowly=(d:Doors,p:Position,yaw:number,walls:Obstacle[])=>d.states.filter(s=>!(s.spec.floor??0)).map(s=>{const e=1.25,q={x:s.spec.alongX?Math.max(s.spec.x-e,Math.min(s.spec.x+e,p.x)):s.spec.x,z:s.spec.alongX?s.spec.z:Math.max(s.spec.z-e,Math.min(s.spec.z+e,p.z))};return {s,q,dist:Math.hypot(q.x-p.x,q.z-p.z)};})
 .filter(v=>v.dist<5.5&&(v.dist<1.5||(-Math.sin(yaw)*(v.q.x-p.x)-Math.cos(yaw)*(v.q.z-p.z))/v.dist>.15)&&!blockedSlowly(p,v.q,walls)).sort((a,b)=>a.dist-b.dist)[0]?.s??null;

test('the index answers every line and every hand as the plain scan did',()=>{
 const random=seededRandom(5),d=doors();let hits=0,reached=0;
 for(let i=0;i<400;i++){const a=somewhere(random),b={x:a.x+(random()-.5)*50,z:a.z+(random()-.5)*50},expected=blockedSlowly(a,b,layout.obstacles);assert.equal(segmentBlocked(a,b,layout.obstacles),expected);if(expected)hits++;}
 for(let i=0;i<300;i++){const s=layout.doors[Math.floor(random()*layout.doors.length)],p={x:s.x+(random()-.5)*9,z:s.z+(random()-.5)*9},yaw=random()*7,expected=nearestSlowly(d,p,yaw,layout.obstacles);assert.equal(d.nearest(p,yaw,layout.obstacles),expected);if(expected)reached++;}
 assert.ok(hits>50&&hits<390&&reached>80,`${hits} ${reached}`);
});

test('only leaves in motion are walked, and each ends where a walk over all of them would have put it',()=>{
 const d=doors(),random=seededRandom(9),shadow=d.states.map(()=>({open:false,progress:0})),player={x:5000,z:5000};
 for(let step=0;step<600;step++){
  if(random()<.3){const i=Math.floor(random()*shadow.length);d.states[i].open=shadow[i].open=!shadow[i].open;}
  if(random()<.02){const i=Math.floor(random()*shadow.length);d.states[i].progress=shadow[i].progress=.5;}
  d.update(1/60,player);for(const s of shadow){const target=s.open?1:0;s.progress=Math.max(0,Math.min(1,s.progress+Math.sign(target-s.progress)*Math.min(Math.abs(target-s.progress),2/60)));}
  shadow.forEach((s,i)=>{assert.equal(d.states[i].open,s.open);assert.equal(d.states[i].progress,s.progress);});
 }
 for(let i=0;i<90;i++)d.update(1/60,player);const rest=d.blockers();d.update(1,player);assert.equal(d.blockers(),rest);assert.equal(rest.length,shadow.filter((s,i)=>!s.open&&!(layout.doors[i].floor??0)).length);
 const leaf=d.states.find(s=>!s.open&&!(s.spec.floor??0))!;leaf.open=true;d.update(.45,player);assert.equal(d.blockers(),rest);d.update(.02,player);assert.equal(d.blockers().length,rest.length-1);
});

const only:DoorSpec={id:'one',room:'hall',x:0,z:0,alongX:true};
test('a leaf does not close on a body, and forgets a hard push once it rests',()=>{
 const d=new Doors([only]),leaf=d.states[0];
 leaf.speed=8;leaf.open=true;d.update(.05,{x:0,z:9});assert.ok(Math.abs(leaf.progress-.4)<1e-9);d.update(.1,{x:0,z:9});assert.equal(leaf.progress,1);assert.equal(leaf.speed,2);
 leaf.open=false;d.update(.05,{x:0,z:9});assert.ok(Math.abs(leaf.progress-.9)<1e-9);leaf.speed=6;d.update(.05,{x:.4,z:.3});assert.equal(leaf.open,true);assert.equal(leaf.speed,2);
 // A shut leaf at rest stays shut, whoever leans against it.
 leaf.open=false;for(let i=0;i<30;i++)d.update(.05,{x:0,z:9});assert.equal(leaf.progress,0);d.update(.05,{x:0,z:.1});assert.equal(leaf.open,false);
});

test('a mask waits its time at a shut door; a bolt lengthens it, never for a final pursuer',()=>{
 const waits=(over:object,hold?:number|null)=>{
  const d=new Doors([only]),e=new Enemies([{x:0,z:0,h:4,kind:'hall'}],[]).actors[0];Object.assign(e,{floor:0,position:{x:0,z:-1.2},facing:0,patrol:{id:'a',point:{x:0,z:9},floor:0,visits:0},...over});
  for(let t=0;t<10;t+=.05)if(openPursuedDoor(d,e,[],.05,hold)){assert.equal(d.states[0].open,true);return t;}return Infinity;
 };
 const close=(a:number,b:number)=>assert.ok(Math.abs(a-b)<.11,`${a} ≈ ${b}`),chasing={brain:{mode:'chase'}} as unknown as Partial<Enemy>;
 close(waits({}),1.5);close(waits(chasing),.8);close(waits({investigate:{x:0,z:9}}),.8);close(waits(chasing,null),.8);
 close(waits({},4.5),4.5);close(waits(chasing,4.5),4.5);close(waits({kind:'hatred',...chasing},4.5),.18);close(waits({kind:'wrath',...chasing},4.5),.12);
 for(const phase of ['startle','look','giveup'] as const)assert.equal(waits({...chasing,manner:{...freshManner(),phase}}),Infinity);
});

test('a mask before a bolted door stays there until it gives, however long that takes',()=>{
 // The door stands between two nodes, and the nearer one lies behind the mask.
 const cells=[-3,-2,-1,0,1,2,3].map(z=>({x:0,z,h:4,kind:'hall' as const})),wall=[{minX:-9,maxX:-1.4,minZ:-2.13,maxZ:-1.87},{minX:1.4,maxX:9,minZ:-2.13,maxZ:-1.87}],d=new Doors([{...only,z:-2}]),es=new Enemies(cells,wall),e=es.actors[0];es.actors=[e];
 Object.assign(e,{kind:'normal',floor:0,homeFloor:0,destinationFloor:0,position:{x:0,z:-8},home:{x:0,z:-8},investigate:{x:0,z:8},searchTime:60});let opened=NaN,waited=NaN;
 for(let t=0;t<14&&e.position.z<4;t+=1/60){if(openPursuedDoor(d,e,wall,1/60,4.5))opened=t;if(e.doorWait>0&&Number.isNaN(waited))waited=t;d.update(1/60,{x:900,z:0});es.update(1/60,{x:900,z:0},[...wall,...d.blockers()]);}
 assert.ok(Math.abs(opened-waited-4.5)<.1,`${opened} ${waited}`);assert.ok(e.position.z>=4);
});

test('the step written into the point itself is the step of movePlayer to the last bit',()=>{
 const random=seededRandom(21),walls=combineObstacles(layout.obstacles,doors().blockers()),p={x:0,z:0};let blocked=0;
 for(let i=0;i<4000;i++){
  if(i%40===0)Object.assign(p,somewhere(random));
  const a=random()*Math.PI*2,x=Math.cos(a),z=Math.sin(a),delta=random()*.07,expected=movePlayer(p,x,z,0,true,delta,walls),free=Math.hypot(expected.x-p.x-x*Math.min(delta,.05)*SPRINT_SPEED,expected.z-p.z-z*Math.min(delta,.05)*SPRINT_SPEED)<1e-6;
  advance(p,x,z,delta,walls);assert.deepEqual(p,expected);if(!free)blocked++;
 }
 assert.ok(blocked>100);
 // On the stairs the flight under the feet is no wall, everything else still is.
 const s=STAIRS[0],rail={minX:s.maxX-.1,maxX:s.maxX+.1,minZ:s.minZ,maxZ:s.maxZ},climb={x:(s.minX+s.maxX)/2,z:(s.minZ+s.maxZ)/2},stuck={...climb};
 advance(stuck,0,1,.05,[s,rail]);assert.deepEqual(stuck,climb);advance(climb,0,1,.05,[s,rail],true);assert.ok(climb.z>stuck.z+.4);for(let i=0;i<20;i++)advance(climb,1,0,.05,[s,rail],true);assert.ok(climb.x<s.maxX-.42);
});

test('paths are measured on foot, from a doorway as well as from a node',()=>{
 const es=new Enemies(layout.cells,layout.obstacles),start=es.nodes.get('0,3')!,far=es.pathsTo(start),metres=new Map([['0,3',0]]),queue=['0,3'];
 for(const at of queue)for(const next of es.graph.get(at)!)if(!metres.has(next)){metres.set(next,metres.get(at)!+4);queue.push(next);}
 for(const [key,p] of es.nodes)assert.equal(far(p),metres.get(key)??Infinity);
 // The answer is kept: another question does not write over it, and a point beside the grid asks the node it could step to.
 const other=es.pathsTo([...es.nodes.values()][3]);assert.equal(far(start),0);assert.ok(other(start)>0);assert.equal(far({x:9000,z:0}),Infinity);
 const off=layout.doors.map(d=>({x:d.x,z:d.z})).filter(p=>!es.nodes.has(Math.round(p.x/4)+','+Math.round(p.z/4))||far(p)<Infinity);assert.equal(off.length,layout.doors.length);
});
