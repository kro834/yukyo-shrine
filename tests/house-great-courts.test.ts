import assert from 'node:assert/strict';
import test from 'node:test';
import {Vector3} from 'three';
import type {Garden,Motif} from '../app/corridor-plans.ts';
import {underUpperDeck} from '../app/ground-clearance.ts';
import {PAPERS} from '../app/house/court-cherry.ts';
import {DEPTH,RING} from '../app/house/court-depths.ts';
import {FIGURES,TALLEST,rowsOf} from '../app/house/court-figures.ts';
import {GATE} from '../app/house/court-gate.ts';
import {HANGS,courtOf,sidesOf,swell} from '../app/house/court-ground.ts';
import {SUNK,fileOf} from '../app/house/court-sunken.ts';
import {lidOf} from '../app/house/ground-above.ts';
import {lanternPlace} from '../app/house/ground-lantern.ts';
import {WET} from '../app/house/ground-plan.ts';
// What lies under the canvas of the circus has a test of its own: big-top.test.ts.
import {dressOf,raiseCourts as raiseGreatCourts} from '../app/house/great-courts.ts';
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
  for(const [stage,seed] of [['shrine',2],['circus',5],['abyss',1]] as const){
    // Piece by piece: to print the difference of two whole worlds takes the runner minutes.
    const a=raised(stage,seed,raiseGreatCourts).pieces,b=world(stage,seed).pieces,other=a.findIndex((p,i)=>JSON.stringify(p)!==JSON.stringify(b[i]));
    assert.equal(a.length,b.length);assert.ok(other<0,`${stage} ${seed}: piece ${other}, ${a[other]?.material}, differs`);
  }
});
test('nothing leaves its garden below the eaves, and nothing stands where a building stands',()=>{
  for(const [stage,seed] of WORLDS){
    const r=world(stage,seed),plan=r.layout.plan!,own=new Set(gardens(r).flatMap(g=>g.cells.filter(([x,z])=>g.motif==='torii'||!(r.layout.structures.at(x,z)>=0)).map(c=>c+'')));
    const first=new Set(gardens(r,'torii').flatMap(g=>g.cells.map(c=>c+'')));
    for(const p of r.pieces){
      // In the first court gate and building share the water; everywhere else a building has its cells for itself.
      const cell=middle(p);if(!first.has(cell+'')&&Math.hypot((p.min[0]+p.max[0])/2,(p.min[2]+p.max[2])/2-GATE.z)>6)assert.ok(!(r.layout.structures.at(...cell)>=0),`${stage} ${seed} ${p.material} ${p.min} stands in a building`);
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
/** The stone lantern that garden-ground.ts sets into a court of this unit. */
const lampOf=(r:ReturnType<typeof raised>,g:Garden)=>g.lamp&&!(r.layout.structures.at(g.lamp[0],g.lamp[1])>=0)?lanternPlace(g.lamp,WET.has(g.motif)||g.motif==='shaft'||g.motif==='well'):null;
test('the stone lantern of a court has ground under its foot, and nothing grows through it',()=>{
  let pits=0,groves=0;
  for(const [stage,seed] of WORLDS)for(const mobile of [false,true]){const r=world(stage,seed,mobile);for(const g of gardens(r)){
    const p=lampOf(r,g);if(!p)continue;const at=`${stage} ${seed} #${g.id} ${g.motif}`,own=inside(r,g),over=(q:Piece,m:number)=>q.min[0]<p.x+m&&q.max[0]>p.x-m&&q.min[2]<p.z+m&&q.max[2]>p.z-m;
    if(g.motif==='shaft'){pits++;assert.ok(own.some(q=>q.material!=='outdoorTimber'&&Math.abs(q.max[1])<.03&&q.min[0]<=p.x-.25&&q.max[0]>=p.x+.25&&q.min[2]<=p.z-.25&&q.max[2]>=p.z+.25),`${at}: the lantern hangs over the pit`);}
    if(g.motif==='bamboo')groves++;
    for(const q of own)if(q.garden&&q.max[1]>.12&&q.min[1]<.95&&q.max[0]-q.min[0]<3&&q.material!=='foliage')assert.ok(!over(q,.12),`${at}: ${q.material} ${q.min} ${q.max} stands in the lantern`);
    const c=courtOf(r.kit,g);if(g.motif!=='torii'&&c.cells.length)assert.ok(swell(c,.34)(p.x,p.z)===0,`${at}: the ground rises over its plinth`);
  }}
  assert.ok(pits>8&&groves>8);
});
test('the rope over a well ends in what hangs over it',()=>{
  let seen=0;
  for(const [stage,seed] of WORLDS){const r=world(stage,seed);for(const g of gardens(r,'well'))for(const p of inside(r,g)){
    if(!/^(rope|steel)$/.test(p.material)||p.max[1]-p.min[1]<2)continue;seen++;
    const top=p.max[1]+p.lift,lid=underUpperDeck(p.min[0]-.05,p.max[0]+.05,p.min[2]-.05,p.max[2]+.05)?4.5:lidOf(r.kit,g);assert.ok(top>lid-.03&&top<lid+.08,`${stage} ${seed} #${g.id} ends at ${top}, the lid hangs at ${lid}`);
    assert.ok(Math.abs(p.min[1]+p.lift-r.layout.relief.gardens[g.id].ground-.03)<.02,`${stage} ${seed} #${g.id} begins at ${p.min[1]+p.lift}`);
  }}
  assert.ok(seen>12);
});
test('the ropes between tent poles never leave their court for a roof',()=>{
  let seen=0;
  for(const seed of [1,3,5]){const r=world('circus',seed),courts=gardens(r,'bamboo').map(g=>courtOf(r.kit,g));for(const p of r.pieces){
    if(p.material!=='rope'||p.min[1]<2)continue;seen++;const x=(p.min[0]+p.max[0])/2,z=(p.min[2]+p.max[2])/2;assert.ok(Math.max(...courts.map(c=>c.clear(x,z)))>.6,`circus ${seed} ${p.min} ${p.max}`);
  }}
  assert.ok(seen>10);
});
test('in a broad court the five gates stand in the middle',()=>{
  let broad=0;
  for(const [stage,seed] of WORLDS)for(const g of gardens(world(stage,seed),'vermilion')){const c=courtOf(world(stage,seed).kit,g);if(c.clear(c.mid.x,c.mid.z)<8)continue;broad++;const m=fileOf(c).at[2];assert.ok(Math.hypot(m.x-c.mid.x,m.z-c.mid.z)<3,`${stage} ${seed} #${g.id}`);}
  assert.ok(broad);
});
test('every triangle has an area and shows the side to which its normals point',()=>{
  for(const [stage,seed,mobile] of [['shrine',1,false],['shrine',2,true],['circus',5,false],['outer',2,false],['abyss',1,false]] as const)raised(stage,seed,function*(kit){
    const take=kit.batch.geometry;
    kit.batch.geometry=(m,g)=>{
      const p=g.getAttribute('position'),n=g.getAttribute('normal'),i=g.index,count=i?i.count:p.count,q=[0,1,2].map(()=>new Vector3()),up=new Vector3(),e=new Vector3(),f=new Vector3(),v=new Vector3();
      for(let k=0;k<count;k+=3){
        up.set(0,0,0);for(let c=0;c<3;c++){const a=i?i.getX(k+c):k+c;q[c].fromBufferAttribute(p,a);up.add(v.fromBufferAttribute(n,a));}
        e.subVectors(q[1],q[0]).cross(f.subVectors(q[2],q[0]));const area=e.length();
        assert.ok(area>1e-9,`${stage} ${seed} ${m}: a triangle without area`);assert.ok(e.dot(up)/area>-.05,`${stage} ${seed} ${m}: a triangle turned inside out at ${q[0].toArray()}`);
      }
      take.call(kit.batch,m,g);
    };
    yield* raiseGreatCourts(kit);
  },{mobile});
});
test('the bib and the candle are on the side that looks at the rail',()=>{
  let seen=0;
  for(const [stage,seed] of WORLDS){if(stage==='circus')continue;const r=world(stage,seed);for(const g of gardens(r,'jizo')){
    const c=courtOf(r.kit,g),own=inside(r,g),cloth=own.find(p=>p.material==='candyRed')!,flame=own.find(p=>p.material==='light')!,mid=(p:Piece)=>({x:(p.min[0]+p.max[0])/2,z:(p.min[2]+p.max[2])/2}),b=mid(cloth),l=mid(flame);
    const f=rowsOf(courtOf(r.kit,g)).reduce((a,o)=>Math.hypot(o.x-b.x,o.z-b.z)<Math.hypot(a.x-b.x,a.z-b.z)?o:a),w=c.watcher(f.x,f.z),d=Math.hypot(w.x-f.x,w.z-f.z),toward=(p:{x:number;z:number})=>((p.x-f.x)*(w.x-f.x)+(p.z-f.z)*(w.z-f.z))/d;
    seen++;assert.ok(toward(b)>.04&&toward(l)>.25,`${stage} ${seed} looks away: ${toward(b)} ${toward(l)}`);
  }}
  assert.ok(seen>3);
});
test('the dead cherry carries all its papers, and no whip hangs down to where a face would be',()=>{
  let seen=0;
  for(const [stage,seed] of WORLDS){if(stage==='circus')continue;for(const mobile of [false,true]){const r=world(stage,seed,mobile);for(const g of gardens(r,'cherry')){
    const t=courtOf(r.kit,g).heart(),own=inside(r,g),off=(p:Piece)=>Math.hypot(Math.max(0,p.min[0]-t.x,t.x-p.max[0]),Math.max(0,p.min[2]-t.z,t.z-p.max[2]));seen++;
    assert.equal(own.filter(p=>p.material==='paper').length,mobile?28:PAPERS);
    // The limbs that grow out of the trunk begin lower, and rise away from it.
    for(const p of own)if(p.garden&&p.min[1]>.3&&(p.material==='paper'||off(p)>.35))assert.ok(p.min[1]>=(p.material==='paper'?HANGS-.01:2.5),`${stage} ${seed} ${p.material} hangs to ${p.min[1]}`);
  }}}
  assert.ok(seen>5);
});
test('a grove is as dense as it was drawn: 28 culms in nine cells',()=>{
  for(const [stage,seed] of WORLDS){if(stage==='circus')continue;const r=world(stage,seed);for(const g of gardens(r,'bamboo')){
    const cells=courtOf(r.kit,g).cells.length,n=inside(r,g).filter(p=>p.material==='outdoorTimber'&&p.max[1]>2).length;assert.ok(n>=.75*cells*28/9&&n<=cells*28/9+1,`${stage} ${seed} #${g.id} ${n} culms in ${cells} cells`);
  }}
});
test('no body is inside out: its faces look away from its middle',()=>{
  // Normals that are worked out from the triangles turn round with them, so only the shape itself can tell.
  for(const [stage,seed,mobile] of [['shrine',1,false],['shrine',2,true],['circus',5,false],['outer',2,false],['abyss',1,false],['ultrareal',1,false]] as const)raised(stage,seed,function*(kit){
    const take=kit.batch.geometry;
    kit.batch.geometry=(m,g)=>{
      const p=g.getAttribute('position'),i=g.index,count=i?i.count:p.count,mid=new Vector3(),q=[0,1,2].map(()=>new Vector3()),at=(k:number)=>i?i.getX(k):k;let out=0,back=0;
      for(let k=0;k<count;k++)mid.addScaledVector(q[0].fromBufferAttribute(p,at(k)),1/count);
      for(let k=0;k<count;k+=3){for(let c=0;c<3;c++)q[c].fromBufferAttribute(p,at(k+c)).sub(mid);const v=q[0].dot(q[1].cross(q[2]));if(v>0)out+=v;else back-=v;}
      g.computeBoundingBox();const b=g.boundingBox!;
      // The walls of a pit are seen from inside; ground, sheets and strips have no inside.
      if(kit.air&&b.min.y>-2&&out+back>1e-4)assert.ok(out>=back*.95,`${stage} ${seed} ${m} at ${b.min.toArray()}: ${out} outwards, ${back} inwards`);
      take.call(kit.batch,m,g);
    };
    yield* raiseGreatCourts(kit);
  },{mobile});
});
