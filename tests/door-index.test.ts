import test from 'node:test';
import assert from 'node:assert/strict';
import {DoorIndex} from '../app/door-index.ts';
import {segmentHits} from '../app/spatial.ts';
import {createSectorLayout} from '../app/sector-layout.ts';
import {upperDoors} from '../app/annex.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {seededRandom} from '../app/seeded-random.ts';
import type {DoorSpec} from '../app/shrine-layout.ts';
import type {Obstacle} from '../app/movement.ts';
/** The scan over every door that the index replaces. */
const scan=(specs:readonly DoorSpec[],x:number,z:number,yaw:number,walls:Obstacle[],floor:number,reach=5.5)=>specs.map((d,i)=>{
 const edge=d.opening?d.opening/2-.08:1.25,px=d.alongX?Math.max(d.x-edge,Math.min(d.x+edge,x)):d.x,pz=d.alongX?d.z:Math.max(d.z-edge,Math.min(d.z+edge,z));
 return {i,d,px,pz,dist:Math.hypot(px-x,pz-z)};
}).filter(v=>Math.abs((v.d.floor??0)-floor)<.5&&v.dist<reach&&(v.dist<1.5||(-Math.sin(yaw)*(v.px-x)-Math.cos(yaw)*(v.pz-z))/v.dist>.15)&&!segmentHits(walls,x,z,v.px,v.pz)).sort((a,b)=>a.dist-b.dist)[0]?.i??-1;

for(const stage of ['shrine','parallel','ultrareal'] as const)test(stage+': the nearest door is the one a full scan finds',()=>{
 const layout=createSectorLayout(17,stage),specs=[...layout.doors,...upperDoors].map(d=>stage==='ultrareal'?{...d,opening:1.35}:d),walls=[...layout.obstacles,...new Doors(specs).frames],index=new DoorIndex(specs),r=seededRandom(5);
 let found=0,ties=0;
 for(let i=0;i<4000;i++){
  const d=specs[Math.floor(r()*specs.length)],floor=i%9===0?[0,4.8,9.6][i%3]:d.floor??0;let x=d.x+(r()-.5)*12,z=d.z+(r()-.5)*12;const yaw=(r()-.5)*14;
  // Half way between two doors both are equally near.
  if(i%5===0){const other=specs.filter(o=>o!==d&&o.alongX===d.alongX&&(o.floor??0)===(d.floor??0)).sort((a,b)=>Math.hypot(a.x-d.x,a.z-d.z)-Math.hypot(b.x-d.x,b.z-d.z))[0];if(Math.hypot(other.x-d.x,other.z-d.z)<9){x=(d.x+other.x)/2;z=(d.z+other.z)/2;ties++;}}
  const expected=scan(specs,x,z,yaw,walls,floor);assert.equal(index.nearest(x,z,yaw,walls,floor),expected);if(expected>=0)found++;
  assert.equal(index.nearest(x,z,yaw,walls,floor,3.4),scan(specs,x,z,yaw,walls,floor,3.4));
 }
 assert.ok(found>500,'doors were found: '+found);assert.ok(ties>0,'the sample holds ties');
});
test('equally near doors: the first one wins, whatever bin it stands in',()=>{
 const specs:DoorSpec[]=[{x:9,z:0,alongX:false},{x:7,z:0,alongX:false}].map(d=>({...d,id:''})) as unknown as DoorSpec[],index=new DoorIndex(specs);
 assert.equal(index.nearest(8,0,0,[]),0);assert.equal(new DoorIndex([...specs].reverse()).nearest(8,0,0,[]),0);assert.equal(index.nearest(8,0,0,[],4.8),-1);assert.equal(new DoorIndex([]).nearest(0,0,0,[]),-1);
 for(const bad of [[NaN,0,0],[8,NaN,0],[8,0,0,NaN],[8,0,0,0,NaN]] as const)assert.equal(index.nearest(bad[0],bad[1],bad[2],[],bad[3],bad[4]),-1,bad+'');
});
test('around names every door within a radius exactly once',()=>{
 const specs=[...createSectorLayout(17,'shrine').doors,...upperDoors],index=new DoorIndex(specs);
 for(const [x,z,floor,radius] of [[0,0,0,6],[40,-60,0,30],[64,8,4.8,40],[0,0,9.6,400]]){const seen:number[]=[];index.around(x,z,floor,radius,i=>seen.push(i));
  assert.deepEqual(seen.sort((a,b)=>a-b),specs.flatMap((d,i)=>Math.abs((d.floor??0)-floor)<.5&&Math.hypot(d.x-x,d.z-z)<=radius?[i]:[]));}
});
