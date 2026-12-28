import type {MaterialKey} from '../../world-materials.ts';
import type {Bench,P3} from '../joinery.ts';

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
/** The same bench a quarter turn further, in its own metres; mirrored benches turn the other way round. */
export const quarter=(turn:number,q:number)=>turn>=4?4+(turn-q&3):turn+q&3;
