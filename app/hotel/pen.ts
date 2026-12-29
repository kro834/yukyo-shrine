import * as THREE from 'three';
import {NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import {DIR,type Dir} from '../corridor-plans.ts';
import type {Kit} from '../build-kit.ts';
import type {HotelArea} from '../hotel-layout.ts';
import type {MaterialKey} from '../world-materials.ts';
import {SHEET,type Print} from './papers.ts';

/** Faces of a box as one sees them from the room: front, left and right end, top, underside. */
export const F=1,L=2,R=4,T=8,B=16,/** The face that looks away: only a post has one. */O=32;
/** Half the thickness that a wall has for whoever walks into it. Nothing that is built here stands out farther. */
export const PROUD=.175;
/** From the front of the posts back to the paper. */
export const PAPER=.105;
/** How far a wall can go back between its posts: with a room behind it, with the mass of the house, inside a lining. */
export const DEPTH={thin:.135,deep:.58,lined:.56,flat:.135} as const;
export type Mode=keyof typeof DEPTH;
type Tint=readonly [r:number,g:number,b:number];
const linear=(hex:string):Tint=>{const c=new THREE.Color(hex);return [c.r,c.g,c.b];};
/** What the wings dye their paper and their runners in. */
export const DYE={sage:linear('#8f9a80'),wine:linear('#8a4a42'),russet:linear('#a96a56'),ochre:linear('#b0894e'),sand:linear('#b9a684'),rose:linear('#a87862'),moss:linear('#6f8068'),night:linear('#5d6b78')} as const;
export type Dye=keyof typeof DYE;

/** One rectangle that is written again and again: thousands of papers and prints need no geometry of their own. */
const quad=(()=>{
  const g=new THREE.BufferGeometry(),attribute=(n:number)=>new THREE.BufferAttribute(new Float32Array(4*n),n);
  g.setAttribute('position',attribute(3));g.setAttribute('normal',attribute(3));g.setAttribute('uv',attribute(2));g.setAttribute('color',attribute(3));g.setIndex([0,1,2,0,2,3]);g.boundingBox=new THREE.Box3();return g;
})();
type V3=readonly [number,number,number];
const bare=(()=>{const g=new THREE.BufferGeometry();for(const n of ['position','normal','uv'])g.setAttribute(n,quad.getAttribute(n));g.setIndex(quad.index);g.boundingBox=quad.boundingBox;return g;})();
/** Writes four corners, counter-clockwise as one looks at them, straight into the batch. */
export function sheet(kit:Kit,key:MaterialKey,corners:readonly [V3,V3,V3,V3],n:V3,uv:readonly number[],tint?:Tint){
  const [r,g,b]=tint??[1,1,1];
  const a=quad.attributes,p=a.position.array as Float32Array,m=a.normal.array as Float32Array,u=a.uv.array as Float32Array,c=a.color.array as Float32Array,{min,max}=quad.boundingBox!;min.set(Infinity,Infinity,Infinity);max.set(-Infinity,-Infinity,-Infinity);
  for(let i=0;i<4;i++){const [x,y,z]=corners[i];p[i*3]=x;p[i*3+1]=y;p[i*3+2]=z;m[i*3]=n[0];m[i*3+1]=n[1];m[i*3+2]=n[2];u[i*2]=uv[i*2];u[i*2+1]=uv[i*2+1];c[i*3]=r;c[i*3+1]=g;c[i*3+2]=b;
    min.x=Math.min(min.x,x);min.y=Math.min(min.y,y);min.z=Math.min(min.z,z);max.x=Math.max(max.x,x);max.y=Math.max(max.y,y);max.z=Math.max(max.z,z);}
  kit.batch.geometry(key,tint?quad:bare);
}
export type BayOptions={mode:Mode;area:HotelArea;/** Height of the ceiling along this wall. */h:number;/** Height of the floor over the ground storey. */floor?:number;/** Inside the lining of a tight passage: 1.36 m from the middle instead of 1.82. */lined?:boolean;room?:boolean;/** Where the wall goes on over its ceiling. */tall?:number};
/** One bay of wall as one sees it from the middle of its cell: `t` metres to the right, `y` up, `d` into the wall, counted from
 * the front of its posts. */
export function bayPen(kit:Kit,cx:number,cz:number,dir:Dir,{mode,area,h,floor=0,lined=false,room=false,tall=0}:BayOptions){
  const [dx,dz]=DIR[dir],rx=-dz||0,rz=dx,X=cx*4,Z=cz*4,front=lined?1.367:2-PROUD,sideways=(x:number,z:number)=>x>0?PX:x<0?NX:z>0?PZ:NZ,yaw=Math.atan2(-dx,-dz);
  const face=[0,sideways(-dx,-dz),sideways(-rx,-rz),sideways(rx,rz),sideways(dx,dz)],map=(f:number)=>(f&F?face[1]:0)|(f&L?face[2]:0)|(f&R?face[3]:0)|(f&T?PY:0)|(f&B?NY:0)|(f&O?face[4]:0);
  // Before a door and on the wall at the end of a view others have built up to the face of a flat wall: there everything lies in three centimetres.
  const press=mode==='flat'?.28:1,normal:V3=[-dx||0,0,-dz||0];
  const at=(t:number,y:number,d:number):[number,number,number]=>[X+rx*t+dx*(front+d),floor+y,Z+rz*t+dz*(front+d)];
  const pen={
    kit,cx,cz,dir,area,mode,h,floor,front,press,at,lined,room,tall,plain:kit.mobile,/** How far it goes back. */deep:DEPTH[mode] as number,
    /** From the left to the right, from below to above, from the front to the back. */
    box(t0:number,t1:number,y0:number,y1:number,d0:number,d1:number,key:MaterialKey,faces=F){
      // Below a raised hand nothing comes farther into the way than the wall that a body stops at.
      if(y0<2.8)d0=Math.max(d0,lined?-.006:-.022);if(d1<=d0)d1=d0+.004;
      const t=(t0+t1)/2,u=front+(d0+d1)/2,w=t1-t0,d=d1-d0;if(w<=0||y1-y0<=0)return;
      if(key==='hotelOak'&&y1-y0>2.5*w&&y1<4){
        // A post is sawn along the tree: its grain runs up, not across.
        const s=.35,a=(y0+cx*.7)*s,b=(y1+cx*.7)*s,q=(cz*.31+t*.9)*s,grain=(x:number)=>[a,q,a,q+x*s,b,q+x*s,b,q],e:V3=[rx,0,rz],back:V3=[-rx||0,0,-rz||0];
        if(faces&F)sheet(kit,key,[at(t0,y0,d0),at(t1,y0,d0),at(t1,y1,d0),at(t0,y1,d0)],normal,grain(w));if(faces&L)sheet(kit,key,[at(t0,y0,d1),at(t0,y0,d0),at(t0,y1,d0),at(t0,y1,d1)],back,grain(d));if(faces&R)sheet(kit,key,[at(t1,y0,d0),at(t1,y0,d1),at(t1,y1,d1),at(t1,y1,d0)],e,grain(d));
        faces&=~(F|L|R);if(!faces)return;
      }
      kit.box(X+rx*t+dx*u,floor+(y0+y1)/2,Z+rz*t+dz*u,dx?d:w,y1-y0,dx?w:d,key,map(faces));
    },
    /** Paper by the metre. The pattern runs through from bay to bay. */
    paper(t0:number,t1:number,y0:number,y1:number,d:number,dye:Dye){
      if(t1-t0<=.004||y1-y0<=.004)return;const along=rx?X*rx:Z*rz,a=(along+t0)/.6,b=(along+t1)/.6,lo=y0/.6,hi=y1/.6;sheet(kit,'hotelPaper',[at(t0,y0,d),at(t1,y0,d),at(t1,y1,d),at(t0,y1,d)],normal,[a,lo,b,lo,b,hi,a,hi],DYE[dye]);
    },
    /** A piece of the printed sheet. */
    print(t:number,y:number,w:number,h:number,d:number,[x,v,pw,ph]:Print,dim=1){
      const a=(x+.6)/SHEET,b=(x+pw-.6)/SHEET,top=1-(v+.6)/SHEET,low=1-(v+ph-.6)/SHEET;sheet(kit,'hotelPrint',[at(t-w/2,y-h/2,d),at(t+w/2,y-h/2,d),at(t+w/2,y+h/2,d),at(t-w/2,y+h/2,d)],normal,[a,low,b,low,b,top,a,top],[dim,dim,dim]);
    },
    /** The same, lying on something. */
    lay(t:number,y:number,d:number,w:number,l:number,[x,v,pw,ph]:Print){const a=x/SHEET,b=(x+pw)/SHEET,top=1-v/SHEET,low=1-(v+ph)/SHEET;sheet(kit,'hotelPrint',[at(t-w/2,y,d-l/2),at(t+w/2,y,d-l/2),at(t+w/2,y,d+l/2),at(t-w/2,y,d+l/2)],[0,1,0],[a,low,b,low,b,top,a,top],[1,1,1]);},
    /** Any geometry, modelled as one looks at it: x to the right, y up, z towards the room; `t`,`y`,`d` say where its origin lies. */
    put(g:THREE.BufferGeometry,t:number,y:number,d:number,key:MaterialKey){const [x,py,z]=at(t,y,d);kit.add(g.rotateY(yaw).translate(x,py,z),key);},
    round(t:number,y0:number,y1:number,d:number,below:number,above:number,key:MaterialKey,sides=10,open=true){pen.put(new THREE.CylinderGeometry(above,below,y1-y0,kit.mobile?Math.max(5,sides>>1):sides,1,open),t,(y0+y1)/2,d,key);},
    /** Light that the map of lamps carries on. It is cast from before the wall, or the wall itself would stand in its way. */
    lamp(t:number,y:number,color:string,power=6.5){const [x,py,z]=at(t,y,lined?-.10:-.12);kit.fixture(x,py,z,color,floor||kit.floor,0,power);},
  };
  return pen;
}
export type BayPen=ReturnType<typeof bayPen>;
