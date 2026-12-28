import type {Kit} from '../../build-kit.ts';
import {WATER,WET} from '../../house/ground-plan.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {Bench,P3} from '../joinery.ts';
import {columns,turned} from '../lift.ts';
import {DIR} from '../plan.ts';
import type {Placed} from '../types.ts';

/** Height at the near and at the far end of a stretch of wall; one number where it is level. */
export type Line=number|readonly [number,number];
const ends=(l:Line)=>typeof l==='number'?[l,l] as const:l;

/** One side of an upright wall on which nothing is level: `u` runs along it from (x,z) in direction (dx,dz), (nx,nz)
 * points at whoever looks at it. All corners come out the right way round whichever way `u` runs. */
export function face(b:Bench,x:number,z:number,dx:number,dz:number,nx:number,nz:number){
  const right=dx*nz-dz*nx>0,at=(u:number,y:number,o=0):P3=>[x+dx*u+nx*o,y,z+dz*u+nz*o];
  const lay=(key:MaterialKey,a:P3,c:P3,d:P3,e:P3,grain?:readonly [P3,P3])=>right?b.quad(key,a,c,d,e,grain):b.quad(key,c,a,e,d,grain);
  /** Boards, paper or plaster between two lines; `o` metres in front of the wall. */
  const fill=(key:MaterialKey,u0:number,u1:number,lo:Line,hi:Line,o=0)=>{const [a,c]=ends(lo),[e,d]=ends(hi);if(e-a<.01&&d-c<.01)return;lay(key,at(u0,a,o),at(u1,c,o),at(u1,Math.max(c,d),o),at(u0,Math.max(a,e),o),[at(u0,a,o),at(u0,Math.max(e,a+1),o)]);};
  /** Upright bars or cover strips, each with an edge towards the viewer: two faces, two tones of light. */
  const bars=(key:MaterialKey,u0:number,u1:number,lo:Line,hi:Line,pitch:number,w=.05,o=0)=>{
    const [a,c]=ends(lo),[e,d]=ends(hi),n=Math.max(1,Math.round((u1-u0)/pitch));
    for(let i=1;i<n;i++){const t=i/n,u=u0+(u1-u0)*t,y0=a+(c-a)*t,y1=e+(d-e)*t;if(y1-y0<.05)continue;const g=[at(u,y0),at(u,y1)] as const;
      lay(key,at(u-w/2,y0,o),at(u,y0,o+w*.7),at(u,y1,o+w*.7),at(u-w/2,y1,o),g);lay(key,at(u,y0,o+w*.7),at(u+w/2,y0,o),at(u+w/2,y1,o),at(u,y1,o+w*.7),g);}
  };
  /** 長押: a beam on the wall that climbs with the line `y` (its middle). */
  const line=(key:MaterialKey,u0:number,u1:number,y:Line,h:number,d:number)=>{
    const [a,c]=ends(y),k=h/2,g=[at(u0,a,d),at(u1,c,d)] as const;
    lay(key,at(u0,a-k,d),at(u1,c-k,d),at(u1,c+k,d),at(u0,a+k,d),g);lay(key,at(u0,a+k,d),at(u1,c+k,d),at(u1,c+k),at(u0,a+k),g);lay(key,at(u0,a-k),at(u1,c-k),at(u1,c-k,d),at(u0,a-k,d),g);
  };
  return {at,fill,bars,line};
}
/** The gardens a structure stands in, in metres above its own terrace, which may lie three metres over their water. */
export type Around={/** the lowest ground; -.45, one step down, where the house has no garden at all */low:number;/** the surface that belongs there */level:number;wet:boolean;at:(x:number,z:number)=>{y:number;wet:boolean}|undefined};
export function around(kit:Kit,p:Placed):Around{
  const near=new Map<string,{y:number;wet:boolean}|undefined>(),mark=(x:number,z:number)=>{near.set(x+','+z,undefined);for(const [dx,dz] of DIR)near.set((x+dx)+','+(z+dz),undefined);};
  for(const c of p.cells)mark(c.x,c.z);for(const m of p.mouths)for(const [x,z] of m.stub)mark(x,z);
  let low=Infinity,wet=true;
  for(const g of kit.layout?.plan?.gardens??[])for(const [x,z] of g.cells){
    const k=x+','+z;if(!near.has(k))continue;const y=kit.layout.relief.gardens[g.id].ground-(p.level??0),own=WET.has(g.motif);near.set(k,{y,wet:own});if(y<low||y===low&&own){low=y;wet=own;}
  }
  if(low===Infinity)low=-.45;return {low,wet,level:low+(wet?WATER:0),at:(x,z)=>near.get(x+','+z)};
}
/** What dressed stone is called here. */
export const stoneOf=(kit:Kit):MaterialKey=>kit.stage==='abyss'?'rock':kit.hotel?'parallelTiles':kit.parallel?'concrete':'stone';
/** 石垣: the stones a structure stands on, from its floor down into the water or the moss. Without them one looks under it
 * from every gallery that lies lower. `top`: their upper edge; `out`: how far they stand before the edge of the cell. */
export function plinth(kit:Kit,b:Bench,p:Placed,a:Around,fine:boolean,top=-.02,out=.14){
  const {grid,relief,structures}=kit.layout,key=stoneOf(kit),w=columns(p.plan),h=p.plan.rows.length,own=new Set(p.cells.map(c=>c.i+','+c.j)),free=(i:number,j:number,to:number)=>own.has(i+','+j)&&!own.has((i+DIR[to][0])+','+(j+DIR[to][1]));
  for(const {i,j,x,z} of p.cells)for(const to of [0,1,2,3] as const){
    if(!free(i,j,to))continue;
    const [ex,ez]=DIR[turned(to,p.turn)],nx=x+ex,nz=z+ez,garden=a.at(nx,nz),lane=grid?.get(nx+','+nz),over=(structures?.at(nx,nz)??-1)>=0||lane?.section==='bridge',floor=lane&&!over?relief.lift(nx*4,nz*4)-(p.level??0):0;
    const low=garden?garden.y-(garden.wet?.5:.15):over?a.low-.5:floor-.05;if(low>top-.08)continue;
    const [dx,dz]=DIR[to],cx=(i-(w-1)/2)*4,cz=(j-(h-1)/2)*4,ledge=garden||over?out:.01,o=(y:number)=>ledge+(garden||over?Math.min(.3,.09*(top-y)):0);
    // Round a corner the faces meet in its line; where the footprint turns inwards they stop before each other.
    const end=(s:1|-1,y:number)=>{const m=i-dz*s,n=j+dx*s;return s*(2+(!own.has(m+','+n)?o(y):free(m,n,to)?0:-o(y)));};
    const at=(s:1|-1,y:number,q=0):P3=>{const t=end(s,y)+s*(own.has((i-dz*s)+','+(j+dx*s))?0:q);return [cx+dx*(2+o(y)+q)-dz*t,y,cz+dz*(2+o(y)+q)+dx*t];};
    const wall=(y0:number,y1:number,q=0)=>b.quad(key,at(1,y0,q),at(-1,y0,q),at(-1,y1,q),at(1,y1,q),[at(1,y1,q),at(-1,y1,q)]);
    // Coping, wall, and on deep water a second course that stands forward.
    const cap=Math.max(low,top-.24);wall(cap,top,.05);if(low<cap)wall(low,cap);
    if(fine&&low<-1.6)wall(low,(low+cap)/2,.07);
    const e=at(1,top,.05),f=at(-1,top,.05);b.quad(key,e,f,[f[0]-dx*.5,top,f[2]-dz*.5],[e[0]-dx*.5,top,e[2]-dz*.5]);
  }
}
/** The same bench a quarter turn further, in its own metres; mirrored benches turn the other way round. */
export const quarter=(turn:number,q:number)=>turn>=4?4+(turn-q&3):turn+q&3;
