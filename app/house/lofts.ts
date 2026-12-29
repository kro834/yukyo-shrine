import {DIR} from '../corridor-plans.ts';
import type {Kit} from '../build-kit.ts';
import {NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Placed} from '../structures/types.ts';
import type {MaterialKey} from '../world-materials.ts';
import {cellUnderDeck,crest,roofedStage} from './bridges.ts';
import {edgeFrame} from './frame.ts';
import {lidOf} from './ground-above.ts';
import {Sheet,chance} from './ground-plan.ts';
import {windowBay} from './yard-things.ts';
/** 天井裏: where a tower without a sky stands wall to wall with a house, one looked over the ceilings of its rooms into nothing. The air of the tower goes
 * on over them for a few cells: one closed roof under the feet of whoever looks, a wall at its far end, and the same lid over all. */
const DEPTH=3,/** Metres of roof over a ceiling. */THICK=.3;
type Loft={p:Placed;cells:ReadonlyMap<string,readonly [number,number]>;/** Top of the roof and underside of the lid, metres above the storey. */floor:number;lid:number};
const code=(x:number,z:number)=>x+','+z;
/** Structures that somebody climbs high enough to look over a ceiling. */
const climbed=(p:Placed)=>p.kind==='hoist'||p.plan.zones.some(z=>z.kind==='lookout');
export function loftsOf(kit:Pick<Kit,'layout'|'stage'>):Loft[]{
  const {layout,stage}=kit;if(!roofedStage(stage)||!layout.structures)return [];const gardens=new Map(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[code(x,z),g] as const))),used=new Set<string>(),out:Loft[]=[];
  for(const p of layout.structures.placed){
    if(!climbed(p)||p.cells.some(c=>cellUnderDeck(c.x,c.z)))continue;
    const house=(x:number,z:number)=>layout.grid.has(code(x,z))&&layout.grid.get(code(x,z))!.section!=='bridge'&&layout.structures.at(x,z)<0&&!cellUnderDeck(x,z)&&!used.has(code(x,z)),cells=new Map<string,readonly [number,number]>();
    let rim=p.cells.flatMap(c=>DIR.map(([dx,dz])=>[c.x+dx,c.z+dz] as const));const lids=rim.flatMap(([x,z])=>{const g=gardens.get(code(x,z));return g?[lidOf(kit,g)]:[];});if(!lids.length)continue;
    for(let n=0;n<DEPTH;n++){const next:(readonly [number,number])[]=[];for(const c of rim)if(house(c[0],c[1])&&!cells.has(code(c[0],c[1]))){cells.set(code(c[0],c[1]),c);next.push(...DIR.map(([dx,dz])=>[c[0]+dx,c[1]+dz] as const));}rim=next;}
    if(!cells.size)continue;for(const k of cells.keys())used.add(k);
    out.push({p,cells,floor:Math.max(...[...cells.values()].map(([x,z])=>crest(layout,x,z)+Math.max(3.45,layout.grid.get(code(x,z))!.h)))+THICK,lid:Math.max(...lids,(p.level??0)+p.top)+.05});
  }
  return out;
}
const WALL:Partial<Record<string,MaterialKey>>={abyss:'rock',orchestra:'parallelVelvet',ultrareal:'parallelTiles'},LID:Partial<Record<string,MaterialKey>>={abyss:'rock',orchestra:'dark',ultrareal:'parallelWindow'},ROOF:Partial<Record<string,MaterialKey>>={abyss:'rock',orchestra:'roofMetal',ultrareal:'concrete'};
export function* raiseLofts(kit:Kit):Generator<void>{
  const {layout,stage}=kit,gardens=new Map(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>[code(x,z),g] as const))),scale=kit.gothic?1/.6:kit.hotel?1/1.9:undefined;kit.level(0);
  for(const {p,cells,floor,lid} of loftsOf(kit)){
    if(lid-floor<.6)continue;let n=0;
    for(const [x,z] of cells.values()){
      const X=x*4,Z=z*4,s=new Sheet(),rect={x1:X-2,x2:X+2,z1:Z-2,z2:Z+2};
      s.level(rect,floor);s.into(kit,ROOF[stage]!,kit.hotel?1/3:.4);s.level(rect,lid,false);s.into(kit,LID[stage]!,kit.hotel?.5:.38);
      roofThings(kit,x,z,floor);
      for(const d of [0,1,2,3] as const){
        const u=x+DIR[d][0],v=z+DIR[d][1],k=code(u,v);if(cells.has(k))continue;const f=edgeFrame(kit,x,z,d),i=layout.structures.at(u,v),
          // Towards the tower the roof ends in an eave; over a yard the front of the house goes up to its lid, and this is the other side of it.
          own=i>=0&&layout.structures.placed[i]===p,wall=(u0:number,y0:number,y1:number,out:boolean,key:MaterialKey)=>{const e=out?1:-1,[a,b]=f.point(2*e,u0),[c,q]=f.point(-2*e,u0);s.upright(a,b,c,q,y0,y1);s.into(kit,key,scale);};
        if(own)wall(2.01,Math.min(floor,crest(layout,x,z)+3.3),floor,true,ROOF[stage]!);
        if(own){f.box(0,floor+.03,1.97,4,.22,.16,'dark',f.IN|f.OUT|PY|NY);continue;}
        wall(1.98,floor-.02,lid,false,WALL[stage]!);
        // Over a water whose own lid hangs lower, or a bridge, one sees it from outside too.
        const g=gardens.get(k),low=g?lidOf(kit,g)-.1:layout.grid.get(k)?.section==='bridge'?floor-.3:lid;if(lid-low>.15)wall(2.03,low,lid,true,WALL[stage]!);
        f.box(0,floor+.1,1.92,4,.2,.1,kit.stage==='abyss'?'rock':'dark',f.IN|PY);
        if(kit.hotel)for(let y=floor+1,row=0;y+1.9<lid;y+=2.75,row++)windowBay(kit,f,y,chance(x*3+d,z,row+77)<.4,2.2);
        else if(kit.gothic)folds(kit,f,floor,lid);
      }
      if(++n%2===0)yield;
    }
    yield;
  }
}
/** The curtain at the end of the flies: heavy folds that reach the roof. */
function folds(kit:Kit,f:ReturnType<typeof edgeFrame>,low:number,high:number){const n=kit.mobile?4:9;for(let i=0;i<n;i++){const t=-2+(i+.5)*4/n;f.box(t,(low+high)/2,1.9,2.1/n,high-low,.12,'parallelVelvet',f.IN|f.LEFT|f.RIGHT);}}
/** What lies on such a roof: a skylight under which somebody has left the light on, joists, a stone. Low enough to look over. */
function roofThings(kit:Kit,x:number,z:number,y:number){
  const r=chance(x,z,71),X=x*4,Z=z*4,side=PX|NX|PZ|NZ;
  if(kit.stage==='abyss'){if(r<.4)kit.rock(X+(r-.2)*4,y+.05,Z+(chance(z,x,72)-.5)*2,1+r*2,.35,.8+r);return;}
  if(r<.42){const w=1.5,d=kit.hotel?1.5:.9;kit.box(X,y+.12,Z,w+.16,.24,d+.16,'steel',side);kit.box(X,y+.25,Z,w,.03,d,'light',PY);for(const t of kit.mobile?[0]:[-.25,.25])kit.box(X+t*w,y+.275,Z,.05,.03,d,'steel',PY|PX|NX);kit.box(X,y+.28,Z,w,.03,.05,'steel',PY|PZ|NZ);return;}
  if(kit.gothic){for(const s of kit.mobile?[0]:[-1.3,0,1.3])kit.box(X+s,y+.06,Z,.14,.12,4,'wood',PX|NX|PY);}
  else if(r>.8){kit.box(X,y+.4,Z,.9,.8,.9,'concrete',side|PY);kit.box(X,y+.86,Z,1.05,.08,1.05,'steel',side|PY|NY);}
}
