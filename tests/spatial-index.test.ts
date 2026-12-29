import test from 'node:test';
import assert from 'node:assert/strict';
import {combineObstacles,nearbyObstacles,pointHits,rayDistance,rayHits,segmentHits} from '../app/spatial.ts';
import {beadWithin,collectMagatama,type Bead} from '../app/magatama.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {STAGES,type StageId} from '../app/stage-profile.ts';
import type {Obstacle} from '../app/movement.ts';

/** The rule the index has to reproduce, one box and one axis after the other. */
let lo=0,hi=1;
const axis=(from:number,to:number,min:number,max:number)=>{
 const way=to-from;if(Math.abs(way)<1e-9)return from>=min&&from<=max;
 const t1=(min-from)/way,t2=(max-from)/way;lo=Math.max(lo,Math.min(t1,t2));hi=Math.min(hi,Math.max(t1,t2));return lo<=hi;
};
const enters=(o:Obstacle,a:readonly number[],b:readonly number[],tall:boolean)=>{
 lo=0;hi=1;return axis(a[0],b[0],o.minX,o.maxX)&&axis(a[2],b[2],o.minZ,o.maxZ)&&(!tall||axis(a[1],b[1],o.minY??-100,o.maxY??100))?lo:null;
};
const first=(list:readonly Obstacle[],a:readonly number[],b:readonly number[],tall:boolean)=>{let best=Infinity;for(const o of list){const t=enters(o,a,b,tall);if(t!==null&&t<best)best=t;}return best;};
const inside=(list:readonly Obstacle[],x:number,z:number,m:number)=>list.some(o=>x>o.minX-m&&x<o.maxX+m&&z>o.minZ-m&&z<o.maxZ+m);

for(const stage of Object.keys(STAGES) as StageId[])test(stage+': segments, rays and points answer as a plain loop does',()=>{
 const walls=createSectorLayout(17,stage).obstacles,moving=walls.slice(0,30).map(o=>({...o,minX:o.minX+.7,maxX:o.maxX+.7})),both=combineObstacles(walls,moving),r=seededRandom(91);
 // A window of the plan: the plain loop would otherwise need a minute per stage.
 let checked=0,hits=0;
 for(let round=0;round<200;round++){
  const home=walls[Math.floor(r()*walls.length)],cx=home.minX,cz=home.minZ,near=[...walls,...moving].filter(o=>o.maxX>cx-41&&o.minX<cx+41&&o.maxZ>cz-41&&o.minZ<cz+41);
  for(let i=0;i<100;i++){
   const span=i%5===0?40:i%5<3?6:16,snap=i%7===0?4:0,at=(c:number)=>{const v=c+(r()*2-1)*span;return snap?Math.round(v/snap)*snap:v;};
   const a=[at(cx),r()*3,at(cz)],b=i%11===0?[a[0],1.5,at(cz)]:[at(cx),r()*3,i%13===0?a[2]:at(cz)];
   if(i%3===0){const m=r();assert.equal(pointHits(both,a[0],a[2],m),inside(near,a[0],a[2],m));}
   else{
    const tall=i%3===1,t=first(near,a,b,tall);if(t<Infinity)hits++;
    assert.equal(tall?rayHits(both,a[0],a[1],a[2],b[0],b[1],b[2]):segmentHits(both,a[0],a[2],b[0],b[2]),t<Infinity,stage+' '+a+' → '+b);
    if(tall){const length=Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2]),d=rayDistance(both,a[0],a[1],a[2],b[0]-a[0],b[1]-a[1],b[2]-a[2],length);assert.ok(Math.abs(d-Math.min(1,t)*length)<1e-6,d+' m instead of '+Math.min(1,t)*length);}
    const skipped=near[Math.floor(r()*near.length)],rest=near.some(o=>o!==skipped&&enters(o,a,b,tall)!==null);
    assert.equal(tall?rayHits(both,a[0],a[1],a[2],b[0],b[1],b[2],skipped):segmentHits(both,a[0],a[2],b[0],b[2],skipped),rest);
   }
   checked++;
  }
 }
 assert.equal(checked,20000);assert.ok(hits>2000&&hits<13000,'the sample has both answers: '+hits);
});

test('touching an edge blocks a line, but only the inside blocks a point',()=>{
 const wall={minX:8,maxX:16,minZ:-1,maxZ:1},far=Array.from({length:80},(_,i)=>({minX:200+i,maxX:200.5+i,minZ:0,maxZ:1}));
 for(const list of [[wall],[...far,wall]]){
  assert.ok(segmentHits(list,0,1,8,1));assert.ok(segmentHits(list,16,-9,16,9));assert.ok(!segmentHits(list,0,1.0001,30,1.0001));
  assert.ok(!pointHits(list,7,0,1));assert.ok(pointHits(list,7.001,0,1));
  assert.equal(segmentHits(list,0,0,30,0,wall),false);
 }
});
test('a ray reports metres, from any direction length, and from inside nothing',()=>{
 const list=[{minX:10,maxX:11,minZ:-1,maxZ:1,minY:0,maxY:1},{minX:20,maxX:21,minZ:-1,maxZ:1}],crowd=[...list,...Array.from({length:90},(_,i)=>({minX:-300-i,maxX:-299-i,minZ:50,maxZ:51}))];
 for(const boxes of [list,crowd]){
  for(const [x,y,dx,dz,max,metres] of [[0,.5,3,0,50,10],[0,1.7,1,0,50,20],[0,1.7,1,0,15,15],[10.5,.5,0,1,9,0],[0,.5,0,0,9,9],[0,.5,1,0,Infinity,10],[0,.5,-1,0,NaN,0]])
   assert.ok(Math.abs(rayDistance(boxes,x,y,0,dx,0,dz,max)-metres)<1e-9,[x,y,dx,dz,max]+'');
 }
});
test('boxes and lines beyond the grid are neither lost nor endless',()=>{
 const edge={minX:-900,maxX:-880,minZ:700,maxZ:720},list=[edge,...Array.from({length:70},(_,i)=>({minX:i*4,maxX:i*4+1,minZ:0,maxZ:1}))];
 assert.ok(segmentHits(list,-1000,710,-600,710));assert.ok(segmentHits(list,-890,2000,-890,-2000));assert.ok(pointHits(list,-890,710,0));assert.equal(nearbyObstacles(list,-890,705,-885,706).includes(edge),true);
 // A broken number touches nothing, in short lists and in long ones, even on a line that would cross a box.
 for(const boxes of [list,list.slice(0,20)])for(const bad of [NaN,Infinity,-Infinity]){assert.ok(segmentHits(boxes,-3,.5,9,.5));
  assert.deepEqual([segmentHits(boxes,.5,.5,bad,.5),segmentHits(boxes,bad,.5,.5,.5),segmentHits(boxes,.5,.5,.5,bad),rayHits(boxes,.5,bad,.5,.5,1,.5),rayHits(boxes,.5,1,.5,9,bad,.5),pointHits(boxes,bad,.5,1)],Array(6).fill(false),bad+'');
  assert.deepEqual([rayDistance(boxes,bad,1,.5,1,0,0,9),rayDistance(boxes,-3,bad,.5,1,0,0,9),rayDistance(boxes,-3,1,.5,1,bad,0,9)],[9,9,9]);}
});
test('a hand reaches the nearest bead of its colour that lies ahead or at its feet, never through a wall',()=>{
 const bead=(id:string,x:number,z:number,color:Bead['color']='gold',floor=0):Bead=>({id,position:{x,z},floor,collected:false,color,offered:false,home:{x,z,floor}}),here={x:0,z:0},reach=(beads:Bead[],yaw=0,floor=0,walls:Obstacle[]=[],far=1.7)=>beadWithin(beads,'gold',here,yaw,floor,walls,far)?.id??null;
 assert.equal(reach([bead('far',0,-1.6),bead('near',0,-1),bead('blue',0,-.5,'blue')]),'near');assert.equal(reach([bead('a',0,-1.71)]),null);assert.equal(reach([bead('a',0,-1.7)]),'a');
 assert.equal(reach([bead('behind',0,1)]),null);assert.equal(reach([bead('behind',0,1)],Math.PI),'behind');assert.equal(reach([bead('feet',0,.59)]),'feet');assert.equal(reach([bead('aside',.96,-.29)]),null);assert.equal(reach([bead('aside',.94,-.34)]),'aside');
 assert.equal(reach([bead('up',0,-1,'gold',4.8)]),null);assert.equal(reach([{...bead('had',0,-1),collected:true}]),null);assert.equal(reach([bead('a',0,-1)],0,0,[{minX:-1,maxX:1,minZ:-.6,maxZ:-.5}]),null);
 for(const [yaw,floor,far] of [[NaN,0,1.7],[0,NaN,1.7],[0,0,NaN]])assert.equal(reach([bead('a',0,-1)],yaw,floor,[],far),null);
 const beads=[bead('gold',.5,0),bead('blue',.5,0,'blue')];assert.equal(collectMagatama(beads,here,0,[],b=>b.color!=='gold'),1);assert.deepEqual(beads.map(b=>b.collected),[false,true]);assert.equal(collectMagatama(beads,here,0,[]),1);
});
