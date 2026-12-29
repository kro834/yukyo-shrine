import * as THREE from 'three';
import {ALL} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {EdgeFrame} from '../house/frame.ts';
import {limb,type V3} from '../house/court-shapes.ts';

/** `t` metres to the right, `y` up, `out` metres before the wall towards whoever looks at it; behind the wall it is negative. */
export type P3=readonly [t:number,y:number,out:number];
class Sheet{
  private p:number[]=[];private n:number[]=[];private i:number[]=[];
  quad(a:P3,b:P3,c:P3,d:P3){
    // The diagonals, so that a quad which ends in a point has a normal as well.
    const ux=c[0]-a[0],uy=c[1]-a[1],uz=c[2]-a[2],vx=d[0]-b[0],vy=d[1]-b[1],vz=d[2]-b[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.hypot(nx,ny,nz)||1,o=this.p.length/3;
    for(const q of [a,b,c,d]){this.p.push(q[0],q[1],q[2]);this.n.push(nx/l,ny/l,nz/l);}this.i.push(o,o+1,o+2,o,o+2,o+3);
  }
  done(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(this.p.length/3*2),2));g.setIndex(this.i);return g;}
}
/** A joiner before one bay of wall. The plane of the wall is `face` metres from the middle of its cell. Loose quads of one
 * material leave together: call `done` at the end. */
export function joiner(f:EdgeFrame,face:number){
  const kit:Kit=f.kit,sheets=new Map<MaterialKey,Sheet>(),SIDES=f.LEFT|f.RIGHT;
  const put=(g:THREE.BufferGeometry,key:MaterialKey,t=0,y=0,out=0)=>f.put(g.translate(t,y,out-face),key);
  /** Corners against the clock as seen from the side that is looked at. */
  const quad=(key:MaterialKey,a:P3,b:P3,c:P3,d:P3)=>{let s=sheets.get(key);if(!s)sheets.set(key,s=new Sheet());s.quad(a,b,c,d);};
  return {kit,f,face,fine:!kit.mobile,SIDES,put,quad,
    /** An upright pane that looks into the room. */
    pane:(key:MaterialKey,t0:number,t1:number,y0:number,y1:number,out:number)=>quad(key,[t0,y0,out],[t1,y0,out],[t1,y1,out],[t0,y1,out]),
    /** A member that lies on the wall and rises `rise` out of it: only its front, and what `more` names. */
    bar:(t:number,y:number,rise:number,w:number,h:number,key:MaterialKey,more=0)=>f.box(t,y,face-rise/2,w,h,Math.max(.004,rise),key,f.IN|more),
    /** A box with its middle `out` metres before the wall. */
    box:(t:number,y:number,out:number,w:number,h:number,d:number,key:MaterialKey,faces=ALL)=>f.box(t,y,face-out,w,h,d,key,faces),
    /** Rope, tube, arm: round and bent. */
    tube:(line:readonly P3[],r:number|((i:number)=>number),sides:number,key:MaterialKey,close=false)=>put(limb(line as readonly V3[],typeof r==='number'?()=>r:r,sides,{coat:'metre'},close),key),
    done(){for(const [key,s] of sheets){const g=s.done();g.translate(0,0,-face);f.put(g,key);}sheets.clear();},
  };
}
export type Joiner=ReturnType<typeof joiner>;
/** A frame of four bars round an opening, `w` broad, outside of it. */
export function frame(j:Joiner,t:number,y:number,width:number,height:number,w:number,rise:number,key:MaterialKey){
  const {NY,PY}=UPDOWN;for(const s of [-1,1]){j.bar(t+s*(width+w)/2,y,rise,w,height+w*2,key,j.SIDES);j.bar(t,y+s*(height+w)/2,rise,width,w,key,s>0?NY:PY);}
}
const UPDOWN={PY:4,NY:8} as const;
