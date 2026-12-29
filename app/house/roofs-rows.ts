import * as THREE from 'three';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import type {Point} from './bridges.ts';
/** Rows of round tiles, tents of two faces, written straight into their buffers: there are tens of thousands of them, and a general sheet would work out for each what is known here. */
export class Rows{
  private readonly p:number[]=[];private readonly n:number[]=[];private readonly uv:number[]=[];private readonly index:number[]=[];
  /** Down one triangle of a roof, cut where the triangle ends. */
  lay([pitch,W,T]:readonly [number,number,number],a:Point,b:Point,c:Point){
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2],nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;if(Math.abs(ny)<1e-6)return;
    const gx=-nx/ny,gz=-nz/ny;if(Math.max(Math.abs(gx),Math.abs(gz))<.06)return;
    // It falls along one axis; the rows lie side by side along the other.
    const q=Math.abs(gx)>Math.abs(gz)?0:2,o=2-q,lo=Math.min(a[o],b[o],c[o]),hi=Math.max(a[o],b[o],c[o]),fall=q?gz:gx,lean=q?gx:gz,all=[a,b,c],l=Math.hypot(T,W*Math.hypot(1,fall)),{p,n,uv,index}=this;
    for(let t=Math.ceil((lo-pitch/2)/pitch)*pitch+pitch/2;t<hi-.05;t+=pitch){
      if(t<lo+.05)continue;let from=Infinity,to=-Infinity;
      for(let k=0;k<3;k++){const e=all[k],r=all[(k+1)%3];if((e[o]-t)*(r[o]-t)>=0)continue;const v=e[q]+(r[q]-e[q])*(t-e[o])/(r[o]-e[o]);if(v<from)from=v;if(v>to)to=v;}
      if(to-from<.15)continue;const base=a[1]+lean*(t-a[o])-fall*a[q];
      for(const s of [-1,1]){
        const i=p.length/3;
        for(const [w,v] of [[s*W,from],[0,from],[0,to],[s*W,to]] as const){const y=base+fall*v+(w?lean*w-.01:T);if(q)p.push(t+w,y,v);else p.push(v,y,t+w);const side=(s*T-lean*W)/l,down=-fall*W/l;if(q)n.push(side,W/l,down);else n.push(down,W/l,side);uv.push(w,v);}
        // Seen from above, whichever way the axes lie.
        if((q===2)===(s>0))index.push(i,i+2,i+1,i,i+3,i+2);else index.push(i,i+1,i+2,i,i+2,i+3);
      }
    }
  }
  into(kit:Kit,key:MaterialKey){
    if(!this.index.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.index);g.userData.surfaceUV='authored';kit.add(g,key);
  }
}
