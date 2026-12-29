import {DIR} from '../corridor-plans.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';

type Grid={has(key:string):boolean};
const OUT=[PX,NX,PZ,NZ] as const;
/** One cell of an upper deck: a bare slab with a joint, two ribs under it, and nothing over it. What hangs from a ceiling
 * elsewhere has no ceiling here, so every fifth cell carries a lamp on a post, at an edge where nobody can walk. */
export function layDeck(kit:Kit,c:{x:number;z:number},grid:Grid,y:number,hole:boolean){
  const x=c.x*4,z=c.z*4,edge=DIR.findIndex(([dx,dz])=>!grid.has((c.x+dx)+','+(c.z+dz)));
  if(!hole){
    let faces=PY|NY;DIR.forEach(([dx,dz],d)=>{if(!grid.has((c.x+dx)+','+(c.z+dz)))faces|=OUT[d];});kit.box(x,y-.12,z,4,.24,4,'concrete',faces);
    if((c.x+c.z)&1)kit.box(x,y+.005,z,1.9,.012,4,'parallelTiles',PY);else kit.box(x,y+.005,z,4,.012,.05,'steel',PY);
    if(!kit.mobile)for(const v of [-1,1])kit.box(x+v,y-.36,z,.22,.26,4,'steel',NY|PX|NX);
  }
  if((c.x+c.z)%5!==0)return;
  if(edge<0){
    // In the middle of a wide deck the light comes out of the floor.
    if(hole)return;kit.box(x,y+.012,z,.62,.014,.62,'steel',PY);kit.box(x,y+.020,z,.50,.012,.50,'light',PY);kit.fixture(x,y+.62,z,'#e8dcb8',kit.floor,.05,5);return;
  }
  const [dx,dz]=DIR[edge],px=x+dx*1.84,pz=z+dz*1.84;kit.box(px,y+1.35,pz,.07,2.7,.07,'steel',ALL&~NY&~PY);kit.box(px,y+2.80,pz,.30,.24,.30,'light',ALL);kit.box(px,y+2.94,pz,.36,.05,.36,'steel',ALL);kit.fixture(px-dx*.12,y+2.62,pz-dz*.12,'#e8dcb8',kit.floor,.05,7);
}
/** The parapet round it: solid to the hip, seen from both sides and from above. */
export function deckParapet(kit:Kit,w:{minX:number;maxX:number;minZ:number;maxZ:number},y:number){
  const x=(w.minX+w.maxX)/2,z=(w.minZ+w.maxZ)/2,sx=w.maxX-w.minX,sz=w.maxZ-w.minZ,across=sx>sz?PZ|NZ:PX|NX;
  kit.box(x,y+.34,z,sx,.68,sz,'concreteWall',across|PY);kit.box(x,y+1.16,z,sx>sz?sx:.09,.07,sx>sz?.09:sz,'steel',across|PY|NY);kit.box(x,y+.92,z,sx>sz?sx:.03,.03,sx>sz?.03:sz,'steel',across);
  for(const s of kit.mobile?[0]:[-1,1])kit.box(x+(sx>sz?s*sx/4:0),y+.9,z+(sx>sz?0:s*sz/4),.05,.46,.05,'steel',PX|NX|PZ|NZ);
}
