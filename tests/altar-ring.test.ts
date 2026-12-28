import test from 'node:test';import assert from 'node:assert/strict';
import {RING,RING_MARGIN,breathOf,candlesLit,ringClear,ringPoint,ringSpots} from '../app/altar-ring.ts';
import {createSectorLayout} from '../app/sector-layout.ts';import {seededRandom} from '../app/seeded-random.ts';import {ShrineGoal} from '../app/shrine-goal.ts';import {STAGES,type StageId} from '../app/stage-profile.ts';import type {Position} from '../app/movement.ts';
/** The altar room exactly as the world chooses it. */
function place(stage:StageId,seed:number){
 const layout=createSectorLayout(seed,stage),random=seededRandom(seed^0x918237),rooms=layout.expansionAreas.filter(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2),room=rooms[Math.floor(random()*rooms.length)];
 const goal=new ShrineGoal({x:(room.x1+room.x2)*2,z:(room.z1+room.z2)*2-15.5},.7);return {room,goal,walls:[...layout.obstacles,...goal.walls]};
}
const distance=(a:Position,b:Position)=>Math.hypot(a.x-b.x,a.z-b.z);
for(const stage of Object.keys(STAGES) as StageId[])test(`${stage}: nine candles stand free inside the altar room, on five seeds`,()=>{
 for(const seed of [1,2,3,17,99]){
  const {room,goal,walls}=place(stage,seed),spots=ringSpots(goal.altar,room,ringClear(walls)),label=stage+' '+seed;
  assert.equal(spots.length,9,label);
  for(const [i,p] of spots.entries()){
   assert.ok(p.x>room.x1*4-2+RING_MARGIN&&p.x<room.x2*4+2-RING_MARGIN&&p.z>room.z1*4-2+RING_MARGIN&&p.z<room.z2*4+2-RING_MARGIN,label+' inside '+i);
   assert.ok(distance(p,goal.altar)>=RING.near-1e-9&&distance(p,goal.altar)<=RING.far+1e-9,label+' distance '+i);
   assert.ok(ringClear(walls)(p),label+' clear '+i);
   for(const q of spots.slice(i+1))assert.ok(distance(p,q)>.6,label+' apart');
  }
  assert.deepEqual(ringSpots(goal.altar,room,ringClear(walls)),spots,label+' same again');
 }
});
test('bearings run from west by north to east, and a blocked one still gives a candle',()=>{
 const altar={x:0,z:0},room={x1:-5,x2:5,z1:-5,z2:5},free=ringSpots(altar,room,()=>true);
 for(const [i,p] of free.entries())assert.ok(distance(p,ringPoint(altar,-110+i*27.5,6.2))<1e-9);
 assert.ok(free[4].z<-6&&Math.abs(free[4].x)<1e-9&&free[0].x<0&&free[8].x>0);
 assert.equal(ringSpots(altar,room,()=>false).length,9);
 const walled=ringSpots(altar,room,p=>Math.hypot(p.x,p.z)<4);assert.ok(walled.every(p=>distance(p,altar)<4&&distance(p,altar)>=2.8));
});
test('one candle goes out every ninth of the rite',()=>{
 for(const seconds of [8,24,31.5])for(let k=0;k<=9;k++){assert.equal(candlesLit(true,k*seconds/9,seconds),9-k,`${seconds} ${k}`);if(k<9)assert.equal(candlesLit(true,(k+.5)*seconds/9,seconds),9-k);}
 assert.equal(candlesLit(true,99,8),0);
 assert.equal(candlesLit(false,null,8),0,'cold before the offering');assert.equal(candlesLit(true,null,8),0,'used up once the rite is over');assert.equal(candlesLit(true,null,0),9,'nobody asked for a rite');
 for(const bad of [NaN,Infinity,-1])assert.ok(Number.isInteger(candlesLit(true,bad,bad)));
 assert.deepEqual([0,2.6,8/3,5.4,8].map(v=>breathOf(v,8)),[0,0,1,2,3]);assert.equal(breathOf(3,0),0);
});
