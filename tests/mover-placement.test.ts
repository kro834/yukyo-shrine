import test from 'node:test';
import assert from 'node:assert/strict';
import {stairRails,upperDoors} from '../app/annex.ts';
import {START,chooseAltar} from '../app/finale-room.ts';
import {gatedCells} from '../app/movers.ts';
import type {Position} from '../app/movement.ts';
import {placeEverything} from '../app/placement.ts';
import {seededRandom} from '../app/seeded-random.ts';
import {ShrineGoal} from '../app/shrine-goal.ts';
import {Doors} from '../app/shrine-gameplay.ts';
import {layoutOf} from './house-bench.ts';

// No gate opens to whoever wants in: what lies on a gated bridge would be out of reach for half the night, and whoever lived there
// would be shut in. Yet the house of a seed is counted out in draws, and these stay what they were.
type Layout=ReturnType<typeof layoutOf>;
function placed(layout:Layout,pairs:Layout['movers']['pairs']){
 const {stage,seed}=layout as Layout&{seed:number},doors=new Doors([...layout.doors,...upperDoors]),stream=seededRandom(seed^0x918237);let draws=0;const random=()=>{draws++;return stream();};
 const rooms=layout.expansionAreas.filter(r=>!r.bead&&r.x2-r.x1===2&&r.z2-r.z1===2),altar=chooseAltar(layout.plan,rooms,layout.doors,random(),START,layout.structures.joined).room,goal=new ShrineGoal({x:(altar.x1+altar.x2)*2,z:(altar.z1+altar.z2)*2-15.5},.7);
 const steps=placeEverything({stage,seed,layout:{...layout,movers:{...layout.movers,pairs}},doors,obstacles:[...layout.obstacles,...doors.frames,...stairRails,...goal.walls],goal,random});
 for(;;){const s=steps.next();if(s.done)return {draws,next:random(),...s.value};}
}
for(const [stage,seed] of [['orchestra',17],['parallel',42]] as const)test(`${stage}: nothing lies, lives or is walked to on a gated bridge, and not one draw more or less is made`,()=>{
 const layout={...layoutOf(stage,seed),seed},gated=gatedCells(layout.movers,layout.plan),free=placed(layout,[]),held=placed(layout,layout.movers.pairs);assert.ok(gated.size>20);
 const off=(p:Position,what:string)=>assert.ok(!gated.has(Math.round(p.x/4)+','+Math.round(p.z/4)),what);
 for(const b of held.beads)if(!b.floor)off(b.position,b.id);for(const m of held.mirrorPickups)if(!m.floor)off(m.position,m.id);for(const n of held.notes)if(!n.floor)off(n.position,'note '+n.id);for(const i of held.itemPickups)if(!i.floor)off(i.position,i.kind);
 for(const t of held.enemies.patrolTargets)if(!t.floor)off(t.point,'round '+t.id);for(const e of held.enemies.actors)if(!e.homeFloor)off(e.home,e.kind);
 // The house of a seed holds what it held: only what would lie on such a bridge has moved.
 const same=(what:string,p:Position,floor:number,q:Position)=>{if(floor||!gated.has(Math.round(p.x/4)+','+Math.round(p.z/4)))assert.deepEqual({x:q.x,z:q.z},{x:p.x,z:p.z},what+' has moved for nothing');};
 free.beads.forEach((b,i)=>same(b.id,b.position,b.floor,held.beads[i].position));free.mirrorPickups.forEach((m,i)=>same(m.id,m.position,m.floor,held.mirrorPickups[i].position));
 free.enemies.patrolTargets.forEach((t,i)=>same('round '+t.id,t.point,t.floor,held.enemies.patrolTargets[i].point));free.enemies.actors.forEach((e,i)=>same('the home of '+e.kind,e.home,e.homeFloor,held.enemies.actors[i].home));
 assert.deepEqual([held.draws,held.next,held.enemies.patrolTargets.length,held.beads.length],[free.draws,free.next,free.enemies.patrolTargets.length,free.beads.length]);
});
