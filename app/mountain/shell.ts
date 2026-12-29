import * as THREE from 'three';
import {DIR,type Dir} from '../corridor-plans.ts';
import {mountainGrade} from '../mountain-terrain.ts';
import {plankCrop} from '../timber-crop.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';

/** A point of a bay as somebody sees it who stands in the middle of the cell and looks at its wall: metres to the right, up from the floor, outwards. */
export type P=readonly [t:number,y:number,u:number];
/** The sides of a box: towards the room, away from it, its two ends, its top and its underside. */
export const F=1,B=2,L=4,R=8,T=16,U=32,ROUND=F|L|R,SHOWN=ROUND|T|U;
/** Metres of picture, the same measure the kit uses for these materials. */
const TILE:Partial<Record<MaterialKey,number>>={rock:1/2.7,concreteWall:1/2.16,concrete:1/3,rust:1/2.2,steel:.3,planks:1/1.5,earth:1,roofMetal:.42,linen:1};
/** A list of numbers that keeps its room when it is emptied. A mountain has eighteen thousand bays, and a new list for each of them kept the collector of memory busier than the builder. */
class Numbers<T extends Float32Array|Uint16Array>{
  list:T;length=0;constructor(list:T){this.list=list;}
  add(a:number,b:number,c?:number){
    if(this.length+3>this.list.length){const more=new (this.list.constructor as new(n:number)=>T)(this.list.length*2);more.set(this.list);this.list=more;}
    const {list}=this;list[this.length++]=a;list[this.length++]=b;if(c!==undefined)list[this.length++]=c;
  }
}
type Pile={position:Numbers<Float32Array>;uv:Numbers<Float32Array>;index:Numbers<Uint16Array>};
const spare:Pile[]=[];
/** How finely a face is cut where the ground climbs: twenty-metre slopes bend, and a longer plank would hang in the air at both ends. */
const BEND=2.05;
/** Collects the faces of one bay and hands them to the kit as one piece for every material. A bay of old was thirty boxes with all
 * their backs; here only what somebody can see is written, and nothing has to be lifted, measured and copied thirty times. */
export function shell(kit:Kit,cx:number,cz:number,dir:Dir=3,half=2.4){
  const [dx,dz]=DIR[dir],x=cx*4,z=cz*4,rx=-dz||0,rz=dx,piles=new Map<MaterialKey,Pile>();
  let climbs=false;for(let v=-half;v<=half+.01&&!climbs;v+=half/Math.ceil(half/2.4))climbs=mountainGrade(z+v)>0;
  const at=([t,y,u]:P):[number,number,number]=>[x+rx*t+dx*u,y,z+rz*t+dz*u];
  const pile=(m:MaterialKey)=>{let p=piles.get(m);if(!p)piles.set(m,p=spare.pop()??{position:new Numbers(new Float32Array(1536)),uv:new Numbers(new Float32Array(1024)),index:new Numbers(new Uint16Array(1024))});return p;};
  /** Pictures lie on a face by its world place, so that a wall runs on from bay to bay. */
  const picture=(m:MaterialKey,p:readonly number[],nx:number,ny:number,nz:number):[number,number]=>{
    const s=TILE[m]??1,ax=Math.abs(nx),ay=Math.abs(ny),az=Math.abs(nz);
    if(ay>Math.max(ax,az))return m==='planks'?[p[2]*s,p[0]*s]:[p[0]*s,p[2]*s];return ax>az?[p[2]*s,p[1]*s]:[p[0]*s,p[1]*s];
  };
  const write=(m:MaterialKey,p:readonly (readonly number[])[],uv:readonly (readonly number[])[]):void=>{
    if(climbs){
      const a=Math.abs(p[1][2]-p[0][2]),b=Math.abs(p[3][2]-p[0][2]),half=(i:number,j:number)=>[p[i].map((v,k)=>(v+p[j][k])/2),uv[i].map((v,k)=>(v+uv[j][k])/2)] as const;
      if(Math.max(a,b)>BEND){
        if(a>=b){const [e,eu]=half(0,1),[f,fu]=half(3,2);write(m,[p[0],e,f,p[3]],[uv[0],eu,fu,uv[3]]);write(m,[e,p[1],p[2],f],[eu,uv[1],uv[2],fu]);}
        else{const [e,eu]=half(1,2),[f,fu]=half(0,3);write(m,[p[0],p[1],e,f],[uv[0],uv[1],eu,fu]);write(m,[f,e,p[2],p[3]],[fu,eu,uv[2],uv[3]]);}
        return;
      }
    }
    const o=pile(m),n=o.position.length/3;for(let i=0;i<4;i++){o.position.add(p[i][0],p[i][1],p[i][2]);o.uv.add(uv[i][0],uv[i][1]);}
    // Two corners in one place make a triangle.
    if(p[0]!==p[1])o.index.add(n,n+1,n+2);if(p[2]!==p[3])o.index.add(n,n+2,n+3);
  };
  /** The same as `quad` where the ground is level, which is nearly everywhere: forty thousand faces, and not one list for them. */
  const flat=(m:MaterialKey,a:P,b:P,c:P,d:P)=>{
    const o=pile(m),n=o.position.length/3,put=(p:P)=>{o.position.add(x+rx*p[0]+dx*p[2],p[1],z+rz*p[0]+dz*p[2]);};put(a);put(b);put(c);put(d);
    const v=o.position.list,i=n*3,ex=v[i+6]-v[i],ey=v[i+7]-v[i+1],ez=v[i+8]-v[i+2],fx=v[i+9]-v[i+3],fy=v[i+10]-v[i+4],fz=v[i+11]-v[i+5],ax=Math.abs(ey*fz-ez*fy),ay=Math.abs(ez*fx-ex*fz),az=Math.abs(ex*fy-ey*fx),k=TILE[m]??1,up=ay>Math.max(ax,az),turned=up&&m==='planks'||!up&&ax>az;
    for(let q=0;q<4;q++){const e=i+q*3,s0=v[turned?e+2:e]*k,s1=v[up?turned?e:e+2:e+1]*k;o.uv.add(s0,s1);}
    if(a!==b)o.index.add(n,n+1,n+2);if(c!==d)o.index.add(n,n+2,n+3);
  };
  const s={
    kit,cx,cz,dir,at,climbs,mobile:kit.mobile,
    /** Four corners against the clock for whoever sees the face. */
    quad(m:MaterialKey,a:P,b:P,c:P,d:P,uv?:readonly (readonly number[])[]){
      if(!climbs&&!uv){flat(m,a,b,c,d);return;}
      const p=[at(a),at(b),at(c),at(d)];if(a===b)p[1]=p[0];if(c===d)p[3]=p[2];
      if(!uv){const [a0,b0,c0,d0]=p,ex=c0[0]-a0[0],ey=c0[1]-a0[1],ez=c0[2]-a0[2],fx=d0[0]-b0[0],fy=d0[1]-b0[1],fz=d0[2]-b0[2],nx=ey*fz-ez*fy,ny=ez*fx-ex*fz,nz=ex*fy-ey*fx;uv=p.map(q=>picture(m,q,nx,ny,nz));}
      write(m,p,uv);
    },
    /** A face of the wall at depth `u`. */
    face(m:MaterialKey,t0:number,t1:number,y0:number,y1:number,u:number){if(t1-t0>.002&&y1-y0>.002)s.quad(m,[t0,y0,u],[t1,y0,u],[t1,y1,u],[t0,y1,u]);},
    /** The same, but seen from outside the house. */
    outside(m:MaterialKey,t0:number,t1:number,y0:number,y1:number,u:number){if(t1-t0>.002&&y1-y0>.002)s.quad(m,[t1,y0,u],[t0,y0,u],[t0,y1,u],[t1,y1,u]);},
    /** A box by its middle: `w` along the wall, `h` high, `d` deep. */
    box(m:MaterialKey,t:number,y:number,u:number,w:number,h:number,d:number,faces=SHOWN){
      const t0=t-w/2,t1=t+w/2,y0=y-h/2,y1=y+h/2,u0=u-d/2,u1=u+d/2,wood=m==='wood',long=wood?(w>=h&&w>=d?0:h>=d?1:2):0;
      let crop:readonly [number,number]=[0,0],start=0,reach=0;
      if(wood){const [px,,pz]=at([t,y,u]),hash=Math.abs(Math.sin(px*12.99+y*37.7+pz*78.23)*43758.55)%1,size=[w,h,d][long];crop=plankCrop(hash);reach=Math.min(.93,Math.max(.12,size*.3));start=.5+(hash*3.7%1-.5)*(.93-reach);}
      const side=(a:P,b:P,c:P,d1:P)=>{
        if(!wood){s.quad(m,a,b,c,d1);return;}
        // A beam is one board of the photograph: its grain runs along it, whichever side one looks at.
        const mid=[t,y,u],full=[w,h,d],n=[0,1,2].find(i=>a[i]===b[i]&&b[i]===c[i])!,cross=n===long?(long+1)%3:3-n-long;
        s.quad(m,a,b,c,d1,[a,b,c,d1].map(p=>[start+(p[long]-mid[long])/full[long]*reach,(crop[0]+crop[1])/2+(p[cross]-mid[cross])/full[cross]*Math.min(crop[1]-crop[0],Math.max(full[cross]/1.5,.01))]));
      };
      if(faces&F)side([t0,y0,u0],[t1,y0,u0],[t1,y1,u0],[t0,y1,u0]);if(faces&B)side([t1,y0,u1],[t0,y0,u1],[t0,y1,u1],[t1,y1,u1]);
      if(faces&L)side([t0,y0,u1],[t0,y0,u0],[t0,y1,u0],[t0,y1,u1]);if(faces&R)side([t1,y0,u0],[t1,y0,u1],[t1,y1,u1],[t1,y1,u0]);
      if(faces&T)side([t0,y1,u0],[t1,y1,u0],[t1,y1,u1],[t0,y1,u1]);if(faces&U)side([t0,y0,u1],[t1,y0,u1],[t1,y0,u0],[t0,y0,u0]);
    },
    /** A net of points that share their corners: relief, vaults and heaps stay round. `i` runs to the right, `j` upwards (or away from the eye on a floor). */
    sheet(m:MaterialKey,columns:number,rows:number,point:(i:number,j:number)=>P,skip?:(i:number,j:number)=>boolean,lay?:(p:P,world:readonly number[])=>readonly [number,number]){
      const o=pile(m),n=o.position.length/3,k=TILE[m]??1;
      for(let j=0;j<=rows;j++)for(let i=0;i<=columns;i++){const p=point(i,j),w=at(p);o.position.add(w[0],w[1],w[2]);if(lay){const q=lay(p,w);o.uv.add(q[0],q[1]);}else o.uv.add((rx?w[0]:w[2])*k,p[1]*k);}
      for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){if(skip?.(i,j))continue;const a=n+j*(columns+1)+i,b=a+1,c=b+columns+1,d=a+columns+1;if((i+j)&1){o.index.add(a,b,d);o.index.add(b,c,d);}else{o.index.add(a,b,c);o.index.add(a,c,d);}}
    },
    /** A round bar from one point to another; its ends are open unless `cap` closes the first (1), the second (2) or both. */
    bar(m:MaterialKey,a:P,b:P,r:number,sides=6,r2=r,cap=0){
      const o=pile(m),n=o.position.length/3,d=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l=Math.hypot(...d)||1,w=d.map(v=>v/l),h=Math.abs(w[1])>.9?[1,0,0]:[0,1,0];
      let e=[w[1]*h[2]-w[2]*h[1],w[2]*h[0]-w[0]*h[2],w[0]*h[1]-w[1]*h[0]];const el=Math.hypot(...e);e=e.map(v=>v/el);const f=[w[1]*e[2]-w[2]*e[1],w[2]*e[0]-w[0]*e[2],w[0]*e[1]-w[1]*e[0]],k=TILE[m]??1,wood=m==='wood',turn=sides<6?Math.PI/sides:0;
      const crop=wood?plankCrop(Math.abs(Math.sin(a[0]*9.1+a[1]*3.3+cx*5.7+cz*7.9))%1):[0,0],reach=Math.min(.93,l*.3);
      for(const [p,q] of [[a,r],[b,r2]] as const)for(let i=0;i<=sides;i++){
        const g=turn+i/sides*Math.PI*2,c=Math.cos(g)*q,v=Math.sin(g)*q,pos=at([p[0]+e[0]*c+f[0]*v,p[1]+e[1]*c+f[1]*v,p[2]+e[2]*c+f[2]*v]);o.position.add(pos[0],pos[1],pos[2]);
        const j=1-Math.abs(2*i/sides-1);if(wood)o.uv.add(.5+((p===a?0:1)-.5)*reach,crop[0]+(crop[1]-crop[0])*j);else o.uv.add(i/sides*Math.PI*2*r*k,(p===a?0:l)*k);
      }
      // (t, y, u) is a left-handed frame seen from the middle of the cell, so the ring goes the other way round.
      for(let i=0;i<sides;i++){const p=n+i,q=p+sides+1;o.index.add(p,q,p+1);o.index.add(p+1,q,q+1);}
      for(const end of [1,2]as const)if(cap&end){
        const first=end===1?n:n+sides+1,c=o.position.length/3;
        for(let i=0;i<sides;i++){const j=(first+i)*3;const {list}=o.position;o.position.add(list[j],list[j+1],list[j+2]);o.uv.add(.3+.05*Math.cos(i),.8+.04*Math.sin(i));}
        for(let i=1;i+1<sides;i++)o.index.add(c,c+i+(end===1?0:1),c+i+(end===1?1:0));
      }
    },
    /** A flat round plate that looks into the room. */
    disc(m:MaterialKey,t:number,y:number,u:number,r:number,sides=10,rim=0){
      const o=pile(m),n=o.position.length/3,k=TILE[m]??1;
      for(let i=0;i<sides;i++){const g=i/sides*Math.PI*2,p=at([t+Math.cos(g)*r,y+Math.sin(g)*r,u]);o.position.add(p[0],p[1],p[2]);o.uv.add((rx?p[0]:p[2])*k,p[1]*k);if(rim){const q=at([t+Math.cos(g)*rim,y+Math.sin(g)*rim,u]);o.position.add(q[0],q[1],q[2]);o.uv.add((rx?q[0]:q[2])*k,q[1]*k);}}
      if(rim)for(let i=0;i<sides;i++){const a=n+i*2,b=n+(i+1)%sides*2;o.index.add(a,b,b+1);o.index.add(a,b+1,a+1);}else for(let i=1;i+1<sides;i++)o.index.add(n,n+i,n+i+1);
    },
    lamp(t:number,y:number,u:number,color:string,power=6){const [px,,pz]=at([t,y,u]);kit.fixture(px,y,pz,color,0,.12,power);},
    block(t:number,u:number,w:number,d:number,h=3.4){const [px,,pz]=at([t,0,u]);kit.block(px,pz,dx?d:w,dx?w:d,h);},
    /** Everything so far goes to the kit. */
    done(){
      for(const [m,o] of piles){
        if(o.index.length){
          const g=new THREE.BufferGeometry(),{position,uv,index}=o;g.setAttribute('position',new THREE.BufferAttribute(position.list.slice(0,position.length),3));g.setAttribute('uv',new THREE.BufferAttribute(uv.list.slice(0,uv.length),2));g.setIndex(new THREE.BufferAttribute(index.list.slice(0,index.length),1));
          g.userData.surfaceUV='authored';kit.add(g,m);
        }
        o.position.length=o.uv.length=o.index.length=0;spare.push(o);
      }
      piles.clear();
    },
  };
  return s;
}
export type Shell=ReturnType<typeof shell>;
/** Strokes of the few characters that a board on this mountain has to carry, on a square from -1 to 1: ends and thickness. */
const STROKES:Readonly<Record<string,readonly (readonly [x1:number,y1:number,x2:number,y2:number])[]>>={
  山:[[-.75,-.7,.75,-.7],[-.75,-.7,-.75,.15],[0,-.7,0,.85],[.75,-.7,.75,.15]],口:[[-.65,-.65,.65,-.65],[-.65,.65,.65,.65],[-.65,-.65,-.65,.65],[.65,-.65,.65,.65]],
  出:[[0,-.85,0,.85],[-.6,.05,.6,.05],[-.6,.05,-.6,.6],[.6,.05,.6,.6],[-.8,-.8,.8,-.8],[-.8,-.8,-.8,-.2],[.8,-.8,.8,-.2]],工:[[-.65,.65,.65,.65],[0,-.65,0,.65],[-.85,-.65,.85,-.65]],
  止:[[0,-.75,0,.85],[0,.15,.6,.15],[-.55,-.75,-.55,.3],[-.85,-.75,.85,-.75]],上:[[0,-.75,0,.85],[0,.2,.6,.2],[-.85,-.75,.85,-.75]],下:[[-.85,.7,.85,.7],[0,.7,0,-.85],[.05,.25,.5,-.1]],
  中:[[-.65,-.15,.65,-.15],[-.65,.5,.65,.5],[-.65,-.15,-.65,.5],[.65,-.15,.65,.5],[0,-.9,0,.9]],土:[[0,-.75,0,.8],[-.55,.2,.55,.2],[-.85,-.75,.85,-.75]],
  水:[[0,-.85,0,.85],[-.75,.3,-.2,.3],[-.2,.3,-.7,-.55],[.65,.5,.1,.15],[.1,.15,.8,-.6]],入:[[.05,.7,-.75,-.75],[-.1,.35,.8,-.75]],一:[[-.8,0,.8,0]],二:[[-.55,.4,.55,.4],[-.8,-.5,.8,-.5]],三:[[-.6,.6,.6,.6],[-.5,0,.5,0],[-.8,-.65,.8,-.65]],
  火:[[0,.85,-.1,-.05],[-.1,-.05,-.75,-.8],[-.05,0,.75,-.8],[-.6,.45,-.45,.05],[.6,.5,.35,.1]],木:[[0,-.85,0,.85],[-.75,.35,.75,.35],[0,.3,-.75,-.5],[0,.3,.75,-.5]],
};
/** Writes characters one below the other, brushed as flat strokes just before the board. */
export function letters(s:Shell,text:string,t:number,y:number,u:number,size:number,m:MaterialKey='black'){
  const n=text.length;for(let i=0;i<n;i++)for(const [x1,y1,x2,y2] of STROKES[text[i]]??[]){
    const k=size*.42,cy=y+((n-1)/2-i)*size,dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy)||1,a=.095*size,ex=dx/l,ey=dy/l,h=a*.5,p=(x:number,yy:number,along:number,across:number):P=>[t+x*k+ex*along*h-ey*across*h,cy+yy*k+ey*along*h+ex*across*h,u];
    s.quad(m,p(x1,y1,-1,-1),p(x2,y2,1,-1),p(x2,y2,1,1),p(x1,y1,-1,1),[[0,0],[1,0],[1,1],[0,1]]);
  }
}
