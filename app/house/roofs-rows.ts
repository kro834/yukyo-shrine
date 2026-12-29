import * as THREE from 'three';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {sheets,type Point} from './bridges.ts';
/** Faces and rows of round tiles, written straight into buffers that are used again for the next piece: a view from a tower has tens of thousands of them,
 * and lists that are thrown away after every cell cost more time than the roofs themselves. */
export class Rows{
  private p=new Float32Array(6144);private n=new Float32Array(6144);private uv=new Float32Array(4096);private index=new Uint32Array(6144);private v=0;private i=0;
  private room(points:number,corners:number){
    if((this.v+points)*3>this.p.length){const size=Math.max(this.v+points,Math.ceil(this.p.length/1.5)),grow=(old:Float32Array,w:number)=>{const next=new Float32Array(size*w);next.set(old);return next;};this.p=grow(this.p,3);this.n=grow(this.n,3);this.uv=grow(this.uv,2);}
    if(this.i+corners>this.index.length){const next=new Uint32Array(Math.max(this.i+corners,this.index.length*2));next.set(this.index);this.index=next;}
  }
  private put(x:number,y:number,z:number,nx:number,ny:number,nz:number,u:number,w:number){const {p,n,uv}=this,v=this.v++,k=v*3;p[k]=x;p[k+1]=y;p[k+2]=z;n[k]=nx;n[k+1]=ny;n[k+2]=nz;uv[v*2]=u;uv[v*2+1]=w;}
  get empty(){return !this.i;}
  /** A flat convex polygon that shows its face to `look`, its picture laid in world metres so that it runs on across the cells. */
  face(points:readonly Point[],look:Point,scale:number){
    const [a,b,c]=points,ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz);if(l<1e-7)return;nx/=l;ny/=l;nz/=l;
    const turned=nx*look[0]+ny*look[1]+nz*look[2]<0;if(turned){nx=-nx;ny=-ny;nz=-nz;}
    // Along the level line of the face, then up it.
    let ex=nz,ez=-nx;const flat=Math.hypot(ex,ez);if(flat<1e-4){ex=1;ez=0;}else{ex/=flat;ez/=flat;}if(ex+ez<0){ex=-ex;ez=-ez;}
    const fx=ny*ez,fy=nz*ex-nx*ez,fz=-ny*ex,first=this.v,m=points.length;this.room(m,(m-2)*3);
    for(const q of points)this.put(q[0],q[1],q[2],nx,ny,nz,(q[0]*ex+q[2]*ez)*scale,(q[0]*fx+q[1]*fy+q[2]*fz)*scale);
    for(let i=2;i<m;i++){const {index}=this;index[this.i++]=first;index[this.i++]=first+(turned?i:i-1);index[this.i++]=first+(turned?i-1:i);}
  }
  /** Down one triangle of a roof, cut where the triangle ends: tents of two faces, `W` half their width, `T` their height. */
  lay([pitch,W,T]:readonly [number,number,number],a:Point,b:Point,c:Point){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(Math.abs(ny)<1e-6)return;
    const gx=-nx/ny,gz=-nz/ny;if(Math.max(Math.abs(gx),Math.abs(gz))<.06)return;
    // It falls along one axis; the rows lie side by side along the other.
    const q=Math.abs(gx)>Math.abs(gz)?0:2,o=2-q,lo=Math.min(a[o],b[o],c[o]),hi=Math.max(a[o],b[o],c[o]),fall=q?gz:gx,lean=q?gx:gz,l=Math.hypot(T,W*Math.hypot(1,fall)),all=[a,b,c];
    for(let t=Math.ceil((lo-pitch/2)/pitch)*pitch+pitch/2;t<hi-.05;t+=pitch){
      if(t<lo+.05)continue;let from=Infinity,to=-Infinity;
      for(let k=0;k<3;k++){const e=all[k],r=all[(k+1)%3];if((e[o]-t)*(r[o]-t)>=0)continue;const v=e[q]+(r[q]-e[q])*(t-e[o])/(r[o]-e[o]);if(v<from)from=v;if(v>to)to=v;}
      if(to-from<.15)continue;const base=a[1]+lean*(t-a[o])-fall*a[q];this.room(8,12);
      for(const s of [-1,1]){
        const i=this.v,{index}=this,side=(s*T-lean*W)/l,down=-fall*W/l,up=W/l;
        for(let k=0;k<4;k++){const w=k===0||k===3?s*W:0,v=k<2?from:to,y=base+fall*v+(w?lean*w-.01:T);if(q)this.put(t+w,y,v,side,up,down,w,v);else this.put(v,y,t+w,down,up,side,w,v);}
        // Seen from above, whichever way the axes lie.
        const back=(q===0)===(s>0)?1:0;index[this.i++]=i;index[this.i++]=i+1+back;index[this.i++]=i+2-back;index[this.i++]=i;index[this.i++]=i+2+back;index[this.i++]=i+3-back;
      }
    }
  }
  /** Hands over what there is and starts again. */
  into(kit:Kit,key:MaterialKey){
    if(this.empty)return;const g=new THREE.BufferGeometry(),of=(a:Float32Array,w:number)=>new THREE.BufferAttribute(a.slice(0,this.v*w),w);g.setAttribute('position',of(this.p,3));g.setAttribute('normal',of(this.n,3));g.setAttribute('uv',of(this.uv,2));
    g.setIndex(new THREE.BufferAttribute(this.index.slice(0,this.i),1));g.userData.surfaceUV='authored';this.v=this.i=0;kit.add(g,key);
  }
}
/** One set of them a material. What has a grain of its own goes the way that all boards go. */
export function tiles(kit:Kit){
  const all=new Map<MaterialKey,Rows>(),boards=sheets(kit),of=(key:MaterialKey)=>{let r=all.get(key);if(!r)all.set(key,r=new Rows());return r;};
  return {
    face(key:MaterialKey,points:readonly Point[],look:Point,grain?:Point){if(grain)boards.face(key,points,look,grain);else of(key).face(points,look,key==='tile'||key==='stone'?.3:key==='concrete'?1/3:key==='roofMetal'?1/2.2:key==='circusRed'?1:.5);},
    lay(key:MaterialKey,row:readonly [number,number,number],a:Point,b:Point,c:Point){of(key).lay(row,a,b,c);},
    done(){for(const [key,r] of all)r.into(kit,key);boards.done();},
  };
}
export type Tiles=ReturnType<typeof tiles>;
