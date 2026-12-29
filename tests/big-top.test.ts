import assert from 'node:assert/strict';
import test from 'node:test';
import {UNDER_CANVAS} from '../app/corridor-plans.ts';
import {raiseEaves} from '../app/house/eaves.ts';
import {raiseBigTop} from '../app/house/big-top.ts';
import {bays,raiseBackstage} from '../app/house/big-top-backstage.ts';
import {programme,raiseCrossings} from '../app/house/big-top-ring.ts';
import {ARCH,raiseRigging} from '../app/house/big-top-rigging.ts';
import {SEATS,dollsAt,raiseSeats} from '../app/house/big-top-seats.ts';
import {billPicture,billText} from '../app/house/big-top-bills.ts';
import {circusCentral,circusRoofHeight} from '../app/circus-scenery.ts';
import type {Obstacle} from '../app/movement.ts';
import {SPAWN} from '../app/shrine-layout.ts';
import {segmentBlocked} from '../app/shrine-gameplay.ts';
import {createSight} from '../app/world-sight.ts';
import {raisedPlace} from './raised-place.ts';
import {STAGES,layoutOf,raised} from './house-bench.ts';

const EYE=1.62,CROUCHED=1.0,SEEDS=[1,3,17],key=(x:number,z:number)=>x+','+z;
/** The drawing of the ring: three rows of alleys each way and the walk around them. */
const alley=(x:number,z:number)=>Math.max(Math.abs(x),Math.abs(z))<=3&&[x,z].some(v=>v===0||Math.abs(v)===3);

test('twelve gardens under canvas, in the circus only, and nothing else in the plan knows of them',()=>{
  for(const stage of STAGES)for(const seed of stage==='circus'?SEEDS:[1]){
    const {plan}=layoutOf(stage,seed),own=plan.gardens.filter(g=>UNDER_CANVAS.has(g.motif)),ids=new Set(own.map(g=>g.id));if(stage!=='circus'){assert.equal(own.length,0,stage);continue;}
    assert.deepEqual([own.length,own.filter(g=>g.motif==='arena').length,own.flatMap(g=>g.cells).length],[12,4,80]);
    // Last in every list: the numbers of all others stay what they were.
    assert.ok(own.every((g,i)=>g===plan.gardens[plan.gardens.length-12+i]&&g.id===plan.gardens.indexOf(g)&&g.building===12&&!g.sky&&!g.lamp));
    const edges=plan.edges.filter(e=>ids.has(e.garden));assert.equal(edges.length,48);
    for(const e of edges){assert.equal(e.bay,'rail');assert.equal(plan.grid.get(key(e.x,e.z))?.building,12);assert.ok(alley(e.x,e.z));}
    assert.ok(!plan.backs.some(b=>ids.has(b.garden)));
    for(const g of own)for(const [x,z] of g.cells){assert.ok(!plan.grid.has(key(x,z)));assert.ok(!layoutOf(stage,seed).structures.placed.some(s=>s.cells.some(c=>c.x===x&&c.z===z)),'a structure in the ring');}
  }
});
test('the ways of the ring are the drawing, and no collision box reaches into one of them',()=>{
  for(const seed of SEEDS){
    const {grid,obstacles}=layoutOf('circus',seed);for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)assert.equal(grid.has(key(x,z)),alley(x,z),key(x,z));
    for(const o of obstacles)for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)if(alley(x,z)&&o.maxX>x*4-1.6&&o.minX<x*4+1.6&&o.maxZ>z*4-1.6&&o.minZ<z*4+1.6)assert.fail(`${seed}: a box in ${x},${z}`);
    assert.equal(raised('circus',seed,raiseBigTop).obstacles.length,0,'what stands in the pockets is only a picture');
  }
});
test('standing one looks across the ring from every alley, crouching the fence hides one, and nobody walks through it',()=>{
  const obstacles:readonly Obstacle[]=layoutOf('circus',17).obstacles,over=(eye:number)=>obstacles.filter(o=>(o.maxY??9)>eye),spots:{x:number;z:number}[]=[];for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)if(alley(x,z))spots.push({x:x*4,z:z*4});
  const high=over(EYE),low=over(CROUCHED);let hidden=0,pairs=0;
  for(const a of spots)for(const b of spots){
    if(a===b)continue;assert.equal(segmentBlocked(a,b,high),false,`${a.x},${a.z} to ${b.x},${b.z}`);
    // Across a pocket, not along an alley.
    if(a.x!==b.x&&a.z!==b.z){pairs++;if(segmentBlocked(a,b,low))hidden++;}
  }
  assert.ok(hidden/pairs>.8,`${hidden} of ${pairs}`);
  for(const e of layoutOf('circus',17).plan.edges.filter(e=>UNDER_CANVAS.has(layoutOf('circus',17).plan.gardens[e.garden].motif))){const [dx,dz]=[[1,0],[-1,0],[0,1],[0,-1]][e.dir];assert.ok(segmentBlocked({x:e.x*4,z:e.z*4},{x:(e.x+dx)*4,z:(e.z+dz)*4},[...obstacles]),'a gap in the fence');}
});
test('a fair beginning: no mask is in sight of the first step, and none stands nearer than before the ring was opened',()=>{
  for(const seed of SEEDS){
    const place=raisedPlace('circus',seed) as unknown as {enemies:{actors:{homeFloor?:number;position:{x:number;z:number}}[]};obstacles:{minX:number;maxX:number;minZ:number;maxZ:number;maxY?:number}[]},walls=place.obstacles.filter(o=>(o.maxY??9)>EYE);
    for(const e of place.enemies.actors.filter(e=>!e.homeFloor)){const d=Math.hypot(e.position.x-SPAWN.x,e.position.z-SPAWN.z);assert.ok(d>=56,`${seed}: ${d.toFixed(1)} m`);assert.ok(d>90||segmentBlocked(SPAWN,e.position,walls),`${seed}: in sight at ${d.toFixed(1)} m`);}
  }
});
test('the pockets are drawn from every place that looks into them',()=>{
  const l=layoutOf('circus',17),sight=createSight('circus',l,l.doors.map(spec=>({spec,progress:0})))!;
  for(let x=-3;x<=3;x++)for(let z=-3;z<=3;z++)if(alley(x,z)){sight.look(x*4,z*4,0,72);for(const g of l.plan.gardens.filter(g=>g.motif==='arena'))for(const [a,b] of g.cells)assert.ok(sight.lost||sight.sees(a*4,b*4),`${a},${b} from ${x},${z}`);}
});
test('one programme a seed: no act twice, the wire across the middle, the dolls in one wedge',()=>{
  const {plan}=layoutOf('circus',17),arenas=plan.gardens.filter(g=>g.motif==='arena'),seen=new Set<string>(),wedges=new Set<number>();
  for(let seed=1;seed<=40;seed++){
    const p=programme(seed,arenas),wire=p.filter(q=>q.act==='wire');assert.deepEqual(p,programme(seed,arenas));assert.deepEqual(bays(seed),bays(seed));
    assert.equal(new Set(p.map(q=>q.act)).size,3);assert.equal(wire.length,2);assert.ok(wire[0].sx===-wire[1].sx&&wire[0].sz===-wire[1].sz);seen.add(p.map(q=>q.act).join());
    const d=dollsAt(seed,8);assert.ok(d.wedge<8&&d.row<SEATS.ROWS);wedges.add(d.wedge);
  }
  assert.ok(seen.size>15&&wedges.size===8,`${seen.size} programmes`);
  const a=raised('circus',17,raiseBigTop).pieces,b=raised('circus',17,raiseBigTop).pieces;assert.equal(JSON.stringify(a)===JSON.stringify(b),true);
  assert.equal(billPicture(),null,'no canvas, no picture');assert.ok(billText().includes('幕'));
});
test('nothing over a way is lower than 3.2 m, everything stays under the cloth, and it is light',()=>{
  const {grid}=layoutOf('circus',17);
  for(const seed of SEEDS)for(const mobile of [false,true]){
    const r=raised('circus',seed,raiseBigTop,{mobile});
    for(const p of r.pieces){
      for(const v of [...p.min,...p.max])assert.ok(Number.isFinite(v),p.material);assert.ok(circusCentral((p.min[0]+p.max[0])/2,(p.min[2]+p.max[2])/2)&&p.max[1]<12);
      // Tall pieces are never hidden by a wall; everything else is, tile by tile.
      if(p.max[1]<=3.4)assert.ok(Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2])<=7.9,`${p.material} is longer than a tile`);
      // Over the heads, or paint on the boards.
      if(p.min[1]>=3.15||p.max[1]<.012)continue;
      for(let x=Math.round(p.min[0]/4)-1;x<=Math.round(p.max[0]/4)+1;x++)for(let z=Math.round(p.min[2]/4)-1;z<=Math.round(p.max[2]/4)+1;z++){
        // A lined way is narrower than its cell, and so is where its bills hang.
        const lined=layoutOf('circus',seed).narrows.some(n=>n.x===x*4&&n.z===z*4),free=lined?1.2:1.72;
        if(grid.has(key(x,z))&&p.max[0]>x*4-free&&p.min[0]<x*4+free&&p.max[2]>z*4-free&&p.min[2]<z*4+free)assert.fail(`${seed}: ${p.material} ${p.min.map(v=>v.toFixed(2))} … ${p.max.map(v=>v.toFixed(2))} in the way ${x},${z}`);
      }
    }
    assert.ok(r.total<(mobile?22000:30000),`${seed}: ${r.total} triangles`);assert.ok(r.slices>40);assert.equal(r.lamps.length,0,'no light of its own');
  }
});
test('the first picture: the arch stands clear of the screen and of the lamp before it, and the circle goes on over the alleys',()=>{
  // Seen from the start, a thing at z hides everything lower than this at the arch.
  const at=-14.46,hidden=(y:number,z:number)=>EYE+(y-EYE)*(SPAWN.z-at)/(SPAWN.z-z),height=ARCH.width*352/1024;
  assert.ok(ARCH.low>hidden(2.28,2),'the turning screen stands before the arch');
  // The lowest stroke of the name lies 222 of 352 points under the top of the picture; the lamp ends 3.62 m above the floor.
  assert.ok(ARCH.low+height*(1-222/352)>hidden(3.62,0),'the lamp hangs before the name');
  for(const mobile of [false,true]){
    const arch=raised('circus',17,kit=>raiseRigging(kit,17),{mobile}).pieces.filter(p=>p.material==='circusBill'&&p.max[0]-p.min[0]>5);
    assert.equal(arch.length,2);for(const p of arch)assert.ok(Math.abs(p.min[1]-ARCH.low)<.01&&p.max[1]<circusRoofHeight(0,at)-.65,'the arch touches the cloth');
  }
  const paint=raised('circus',17,raiseCrossings).pieces;assert.equal(paint.length,36);
  for(const p of paint){assert.ok(p.min[1]>.004&&p.max[1]<.012);const r=Math.hypot((p.min[0]+p.max[0])/2,(p.min[2]+p.max[2])/2);assert.ok(Math.abs(r-9.3)<.1);assert.ok(Math.min(Math.abs(p.min[0]+p.max[0]),Math.abs(p.min[2]+p.max[2]))/2<2);}
});
test('every night can be built: in these seeds six left things asked for five rows, and the search for a free one never ended',()=>{
  const wedges=layoutOf('circus',17).plan.gardens.filter(g=>g.motif==='seats');
  for(const seed of [184,366,584,587,619,641])for(const mobile of [false,true])assert.ok(raised('circus',17,kit=>raiseSeats(kit,seed,wedges),{mobile}).pieces.length>900,`${seed}`);
});
test('nothing that wears a face or a coat can be taken for somebody: jackets hang clear of the floor, dolls are no higher than a chair back',()=>{
  const wedges=layoutOf('circus',17).plan.gardens.filter(g=>g.motif==='seats');
  for(const seed of [1,5,17]){
    // Behind the seats only the jackets are red cloth; one of them in three is ivory and cut like the others.
    const red=raised('circus',seed,kit=>raiseBackstage(kit,seed)).pieces.filter(p=>p.material==='circusRed');assert.ok(red.length>=6);
    for(const p of red)assert.ok(p.min[1]>1.1,`${seed}: a jacket down to ${p.min[1].toFixed(2)}`);
    const {row}=dollsAt(seed,8),seat=SEATS.row(row).y,wood=raised('circus',seed,kit=>raiseSeats(kit,seed,wedges)).pieces.filter(p=>p.material==='outdoorTimber');assert.equal(wood.length,18);
    for(const p of wood)assert.ok(p.min[1]>seat&&p.max[1]<seat+.72,`${seed}: a doll of ${(p.max[1]-seat).toFixed(2)} m`);
  }
});
test('no roof of a house stands through the cloth of the big top',()=>{
  // The wall and its hood look out over the gardens; whatever reaches a metre into the tent up there would be seen from the ring.
  for(const seed of SEEDS)for(const p of raised('circus',seed,raiseEaves).pieces){
    const x=(p.min[0]+p.max[0])/2,z=(p.min[2]+p.max[2])/2;if(!circusCentral(x,z)||p.max[1]<3)continue;
    const inside=Math.max(Math.min(Math.abs(p.min[0]),Math.abs(p.max[0])),Math.min(Math.abs(p.min[2]),Math.abs(p.max[2])));assert.ok(inside>32.9,`${seed}: ${p.material} ${p.min.map(v=>v.toFixed(2))} … ${p.max.map(v=>v.toFixed(2))}`);
  }
});
