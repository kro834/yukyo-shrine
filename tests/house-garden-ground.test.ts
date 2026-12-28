import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {DIR,type Motif} from '../app/corridor-plans.ts';
import {raiseGardenGround} from '../app/house/garden-ground.ts';
import {CEILING,DECK} from '../app/house/ground-above.ts';
import {castWells} from '../app/house/ground-light.ts';
import {FLAME,lanternPlace,stoneLantern} from '../app/house/ground-lantern.ts';
import {QUIET,WATER,WET,joined,squaresOf,survey} from '../app/house/ground-plan.ts';
import type {StageId} from '../app/stage-profile.ts';
import {layoutOf,perCell,raised,STAGES,type Piece} from './house-bench.ts';
const kept=new Map<string,ReturnType<typeof raised>>();
const world=(stage:StageId,seed:number,mobile=false)=>{const k=stage+seed+mobile;let w=kept.get(k);if(!w)kept.set(k,w=raised(stage,seed,raiseGardenGround,{mobile}));return w;};
const middle=(p:Piece)=>[Math.round((p.min[0]+p.max[0])/8),Math.round((p.min[2]+p.max[2])/8)] as const;
const GARDENED:readonly StageId[]=['shrine','abyss','outer','orchestra','circus','error','ultrareal'];

test('every stage raises, on a desktop and on a phone, and a house without gardens gets nothing',()=>{
  for(const stage of STAGES)for(const mobile of [false,true]){const w=world(stage,1,mobile);if(GARDENED.includes(stage))assert.ok(w.total>10000,stage);else assert.equal(w.total+w.lamps.length,0,stage);assert.equal(w.obstacles.length,0);}
});
test('the same seed raises the same pieces',()=>{
  for(const stage of ['shrine','orchestra','error'] as const){const a=raised(stage,3,raiseGardenGround),b=raised(stage,3,raiseGardenGround);assert.deepEqual(a.pieces,b.pieces);assert.deepEqual(a.lamps,b.lamps);}
});
test('water covers every wet cell and every plank over it exactly once, a hand below the ground',()=>{
  for(const stage of GARDENED){
    const {pieces,layout}=world(stage,1),map=survey(layout),want=new Map<string,number>();for(const p of map.plots.values())if(p.wet&&p.mine)for(const [i,j] of squaresOf(p,2))want.set(i+','+j,p.level);
    const seen=new Set<string>();
    for(const p of pieces){if(p.material!=='pond'||p.garden)continue;assert.ok(Math.abs(p.max[1]-WATER)<1e-6);for(let i=p.min[0]/2;i<p.max[0]/2;i++)for(let j=p.min[2]/2;j<p.max[2]/2;j++){const k=i+','+j;assert.ok(!seen.has(k),'twice '+k);seen.add(k);assert.ok(Math.abs(want.get(k)!-p.lift)<.002,stage+' level '+k);}}
    assert.equal(seen.size,want.size,stage);
  }
});
test('no way leads through water: every wet edge is a bank, a weir or a wall',()=>{
  for(const stage of GARDENED)for(const mobile of [false,true]){
    const {pieces,layout}=world(stage,1,mobile),map=survey(layout),by=new Map<string,Piece[]>();for(const p of pieces){if(p.material==='pond'||p.garden)continue;const k=middle(p).join();(by.get(k)??by.set(k,[]).get(k)!).push(p);}
    const near=(x:number,z:number)=>[[0,0],...DIR].flatMap(([a,b])=>by.get((x+a)+','+(z+b))??[]);
    for(const p of map.plots.values()){
      if(!p.wet||!p.mine)continue;
      for(const d of [0,1,2,3] as const){
        if(map.side(p,d)==='same')continue;const [dx,dz]=DIR[d];
        // Three soundings along the edge: something stands there from below the water to above it.
        for(const t of [-1.7,0,1.7]){const x=p.x*4+dx*1.97-dz*t,z=p.z*4+dz*1.97+dx*t;assert.ok(near(p.x,p.z).some(q=>q.min[0]-.06<=x&&q.max[0]+.06>=x&&q.min[2]-.06<=z&&q.max[2]+.06>=z&&q.min[1]+q.lift<p.level+WATER-.05&&q.max[1]+q.lift>p.level+WATER+.04),`${stage} ${p.x},${p.z} side ${d} ${map.side(p,d)}`);}
      }
    }
  }
});
test('nothing in a garden can be taken for a visitor, and nothing is long, deep under a deck or in the way',()=>{
  for(const stage of GARDENED)for(const [seed,mobile] of [[1,false],[1,true],[2,false]] as const){
    const {pieces,layout}=seed===1?world(stage,1,mobile):raised(stage,seed,raiseGardenGround),map=survey(layout);
    for(const p of pieces){
      const w=p.max[0]-p.min[0],d=p.max[2]-p.min[2],[cx,cz]=middle(p),name=`${stage} ${seed} ${p.material} ${cx},${cz} ${p.min.map(v=>v.toFixed(2))} ${p.max.map(v=>v.toFixed(2))}`;
      assert.ok(w<=7.9&&d<=7.9&&p.max[1]-p.min[1]<=7.9,'long '+name);
      // The mouths of the organ pipes are painted on something that stands from the floor to over every head.
      if(p.garden&&p.material!=='black')assert.ok(p.max[1]<=1.15||p.min[1]>2.6||p.min[1]<1&&p.max[1]>2.6,'height '+name);
      const plot=map.at(cx,cz);if(plot?.deck)assert.ok(p.max[1]+p.lift<=4.56,'deck '+name);
      assert.ok((layout.structures?.at(cx,cz)??-1)<0||Math.max(w,d)<=4.1&&p.max[1]<1,'structure '+name);
      const cell=layout.grid.get(cx+','+cz);if(cell&&!plot)assert.ok(p.max[1]+p.lift<=layout.land(cx*4,cz*4)+.12,'floor '+name);
    }
  }
});
test('under planks everything stays below the boards or above every head',()=>{
  for(const stage of GARDENED){
    const {pieces,layout}=world(stage,1),map=survey(layout);
    for(const p of pieces){const [cx,cz]=middle(p),plot=map.at(cx,cz);if(!plot?.bridge)continue;const floor=layout.relief.plane(cx,cz),low=Math.min(floor(p.min[0],p.min[2]),floor(p.max[0],p.max[2]),floor(p.min[0],p.max[2]),floor(p.max[0],p.min[2])),top=p.max[1]+p.lift;assert.ok(top<low-.05||p.min[1]+p.lift>low+2.8||Math.max(...[0,2].map(a=>Math.max(p.min[a]-[cx,0,cz][a]*4,[cx,0,cz][a]*4-p.max[a])))>1.3,`${stage} ${cx},${cz} ${p.material} ${top} ${low}`);}
  }
});
test('every garden with a lamp has its stone lantern on the northern rim',()=>{
  for(const stage of GARDENED){
    const {lamps,layout}=world(stage,1),low=lamps.filter(l=>Math.abs(l.position.y-.72)<1e-6),want=layout.plan.gardens.filter(g=>g.lamp);assert.equal(low.length,want.length,stage);
    for(const g of want){const {x,z}=lanternPlace(g.lamp!,WET.has(g.motif)||g.motif==='shaft'||g.motif==='well'),l=low.find(o=>o.position.x===x&&o.position.z===z);assert.ok(l);assert.equal(l.power,3.5);assert.equal(g.lamp![1],Math.min(...g.cells.map(c=>c[1])));}
  }
});
test('a garden without a sky has a ceiling over every cell, at the height that its walls reach',()=>{
  for(const stage of GARDENED){
    const {pieces,layout}=world(stage,1),map=survey(layout),open=new Set<string>();for(const p of map.plots.values())if(!p.sky)for(const [i,j] of squaresOf(p,2))open.add(i+','+j);
    for(const p of pieces){if(p.garden||p.max[0]-p.min[0]<1.9||p.max[2]-p.min[2]<1.9)continue;const [cx,cz]=middle(p),plot=map.at(cx,cz)??map.at(Math.floor(p.min[0]/4+.5),Math.floor(p.min[2]/4+.5));if(!plot||p.max[1]+p.lift-plot.level<3)continue;
      const high=plot.deck?DECK:layout.relief.gardens[plot.over.id].ground+(CEILING[stage as 'abyss']??DECK);assert.ok(p.max[1]+p.lift<=high+.001);for(let i=p.min[0]/2;i<p.max[0]/2;i++)for(let j=p.min[2]/2;j<p.max[2]/2;j++)open.delete(i+','+j);}
    assert.equal(open.size,0,stage);
  }
});
test('the opera has 24 chairs in one well and 40 pipes in another',()=>{
  for(const seed of [1,2,3]){const {kit,pieces}=world('orchestra',seed),cast=castWells(kit);assert.equal(cast.seats.length,24);assert.ok(cast.pipes);assert.notEqual(cast.pipes!.garden,cast.chairs);assert.equal(pieces.filter(p=>(p.material==='steel'||p.material==='gold')&&Math.abs(p.min[1]-.96)<.002&&p.max[1]>2.6).length,40);}
});
test('five stones lead into a pond and end in its water, in one pond of a building at most',()=>{
  for(const stage of ['shrine','abyss','orchestra','ultrareal'] as const){
    const {pieces,layout}=world(stage,1),map=survey(layout),rows=new Map<number,Piece[]>();for(const p of pieces){if(!p.garden||Math.abs(p.min[1]-WATER+.12)>.002||Math.abs(p.max[1]-WATER-.08)>.002)continue;const {id}=map.at(...middle(p))!.garden;(rows.get(id)??rows.set(id,[]).get(id)!).push(p);}
    assert.ok(rows.size>0,stage);const houses=new Set<number>();
    for(const [id,row] of rows){const g=layout.plan.gardens[id];assert.equal(g.motif,'pond');assert.equal(row.length,5);assert.ok(!houses.has(g.building));houses.add(g.building);}
  }
});
test('a mooring post is no taller than a child, and no two stand in a line',()=>{
  for(const stage of GARDENED){
    const {pieces,layout}=world(stage,1),map=survey(layout),posts=pieces.filter(p=>p.garden&&(p.material==='wood'||p.material==='hotelOak')&&Math.abs(p.min[1]+.5)<.03);assert.ok(posts.length>=8,stage+' '+posts.length);
    const cells=posts.map(p=>{assert.ok(p.max[1]<=.9&&p.max[0]-p.min[0]<.45);assert.equal(map.at(...middle(p))!.garden.motif,'moat');return middle(p);});
    for(const [i,a] of cells.entries())for(const b of cells.slice(i+1))assert.ok(a[0]!==b[0]&&a[1]!==b[1]||Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1])>=14);
  }
});
test('the pool of the old cistern has a rim of stone all round, close to its water and a hand above it',()=>{
  for(const stage of GARDENED){
    const {pieces,layout}=world(stage,1),{pool,gardens}=layout.plan;if(!pool)continue;const court=gardens.find(g=>g.cells.some(([x,z])=>Math.abs(x*4-pool.x)<=2&&Math.abs(z*4-pool.z)<=2))!;
    const rim=pieces.filter(p=>p.material==='stone'&&Math.abs(p.lift-layout.relief.gardens[court.id].ground)<.002&&Math.abs(p.min[1]+.42)<.002),on=(x:number,z:number)=>rim.some(p=>p.min[0]<=x&&p.max[0]>=x&&p.min[2]<=z&&p.max[2]>=z&&p.max[1]>.1&&p.max[1]<.15);
    for(let t=-1;t<=1;t+=.1)for(const s of [-1,1]){assert.ok(on(pool.x+s*2.42,pool.z+t*3.42),stage+' long');assert.ok(on(pool.x+t*2.42,pool.z+s*3.42),stage+' short');}
    for(const p of rim)if(Math.abs((p.min[0]+p.max[0])/2-pool.x)<2.3)assert.ok(Math.abs((p.min[2]+p.max[2])/2-pool.z)>3.3||Math.abs(p.max[1]-.13)>.02);
  }
});
test('the lantern is .95 m high, on a phone as well',()=>{for(const plain of [false,true]){const {stone,light}=stoneLantern(plain);stone.computeBoundingBox();light.computeBoundingBox();assert.ok(Math.abs(stone.boundingBox!.max.y-.95)<1e-6);assert.ok(light.boundingBox!.min.y<FLAME&&light.boundingBox!.max.y>=FLAME);}});
test('squares join without a gap or an overlap and never leave their tile',()=>{
  const cells=[{x:0,z:0},{x:1,z:0},{x:1,z:1},{x:-3,z:2}];for(const size of [1,2] as const){const rects=joined(cells.flatMap(p=>[...squaresOf(p,size)]),size);assert.equal(rects.reduce((n,r)=>n+(r.x2-r.x1)*(r.z2-r.z1),0),64);for(const r of rects){assert.equal(Math.floor(r.x1/6),Math.floor((r.x2-1)/6));assert.equal(Math.floor(r.z1/6),Math.floor((r.z2-1)/6));}}
});
const BUDGET:Partial<Record<Motif,readonly [number,number]>>={moat:[24,12],pond:[33,24],moss:[40,20],light:[120,70]};
test('triangles per cell stay within the budget',()=>{
  for(const stage of ['shrine','outer','circus','orchestra','error'] as const)for(const mobile of [false,true]){
    // A lantern is no ground: one garden in six has it, whatever its motif.
    const {pieces:all,layout,total,lamps}=world(stage,1,mobile),stands=lamps.filter(l=>Math.abs(l.position.y-.72)<1e-6),pieces=all.filter(p=>!p.garden||!stands.some(l=>Math.hypot((p.min[0]+p.max[0])/2-l.position.x,(p.min[2]+p.max[2])/2-l.position.z)<.02)),map=survey(layout),sum=new Map<Motif,number>(),count=new Map<Motif,number>();
    for(const p of map.plots.values())if(QUIET.has(p.garden.motif))count.set(p.garden.motif,(count.get(p.garden.motif)??0)+1);
    for(const [k,n] of perCell(pieces.filter(p=>p.min[1]+p.lift<(map.at(...middle(p))?.level??0)+4))){const p=map.plots.get(k);if(p)sum.set(p.garden.motif,(sum.get(p.garden.motif)??0)+n);}
    for(const [m,limit] of Object.entries(BUDGET) as [Motif,readonly [number,number]][]){const mean=(sum.get(m)??0)/(count.get(m)??1);assert.ok(mean<=limit[+mobile],`${stage} ${m} ${mobile?'phone':'desktop'} ${mean.toFixed(1)}`);}
    assert.ok(total<(mobile?65000:115000),stage+' '+total);
  }
});
