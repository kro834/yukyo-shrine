import assert from 'node:assert/strict';
import test from 'node:test';
import type {Kit} from '../app/build-kit.ts';
import {DIR} from '../app/corridor-plans.ts';
import {cellUnderDeck,roofedCells} from '../app/house/bridges.ts';
import {raiseEaves} from '../app/house/eaves.ts';
import {raiseEnds} from '../app/house/ends.ts';
import {raiseGardenGround} from '../app/house/garden-ground.ts';
import {raiseRails} from '../app/house/gardens.ts';
import {raiseLofts} from '../app/house/lofts.ts';
import {CLOSED,raiseRoofs,roofField} from '../app/house/roofs.ts';
import {eyesOf} from '../app/house/roofs-eyes.ts';
import {raiseYardThings} from '../app/house/yard-things.ts';
import {withYards,yardsOf} from '../app/house/yards.ts';
import type {StageId} from '../app/stage-profile.ts';
import {buildStructures} from '../app/structures/index.ts';
import {ROOF_LEVEL,inSet,lookoutSets} from '../app/structures/look.ts';
import {STAGES,layoutOf,raised} from './house-bench.ts';

/** Triangles of what these builders raise, as they lie in the world, sorted into the squares of the plan. */
function shape(stage:StageId,seed:number,builders:readonly ((kit:Kit)=>Iterable<unknown>)[]){
  let parts:ReturnType<Kit['batch']['build']>=[];
  const all=raised(stage,seed,function*(kit){kit.layout=withYards(kit.layout) as Kit['layout'];for(const b of builders){yield* b(kit) as Iterable<unknown>;kit.level(0);kit.air=null;kit.ground=true;kit.floor=0;}parts=kit.batch.build();});
  const tris:number[]=[],leaf:boolean[]=[];
  for(const {material,geometry} of parts){const p=geometry.getAttribute('position').array,i=geometry.index!.array,cards=material==='foliage'||material==='grass';for(let k=0;k<i.length;k+=3){for(let c=0;c<3;c++)tris.push(p[i[k+c]*3],p[i[k+c]*3+1],p[i[k+c]*3+2]);leaf.push(cards);}}
  return {tris,leaf,all};
}
type Hit={t:number;front:boolean;mine:boolean;leaf:boolean;n:number};
/** Finds what a ray meets first. */
function tracer(parts:readonly {tris:readonly number[];leaf:readonly boolean[];mine:boolean}[]){
  const bins=new Map<number,number[]>(),T:number[]=[],leaf:boolean[]=[],mine:boolean[]=[],code=(x:number,z:number)=>(x+200)*1000+z+200;
  for(const p of parts)for(let n=0;n<p.leaf.length;n++){const at=T.length/9;for(let k=0;k<9;k++)T.push(p.tris[n*9+k]);leaf.push(p.leaf[n]);mine.push(p.mine);
    const o=at*9,x0=Math.min(T[o],T[o+3],T[o+6]),x1=Math.max(T[o],T[o+3],T[o+6]),z0=Math.min(T[o+2],T[o+5],T[o+8]),z1=Math.max(T[o+2],T[o+5],T[o+8]);
    for(let x=Math.floor((x0-.01)/4);x<=Math.floor((x1+.01)/4);x++)for(let z=Math.floor((z0-.01)/4);z<=Math.floor((z1+.01)/4);z++){const k=code(x,z),l=bins.get(k);if(l)l.push(at);else bins.set(k,[at]);}}
  return Object.assign((ox:number,oy:number,oz:number,dx:number,dy:number,dz:number,far:number):Hit|null=>{
    let best:Hit|null=null;const seen=new Set<number>(),done=new Set<number>();
    for(let s=0;s<=far;s+=.8){
      if(best&&best.t<s-6)break;const k=code(Math.floor((ox+dx*s)/4),Math.floor((oz+dz*s)/4));if(done.has(k))continue;done.add(k);
      for(const n of bins.get(k)??[]){if(seen.has(n))continue;seen.add(n);const o=n*9,ax=T[o],ay=T[o+1],az=T[o+2],ux=T[o+3]-ax,uy=T[o+4]-ay,uz=T[o+5]-az,vx=T[o+6]-ax,vy=T[o+7]-ay,vz=T[o+8]-az;
        const px=dy*vz-dz*vy,py=dz*vx-dx*vz,pz=dx*vy-dy*vx,det=ux*px+uy*py+uz*pz;if(Math.abs(det)<1e-9)continue;
        const sx=ox-ax,sy=oy-ay,sz=oz-az,u=(sx*px+sy*py+sz*pz)/det;if(u<-1e-5||u>1.00001)continue;const qx=sy*uz-sz*uy,qy=sz*ux-sx*uz,qz=sx*uy-sy*ux,v=(dx*qx+dy*qy+dz*qz)/det;if(v<-1e-5||u+v>1.00001)continue;
        const t=(vx*qx+vy*qy+vz*qz)/det;if(t<.02||t>far||best&&t>=best.t-1e-4&&!(Math.abs(t-best.t)<=.02&&det>0&&!best.front))continue;best={t,front:det>0,mine:mine[n],leaf:leaf[n],n};}
    }
    return best;
  },{of:(n:number)=>T.slice(n*9,n*9+9)});
}
/** Everything one sees from above, with the storey of the house below it left out: a ray that gets in there has found a hole. */
const others=(k:Kit)=>[raiseEnds,raiseRails,raiseEaves].map(f=>f(k));
export function scene(stage:StageId,seed:number){
  const theirs=shape(stage,seed,[function*(k){for(const g of others(k)){yield* g as Iterable<unknown>;k.level(0);k.air=null;k.ground=true;k.floor=0;}},k=>buildStructures(k,k.layout.structures)]);
  const ours=shape(stage,seed,[raiseGardenGround,raiseYardThings,raiseLofts,function*(k){const far=lookoutSets(k.layout.structures,k.layout,4.6);yield* raiseRoofs(k,eyesOf(k.layout),new Set(),(x,z)=>far.some(l=>inSet(l.cells,x,z)));}]);
  return {trace:tracer([{...theirs,mine:false},{...ours,mine:true}]),theirs,ours};
}
export function look(stage:StageId,seed:number,turns=48){
  const layout=layoutOf(stage,seed),{trace}=scene(stage,seed),field=roofField({layout,stage} as never,roofedCells(layout)),bad:string[]=[];let rays=0,holes=0,backs=0,open=0;
  for(const p of layout.structures.placed){
    const eyes=eyesOf({structures:{placed:[p]}} as never);
    for(const e of eyes)for(let a=0;a<turns;a++)for(const pitch of [-.5,-.32,-.2,-.12,-.06,-.02,.03]){
      const w=(a+.37)/turns*Math.PI*2,c=Math.cos(pitch),dx=Math.sin(w)*c,dy=Math.sin(pitch),dz=Math.cos(w)*c;rays++;const hit=trace(e.x,e.y,e.z,dx,dy,dz,CLOSED);
      const own=hit&&p.cells.some(q=>Math.abs(q.x*4-e.x-dx*hit.t)<3.8&&Math.abs(q.z*4-e.z-dz*hit.t)<3.8);
      // The inside of the tower itself is somebody else's matter.
      if(hit&&!hit.front&&!hit.leaf&&!own&&!cellUnderDeck(Math.round((e.x+dx*hit.t)/4),Math.round((e.z+dz*hit.t)/4))){backs++;if(bad.length<400)bad.push(`back ${p.kind} ${e.x.toFixed(1)},${e.y.toFixed(1)},${e.z.toFixed(1)} yaw ${(w*57.3).toFixed(0)} pitch ${(pitch*57.3).toFixed(0)} at ${(e.x+dx*hit.t).toFixed(2)},${(e.y+dy*hit.t).toFixed(2)},${(e.z+dz*hit.t).toFixed(2)} ${hit.mine?'mine':'theirs'} ${trace.of(hit.n).map(v=>+v.toFixed(2)).join(' ')}`);}
      // Where does it pass the ceiling of a cell of the house?
      const end=hit?.t??CLOSED;if(!hit)open++;
      for(let s=.25;s<end-.3;s+=.25){const x=e.x+dx*s,y=e.y+dy*s,z=e.z+dz*s,i=(Math.round(x/4)+64)*128+Math.round(z/4)+64;if(Math.abs(x-Math.round(x/4)*4)>1.4||Math.abs(z-Math.round(z/4)*4)>1.4)continue;
        const lid=field.base[i]===field.base[i]?field.base[i]:field.other[i];if(lid!==lid||y>lid-.3||y+.25*Math.abs(dy)*4<lid-.3||!layout.grid.has(Math.round(x/4)+','+Math.round(z/4)))continue;
        // Through the open side of a gallery one may look in: only what comes down through the ceiling is a hole.
        const cx=Math.round(x/4)*4,cz=Math.round(z/4)*4,back=Math.min(dx?(x-cx+(dx>0?2:-2))/dx:Infinity,dz?(z-cz+(dz>0?2:-2))/dz:Infinity);if(y-back*dy<lid+.02)continue;
        holes++;if(bad.length<400)bad.push(`hole ${p.kind} ${e.x.toFixed(1)},${e.y.toFixed(1)},${e.z.toFixed(1)} yaw ${(w*57.3).toFixed(0)} pitch ${(pitch*57.3).toFixed(0)} into ${x.toFixed(1)},${y.toFixed(1)},${z.toFixed(1)} lid ${lid.toFixed(2)}`);break;}
    }
  }
  return {rays,holes,backs,open,bad};
}

test('no outer side of a structure looks into nothing, in nine stages and twelve houses',()=>{
  for(const stage of STAGES)for(let seed=1;seed<=12;seed++){
    const layout=withYards(layoutOf(stage,seed)),air=new Set<string>(),low=new Set(layout.plan.lowered.map(c=>c.x+','+c.z));for(const g of layout.plan.gardens)for(const [x,z] of g.cells)air.add(x+','+z);
    // Open country ends at a wall or at cedars of its own: that is not nothing.
    for(const b of layout.plan.backs)if(b.garden<0)low.add((b.x+DIR[b.dir][0])+','+(b.z+DIR[b.dir][1]));
    // パラレル and 霧嶺 have ground of their own everywhere.
    if(stage==='parallel'||stage==='mountain')continue;
    for(const p of layout.structures.placed)for(const c of [...p.cells,...p.mouths.flatMap(m=>m.stub.map(([x,z])=>({x,z})))])for(const [dx,dz] of DIR){
      const x=c.x+dx,z=c.z+dz,k=x+','+z;assert.ok(layout.grid.has(k)||air.has(k)||low.has(k)||layout.structures.at(x,z)>=0,`${stage} ${seed}: ${p.kind} at ${p.centre.x},${p.centre.z} looks into nothing at ${k}`);
    }
  }
});
test('a yard belongs to nobody who counts: plan, map and grid never hear of it',()=>{
  for(const stage of STAGES)for(const seed of [1,5,9]){
    const plain=layoutOf(stage,seed),before=plain.plan.gardens.length,yards=yardsOf(plain),more=withYards(plain);assert.equal(plain.plan.gardens.length,before);assert.equal(more.grid,plain.grid);assert.equal(more.walked,plain.walked);
    const taken=new Set(plain.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>x+','+z)));
    for(const y of yards)for(const [x,z] of y.cells){const k=x+','+z;assert.ok(!plain.grid.has(k)&&!taken.has(k)&&plain.structures.at(x,z)<0,`${stage} ${seed} ${k}`);}
  }
});
/** One world of every kind of house: what stands round a tower differs by stage, how it is closed does not differ by seed. */
const VIEWS:readonly (readonly [StageId,number])[]=[['shrine',1],['error',17],['outer',5],['circus',3],['abyss',1],['orchestra',17],['ultrareal',3]];
for(const [stage,seed] of VIEWS)test(`from the towers of ${stage} ${seed} nobody looks into a room from above, or at the back of a wall of ours`,()=>{
  const {rays,holes,bad}=look(stage,seed),ours=bad.filter(b=>b.startsWith('back')&&b.includes(' mine '));assert.ok(rays>1500,'eyes: '+rays);
  assert.equal(holes,0,bad.find(b=>b.startsWith('hole')));
  // Two walls that meet at a corner stand two centimetres before their edges: a ray in five hundred finds the joint.
  assert.ok(ours.length<=rays*.002,`${ours.length} of ${rays}: ${ours[0]}`);
});
test('the roofs are there for the towers alone: whoever walks below never gets one of them drawn, and they keep their budget',()=>{
  for(const [stage,seed] of [['shrine',1],['error',17],['circus',5],['outer',2],['parallel',1]] as const)for(const mobile of [false,true]){
    let levels=new Set<number>();const {total}=raised(stage,seed,function*(kit){kit.layout=withYards(kit.layout) as Kit['layout'];const far=lookoutSets(kit.layout.structures,kit.layout,4.6);yield* raiseRoofs(kit,eyesOf(kit.layout),new Set(),(x,z)=>far.some(l=>inSet(l.cells,x,z)));levels=new Set(kit.batch.regions.map(r=>r.level));},{mobile});
    assert.deepEqual([...levels],[ROOF_LEVEL],stage);assert.ok(total>2000&&total<(mobile?45000:110000),`${stage} ${seed} ${mobile?'phone':'desktop'} ${total}`);
  }
});
test('a tower far away costs a house nothing: without an eye there is no roof',()=>{
  const {total}=raised('shrine',1,k=>raiseRoofs(k,[],new Set(),()=>true));assert.equal(total,0);
});
test('the first court of 深淵 lies under rock, and nothing that hangs there reaches a head',()=>{
  for(const seed of [1,2,5]){const {trace}=scene('abyss',seed);for(let x=-9;x<=9;x+=1.5)for(let z=-9;z<=9;z+=1.5){const hit=trace(x,1.7,z,0,1,0,30);assert.ok(hit,`${seed}: open sky over ${x},${z}`);assert.ok(hit.t>1.9,`${seed}: ${x},${z} hangs at ${(1.7+hit.t).toFixed(2)}`);}}
});
