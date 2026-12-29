import * as THREE from 'three';
import type {Kit} from '../build-kit.ts';
import {pieceHash,plankCrop} from '../timber-crop.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {MaterialKey} from '../world-materials.ts';

/** The workbench on which the things of a room are made: sawn boxes, turned bodies, ropes, sheets of cloth, set down at any
 * angle. All pieces of one stuff go into the batch together, which is cheaper than handing them over one by one. */
export type V=readonly [x:number,y:number,z:number];
/** Where a group of pieces stands and how it leans: moved to x y z, turned by `ry`, tipped by `rx`, rolled by `rz`. */
export type Pose={x?:number;y?:number;z?:number;ry?:number;rx?:number;rz?:number;scale?:number};

type Sheaf={p:number[];n:number[];t:number[];i:number[]};
/** Metres that one picture of a stuff covers, as the kit lays it on walls. */
const METRE:Partial<Record<MaterialKey,number>>={paper:.3,stone:.3,steel:.3,tile:.3,tatami:.3,rust:1/2.2,rock:1/2.7,plaster:.5,concrete:1/3};
const POLE=new THREE.Vector3(0,1,0);
const lerp=(a:V,b:V,t:number):V=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];

/** `x`,`z`: metres in the world; `turn`: quarter turns, (x,z) → (−z,x) at each. `floor`: height of what lies on the
 * ground of the room. Boxes that are not turned keep the worn arris that only the batch gives them. */
export function craft(kit:Kit,x:number,z:number,turn=0,floor=0){
  const fine=!kit.mobile,sheaves=new Map<MaterialKey,Sheaf>(),t=((turn%4)+4)%4,home=new THREE.Matrix4().makeTranslation(x,floor,z).multiply(new THREE.Matrix4().makeRotationY(-t*Math.PI/2));
  let m=home,posed=false,normal=new THREE.Matrix3().getNormalMatrix(m),triangles=0;
  const ring=[PX,PZ,NX,NZ],turned=(f:number)=>{let out=f&(PY|NY);ring.forEach((b,i)=>{if(f&b)out|=ring[(i+t)%4];});return out;};
  const sheaf=(key:MaterialKey)=>{let s=sheaves.get(key);if(!s)sheaves.set(key,s={p:[],n:[],t:[],i:[]});return s;};
  const a=new THREE.Vector3(),b=new THREE.Vector3();
  /** One corner of a face: where it is, how it looks, where it lies in the picture. */
  const corner=(s:Sheaf,px:number,py:number,pz:number,nx:number,ny:number,nz:number,u:number,v:number)=>{
    // Where a sheet runs out into a point it has no direction; a normal of no length would be a hole in the picture.
    if(nx*nx+ny*ny+nz*nz<1e-9)ny=1;a.set(px,py,pz).applyMatrix4(m);b.set(nx,ny,nz).applyMatrix3(normal).normalize();s.p.push(a.x,a.y,a.z);s.n.push(b.x,b.y,b.z);s.t.push(u,v);return s.p.length/3-1;
  };
  /** Where a point of a piece `long` metres long lies in the picture of its stuff: planks keep to one board of the photograph. */
  const laid=(key:MaterialKey,long:number,seed:number)=>{
    if(key==='wood'||key==='dark'){const [low,high]=plankCrop(seed),reach=Math.min(.86,Math.max(.12,long*.3)),start=.05+(seed*7.31%1)*(.90-reach);return (along:number,across:number,wide:number):[number,number]=>[start+reach*along/Math.max(long,.001),low+Math.min(high-low,wide/1.5)*(across/Math.max(wide,.001))];}
    if(key==='red')return (along:number,across:number):[number,number]=>[.40+seed*.1+across*.3,along/2.5];
    const k=METRE[key]??1;return (along:number,across:number):[number,number]=>[across*k+seed,along*k+seed];
  };
  const seedAt=(px:number,py:number,pz:number)=>pieceHash(px+m.elements[12],py+m.elements[13],pz+m.elements[14]);

  const api={kit,fine,/** Triangles made so far. */get triangles(){return triangles;},
    /** Runs `make` with everything moved, turned and tipped. Groups stand in groups. */
    pose(at:Pose,make:()=>void){
      const before=m,was=posed,keep=normal,step=new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(at.rx??0,at.ry??0,at.rz??0,'YXZ'));if(at.scale)step.scale(new THREE.Vector3(at.scale,at.scale,at.scale));step.setPosition(at.x??0,at.y??0,at.z??0);
      m=before.clone().multiply(step);normal=new THREE.Matrix3().getNormalMatrix(m);posed=true;make();m=before;normal=keep;posed=was;
    },
    /** A sawn piece about its middle. `faces`: which sides are there; what lies against something is left out. */
    box(px:number,py:number,pz:number,w:number,h:number,d:number,key:MaterialKey,faces=ALL){
      let count=0;for(let f=0;f<6;f++)if(faces>>f&1)count++;triangles+=count*2;
      if(!posed){a.set(px,py,pz).applyMatrix4(m);kit.box(a.x,a.y,a.z,t&1?d:w,h,t&1?w:d,key,turned(faces));return;}
      const s=sheaf(key),size=[w,h,d],along=w>=h&&w>=d?0:h>=d?1:2,seed=seedAt(px,py,pz),uv=laid(key,size[along],seed);
      for(let f=0;f<6;f++){
        if(!(faces>>f&1))continue;const axis=f>>1,sign=f&1?-1:1,u=(axis+1)%3,v=(axis+2)%3,long=u===along?u:v===along?v:u,side=long===u?v:u,o=s.p.length/3;
        for(const [su,sv] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
          const q=[0,0,0],n=[0,0,0];q[axis]=sign*size[axis]/2;q[u]=su*size[u]/2;q[v]=sv*size[v]/2;n[axis]=sign;const [tu,tv]=uv(q[long]+size[long]/2,q[side]+size[side]/2,size[side]);corner(s,px+q[0],py+q[1],pz+q[2],n[0],n[1],n[2],tu,tv);
        }
        if(sign>0)s.i.push(o,o+1,o+2,o,o+2,o+3);else s.i.push(o,o+2,o+1,o,o+3,o+2);
      }
    },
    /** A squared timber between two points, `w` broad and `h` high. */
    bar(p:V,q:V,w:number,h:number,key:MaterialKey){
      const dx=q[0]-p[0],dy=q[1]-p[1],dz=q[2]-p[2],long=Math.hypot(dx,dy,dz);if(long<1e-4)return;
      api.pose({x:(p[0]+q[0])/2,y:(p[1]+q[1])/2,z:(p[2]+q[2])/2,ry:Math.atan2(dx,dz),rx:-Math.asin(dy/long)},()=>api.box(0,0,0,w,h,long,key));
    },
    /** A round body whose radius changes along a bent line: poles, ropes, ribs, handles. */
    limb(line:readonly V[],radius:number|((share:number)=>number),sides:number,key:MaterialKey,close=true){
      const s=sheaf(key),n=line.length,run=[0];for(let i=1;i<n;i++)run.push(run[i-1]+Math.hypot(line[i][0]-line[i-1][0],line[i][1]-line[i-1][1],line[i][2]-line[i-1][2]));
      const total=run[n-1]||1,seed=seedAt(...line[0]),r=(i:number)=>typeof radius==='number'?radius:radius(run[i]/total),uv=laid(key,total,seed),way=new THREE.Vector3(),side=new THREE.Vector3(),up=new THREE.Vector3(),first=s.p.length/3;
      line.forEach((q,i)=>{
        const e=line[Math.max(0,i-1)],f=line[Math.min(n-1,i+1)];way.set(f[0]-e[0],f[1]-e[1],f[2]-e[2]).normalize();
        // Carried along from ring to ring, so that the piece does not twist where it bends.
        if(!i)side.crossVectors(Math.abs(way.y)>.9?new THREE.Vector3(0,0,1):POLE,way);side.addScaledVector(way,-side.dot(way)).normalize();up.crossVectors(way,side);
        for(let k=0;k<=sides;k++){const w=k/sides*Math.PI*2,c=Math.cos(w),d=Math.sin(w),nx=side.x*c+up.x*d,ny=side.y*c+up.y*d,nz=side.z*c+up.z*d,rr=r(i),[tu,tv]=uv(run[i],(1-Math.abs(2*k/sides-1))*Math.PI*rr,Math.PI*rr);
          const at=corner(s,q[0]+nx*rr,q[1]+ny*rr,q[2]+nz*rr,nx,ny,nz,tu,tv);if(i&&k<sides)s.i.push(at-sides-1,at-sides,at+1,at-sides-1,at+1,at);}
      });
      triangles+=(n-1)*sides*2;if(!close)return;
      for(const end of [0,n-1]){const rr=r(end);if(rr<.004)continue;const q=line[end],e=line[end?n-2:1],l=Math.hypot(q[0]-e[0],q[1]-e[1],q[2]-e[2])||1,nx=(q[0]-e[0])/l,ny=(q[1]-e[1])/l,nz=(q[2]-e[2])/l,o=s.p.length/3,ringAt=first+end*(sides+1);
        for(let k=0;k<sides;k++){const j=(ringAt+k)*3;s.p.push(s.p[j],s.p[j+1],s.p[j+2]);b.set(nx,ny,nz).applyMatrix3(normal).normalize();s.n.push(b.x,b.y,b.z);s.t.push(s.t[(ringAt+k)*2],s.t[(ringAt+k)*2+1]);if(k>1)end?s.i.push(o,o+k-1,o+k):s.i.push(o,o+k,o+k-1);}triangles+=sides-2;}
    },
    /** A straight round pole. */
    pole(p:V,q:V,r:number,key:MaterialKey,sides=fine?8:5,r2=r){api.limb([p,q],r===r2?r:s=>r+(r2-r)*s,sides,key);},
    /** A body turned about the upright axis through x, z; the outline runs from below upwards, [radius, height]. */
    lathe(outline:readonly (readonly [r:number,y:number])[],sides:number,key:MaterialKey,at:Pose={}){
      api.pose(at,()=>{
        const s=sheaf(key),seed=seedAt(0,outline[0][1],0),run=[0];for(let i=1;i<outline.length;i++)run.push(run[i-1]+Math.hypot(outline[i][0]-outline[i-1][0],outline[i][1]-outline[i-1][1]));const uv=laid(key,run[run.length-1],seed);
        // Sharp where the outline bends sharply: every stretch has corners of its own.
        for(let i=1;i<outline.length;i++){
          const [r1,y1]=outline[i-1],[r2,y2]=outline[i],l=Math.hypot(r2-r1,y2-y1);if(l<1e-5)continue;const nr=(y2-y1)/l,ny=(r1-r2)/l,soft=(j:number,own:readonly [number,number]):readonly [number,number]=>{const p=outline[j-1],q=outline[j];if(!p||!q)return own;const k=Math.hypot(q[0]-p[0],q[1]-p[1]);if(k<1e-5)return own;const o=[(q[1]-p[1])/k,(p[0]-q[0])/k] as const;return o[0]*own[0]+o[1]*own[1]>.72?[o[0]+own[0],o[1]+own[1]]:own;};
          const n1=soft(i-1,[nr,ny]),n2=soft(i+1,[nr,ny]);
          for(let k=0;k<=sides;k++){const w=k/sides*Math.PI*2,c=Math.cos(w),d=Math.sin(w),fold=1-Math.abs(2*k/sides-1),[u1,v1]=uv(run[i-1],fold*Math.PI*r1,Math.PI*Math.max(r1,r2)),[u2,v2]=uv(run[i],fold*Math.PI*r2,Math.PI*Math.max(r1,r2));
            const at=corner(s,c*r1,y1,d*r1,n1[0]*c,n1[1],n1[0]*d,u1,v1);corner(s,c*r2,y2,d*r2,n2[0]*c,n2[1],n2[0]*d,u2,v2);
            if(k){if(r1>1e-4){s.i.push(at-2,at-1,at);triangles++;}if(r2>1e-4){s.i.push(at-1,at+1,at);triangles++;}}}
        }
      });
    },
    /** A sheet of cloth, paper or net: `at(u,v)` for u and v from 0 to 1. Seen from both sides unless `one` is set. */
    sheet(nu:number,nv:number,at:(u:number,v:number)=>V,key:MaterialKey,one=false){
      const s=sheaf(key),q:V[]=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)q.push(at(i/nu,j/nv));const w=nu+1,seed=seedAt(...q[0]);
      const span=(p:V,o:V)=>Math.hypot(p[0]-o[0],p[1]-o[1],p[2]-o[2]),wide=span(q[0],q[nu])||span(q[nv*w],q[nv*w+nu])||1,high=span(q[0],q[nv*w])||1,uv=laid(key,high,seed);
      for(const face of one?[1]:[1,-1]){
        const o=s.p.length/3;
        for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
          const l=q[j*w+Math.max(0,i-1)],r=q[j*w+Math.min(nu,i+1)],u=q[Math.max(0,j-1)*w+i],d=q[Math.min(nv,j+1)*w+i],ax=r[0]-l[0],ay=r[1]-l[1],az=r[2]-l[2],bx=d[0]-u[0],by=d[1]-u[1],bz=d[2]-u[2];
          let nx=(ay*bz-az*by)*-face,ny=(az*bx-ax*bz)*-face,nz=(ax*by-ay*bx)*-face;const k=Math.hypot(nx,ny,nz)||1;nx/=k;ny/=k;nz/=k;const p=q[j*w+i],[tu,tv]=uv(j/nv*high,i/nu*wide,wide);corner(s,p[0],p[1],p[2],nx,ny,nz,tu,tv);
        }
        for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const c=o+j*w+i;if(face>0)s.i.push(c,c+w,c+1,c+1,c+w,c+w+1);else s.i.push(c,c+1,c+w,c+1,c+w+1,c+w);triangles+=2;}
      }
    },
    /** A wheel's rim, a hoop, the brim of a tub. */
    hoop(r:number,thick:number,key:MaterialKey,at:Pose={},around=fine?20:12,sides=fine?6:4){
      api.pose(at,()=>api.limb(Array.from({length:around+1},(_,i)=>{const w=i/around*Math.PI*2;return [Math.cos(w)*r,0,Math.sin(w)*r] as V;}),thick,sides,key,false));
    },
    /** A solid flat piece cut to an outline of points [x, y], `thick` in z. The outline runs against the clock and must be convex. */
    plate(outline:readonly (readonly [number,number])[],thick:number,key:MaterialKey,at:Pose={}){
      api.pose(at,()=>{
        const s=sheaf(key),seed=seedAt(outline[0][0],outline[0][1],0),x1=Math.min(...outline.map(p=>p[0])),x2=Math.max(...outline.map(p=>p[0])),y1=Math.min(...outline.map(p=>p[1])),y2=Math.max(...outline.map(p=>p[1])),flat=x2-x1>y2-y1,uv=laid(key,flat?x2-x1:y2-y1,seed),put=(p:readonly [number,number])=>flat?uv(p[0]-x1,p[1]-y1,y2-y1):uv(p[1]-y1,p[0]-x1,x2-x1);
        for(const side of [1,-1]){const o=s.p.length/3;outline.forEach((p,k)=>{const [u,v]=put(p);corner(s,p[0],p[1],side*thick/2,0,0,side,u,v);if(k>1)side>0?s.i.push(o,o+k-1,o+k):s.i.push(o,o+k,o+k-1);});triangles+=outline.length-2;}
        outline.forEach((p,k)=>{const q=outline[(k+1)%outline.length],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=(q[1]-p[1])/l,ny=(p[0]-q[0])/l,[u1,v1]=put(p),[u2,v2]=put(q),o=corner(s,p[0],p[1],thick/2,nx,ny,0,u1,v1);corner(s,p[0],p[1],-thick/2,nx,ny,0,u1,v1);corner(s,q[0],q[1],-thick/2,nx,ny,0,u2,v2);corner(s,q[0],q[1],thick/2,nx,ny,0,u2,v2);s.i.push(o,o+1,o+2,o,o+2,o+3);triangles+=2;});
      });
    },
    /** A point of this place in metres of the world. */
    world(p:V):V{a.set(...p).applyMatrix4(m);return [a.x,a.y,a.z];},
    /** Stops bodies and looks. Only whole quarter turns: walls of the rules lie along the axes. */
    block(px:number,pz:number,w:number,d:number,high:number){const [wx,,wz]=api.world([px,0,pz]);kit.block(wx,wz,t&1?d:w,t&1?w:d,high);},
    /** Hands everything over. */
    done(){
      for(const [key,s] of sheaves){if(!s.i.length)continue;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(s.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(s.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(s.t,2));g.setIndex(s.i);g.userData.surfaceUV='authored';kit.add(g,key);}
      sheaves.clear();
    },
  };
  return api;
}
export type Craft=ReturnType<typeof craft>;
/** The same line without corners, `parts` steps from one point to the next. */
export const flowing=(line:readonly V[],parts:number):V[]=>line.slice(1).flatMap((q,i)=>{
  const p=line[i],o=line[i-1]??p,r=line[i+2]??q;
  return Array.from({length:parts},(_,k)=>{const t=(k+1)/parts;return ([0,1,2] as const).map(n=>.5*(2*p[n]+(q[n]-o[n])*t+(2*o[n]-5*p[n]+4*q[n]-r[n])*t*t+(3*p[n]-o[n]-3*q[n]+r[n])*t*t*t)) as unknown as V;});
}).reduce<V[]>((all,p)=>(all.push(p),all),[line[0]]);
/** What hangs between two points, `sag` metres deep in the middle. */
export const slack=(p:V,q:V,sag:number,steps=6):V[]=>Array.from({length:steps+1},(_,i)=>{const t=i/steps,o=lerp(p,q,t);return [o[0],o[1]-sag*4*t*(1-t),o[2]] as V;});
export {ALL,NX,NY,NZ,PX,PY,PZ,lerp};
