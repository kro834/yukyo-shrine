import {OPEN_ABOVE} from '../app/house/yards.ts';
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import type {StaticBatch} from '../app/static-batch.ts';
import {DIR,type Dir,type Motif} from '../app/corridor-plans.ts';
import {raiseGardenGround} from '../app/house/garden-ground.ts';
import {cellUnderDeck,crest} from '../app/house/bridges.ts';
import {CEILING,DECK,lidOf} from '../app/house/ground-above.ts';
import {castWells} from '../app/house/ground-light.ts';
import {FLAME,lanternPlace,stoneLantern} from '../app/house/ground-lantern.ts';
import {steppingPlace} from '../app/house/ground-water.ts';
import {QUIET,WATER,WET,joined,squaresOf,survey} from '../app/house/ground-plan.ts';
import {DYKE} from '../app/layout-envelope.ts';
import type {StageId} from '../app/stage-profile.ts';
import {layoutOf,perCell,raised,STAGES,type Piece} from './house-bench.ts';
const kept=new Map<string,ReturnType<typeof raised>>();
const world=(stage:StageId,seed:number,mobile=false)=>{const k=stage+seed+mobile;let w=kept.get(k);if(!w){
  // One world weighs tens of megabytes: only the first seed is asked for again.
  w=raised(stage,seed,raiseGardenGround,{mobile});if(seed===1){w.kit.batch.build();kept.set(k,w);}}return w;};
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
/** Above every head, from whichever side one comes: the floors that meet at a mouth may lie a storey apart. */
const overHead=(l:{land(x:number,z:number):number},cx:number,cz:number)=>Math.min(l.land(cx*4,cz*4),...DIR.map(([dx,dz])=>l.land((cx+dx)*4,(cz+dz)*4)))+2.7;
/** The stepping cells before the mouths of a structure are no building: the ceiling of the garden round them runs on over them. */
const stepping=(l:{structures:{placed:readonly {mouths:readonly {stub:readonly (readonly [number,number])[]}[]}[]}})=>new Set(l.structures.placed.flatMap(p=>p.mouths.flatMap(m=>m.stub.map(([x,z])=>x+','+z))));
test('nothing in a garden can be taken for a visitor, and nothing is long, deep under a deck or in the way',()=>{
  for(const stage of GARDENED)for(const [seed,mobile] of [[1,false],[1,true],[2,false]] as const){
    const {pieces,layout}=seed===1?world(stage,1,mobile):raised(stage,seed,raiseGardenGround),map=survey(layout),steps=stepping(layout);
    for(const p of pieces){
      const w=p.max[0]-p.min[0],d=p.max[2]-p.min[2],[cx,cz]=middle(p),name=`${stage} ${seed} ${p.material} ${cx},${cz} ${p.min.map(v=>v.toFixed(2))} ${p.max.map(v=>v.toFixed(2))}`;
      /* The organs of the concert hall stand up to under the lid. */assert.ok(w<=7.9&&d<=7.9&&p.max[1]-p.min[1]<=(stage==='orchestra'?9.6:7.9),'long '+name);
      // The mouths of the organ pipes are painted on something that stands from the floor to over every head.
      // Twigs and leaves belong to the trunk that carries them: it stands from the soil to over every head.
      const twig=()=>(p.material==='parallelGreen'||p.material==='hotelOak'&&p.max[1]-p.min[1]<1)&&w<3.2&&d<3.2&&pieces.some(q=>q.material==='hotelOak'&&q.min[1]<1&&q.max[1]>2.6&&q.min[0]<p.max[0]&&q.max[0]>p.min[0]&&q.min[2]<p.max[2]&&q.max[2]>p.min[2]);
      if(p.garden&&p.material!=='black')assert.ok(twig()||p.max[1]<=1.15||p.min[1]>2.6||p.min[1]<1&&p.max[1]>2.6,'height '+name);
      const plot=map.at(cx,cz);if(plot?.deck)assert.ok(p.max[1]+p.lift<=4.56,'deck '+name);
      // What stands on the rim belongs to the garden behind it, on whichever side its middle falls.
      const mx=(p.min[0]+p.max[0])/2,mz=(p.min[2]+p.max[2])/2,rim=w<1&&d<1&&DIR.some(([dx,dz])=>map.at(cx+dx,cz+dz)&&Math.abs(dx?mx-cx*4-dx*2:mz-cz*4-dz*2)<.3);
      const own=layout.structures?.at(cx,cz)??-1;assert.ok(own<0||rim||Math.max(w,d)<=4.1&&p.max[1]<1||p.min[1]+p.lift>overHead(layout,cx,cz)&&(steps.has(cx+','+cz)||layout.structures.placed[own].kind==='court'||OPEN_ABOVE.has(layout.structures.placed[own].kind)),'structure '+name);
      const cell=layout.grid.get(cx+','+cz);if(cell&&!plot&&!rim&&!(cell.section==='structure'&&p.min[1]+p.lift>overHead(layout,cx,cz)))assert.ok(p.max[1]+p.lift<=layout.land(cx*4,cz*4)+.12,'floor '+name);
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
    for(const g of want){const {x,z}=lanternPlace(g.lamp!,WET.has(g.motif)||g.motif==='shaft'||g.motif==='well'),l=low.find(o=>o.position.x===x&&o.position.z===z);assert.ok(l);assert.equal(l.power,3.5);assert.ok(z<g.lamp![1]*4-.5&&z>g.lamp![1]*4-1.5&&x===g.lamp![0]*4,'north');assert.equal(g.lamp![1],Math.min(...g.cells.map(c=>c[1])));}
  }
});
test('a garden without a sky has a ceiling over every cell, at the height that its walls reach',()=>{
  for(const stage of GARDENED){
    const {pieces,layout,kit}=world(stage,1),map=survey(layout),open=new Set<string>();for(const p of map.plots.values())if(!p.sky)for(const [i,j] of squaresOf(p,2))open.add(i+','+j);
    for(const p of pieces){if(p.garden||p.max[0]-p.min[0]<1.9||p.max[2]-p.min[2]<1.9)continue;const [cx,cz]=middle(p),plot=map.at(cx,cz)??map.at(Math.floor(p.min[0]/4+.5),Math.floor(p.min[2]/4+.5));if(!plot||p.max[1]+p.lift-plot.level<3)continue;
      const high=plot.deck?DECK:lidOf(kit,plot.over);assert.ok(p.max[1]+p.lift<=high+.001);for(let i=p.min[0]/2;i<p.max[0]/2;i++)for(let j=p.min[2]/2;j<p.max[2]/2;j++)open.delete(i+','+j);}
    assert.equal(open.size,0,stage);
  }
});
test('no rock hangs into a bridge or before the face of somebody at a rail, and where it had to go up the walls go with it',()=>{
  let raised_=0;
  for(const [stage,seeds] of [['abyss',[1,2,4,17]],['orchestra',[1,17]],['ultrareal',[1,17]]] as const)for(const seed of seeds){
    const {pieces,layout,kit}=world(stage,seed),map=survey(layout),steps=stepping(layout),lowest=new Map<string,number>(),walls=new Map<string,number>();
    for(const p of pieces){
      if(p.garden||p.max[1]+p.lift<(map.at(...middle(p))?.level??-9)+3)continue;const deep=Math.min(p.max[0]-p.min[0],p.max[2]-p.min[2]),flat=deep>.01;
      // A high weir is masonry, no ceiling.
      if(flat&&deep<1.9&&p.material!=='wood'&&p.material!=='steel')continue;
      if(!flat){const k=((p.min[0]+p.max[0])/2).toFixed(1)+','+((p.min[2]+p.max[2])/2).toFixed(1);walls.set(k,Math.max(walls.get(k)??-9,p.max[1]+p.lift));continue;}
      for(let x=Math.round((p.min[0]+.3)/4);x<=Math.round((p.max[0]-.3)/4);x++)for(let z=Math.round((p.min[2]+.3)/4);z<=Math.round((p.max[2]-.3)/4);z++){const k=x+','+z;lowest.set(k,Math.min(lowest.get(k)??99,p.min[1]+p.lift));}
    }
    for(const p of map.plots.values()){
      if(p.deck||p.sky)continue;const low=lowest.get(p.x+','+p.z)!,own=layout.relief.gardens[p.garden.id].ground+CEILING[stage];
      if(p.bridge)assert.ok(low>=crest(layout,p.x,p.z)+layout.grid.get(p.x+','+p.z)!.h+.5,`${stage} ${seed} bridge ${p.x},${p.z} ${low}`);
      else for(const d of [0,1,2,3] as const){
        const x=p.x+DIR[d][0],z=p.z+DIR[d][1],side=map.side(p,d),k=(p.x*4+DIR[d][0]*1.985).toFixed(1)+','+(p.z*4+DIR[d][1]*1.985).toFixed(1),q=map.at(x,z),top=lidOf(kit,p.garden),house=side==='structure'?layout.structures.placed[layout.structures.at(x,z)]:undefined;
        if(q&&(q.deck?DECK:lidOf(kit,q.over))<top-.05||house&&!steps.has(x+','+z)&&!OPEN_ABOVE.has(house.kind)&&(house.level??0)+house.top+.1<top)assert.ok((walls.get(k)??-9)>=top-.001,`${stage} ${seed} open step ${side} ${x},${z}`);
        if(side!=='house'&&side!=='mass'&&side!=='grove')continue;
        if(layout.plan.edges.some(e=>e.x===x&&e.z===z&&e.dir===(d^1)&&e.bay==='rail'))assert.ok(low>=crest(layout,x,z)+3.8,`${stage} ${seed} rail ${x},${z} ${low}`);
        const lid=lidOf(kit,p.garden);if(lid<own+.05||layout.grid.has(x+','+z)&&cellUnderDeck(x,z))continue;raised_++;
        assert.ok((walls.get(k)??-9)>=lid-.001,`${stage} ${seed} slit over ${side} ${x},${z}`);
      }
    }
  }
  assert.ok(raised_>20);
});
test('every garden of this unit has a floor that looks up under every metre of it, and a roof that looks down where it has no sky',()=>{
  for(const [stage,seed,mobile] of [['shrine',2,false],['shrine',2,true],['outer',1,false],['circus',1,false],['error',1,false],['orchestra',2,false],['ultrareal',2,true],['abyss',2,true]] as const){
    const {kit,layout}=raised(stage,seed,raiseGardenGround,{mobile}),map=survey(layout),floor=new Map<string,number[]>(),roof=new Map<string,number[]>();
    for(const {geometry} of kit.batch.build()){
      const p=geometry.getAttribute('position'),index=geometry.index!;
      for(let i=0;i<index.count;i+=3){
        const [a,b,c]=[0,1,2].map(k=>index.getX(i+k)),ax=p.getX(a),az=p.getZ(a),bx=p.getX(b)-ax,bz=p.getZ(b)-az,cx=p.getX(c)-ax,cz=p.getZ(c)-az,turn=bz*cx-bx*cz;if(Math.abs(turn)<.01)continue;
        const y=(p.getY(a)+p.getY(b)+p.getY(c))/3,to=turn>0?floor:roof;
        for(let x=Math.ceil(ax+Math.min(0,bx,cx)-.5);x+.5<=ax+Math.max(0,bx,cx);x++)for(let z=Math.ceil(az+Math.min(0,bz,cz)-.5);z+.5<=az+Math.max(0,bz,cz);z++){
          const px=x+.5-ax,pz=z+.5-az,u=(pz*cx-px*cz)/turn,v=(bz*px-bx*pz)/turn;if(u<-1e-6||v<-1e-6||u+v>1+1e-6)continue;const k=x+','+z,l=to.get(k);if(l)l.push(y);else to.set(k,[y]);
        }
      }
    }
    for(const p of map.plots.values())for(let i=-2;i<2;i++)for(let j=-2;j<2;j++){
      const k=(p.x*4+i)+','+(p.z*4+j);if(p.mine&&(p.wet||!p.bridge))assert.ok(floor.get(k)?.some(y=>y>p.level-.2&&y<p.level+.4),`${stage} ${mobile} ${p.garden.motif} ${k}`);
      if(!p.sky)assert.ok(roof.get(k)?.some(y=>Math.abs(y-(p.deck?DECK:lidOf(kit,p.over)))<1.5),`${stage} ${mobile} roof ${k}`);
    }
  }
});
test('the garden of the broken house is everywhere the same, and in one of them the lantern is gone',()=>{
  const {pieces,layout}=world('error',1),looks=new Set<string>(),near=pieces.filter(p=>p.garden);let lost=0,seen=0;
  // Halves of a centimetre would fall to either side from one garden to the next.
  const near_=(v:number)=>Math.round((v+.0023)*100);
  for(const g of layout.plan.gardens){
    if(g.motif!=='tsubo')continue;if(!g.lamp){lost++;continue;}seen++;const {x,z}=lanternPlace(g.lamp,false),ground=layout.relief.gardens[g.id].ground;
    looks.add(near.filter(p=>Math.abs(p.lift-ground)<.01&&Math.abs((p.min[0]+p.max[0])/2-x)<1.6&&(p.min[2]+p.max[2])/2-z>-.3&&(p.min[2]+p.max[2])/2-z<1.8).map(p=>[p.material,...p.min.map((v,i)=>near_(v-[x,0,z][i])),...p.max.map((v,i)=>near_(v-[x,0,z][i]))].join()).sort().join('|'));
  }
  assert.ok(seen>20);assert.equal(lost,1);assert.equal(looks.size,1);assert.ok([...looks][0].split('|').length>=6);
});
test('every light well has its pale lamp overhead, and dressing is marked as dressing',()=>{
  for(const stage of ['orchestra','ultrareal'] as const){
    const {lamps,layout}=world(stage,1),map=survey(layout);for(const g of layout.plan.gardens)if(g.motif==='light'&&map.of.get(g.id)?.some(p=>!p.bridge&&!p.deck))assert.ok(lamps.some(l=>l.position.y>4&&map.at(Math.round(l.position.x/4),Math.round(l.position.z/4))?.garden===g),stage+' '+g.id);
  }
  for(const stage of GARDENED)for(const p of world(stage,1).pieces)if(p.material==='foliage'||p.material==='rope'||p.material==='paper')assert.ok(p.garden,stage+' '+p.material);
});
test('a dyke stands wherever a moat looks at lowered land, and nowhere else',()=>{
  const {pieces,layout}=world('outer',1),dykes=pieces.filter(p=>p.material==='stone'&&Math.abs(p.min[1]+2.6)<1e-6),want=layout.backs.filter(w=>w.open);assert.ok(want.length>50);assert.equal(dykes.length,want.length);
  for(const w of want)assert.ok(dykes.some(p=>Math.abs((p.min[0]+p.max[0])/2-w.x)+Math.abs((p.min[2]+p.max[2])/2-w.z)<.01&&Math.abs(p.max[1]-DYKE)<1e-6&&p.lift===0));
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
test('the stones start at a rail, in the pond of the building that lies most open',()=>{
  for(const stage of ['shrine','abyss','orchestra','circus'] as const)for(const seed of [1,2]){
    const {pieces,layout}=world(stage,seed),map=survey(layout),{edges,gardens,buildings}=layout.plan,rail=(x:number,z:number,d:Dir)=>edges.some(e=>e.bay==='rail'&&e.x===x&&e.z===z&&e.dir===d);let rows=0;
    for(const b of buildings){
      const place=steppingPlace({layout},b.index),ponds=gardens.filter(g=>g.motif==='pond'&&g.building===b.index);if(!place)continue;rows++;const {garden,p,d}=place;
      assert.ok(rail(p.x-DIR[d][0],p.z-DIR[d][1],d),`${stage} ${seed} building ${b.index}`);
      const flags=pieces.filter(q=>q.garden&&Math.abs(q.min[1]-WATER+.12)<.002&&Math.abs(q.max[1]-WATER-.08)<.002&&ponds.some(g=>g.id===map.at(...middle(q))?.garden.id));assert.equal(flags.length,5);
      for(const q of flags)assert.equal(map.at(...middle(q)),p);
      // Nowhere in the building do two cells in a row, open to both hands, begin at a rail if they do not here.
      const wide=(q:{x:number;z:number},e:Dir)=>map.side(map.at(q.x,q.z)!,(2^e&2) as Dir)==='same'&&map.side(map.at(q.x,q.z)!,(3^e&2) as Dir)==='same';
      if(!wide(p,d))for(const g of ponds)for(const q of map.of.get(g.id)??[])for(const e of [0,1,2,3] as const){const n=map.at(q.x+DIR[e][0],q.z+DIR[e][1]);if(!q.bridge&&n&&!n.bridge&&n.garden===g&&rail(q.x-DIR[e][0],q.z-DIR[e][1],e)&&wide(q,e))assert.ok(g===garden||g.lamp||layout.plan.pool,`${stage} ${seed} pond ${g.id}`);}
    }
    assert.ok(rows>1,stage);
  }
});
/** Square metres in which two faces that look the same way up or down lie in one plane. */
function flicker(batch:StaticBatch){
  type P2=readonly [number,number];const tiles=new Map<string,P2[][]>();let sum=0;
  const area=(q:readonly P2[])=>q.reduce((n,p,i)=>{const r=q[(i+1)%q.length];return n+p[0]*r[1]-p[1]*r[0];},0)/2;
  const shared=(a:readonly P2[],b:readonly P2[])=>{let out=[...a];for(let i=0;i<3&&out.length;i++){const p=b[i],q=b[(i+1)%3],side=(r:P2)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);out=out.flatMap((r,j)=>{const s=out[(j+1)%out.length],x=side(r),y=side(s),t=x/(x-y);return [...(x>=0?[r]:[]),...(x*y<0?[[r[0]+(s[0]-r[0])*t,r[1]+(s[1]-r[1])*t] as P2]:[])];});}return out.length>2?area(out):0;};
  for(const {geometry} of batch.build()){
    const p=geometry.getAttribute('position'),index=geometry.index!;
    for(let i=0;i<index.count;i+=3){
      const [a,b,c]=[0,1,2].map(k=>index.getX(i+k)),y=p.getY(a);if(Math.abs(p.getY(b)-y)+Math.abs(p.getY(c)-y)>1e-4)continue;
      let t:P2[]=[a,b,c].map(v=>[p.getX(v),p.getZ(v)] as const);const s=Math.sign(area(t));if(!s)continue;if(s<0)t=t.reverse();
      const xs=t.map(v=>v[0]),zs=t.map(v=>v[1]);for(let x=Math.floor(Math.min(...xs)/2);x*2<Math.max(...xs);x++)for(let z=Math.floor(Math.min(...zs)/2);z*2<Math.max(...zs);z++){
        const k=[s,Math.round(y*500),x,z].join(),old=tiles.get(k);if(!old){tiles.set(k,[t]);continue;}for(const o of old)sum+=shared(t,o);old.push(t);
      }
    }
  }
  return sum;
}
test('no two level faces lie in one plane, neither where walls cross nor where ribs do',()=>{
  for(const stage of ['shrine','abyss','orchestra','ultrareal'] as const){const area=flicker(raised(stage,2,raiseGardenGround).kit.batch);assert.ok(area<.5,`${stage} ${area.toFixed(2)} square metres`);}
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
/** The waters of the concert hall hold organ, linen and gold; nothing else of the game costs there. */
const OPERA:Partial<Record<Motif,readonly [number,number]>>={moat:[68,40],pond:[42,24]};
const BUDGET:Partial<Record<Motif,readonly [number,number]>>={moat:[24,12],pond:[33,24],moss:[40,20],light:[120,70]};
test('triangles per cell stay within the budget',()=>{
  for(const stage of ['shrine','outer','circus','orchestra','error'] as const)for(const mobile of [false,true]){
    // A lantern is no ground: one garden in six has it, whatever its motif.
    const {pieces:all,layout,total,lamps}=world(stage,1,mobile),stands=lamps.filter(l=>Math.abs(l.position.y-.72)<1e-6),pieces=all.filter(p=>!p.garden||!stands.some(l=>Math.hypot((p.min[0]+p.max[0])/2-l.position.x,(p.min[2]+p.max[2])/2-l.position.z)<.02)),map=survey(layout),sum=new Map<Motif,number>(),count=new Map<Motif,number>();
    for(const p of map.plots.values())if(QUIET.has(p.garden.motif))count.set(p.garden.motif,(count.get(p.garden.motif)??0)+1);
    for(const [k,n] of perCell(pieces.filter(p=>p.min[1]+p.lift<(map.at(...middle(p))?.level??0)+4))){const p=map.plots.get(k);if(p)sum.set(p.garden.motif,(sum.get(p.garden.motif)??0)+n);}
    for(const [m,limit] of Object.entries(BUDGET) as [Motif,readonly [number,number]][]){const mean=(sum.get(m)??0)/(count.get(m)??1),most=(stage==='orchestra'?OPERA[m]:undefined)??limit;assert.ok(mean<=most[+mobile],`${stage} ${m} ${mobile?'phone':'desktop'} ${mean.toFixed(1)}`);}
    assert.ok(total<(stage==='orchestra'?mobile?125000:215000:mobile?65000:115000),stage+' '+total);
  }
});
