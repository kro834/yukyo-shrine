import assert from 'node:assert/strict';
import test from 'node:test';
import {DIR,HEADROOM,type Dir} from '../app/corridor-plans.ts';
import {cellUnderDeck,openSides} from '../app/house/bridges.ts';
import {raiseRails,roofedCells} from '../app/house/gardens.ts';
import {STAGES,layoutOf,raised,type Piece} from './house-bench.ts';
import type {StageId} from '../app/stage-profile.ts';

type World=ReturnType<typeof raised>;
/** Where a piece lies as somebody sees it who looks out over this edge: right, up from the floor, outwards. */
function seen(p:Piece,x:number,z:number,dir:Dir,floor:number){
  const [dx,dz]=DIR[dir],rx=-dz,rz=dx,cx=x*4,cz=z*4,t=[p.min,p.max].flatMap(a=>[p.min,p.max].map(b=>(a[0]-cx)*rx+(b[2]-cz)*rz)),u=[p.min,p.max].flatMap(a=>[p.min,p.max].map(b=>(a[0]-cx)*dx+(b[2]-cz)*dz));
  return {t0:Math.min(...t),t1:Math.max(...t),u0:Math.min(...u),u1:Math.max(...u),y0:p.min[1]+p.lift-floor,y1:p.max[1]+p.lift-floor,material:p.material,triangles:p.triangles};
}
const near=(a:number,b:number,e=.015)=>Math.abs(a-b)<=e;

/** Nothing hangs over the way, stands in it, or rises into a deck, and a structure has its garden to itself. */
function clearOfTheWay(world:World,stage:StageId,seed:number){
  const {pieces,layout}=world,{lift}=layout.relief;
  for(const p of pieces){
    // One piece can hold the soffit of a roof and the wall that steps down from it to the next one, so its lowest point is held against the lowest floor that it covers.
    const top=p.max[1]+p.lift;let floor=Infinity;for(const x of [p.min[0]+.02,(p.min[0]+p.max[0])/2,p.max[0]-.02])for(const z of [p.min[2]+.02,(p.min[2]+p.max[2])/2,p.max[2]-.02])if(layout.grid.has(Math.round(x/4)+','+Math.round(z/4)))floor=Math.min(floor,lift(x,z));
    for(let x=Math.round((p.min[0]+.01)/4);x<=Math.round((p.max[0]-.01)/4);x++)for(let z=Math.round((p.min[2]+.01)/4);z<=Math.round((p.max[2]-.01)/4);z++){
      const c=layout.grid.get(x+','+z);if(c){
        for(const [dx,dz] of DIR){
          if(!layout.grid.has((x+dx)+','+(z+dz)))continue;
          // The strip from the middle of the cell to this side.
          const a=[x*4-(dx?0:.68)+Math.min(0,dx*2),x*4+(dx?0:.68)+Math.max(0,dx*2)],b=[z*4-(dz?0:.68)+Math.min(0,dz*2),z*4+(dz?0:.68)+Math.max(0,dz*2)];
          if(p.max[0]<=a[0]+.01||p.min[0]>=a[1]-.01||p.max[2]<=b[0]+.01||p.min[2]>=b[1]-.01)continue;
          const here=lift(x*4,z*4),under=Math.min(floor,here);
          assert.ok(top<=here+1.05||p.min[1]+p.lift>=under+HEADROOM-.001,`${stage} ${seed} ${x},${z} ${p.material} hangs at ${(p.min[1]+p.lift-under).toFixed(2)}`);
        }
      }
      // A roof beside a deck may touch its edge but not reach under it.
      if(cellUnderDeck(x,z)&&p.min[0]>x*4-2.02&&p.max[0]<x*4+2.02&&p.min[2]>z*4-2.02&&p.max[2]<z*4+2.02)assert.ok(top<=4.57,`${stage} ${p.material} ${top} under a deck`);
      if((layout.structures?.at(x,z)??-1)>=0&&layout.structures.placed[layout.structures.at(x,z)].kind!=='court'){
        // Bounds of a roof that turns a corner touch the corner of the cell diagonally behind it; only what runs along a side stands in it.
        const over=[0,2].map(i=>Math.min(p.max[i],(i?z:x)*4+2)-Math.max(p.min[i],(i?z:x)*4-2)),into=Math.min(...over);assert.ok(into<(Math.max(...over)>1?.1:.37),`${stage} ${seed} ${x},${z} ${p.material} stands ${into.toFixed(2)} m in a structure`);
      }
    }
  }
}
/** No piece spans more than the culling can work with. */
function smallPieces(world:World,stage:StageId,seed:number){
  const {pieces,layout}=world,climbs=new Set(layout.relief.climbs.map(c=>c.x+','+c.z));
  for(const p of pieces){const w=Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2]),k=Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8);assert.ok(w<=(climbs.has(k)?5.85:7.9),`${stage} ${p.material} ${w}`);}
}
/** A stilt ends at its bridge, and nothing else in a garden is as tall as a person. */
function nobodyThere(world:World,stage:StageId,seed:number){
  const {pieces,layout}=world,garden=new Map(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[x+','+z,layout.relief.gardens[g.id].ground] as const)));
  for(const p of pieces){
    const ground=garden.get(Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8)),foot=p.min[1]+p.lift,top=p.max[1]+p.lift;
    if(ground!==undefined&&foot<ground+.3&&Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2])<.6)assert.ok(top<ground+1.2||top>ground+2.4,`${stage} ${p.material}`);
  }
}
// One world at a time: twenty of them side by side would fill the memory of a small machine.
for(const stage of STAGES)test(`${stage}: every seed raises, and the laws and budgets hold`,()=>{
  for(const [seed,mobile] of [[1,false],[2,false],[2,true]] as const){
    const world=raised(stage,seed,raiseRails,{mobile}),{plan}=world.layout;
    if(stage==='parallel'||stage==='mountain'){assert.equal(world.pieces.length,0);continue;}
    assert.equal(world.obstacles.length,0,'rails are in the layout already');
    for(const p of world.pieces)for(const v of [...p.min,...p.max,p.lift])assert.ok(Number.isFinite(v),p.material);
    clearOfTheWay(world,stage,seed);smallPieces(world,stage,seed);nobodyThere(world,stage,seed);
    const bay=world.total/plan.edges.length,row=`${stage} ${seed} ${mobile?'phone':'desktop'}: ${world.total} triangles, ${plan.edges.length} sides, ${bay.toFixed(0)} a side, ${world.lamps.length} lamps, ${Object.keys(world.triangles).length} materials`;console.log(row);
    assert.ok(bay<=(mobile?115:200),row);assert.ok(world.slices>=openSides(world.layout).edges.size*.9,'one breath a cell');
  }
});
test('the same seed builds the same pieces',()=>{
  const [a,b]=[0,1].map(()=>raised('shrine',5,raiseRails));assert.deepEqual(a.pieces,b.pieces);assert.deepEqual(a.lamps,b.lamps);
});
test('the measures of the specification: rail 1.10, lintel, lip, ridge',()=>{
  const {pieces,layout}=raised('shrine',2,raiseRails),{covers}=openSides(layout);let galleries=0,halls=0;
  const by=new Map<string,Piece[]>();for(const p of pieces){const k=Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const [x,z]=k.split(',').map(Number),n=(x+i)+','+(z+j),l=by.get(n);if(l)l.push(p);else by.set(n,[p]);}}
  for(const e of layout.plan.edges){
    const c=layout.grid.get(e.x+','+e.z)!,cover=covers.get(e.x+','+e.z);if(e.bay!=='rail'||layout.relief.slope(e.x*4,e.z*4))continue;
    const own=by.get(e.x+','+e.z)!.map(p=>seen(p,e.x,e.z,e.dir,layout.relief.lift(e.x*4,e.z*4))).filter(s=>s.t0<.5&&s.t1>-.5);
    assert.ok(own.some(s=>near(s.y1,1.1)&&near(s.u0,1.92)&&near(s.u1,2.08)),'cap at '+e.x+','+e.z);
    // Boards from the floor to the cap, with no gap along the bay: a crouching body disappears.
    const boards=by.get(e.x+','+e.z)!.map(p=>seen(p,e.x,e.z,e.dir,layout.relief.lift(e.x*4,e.z*4))).filter(s=>near(s.u0,1.97,.002)&&near(s.u1,1.97,.002)&&near(s.y0,0)&&s.y1>=1.01).sort((a,b)=>a.t0-b.t0);
    let to=-1.95;for(const b of boards)if(b.t0<=to+.002)to=Math.max(to,b.t1);assert.ok(to>=1.95,`rail open at ${e.x},${e.z}: ${to}`);
    if(!cover||cover.level!==layout.relief.lift(e.x*4,e.z*4)||cover.tight)continue;
    if(c.section==='gallery'&&c.h===3.45){
      galleries++;assert.ok(own.some(s=>s.material==='dark'&&near(s.y0,3.27)&&near(s.y1,3.45)),'lintel');
      assert.ok(own.some(s=>near(s.u1,2.9)&&near(s.y0,2.7)&&s.y1>=2.79),'lip at '+e.x+','+e.z);
    }
    if(c.section==='hall'&&c.h===5.6){halls++;assert.ok(own.some(s=>near(s.y0,4.2)&&near(s.y1,4.38)));assert.ok(own.some(s=>near(s.u1,2.35)&&near(s.y0,4.25)&&s.y1>=4.34),'high lip');assert.ok(!own.some(s=>s.u0<2.3&&s.u1>2.45&&s.y1>2.5&&s.y0<4.2&&s.t1-s.t0>1),`no hood under a hall ${e.x},${e.z},${e.dir}`);}
    if(c.section==='gallery')assert.ok(own.some(s=>near(s.y1,cover.h+1.55,.02)||near(s.y1,cover.h+1.68,.02)),'ridge');
  }
  assert.ok(galleries>100&&halls>20,galleries+' '+halls);
});
test('the eaves run on over the way out into the first court',()=>{
  const layout=layoutOf('shrine',2),{edges,covers}=openSides(layout),mouths=[...edges].filter(([,l])=>l.some(e=>e.bay==='mouth'));
  assert.ok(mouths.length>=2);for(const [k,l] of mouths){assert.ok(covers.has(k),k);for(const e of l)if(e.bay==='mouth')assert.ok(layout.grid.has((e.x+DIR[e.dir][0])+','+(e.z+DIR[e.dir][1])),'a mouth leads somewhere');}
});
test('the lookouts leave out what has a roof here',()=>{
  const layout=layoutOf('shrine',2),set=roofedCells(layout);for(const k of openSides(layout).covers.keys())assert.ok(set.has(k));for(const c of layout.cells)if(c.sky)assert.ok(set.has(c.x+','+c.z));
});
