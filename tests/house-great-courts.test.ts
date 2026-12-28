import assert from 'node:assert/strict';
import test from 'node:test';
import type {Garden,Motif} from '../app/corridor-plans.ts';
import {underUpperDeck} from '../app/ground-clearance.ts';
import {DEPTH,RING} from '../app/house/court-depths.ts';
import {FIGURES,TALLEST,rowsOf} from '../app/house/court-figures.ts';
import {GATE} from '../app/house/court-gate.ts';
import {HANGS,courtOf,sidesOf} from '../app/house/court-ground.ts';
import {SUNK,fileOf} from '../app/house/court-sunken.ts';
import {dressOf,raiseGreatCourts} from '../app/house/great-courts.ts';
import type {StageId} from '../app/stage-profile.ts';
import {STAGES,layoutOf,raised,type Piece} from './house-bench.ts';

const MINE=new Set<Motif>(['torii','cherry','vermilion','gravel','bamboo','jizo','shaft','well']);
const WORLDS:readonly (readonly [StageId,number])[]=[...STAGES.map(s=>[s,1] as const),['shrine',2],['shrine',4],['shrine',8],['outer',2],['circus',5],['error',5],['abyss',4]];
const middle=(p:Piece)=>[Math.round((p.min[0]+p.max[0])/8),Math.round((p.min[2]+p.max[2])/8)] as const;
const worlds=new Map<string,ReturnType<typeof raised>>(),world=(stage:StageId,seed:number,mobile=false)=>{const k=stage+seed+mobile;let r=worlds.get(k);if(!r)worlds.set(k,r=raised(stage,seed,raiseGreatCourts,{mobile}));return r;};
/** The pieces of one garden. */
const inside=(r:ReturnType<typeof raised>,g:Garden)=>{const own=new Set(g.cells.map(c=>c+''));return r.pieces.filter(p=>own.has(middle(p)+''));};
const gardens=(r:ReturnType<typeof raised>,motif?:Motif)=>r.layout.plan!.gardens.filter(g=>motif?g.motif===motif:MINE.has(g.motif));

test('every stage raises for a desktop and a phone, and stages without gardens stay empty',()=>{
  for(const [stage,seed] of WORLDS)for(const mobile of [false,true]){
    const r=world(stage,seed,mobile),n=gardens(r).length;if(!n){assert.equal(r.total,0,stage);continue;}
    for(const g of gardens(r)){assert.ok(dressOf(stage,g.motif));const room=courtOf(r.kit,g).cells.length>3;if(g.motif!=='torii'&&room)assert.ok(inside(r,g).length>1,`${stage} ${seed} #${g.id} ${g.motif}`);}
    for(const p of r.pieces)for(const v of [...p.min,...p.max])assert.ok(Number.isFinite(v),`${stage} ${p.material}`);
    // The kit is handed on as it was taken.
    assert.equal(r.kit.air,null);assert.equal(r.kit.batch.lift,null);
  }
});
test('the same seed gives the same pieces',()=>{
  for(const [stage,seed] of [['shrine',2],['circus',5],['abyss',1]] as const)assert.deepEqual(raised(stage,seed,raiseGreatCourts).pieces,world(stage,seed).pieces);
});
test('nothing leaves its garden below the eaves, and nothing stands where a building stands',()=>{
  for(const [stage,seed] of WORLDS){
    const r=world(stage,seed),plan=r.layout.plan!,own=new Set(gardens(r).flatMap(g=>g.cells.filter(([x,z])=>g.motif==='torii'||!(r.layout.structures.at(x,z)>=0)).map(c=>c+'')));
    for(const p of r.pieces){
      for(const x of [p.min[0]+.02,p.max[0]-.02])for(const z of [p.min[2]+.02,p.max[2]-.02]){
        const at=Math.round(x/4)+','+Math.round(z/4);
        // Nobody walks nearer to the edge of a cell than .7 m, and a bent whip has a box larger than itself.
        const deep=Math.min(2-Math.abs(x-Math.round(x/4)*4),2-Math.abs(z-Math.round(z/4)*4));
        if(plan.grid.has(at)&&!own.has(at)&&deep>.45)assert.ok(p.min[1]>2.55||Math.min(p.max[0]-p.min[0],p.max[2]-p.min[2])<.45&&p.max[1]<2.6,`${stage} ${seed} ${p.material} ${p.min} ${p.max}`);
      }
    }
  }
});
test('nothing in a garden can be taken for a standing person',()=>{
  for(const [stage,seed] of WORLDS){
    const r=world(stage,seed),trees=gardens(r,'cherry').map(g=>courtOf(r.kit,g).heart());for(const p of r.pieces){
      // The limbs of the tree grow out of its trunk: they are one thing, six metres high.
      if(trees.some(t=>Math.hypot(t.x-(p.min[0]+p.max[0])/2,t.z-(p.min[2]+p.max[2])/2)<.8)&&p.material==='outdoorTimber')continue;
      const wide=Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2]);if(!p.garden||wide>1.6)continue;
      // What hangs from above ends higher, what stands ends lower.
      if(p.max[1]>1.2&&p.max[1]<2.4)assert.ok(stage==='circus'&&/circus/.test(p.material),`${stage} ${seed} ${p.material} ends at ${p.max[1]}`);
      if(p.min[1]>1.2&&p.max[1]>2.4)assert.ok(p.min[1]>=HANGS-.02||/circus|outdoorTimber|rope|foliage/.test(p.material),`${stage} ${seed} ${p.material} hangs to ${p.min[1]}`);
    }
  }
});
test('under a deck everything stays below its beams',()=>{
  for(const [stage,seed] of WORLDS)for(const p of world(stage,seed).pieces)if(underUpperDeck(p.min[0],p.max[0],p.min[2],p.max[2]))assert.ok(p.max[1]+p.lift<=4.5,`${stage} ${seed} ${p.material} ${p.max[1]+p.lift}`);
});
test('no piece is larger than the tiles by which the house hides things',()=>{
  for(const [stage,seed] of WORLDS)for(const p of world(stage,seed).pieces)if(gardens(world(stage,seed)).length)assert.ok(Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2])<=(p.material==='outdoorTimber'&&Math.abs((p.min[2]+p.max[2])/2-GATE.z)<.5?GATE.length+.01:7.9),`${stage} ${p.material}`);
});
test('ground and water are seen from afar, everything on them only from near by',()=>{
  const r=world('shrine',2);for(const p of r.pieces){const flat=p.material!=='outdoorTimber'&&p.max[1]<.5&&p.max[0]-p.min[0]>3.9&&p.max[2]-p.min[2]>3.9;if(flat&&p.min[1]>-1)assert.equal(p.garden,false);else if(p.material!=='stone')assert.equal(p.garden,true,p.material+p.min);}
});
test('the first frame: a gate of seven metres over the axis, eighteen metres from the first step',()=>{
  for(const [stage,seed] of [['shrine',1],['outer',1],['abyss',1]] as const){
    const r=world(stage,seed),k=stage==='abyss'?.8:1,gate=r.pieces.filter(p=>p.material==='outdoorTimber'&&Math.abs(p.min[2]+p.max[2]-2*GATE.z)<1&&Math.abs(p.min[0]+p.max[0])<6.5);
    const top=Math.max(...gate.map(p=>p.max[1]+p.lift)),span=Math.max(...gate.map(p=>p.max[0]));assert.ok(Math.abs(top-7.06*k)<.1,`${stage} ${top}`);assert.ok(Math.abs(span-GATE.length/2*k)<.01);
    // Whoever walks the way through the pond passes under rope and beam, between posts that stand clear of the base of the building.
    for(const p of r.pieces.filter(q=>Math.abs(q.min[2]+q.max[2]-2*GATE.z)<1.2&&q.min[0]<1.2&&q.max[0]>-1.2&&Math.abs(q.min[0]+q.max[0])<4))if(p.max[1]>.5)assert.ok(p.min[1]+p.lift>2.8,`${stage} ${p.material} ${p.min[1]+p.lift}`);
    assert.ok(GATE.z+.45*k<-2.2);
  }
  // The bridge of エラー has a roof where the gate would stand.
  assert.ok(!world('error',1).pieces.some(p=>Math.abs(p.min[2]+p.max[2]-2*GATE.z)<1&&Math.abs(p.min[0]+p.max[0])<9));
});
test('five gates in a file, each deeper than the last, the fifth on the ground',()=>{
  assert.ok(SUNK.every((v,i)=>v<=1.15&&(!i||v<SUNK[i-1])));
  for(const [stage,seed] of WORLDS){const r=world(stage,seed);for(const g of gardens(r,'vermilion')){
    const c=courtOf(r.kit,g),f=fileOf(c);assert.equal(f.at.length,5);for(const p of f.at)assert.ok(c.clear(p.x,p.z)>=1,`${stage} ${seed}`);
    for(const p of inside(r,g))if(p.garden)assert.ok(p.max[1]<=1.2,`${stage} ${seed} ${p.material} ${p.max[1]}`);
  }}
});
test('twenty-one figures of at most .9 m, each turned to the nearest open rail, one in new cloth',()=>{
  let seen=0;
  for(const [stage,seed] of WORLDS){const r=world(stage,seed);for(const g of gardens(r,'jizo')){
    seen++;const list=rowsOf(courtOf(r.kit,g)),c=courtOf(r.kit,g);assert.equal(list.length,FIGURES);
    for(const f of list){assert.ok(f.tall<=TALLEST&&c.clear(f.x,f.z)>=.3);const w=c.watcher(f.x,f.z),d=Math.atan2(w.x-f.x,w.z-f.z)-f.yaw;assert.ok(Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<.06);}
    for(const p of inside(r,g))if(p.garden)assert.ok(p.max[1]<=1.05);
    if(stage!=='circus')assert.equal(inside(r,g).filter(p=>p.material==='candyRed').length,1);
  }}
  assert.ok(seen>4);
});
test('the pit has walls on every side and one ember; in the open country it is full of water',()=>{
  for(const [stage,seed] of WORLDS){const r=world(stage,seed);for(const g of gardens(r,'shaft')){
    const own=inside(r,g),low=Math.min(...own.map(p=>p.min[1])),fire=own.filter(p=>p.material==='light'),court=courtOf(r.kit,g);
    assert.ok(stage==='outer'?low+r.layout.relief.gardens[g.id].ground>-2.7:low<-12,`${stage} ${low}`);assert.ok(fire.length);
    if(stage!=='outer'){
      const y=fire[0].min[1]-.09,x=(fire[0].min[0]+fire[0].max[0])/2,z=(fire[0].min[2]+fire[0].max[2])/2;assert.ok(y<-1.4&&y>-DEPTH&&Math.abs(y/RING-Math.round(y/RING))<.05,`the ember lies on a beam: ${y}`);
      // Over a rail of 1.1 m one looks down at 41° at the most.
      if(court.rails.length>6)assert.ok(court.rails.filter(q=>q.floor+1.65-.88*(Math.hypot(q.x-x,q.z-z)+.65)<y+r.layout.relief.gardens[g.id].ground).length>=3,`${stage} ${seed} nobody sees the ember`);
    }
    // The strips meet at every corner: together they are as long as the rim inside the ledge.
    const sides=sidesOf(court,.5),ends=new Map<string,number>();for(const s of sides)for(const e of [s.from,s.to]){const k=(s.x+(s.alongX?e:0)).toFixed(2)+','+(s.z+(s.alongX?0:e)).toFixed(2);ends.set(k,(ends.get(k)??0)+1);}
    for(const [k,n] of ends)assert.ok(n%2===0,`${stage} ${seed} open corner at ${k}`);
  }}
});
test('triangles stay inside the budget of a garden, and work comes in small slices',()=>{
  const LIMIT:Partial<Record<Motif,readonly [number,number]>>={jizo:[4600,2400],cherry:[2300,1150],torii:[900,460]};
  for(const [stage,seed] of WORLDS)for(const mobile of [false,true]){
    const r=world(stage,seed,mobile);for(const g of gardens(r)){
      const n=inside(r,g).reduce((a,p)=>a+p.triangles,0),limit=LIMIT[g.motif]?.[mobile?1:0]??Math.max(mobile?800:1500,g.cells.length*(mobile?90:170));assert.ok(n<=limit,`${stage} ${seed} #${g.id} ${g.motif} ${n} of ${limit}`);
    }
    assert.ok(r.total<=gardens(r).reduce((a,g)=>a+g.cells.length,0)*(mobile?70:145)+800,`${stage} ${seed} ${r.total}`);if(r.total)assert.ok(r.total/r.slices<250,`${stage} ${r.total/r.slices}`);
  }
});
test('no lamp of a court hangs where a walker would look for its shade',()=>{
  for(const [stage,seed] of WORLDS)for(const l of world(stage,seed).lamps){assert.ok(l.position.y<1);assert.ok(l.power<=2.5);}
  assert.equal(layoutOf('parallel',1).plan!.gardens.length,0);
});
