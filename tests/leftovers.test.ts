import assert from 'node:assert/strict';
import test from 'node:test';
import type {Garden} from '../app/corridor-plans.ts';
import {FIGURES,TALLEST,companyOf,rowsOf} from '../app/house/court-figures.ts';
import {courtOf} from '../app/house/court-ground.ts';
import {frond} from '../app/house/court-sunken.ts';
import {raiseRails} from '../app/house/gardens.ts';
import {raiseCourts} from '../app/house/great-courts.ts';
import {buildWallFittings} from '../app/house/walls.ts';
import {openSides} from '../app/house/bridges.ts';
import type {Kit} from '../app/build-kit.ts';
import type {StageId} from '../app/stage-profile.ts';
import {raised,type Piece} from './house-bench.ts';
/** What was left on the way: each of these was once wrong in a picture. */
const jizo=(r:ReturnType<typeof raised>)=>r.layout.plan!.gardens.filter(g=>g.motif==='jizo');
const inside=(r:ReturnType<typeof raised>,g:Garden)=>{const own=new Set(g.cells.map(c=>c+''));return r.pieces.filter(p=>own.has(Math.round((p.min[0]+p.max[0])/8)+','+Math.round((p.min[2]+p.max[2])/8)));};
const area=(p:Piece)=>{const [a,b,c]=[0,1,2].map(i=>p.max[i]-p.min[i]).sort((x,y)=>y-x);return a*Math.max(b,c);};

test('the rails of 深淵 are iron, and rust is only at their foot and their joints',()=>{
  for(const mobile of [false,true]){
    const {pieces,layout}=raised('abyss',1,raiseRails,{mobile}),near=new Set([...openSides(layout).edges.values()].flat().map(e=>e.x+','+e.z)),rust=pieces.filter(p=>p.material==='rust');assert.ok(rust.length>500);
    for(const p of rust){const wide=Math.max(p.max[0]-p.min[0],p.max[2]-p.min[2]),high=p.max[1]-p.min[1];assert.ok(high<=.071||wide<.11&&p.max[1]<.6,`a sheet of rust: ${wide} x ${high}`);}
    const all=(m:string)=>pieces.filter(p=>p.material===m&&p.max[1]<1.12&&p.min[1]>=0).reduce((a,p)=>a+area(p),0);assert.ok(all('rust')<all('steel')*.12,`${all('rust')} of ${all('steel')}`);assert.ok(near.size>100);
  }
});
test('a broad court of stone children is full of them, in groups, and nothing hides the first ones',()=>{
  let broad=0;
  for(const [stage,seed] of [['shrine',1],['shrine',2],['shrine',4],['outer',2],['error',5],['abyss',4]] as const)for(const mobile of [false,true]){
    const r=raised(stage,seed,raiseCourts,{mobile});for(const g of jizo(r)){
      const court=courtOf(r.kit,g);if(court.cells.length<14)continue;broad++;const all=companyOf(court),at=`${stage} ${seed} #${g.id}`;
      assert.ok(all.length>=FIGURES&&(mobile||all.length>=Math.min(39,FIGURES+Math.floor((court.cells.length-14)/6)*3)),`${at}: ${all.length} in ${court.cells.length} cells`);
      assert.deepEqual(companyOf(courtOf(r.kit,g)),all,at);assert.deepEqual(rowsOf(court),all.slice(0,FIGURES));
      for(const [i,f] of all.entries()){assert.ok(f.tall<=TALLEST&&court.clear(f.x,f.z)>=.4,at);assert.ok(all.every((o,k)=>k===i||Math.hypot(o.x-f.x,o.z-f.z)>.29),at);}
      // From any place in the court somebody stands within a few steps.
      const lonely=court.spots.filter(s=>court.clear(s.x,s.z)>1&&all.every(f=>Math.hypot(f.x-s.x,f.z-s.z)>9));assert.ok(lonely.length<=court.spots.length*(mobile?.25:.08),`${at}: ${lonely.length} of ${court.spots.length} places are empty lawn`);
      const n=inside(r,g).reduce((a,p)=>a+p.triangles,0);assert.ok(n<=court.cells.length*(mobile?120:215),`${at} ${n} triangles`);
      for(const p of inside(r,g))if(p.garden)assert.ok(p.max[1]<=1.05,`${at} ${p.material} ${p.max[1]}`);
    }
  }
  assert.ok(broad>=2,'broad courts '+broad);
});
test('the jars of an old shop hold something and are shut with wood; nothing on the shelf is a sweet colour',()=>{
  let shelves=0;
  for(const [stage,seed] of [['outer',17],['shrine',1],['abyss',1],['error',1]] as [StageId,number][])for(const mobile of [false,true]){
    const r=raised(stage,seed,function*(kit:Kit){buildWallFittings(kit);yield;},{mobile}),glass=r.pieces.filter(p=>p.material==='glass');shelves+=glass.length;
    assert.ok(!r.pieces.some(p=>/candy|gold/.test(p.material)),stage);
    for(const g of glass){
      const over=(m:string)=>r.pieces.filter(p=>p.material===m&&p.min[0]>=g.min[0]-.02&&p.max[0]<=g.max[0]+.02&&p.min[2]>=g.min[2]-.02&&p.max[2]<=g.max[2]+.02),wood=over('wood'),full=wood.filter(p=>p.min[1]>=g.min[1]&&p.max[1]<g.max[1]-.02);
      assert.equal(full.length,1);assert.ok(wood.some(p=>Math.abs(p.min[1]-g.max[1])<.01),'an open jar');
    }
  }
  assert.ok(shelves>0);
});
test('the fronts of a fern fall outward: the tip lies lower than the highest point, and away from the root',()=>{
  const g=frond(.5,.6,.45,1.1),p=g.getAttribute('position'),n=g.getAttribute('normal'),i=g.index!;let top=0;for(let k=0;k<p.count;k++)top=Math.max(top,p.getY(k));
  assert.ok(p.getZ(p.count-1)>.35);assert.ok(top<.45);for(let k=0;k<n.count;k++)assert.ok(n.getY(k)>.3,'its upper side is the outer one');
  for(let k=0;k<i.count;k+=3){const [a,b,c]=[0,1,2].map(o=>i.getX(k+o)),u=[0,1,2].map(d=>p.getComponent(b,d)-p.getComponent(a,d)),v=[0,1,2].map(d=>p.getComponent(c,d)-p.getComponent(a,d));assert.ok(u[2]*v[0]-u[0]*v[2]>0,'wound downwards');}
});
