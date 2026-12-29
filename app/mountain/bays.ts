import {ALLOWED,type Turn,type Style} from './site.ts';
import {F,L,R,SHOWN,T,U,type P,type Shell} from './shell.ts';
import type {MaterialKey} from '../world-materials.ts';

/** One bay of wall, four metres long, seen from the cell it belongs to. */
export type Bay={s:Shell;
  /** Its own number for little decisions. */v:number;
  /** Plane of the wall, and how far something may stand out from it: whoever walks here brushes along `near`. */u:number;near:number;
  /** Metres behind the plane that may be hollowed; 0 where somebody can stand on the other side. */deep:number;
  /** Height at which wall and ceiling meet. In a drift the vault takes over there. */top:number;vault:boolean;
  l:Turn;r:Turn;/** World place of the bay's middle along its line, and a number for the line: relief runs on through both. */along:number;line:number;
  /** Written on a phone: fewer and larger faces. */low:boolean};
export type Hole=readonly [t0:number,t1:number,y0:number,y1:number];
/** Something that stands in a bay instead of its quiet wall. `deep`: metres it needs behind the plane. */
export type Special={id:string;deep:number;make:(b:Bay)=>void};
export type Works={style:Style;/** Two sorts of quiet wall. */quiet:(b:Bay,other:boolean)=>void;frame:(b:Bay)=>void;specials:readonly Special[];
  /** The wall over a door, from the head of its frame to the ceiling. */over:(b:Bay,from:number)=>void;
  /** Square post at corners and mouths. */post:MaterialKey};
/** Where a bay starts and ends: into a corner it runs on behind the wall that comes towards us, so that the two always meet. */
export const reach=(b:Bay):[number,number]=>[b.l==='in'?-2-ALLOWED:-2,b.r==='in'?2+ALLOWED:2];
/** A flat wall, with an opening if one is given. */
export function pane(b:Bay,m:MaterialKey,y0:number,y1:number,hole?:Hole,u=b.u){
  const [a,z]=reach(b),{s}=b;if(!hole){s.face(m,a,z,y0,y1,u);return;}
  const [t0,t1,h0,h1]=hole,lo=Math.max(y0,h0),hi=Math.min(y1,h1);s.face(m,a,t0,y0,y1,u);s.face(m,t1,z,y0,y1,u);s.face(m,t0,t1,y0,lo,u);s.face(m,t0,t1,hi,y1,u);
}
/** The inside of a hollow: both cheeks, sill, soffit and back. */
export function hollow(s:Shell,[t0,t1,y0,y1]:Hole,u0:number,u1:number,m:MaterialKey,back:MaterialKey|null=m,floor=y0>.02){
  s.quad(m,[t0,y0,u0],[t0,y0,u1],[t0,y1,u1],[t0,y1,u0]);s.quad(m,[t1,y0,u1],[t1,y0,u0],[t1,y1,u0],[t1,y1,u1]);
  s.quad(m,[t0,y1,u1],[t1,y1,u1],[t1,y1,u0],[t0,y1,u0]);s.quad(floor?m:'concrete',[t0,Math.max(y0,.002),u0],[t1,Math.max(y0,.002),u0],[t1,Math.max(y0,.002),u1],[t0,Math.max(y0,.002),u1]);
  if(back)s.face(back,t0,t1,y0,y1,u1);
}
/** A board nailed on, from one point to another, a little askew: its good side and the edge that faces the light. */
export function board(s:Shell,m:MaterialKey,a:P,b:P,h:number,thick=.03){
  const up=(p:P,q:number,u=0):P=>[p[0],p[1]+q,p[2]+u],k=h/2,l=Math.abs(b[0]-a[0]),c=((a[1]*7.3+b[1]*3.1)%1+1)%1*.8+.06,uv=m==='wood'?[[.1,c],[.1+Math.min(.85,l*.3),c],[.1+Math.min(.85,l*.3),c+.09],[.1,c+.09]]:undefined;
  s.quad(m,up(a,-k),up(b,-k),up(b,k),up(a,k),uv);s.quad(m,up(a,k),up(b,k),up(b,k,thick),up(a,k,thick),uv);s.quad(m,up(a,-k,thick),up(b,-k,thick),up(b,-k),up(a,-k),uv);
}
/** A flat frame round an opening. */
export function surround(s:Shell,m:MaterialKey,[t0,t1,y0,y1]:Hole,u:number,w:number,d:number,sill=true){
  for(const t of [t0-w/2,t1+w/2])s.box(m,t,(y0+y1)/2,u,w,y1-y0,d,F|L|R);s.box(m,(t0+t1)/2,y1+w/2,u,t1-t0+w*2,w,d,SHOWN);if(sill)s.box(m,(t0+t1)/2,y0-w/2,u,t1-t0+w*2,w,d,SHOWN);
}
/** A window of small panes: dark glass, now and then one that was mended with paper. */
export function glazed(s:Shell,[t0,t1,y0,y1]:Hole,u:number,columns:number,rows:number,bars:MaterialKey,v:number,lit:MaterialKey|null=null,proud=.03){
  const w=(t1-t0)/columns,h=(y1-y0)/rows;
  if(lit)s.face(lit,t0,t1,y0,y1,u);else{s.face('black',t0,t1,y0,y1,u);for(let k=0;k<2;k++){const q=(v>>>k*5)%(columns*rows),i=q%columns,j=Math.floor(q/columns);if(k===0||(v&64))s.face('linen',t0+i*w,t0+(i+1)*w,y0+j*h,y0+(j+1)*h,u-.004);}}
  for(let i=1;i<columns;i++)s.box(bars,t0+i*w,(y0+y1)/2,u-proud/2,.03,y1-y0,proud,s.mobile?F:F|L|R);for(let j=1;j<rows;j++)s.box(bars,(t0+t1)/2,y0+j*h,u-proud/2,t1-t0,.03,proud,s.mobile?F:F|T|U);
}
/** A hand wheel that looks into the room. */
export function wheel(s:Shell,t:number,y:number,u:number,r:number,m:MaterialKey='rust'){
  s.disc(m,t,y,u,r,s.mobile?8:12,r*.80);for(const a of [0,1,2]){const g=a*Math.PI/3+.3,c=Math.cos(g)*r*.82,v=Math.sin(g)*r*.82,w=.018,x=-Math.sin(g)*w,k=Math.cos(g)*w;s.quad(m,[t-c-x,y-v-k,u+.006],[t+c-x,y+v-k,u+.006],[t+c+x,y+v+k,u+.006],[t-c+x,y-v+k,u+.006]);}
  s.disc('steel',t,y,u-.012,r*.2,6);
}
/** A white dial with its hand. */
export function dial(s:Shell,t:number,y:number,u:number,r:number,hand:number){
  s.disc('black',t,y,u,r*1.16,s.mobile?8:12);s.disc('linen',t,y,u-.008,r,s.mobile?8:12);const c=Math.cos(hand),v=Math.sin(hand),w=r*.07;
  s.quad('black',[t+v*w,y-c*w,u-.013],[t+c*r*.85,y+v*r*.85,u-.013],[t+c*r*.85,y+v*r*.85,u-.013],[t-v*w,y+c*w,u-.013]);
}
/** Lumps of ore that rolled together: a heap with its foot at `y`, broken along one side by the wall behind it. */
export function heap(s:Shell,t:number,y:number,u:number,w:number,h:number,d:number,v:number,m:MaterialKey='rock'){
  const n=s.mobile?4:5,rough=(i:number,j:number)=>.5+.5*Math.sin(i*2.7+j*1.9+v%17);
  s.sheet(m,n,3,(i,j)=>{const x=i/n*2-1,z=j/3*2-1,q=Math.max(0,1-Math.max(Math.abs(x)**2.2,Math.abs(z)**2.2));return [t+x*w/2,y+h*q*(.62+.38*rough(i,j)),u+z*d/2];},undefined,(_,p)=>[p[0]*.9,p[2]*.9]);
}
/** A drum on end. */
export const drum=(s:Shell,t:number,u:number,r=.28,h=.85,m:MaterialKey='rust',y=0)=>{s.bar(m,[t,y,u],[t,y+h,u],r,s.mobile?7:10,r,2);for(const k of s.mobile?[]:[.34,.67])s.bar(m,[t,y+h*k-.02,u],[t,y+h*k+.02,u],r+.015,10,r+.015);};
