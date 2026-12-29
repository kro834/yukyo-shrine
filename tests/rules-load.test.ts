import {Session} from 'node:inspector/promises';
import test from 'node:test';
import assert from 'node:assert/strict';
import {Doors,Enemies,WAY_PLACES,type Enemy} from '../app/shrine-gameplay.ts';
import type {Obstacle,Position} from '../app/movement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {combineObstacles,pointHits,rayHits,replaceLast,segmentHits,withoutBoxes} from '../app/spatial.ts';
import {raisedRun} from './raised-run.ts';
const DT=.05,FAR={x:-1000,z:-1000};
/** A maze of 57×57 places: walls across every second row with one gap at alternating ends, so that a way through it is as long as the maze is large. */
const maze=()=>{
 const cells=[];for(let x=-28;x<=28;x++)for(let z=-28;z<=28;z++)cells.push({x,z,kind:'hall' as const});
 const walls:Obstacle[]=[];for(let z=-27,n=0;z<=27;z+=3,n++)walls.push({minX:n%2?-114:-104,maxX:n%2?104:114,minZ:z*4+1.9,maxZ:z*4+2.1});
 return {cells,walls};
};
/** All of them sent, in the same step, to places that no straight line leads to. */
const crowd=(places:number)=>{
 const {cells,walls}=maze(),es=new Enemies(cells as never,walls),ground=es.actors.filter(e=>e.homeFloor===0);es.wayPlaces=places;es.actors=ground;
 ground.forEach((e,i)=>{e.position={x:-96+i*20,z:-108};e.floor=0;e.planIn=0;e.route=[];e.investigate={x:96-i*16,z:104};e.destinationFloor=0;e.searchTime=60;});
 const served:number[]=[],when:number[]=[],most:number[]=[],ways=new Map<number,string>();
 for(let i=0;i<24;i++){es.update(DT,FAR,walls);most.push(es.looked);for(const e of ground)if(e.route.length&&!served.includes(e.id)){served.push(e.id);when.push(i);ways.set(e.id,JSON.stringify(e.route));}}
 return {es,ground,served,when,most,ways};
};
test('a crowd that looks for a way at once is spread over a few steps, in the order of asking, and nobody waits a quarter of a second',()=>{
 const {es,ground,served,when,most}=crowd(WAY_PLACES),nodes=es.nodes.size;
 assert.ok(ground.length>=7&&nodes>2500);assert.deepEqual(served,ground.map(e=>e.id));
 assert.ok(when[when.length-1]>0,'one step was enough for all: the crowd is too small to prove anything');
 assert.ok(when[when.length-1]*DT<=.25+1e-9,'the last one waited '+when[when.length-1]*DT+' s');assert.ok(es.longestWait<=.25+1e-9);
 assert.ok(Math.max(...most)<WAY_PLACES+nodes,Math.max(...most)+' places in one step');
});
test('without a limit everybody finds its way in the step in which it asks; the ways are the same',()=>{
 const free=crowd(Infinity),held=crowd(WAY_PLACES);assert.deepEqual(free.when,free.ground.map(()=>0));assert.equal(free.es.longestWait,0);assert.ok(Math.max(...free.most)>WAY_PLACES);
 // A mask that waits stands, so its way begins where the other one's did.
 const a=crowd(Infinity),b=crowd(1);assert.deepEqual(b.served,a.served);assert.ok(b.when[b.when.length-1]>=a.ground.length-1);for(const other of [held,b])assert.deepEqual(other.ways,free.ways);
});
test('whoever hunts looks for its way at once, however many wait before it',()=>{
 const {cells,walls}=maze(),es=new Enemies(cells as never,walls),ground=es.actors.filter(e=>e.homeFloor===0);es.wayPlaces=1;es.actors=ground;
 const send=(e:Enemy,i:number)=>{e.position={x:-96+i*20,z:-108};e.floor=0;e.planIn=0;e.route=[];e.investigate={x:96-i*16,z:104};e.destinationFloor=0;e.searchTime=60;};
 ground.forEach(send);es.update(DT,FAR,walls);const last=ground[ground.length-1];assert.equal(last.route.length,0);
 last.brain.mode='chase';last.brain.lastSeen={x:0,z:104};last.brain.lostFor=0;last.planIn=0;es.update(DT,FAR,walls);assert.ok(last.route.length>0);
});
test('machines bar the same steps whether they are asked once or every time',()=>{
 const {cells,walls}=maze(),r=seededRandom(3),es=new Enemies(cells as never,walls),e=es.actors.find(a=>a.homeFloor===0)!;es.actors=[e];
 for(let n=0;n<12;n++){
  const machines:Obstacle[]=Array.from({length:30},()=>{const x=(r()-.5)*220,z=(r()-.5)*220;return {minX:x-1,maxX:x+1,minZ:z-1,maxZ:z+1};}),wide=machines.map(o=>({minX:o.minX-.42,maxX:o.maxX+.42,minZ:o.minZ-.42,maxZ:o.maxZ+.42}));es.setMechanismBlockers(machines);
  for(let k=0;k<3;k++){
   e.position={x:Math.round((r()-.5)*50)*4,z:Math.round((r()-.5)*50)*4};e.floor=0;e.route=[];e.planIn=0;e.brain.mode='patrol';e.investigate={x:Math.round((r()-.5)*50)*4,z:Math.round((r()-.5)*50)*4};e.destinationFloor=0;e.searchTime=60;es.update(DT,FAR,walls);
   for(let i=1;i<e.route.length;i++)assert.ok(!segmentHits(wide,e.route[i-1].x,e.route[i-1].z,e.route[i].x,e.route[i].z));
  }
 }
});
const same=(a:Obstacle[],b:Obstacle[],r:()=>number,from:Position)=>{
 for(let i=0;i<250;i++){
  const x=from.x+(r()-.5)*60,z=from.z+(r()-.5)*60,x2=x+(r()-.5)*30,z2=z+(r()-.5)*30;assert.equal(segmentHits(a,x,z,x2,z2),segmentHits(b,x,z,x2,z2));
  assert.equal(pointHits(a,x,z,.42),pointHits(b,x,z,.42));assert.equal(rayHits(a,x,1.5,z,x2,1.2,z2),rayHits(b,x,1.5,z,x2,1.2,z2));
 }
};
test('the lasting list of leaves answers every question as the new one of `blockers` does, on hinges too',()=>{
 const r=seededRandom(9),specs=Array.from({length:140},(_,i)=>({id:'d'+i,x:(i%14)*6-40,z:Math.floor(i/14)*6-30,alongX:i%3===0,floor:0,...i%2?{opening:1.35}:{}})),doors=new Doors(specs as never),list=doors.walls();
 for(let n=0;n<30;n++){for(let k=0;k<9;k++){const d=doors.states[Math.floor(r()*doors.states.length)];d.open=!d.open;}for(let i=0;i<4;i++)doors.update(.07,FAR);assert.equal(doors.walls(),list);same(list,doors.blockers(),r,{x:0,z:0});}
});
test('a list whose last part is exchanged, and one without its stairs, are those that one would put together anew',()=>{
 const r=seededRandom(4),box=():Obstacle=>{const x=(r()-.5)*60,z=(r()-.5)*60;return {minX:x-1,maxX:x+1,minZ:z-.4,maxZ:z+.4};},many=(n:number)=>Array.from({length:n},box),house=many(200),few=many(9),list=combineObstacles(house,few,[]);
 for(let n=0;n<5;n++){const part=many(n*2);replaceLast(list,part);assert.deepEqual([...list],[...house,...few,...part]);same(list,combineObstacles(house,few,part),r,{x:0,z:0});}
 const stairs=[house[3],house[70],few[2]],rest=withoutBoxes(list,stairs);assert.deepEqual([...rest],list.filter(o=>!stairs.includes(o)));
});
/** Bytes a step leaves for the collector, all of them and those of the functions that put lists together. Asked of the engine itself: the size of
 * the heap before and after a step depends on its version, and on which stretch of the night it is. */
async function rubbish(steps:number,step:()=>void){
 const engine=new Session();engine.connect();
 try{
  await engine.post('HeapProfiler.startSampling',{samplingInterval:512,includeObjectsCollectedByMajorGC:true,includeObjectsCollectedByMinorGC:true});
  for(let i=0;i<steps;i++)step();
  let all=0,lists=0;const add=(n:{callFrame:{functionName:string};selfSize:number;children:never[]})=>{all+=n.selfSize;if(LISTS.test(n.callFrame.functionName))lists+=n.selfSize;for(const c of n.children)add(c);};
  add((await engine.post('HeapProfiler.stopSampling')).profile.head as never);return {all:all/steps,lists:lists/steps};
 }finally{engine.disconnect();}
}
const LISTS=/^(combineObstacles|replaceLast|withoutBoxes|blockers|concat|slice|filter|map|flat|flatMap)$/;
test('a step on a quiet stretch of a night puts no lists together anew, and none looks at more places than it may',async()=>{
 const {w,camera,enemies,place}=raisedRun('shrine',17);w.setView({firstNight:false,textScale:1,lessMotion:false,softFlash:false});w.setMode('normal');camera.position.set(0,1.68,14);
 const nodes=enemies.nodes.size;let most=0;const step=()=>{w.step(DT);w.drainCues();most=Math.max(most,enemies.looked);};
 for(let i=0;i<600;i++)step();const quiet=await rubbish(1000,step);
 assert.ok(quiet.lists<3000,quiet.lists.toFixed()+' bytes of lists in a step');assert.ok(quiet.all<72000,quiet.all.toFixed()+' bytes in a step');assert.ok(most<WAY_PLACES+nodes,most+' places in one step');
 // The measure itself: a step that joins the walls of the house and its doors, as every one did once, is seen at once.
 let kept:Obstacle[]=[];const wasteful=await rubbish(200,()=>{step();kept=combineObstacles(place.obstacles,place.doors.blockers(),[]);});assert.ok(kept.length>1000&&wasteful.lists>8000,wasteful.lists.toFixed()+' bytes when the lists are written anew');
});
