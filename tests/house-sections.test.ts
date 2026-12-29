import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {DIR} from '../app/corridor-plans.ts';
import {bayOf,buildCell,boatCeiling,BOAT,coffered,covered,planned,seam,steep,veranda,wayOf} from '../app/house/cells.ts';
import {raiseSections} from '../app/house/sections.ts';
import type {Kit} from '../app/build-kit.ts';
import type {StageId} from '../app/stage-profile.ts';
import {underUpperDeck} from '../app/ground-clearance.ts';
import {mountainHeight} from '../app/mountain-terrain.ts';
import {layoutOf,perCell,raised,STAGES,type Piece} from './house-bench.ts';
/** The bench writes down boxes, boards and geometries: plain slabs of the hotel have to pass by it as boxes. */
const asBoxes=({batch}:Kit)=>{batch.slab=(m,x,y,z,w,h,d)=>batch.box(m,x,y,z,w,h,d,null);};
function* cells(kit:Kit){asBoxes(kit);for(const c of kit.layout.cells)if(planned(c)){kit.stand(c.x,c.z);buildCell(kit,c);yield;}kit.level(0);}
function* both(kit:Kit){yield* cells(kit);yield* raiseSections(kit);}
const kept=new Map<string,ReturnType<typeof raised>>();
const world=(stage:StageId,seed:number,mobile=false,raise:(k:Kit)=>Iterable<unknown>=both)=>{const k=[stage,seed,mobile,raise.name].join();let w=kept.get(k);if(!w){if(kept.size>3)kept.clear();kept.set(k,w=raised(stage,seed,raise,{mobile}));}return w;};
const name=(p:Piece)=>`${p.material} ${p.min.map(v=>v.toFixed(2))} … ${p.max.map(v=>v.toFixed(2))} over ${p.lift.toFixed(2)}`;
/** Pieces by every cell that they touch. */
function byCell(pieces:readonly Piece[]){const map=new Map<string,Piece[]>();for(const p of pieces)for(let x=Math.round((p.min[0]+.01)/4);x<=Math.round((p.max[0]-.01)/4);x++)for(let z=Math.round((p.min[2]+.01)/4);z<=Math.round((p.max[2]-.01)/4);z++){const k=x+','+z;(map.get(k)??map.set(k,[]).get(k)!).push(p);}return map;}
const SEEDS=[1,2] as const;

/** Points on every face, at most half a metre apart, by cell: what several faces were written down as one piece is looked at face by face. */
function hanging(stage:StageId,seed:number,mobile:boolean){
  const found:string[]=[],V=[0,1,2].map(()=>[0,0,0]);
  raised(stage,seed,function*(kit:Kit){
    const {layout}=kit,ways=new Map<string,ReturnType<typeof wayOf>>(),geometry=kit.batch.geometry,box=kit.batch.box;
    const look=(material:string,x:number,y:number,z:number)=>{
      const cx=Math.round(x/4),cz=Math.round(z/4),k=cx+','+cz,c=layout.grid.get(k);if(!c||!planned(c)||y>=2.795||y<=(steep(kit,c)?.2:.08))return;const w=ways.get(k)??ways.set(k,wayOf(kit,c)).get(k)!,u=x-cx*4,v=z-cz*4;
      if(Math.abs(u)<.67&&(Math.abs(v)<.67||w.open[v>0?2:3])||Math.abs(v)<.67&&w.open[u>0?0:1])found.push(`${stage} ${seed} ${mobile?'phone':'desktop'} ${c.kind} ${c.section} ${k}: ${material} at ${[u,y,v].map(n=>n.toFixed(2))}`);
    };
    kit.batch.box=(m,x,y,z,w,h,d,...rest)=>{if(y-h/2<2.795){const I=Math.max(1,Math.ceil(w/.5)),J=Math.max(1,Math.ceil(d/.5));for(let i=0;i<=I;i++)for(let j=0;j<=J;j++)for(const s of [-.5,0,.5])look(m,x+w*(i/I-.5),y+h*s,z+d*(j/J-.5));}box.call(kit.batch,m,x,y,z,w,h,d,...rest);};
    kit.batch.geometry=(m,g)=>{
      const p=g.getAttribute('position'),n=g.index?.count??p.count;
      for(let i=0;i<n;i+=3){for(let k=0;k<3;k++){const at=g.index?g.index.getX(i+k):i+k;V[k][0]=p.getX(at);V[k][1]=p.getY(at);V[k][2]=p.getZ(at);}if(Math.min(V[0][1],V[1][1],V[2][1])>=2.795)continue;const N=Math.max(1,Math.min(8,Math.ceil(Math.max(...[0,1,2].map(k=>Math.max(V[0][k],V[1][k],V[2][k])-Math.min(V[0][k],V[1][k],V[2][k])))/.4)));for(let a=0;a<=N;a++)for(let b=0;a+b<=N;b++){const e=a/N,f=b/N,h=1-e-f;look(m,V[0][0]*h+V[1][0]*e+V[2][0]*f,V[0][1]*h+V[1][1]*e+V[2][1]*f,V[0][2]*h+V[1][2]*e+V[2][2]*f);}}
      geometry.call(kit.batch,m,g);
    };
    // The mountain, the hotel and the parallel world hang their own ceilings and lamps: there only what this file adds is looked at.
    if(stage!=='mountain'&&stage!=='parallel'&&stage!=='ultrareal')yield* cells(kit);yield* raiseSections(kit);
  },{mobile});
  return found;
}
test('nothing hangs into the way of the tallest mask and nothing stands in it, in any stage, on a desktop and on a phone',()=>{
  for(const stage of STAGES)for(const [seed,mobile] of [[1,false],[2,true]] as const)assert.deepEqual(hanging(stage,seed,mobile).slice(0,12),[]);
});
test('two ceilings of different height are closed by a wall that belongs to the higher one',()=>{
  for(const stage of ['shrine','abyss','orchestra','ultrareal','parallel','error'] as const){
    const {pieces,layout,kit}=world(stage,2),at=byCell(pieces);let steps=0;
    for(const c of layout.cells){
      if(!planned(c)||!covered(kit,c)||c.kind==='cave'&&!veranda(kit,c)&&stage!=='orchestra'&&stage!=='ultrareal'&&stage!=='parallel')continue;const w=wayOf(kit,c);
      DIR.forEach(([dx,dz],d)=>{
        const n=layout.grid.get((c.x+dx)+','+(c.z+dz));if(!n||!w.open[d]||!planned(n)||!covered(kit,n)||n.kind==='cave')return;
        const from=seam(kit,n)+(boatCeiling(kit,n)?BOAT.plate:0),to=seam(kit,c);if(to-from<.05)return;steps++;
        for(const t of [-1.7,0,1.7])for(const y of [from+.02,(from+to)/2,to-.02]){const x=c.x*4+dx*1.9+dz*t,z=c.z*4+dz*1.9+dx*t;assert.ok(at.get(c.x+','+c.z)?.some(p=>p.min[0]<=x&&p.max[0]>=x&&p.min[2]<=z&&p.max[2]>=z&&p.min[1]<=y&&p.max[1]>=y),`${stage} ${c.section}→${n.section} ${c.x},${c.z} at ${y.toFixed(2)}`);}
      });
    }
    if(stage!=='parallel'&&stage!=='ultrareal')assert.ok(steps>20,stage+' '+steps);
  }
});
test('every cell but a bridge has one floor, and steep climbs have six treads that stay within eight centimetres of the slope',()=>{
  for(const stage of STAGES){
    const {layout,kit}=world(stage,2),{pieces}=world(stage,2,false,cells),at=byCell(pieces);let climbs=0;
    for(const c of layout.cells){
      if(!planned(c))continue;const x=c.x*4,z=c.z*4,/** The mountain bends its floors to its slope. */hill=stage==='mountain'?mountainHeight(z):0,mine=(at.get(c.x+','+c.z)??[]).filter(p=>Math.abs(p.min[0]+p.max[0]-2*x)<4&&Math.abs(p.min[2]+p.max[2]-2*z)<4&&p.max[1]-hill<=(stage==='mountain'?1.6:.06)&&p.max[1]-hill>-.3&&Math.min(p.max[0]-p.min[0],p.max[2]-p.min[2])>.2);
      const over=mine.filter(p=>p.min[0]<=x+.1&&p.max[0]>=x+.1&&p.min[2]<=z+.1&&p.max[2]>=z+.1);
      if(c.section==='bridge'){assert.equal(over.length,0,`${stage} bridge ${c.x},${c.z}`);continue;}
      assert.ok(over.length,`${stage} no floor ${c.section} ${c.x},${c.z}`);
      if(!steep(kit,c))continue;climbs++;const plane=layout.relief.plane(c.x,c.z),slope=[plane(x+2,z)-plane(x-2,z),plane(x,z+2)-plane(x,z-2)],a=Math.abs(slope[0])>.5?0:2,treads=new Set(mine.map(p=>p.lift.toFixed(3)));
      assert.equal(treads.size,6,`${stage} treads ${c.x},${c.z}`);
      for(const p of mine)for(const v of [p.min[a],p.max[a]]){const s=Math.max(-2,Math.min(2,v-(a?z:x))),there=a?plane(x,z+s):plane(x+s,z);assert.ok(Math.abs(p.lift+p.max[1]-there)<.1,name(p));}
    }
    if(stage==='shrine')assert.ok(climbs>10);if(stage==='mountain')assert.equal(climbs,0);
  }
});
test('a hall has a column on every corner that four of its cells share, and each of them stops whoever walks into it',()=>{
  for(const stage of STAGES)for(const seed of SEEDS){
    const {layout,obstacles,kit}=world(stage,seed),is=(x:number,z:number)=>layout.grid.get(x+','+z)?.section==='hall';let columns=0;
    for(const c of layout.cells)if(is(c.x,c.z)&&is(c.x+1,c.z)&&is(c.x,c.z+1)&&is(c.x+1,c.z+1)){
      const x=c.x*4+2,z=c.z*4+2,there=obstacles.filter(o=>Math.abs((o.minX+o.maxX)/2-x)<.01&&Math.abs((o.minZ+o.maxZ)/2-z)<.01);if(stage==='circus'&&!there.length)continue;
      assert.equal(there.length,1);assert.ok(Math.abs(there[0].maxX-there[0].minX-.5)<1e-6);columns++;
    }
    assert.ok(columns>=(stage==='circus'?1:4),`${stage} ${seed} ${columns}`);assert.ok(kit);
    // Whatever else stands in a way leaves 2.9 m between the strips.
    for(const o of obstacles){const c=layout.grid.get(Math.round((o.minX+o.maxX)/8)+','+Math.round((o.minZ+o.maxZ)/8));if(c?.section==='torii')assert.ok([o.minX-c.x*4,-(o.maxX-c.x*4),o.minZ-c.z*4,-(o.maxZ-c.z*4)].some(v=>v>=1.179),`${stage} strip`);}
  }
});
test('every lamp of the plan hangs where the table says',()=>{
  for(const stage of ['shrine','abyss','orchestra','circus','error'] as const){
    const {layout,lamps,kit}=world(stage,2);
    for(const c of layout.cells){
      if(!planned(c)||!c.lamp||c.section==='bridge'||c.section==='lane')continue;const w=wayOf(kit,c);if(w.lined)continue;
      const near=lamps.filter(l=>Math.abs(l.position.x-c.x*4)<=2&&Math.abs(l.position.z-c.z*4)<=2);if(stage==='circus'&&Math.max(Math.abs(c.x*4),Math.abs(c.z*4))<=36)continue;
      assert.ok(near.length,`${stage} ${c.kind} ${c.section} ${c.x},${c.z} has no lamp`);const l=near[0],off=Math.hypot(l.position.x-c.x*4,l.position.z-c.z*4),y=l.position.y,works=['factory','bath','cistern'].includes(c.kind)&&stage!=='orchestra'&&stage!=='circus';
      if(c.section==='hall')assert.ok(off<.05,'hall');else if(c.section==='torii')assert.ok(off>1.3&&y<1.1||stage==='circus','torii '+off);
      else if(c.section==='crossing'&&coffered(kit,c))assert.ok(off<.05&&y<=(works?c.h-.4:3.41)&&y>=2.8,`crossing ${stage} ${off} ${y}`);
      else if((c.section==='corridor'||c.section==='gallery'||c.section==='climb')&&c.h<3.8&&c.kind!=='cave'&&!works){assert.ok(off>.9&&off<1.7,`${stage} ${c.section} ${off}`);if(w.out>=0){const [dx,dz]=DIR[w.out as 0|1|2|3];assert.ok((l.position.x-c.x*4)*dx+(l.position.z-c.z*4)*dz<0,'a gallery is lit from its inner side');}}
    }
  }
});
test('the numbers of the pieces and their price',()=>{
  // A straight gate cell, the last piece of its file: posts 1.64 beside the middle, tie at 2.80, lintel up to 3.55 and its tips 3.65.
  const {layout,kit}=world('shrine',2),{pieces}=world('shrine',2,false,raiseSections),at=byCell(pieces),c=layout.cells.find(o=>o.section==='torii'&&wayOf(kit,o).run===0)!,mine=(at.get(c.x+','+c.z)??[]).filter(p=>Math.abs((p.min[2]+p.max[2])/2-c.z*4)<1.9),reds=mine.filter(p=>p.material==='vermilion');
  assert.ok(Math.abs(Math.min(...reds.map(p=>p.min[0]))-(c.x*4-1.95))<.06);assert.ok(Math.abs(Math.max(...reds.map(p=>p.max[1]))-3.65)<.02);assert.ok(Math.abs(Math.min(...reds.filter(p=>p.min[1]>1).map(p=>p.min[1]))-2.8)<.01);
  const budget:Record<string,readonly [number,number]>={torii:[3*110+70,3*60],hall:[54+110+110,38+70+60],crossing:[120,60],low:[96,56]};
  for(const stage of STAGES)for(const mobile of [false,true]){
    const {pieces,layout:l,total}=world(stage,1,mobile,raiseSections),cost=perCell(pieces),sums:Record<string,number[]>={};
    for(const c of l.cells)if(c.section&&budget[c.section])(sums[c.section]??=[]).push(cost.get(c.x+','+c.z)??0);
    for(const [s,list] of Object.entries(sums)){const mean=list.reduce((a,b)=>a+b,0)/list.length;assert.ok(mean<=budget[s][mobile?1:0],`${stage} ${mobile?'phone':'desktop'} ${s}: ${mean.toFixed(0)}`);}
    assert.ok(total<(mobile?60000:95000),stage+' '+total);
  }
});
test('nothing rises above a deck, and the same seed raises the same pieces',()=>{
  for(const stage of STAGES){const {pieces}=world(stage,2,false,raiseSections);for(const p of pieces)if(underUpperDeck(p.min[0],p.max[0],p.min[2],p.max[2]))assert.ok(p.max[1]-(stage==='mountain'?Math.min(mountainHeight(p.min[2]),mountainHeight(p.max[2])):0)<=4.57,stage+' '+name(p));}
  for(const stage of ['shrine','circus'] as const){const a=raised(stage,3,both),b=raised(stage,3,both);assert.deepEqual(a.pieces,b.pieces);assert.deepEqual(a.obstacles,b.obstacles);assert.deepEqual(a.lamps,b.lamps);}
  assert.ok(layoutOf('shrine',3));
});
test('a file of gates leaves the plate of a bell gate free, and the lamp of a hall under the open sky hangs from a beam',()=>{
  const reds=new Set(['vermilion','black','stone','dark','circusPaint','circusIvoryPaint','circusBrass']);let mouths=0,lamps=0;
  for(const [stage,seed] of [['shrine',7],['shrine',5],['outer',7]] as const)for(const mobile of [false,true]){
    const {pieces,layout,kit}=raised(stage,seed,raiseSections,{mobile});
    for(const g of layout.movers.gates){
      const [dx,dz]=g.out,c=layout.grid.get(Math.round((g.x+dx*2)/4)+','+Math.round((g.z+dz*2)/4));if(c?.section!=='torii')continue;mouths++;
      const off=(p:Piece)=>((p.min[0]+p.max[0])/2-g.x)*dx+((p.min[2]+p.max[2])/2-g.z)*dz,/** What reaches over the middle of the way, not the posts of a gate that stands across it. */
        here=pieces.filter(p=>reds.has(p.material)&&p.max[1]>1.3&&Math.round((p.min[0]+p.max[0])/8)===c.x&&Math.round((p.min[2]+p.max[2])/8)===c.z&&(dx?p.min[2]<g.z+.5&&p.max[2]>g.z-.5:p.min[0]<g.x+.5&&p.max[0]>g.x-.5));
      assert.deepEqual(here.filter(p=>off(p)<1.25).map(name),[],`${stage} ${seed} ${g.id}`);assert.ok(wayOf(kit,c).run<0||here.length,`${stage} ${seed} ${g.id} keeps its other gates`);
    }
    for(const c of layout.cells)if(c.section==='hall'&&c.lamp&&c.kind!=='cave'&&!covered(kit,c)){
      lamps++;const x=c.x*4,z=c.z*4,top=Math.min(c.h,5.6);
      assert.ok(pieces.some(p=>p.max[1]>top-.05&&p.min[1]<top-.05&&p.max[0]-p.min[0]+p.max[2]-p.min[2]>3&&p.min[0]<x&&p.max[0]>x&&p.min[2]<z&&p.max[2]>z),`${stage} ${seed} lamp at ${c.x},${c.z} hangs from nothing`);
    }
  }
  assert.ok(mouths>=6,'mouths '+mouths);assert.ok(lamps>=2,'lamps '+lamps);
});
test('the wall between two ceilings shows its end where nothing goes on beside it',()=>{
  // Beside such an end stands a wall whose face lies eight centimetres further out: through a panel without an end one looks past the house.
  const END=[1,2,16,32];
  for(const stage of ['shrine','abyss','orchestra','ultrareal'] as const){
    const boxes=new Map<string,number>();let ends=0;
    const {layout,kit}=raised(stage,2,function*(k:Kit){const box=k.batch.box;k.batch.box=(m,x,y,z,w,h,d,uv,faces=63,style)=>{if(h>.04&&Math.max(w,d)===4&&Math.abs(Math.min(w,d)-.26)<1e-6)boxes.set(x.toFixed(2)+','+z.toFixed(2),faces);box.call(k.batch,m,x,y,z,w,h,d,uv,faces,style);};yield* cells(k);});
    for(const c of layout.cells){
      if(!planned(c))continue;const w=wayOf(kit,c);
      DIR.forEach(([dx,dz],d)=>{const faces=boxes.get((c.x*4+dx*1.87).toFixed(2)+','+(c.z*4+dz*1.87).toFixed(2));if(faces===undefined||!w.open[d])return;
        DIR.forEach(([ex,ez],e)=>{if((ex?dx:dz)||!w.open[e]||layout.grid.has((c.x+dx+ex)+','+(c.z+dz+ez)))return;ends++;assert.ok(faces&END[e],`${stage} ${c.kind} ${c.section} ${c.x},${c.z} side ${d}: one looks into the end ${e} of its panel`);});});
    }
    assert.ok(ends>8,`${stage} ${ends}`);
  }
});
test('no slit opens in the circus between a canvas wall and the cloth over it',()=>{
  const {layout,kit,pieces}=raised('circus',2,both),at=byCell(pieces);let high=0;
  for(const c of layout.cells){
    if(!planned(c)||!covered(kit,c)||Math.max(Math.abs(c.x),Math.abs(c.z))<=8)continue;const h=seam(kit,c);if(h<=4.27)continue;const w=wayOf(kit,c);
    DIR.forEach(([dx,dz],d)=>{if(w.open[d]||layout.grid.has((c.x+dx)+','+(c.z+dz))||bayOf(kit,c,d))return;high++;
      for(const y of [4.2,(4.25+h)/2,h-.01]){const x=c.x*4+dx*1.95,z=c.z*4+dz*1.95;assert.ok(at.get(c.x+','+c.z)?.some(p=>p.min[0]<=x&&p.max[0]>=x&&p.min[2]<=z&&p.max[2]>=z&&p.min[1]<=y&&p.max[1]>=y),`${c.kind} ${c.section} ${c.x},${c.z} side ${d} at ${y.toFixed(2)} under ${h}`);}});
  }
  assert.ok(high>20,'high '+high);
});
test('no two faces of the ceilings, beams and gates lie in one plane and flicker, and an open rib of the Gothic hall ends on a corbel',()=>{
  const FACE=[[0,1],[0,-1],[1,1],[1,-1],[2,1],[2,-1]] as const;let faces=0;
  for(const [stage,seed] of [['shrine',7],['orchestra',1]] as const){
    const planes=new Map<string,{material:string;at:string;lo:readonly number[];hi:readonly number[]}[]>(),found:string[]=[];let corbels=0;
    raised(stage,seed,function*(kit:Kit){
      const {box,geometry}=kit.batch;
      kit.batch.box=(m,x,y,z,w,h,d,uv,mask=63,style)=>{
        const mid=[x,y,z],half=[w/2,h/2,d/2];
        if(y>2.4)FACE.forEach(([axis,sign],f)=>{
          if(!(mask>>f&1))return;faces++;const [a,b]=[0,1,2].filter(i=>i!==axis),lo=[mid[a]-half[a],mid[b]-half[b]],hi=[mid[a]+half[a],mid[b]+half[b]],plane=(mid[axis]+sign*half[axis]).toFixed(3),k=[f,plane,Math.round(x/4),Math.round(z/4)].join(),list=planes.get(k)??planes.set(k,[]).get(k)!;
          for(const o of list){const area=Math.max(0,Math.min(hi[0],o.hi[0])-Math.max(lo[0],o.lo[0]))*Math.max(0,Math.min(hi[1],o.hi[1])-Math.max(lo[1],o.lo[1]));/* Two ends of one stuff side by side look like one; where two beams cross, the grain of their undersides does not. */if(area>(f===3?.015:o.material===m?.06:.03))found.push(`${stage} ${seed} ${m} and ${o.material} in ${k}: ${area.toFixed(2)} m²`);}
          list.push({material:m,at:k,lo,hi});
        });
        box.call(kit.batch,m,x,y,z,w,h,d,uv,mask,style);
      };
      kit.batch.geometry=(m,g)=>{if(!g.boundingBox)g.computeBoundingBox();const b=g.boundingBox!;if(m==='stone'&&Math.abs(b.min.y-3.08)<.01&&Math.abs(b.max.y-3.52)<.01)corbels++;geometry.call(kit.batch,m,g);};
      yield* both(kit);
    });
    assert.deepEqual(found.slice(0,12),[]);if(stage==='orchestra')assert.ok(corbels>100,'corbels '+corbels);
  }
  assert.ok(faces>2000,'faces '+faces);
});
