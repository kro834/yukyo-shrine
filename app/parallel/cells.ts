import * as THREE from 'three';
import {DIR} from '../corridor-plans.ts';
import {parallelHeight,parallelOpen,type ParallelArea} from '../parallel-world.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {Cell} from '../shrine-layout.ts';
import type {MaterialKey} from '../world-materials.ts';
import {bayAt,type Bay} from './bays.ts';
import {footing,pier} from './below.ts';
import {DRESSES} from './dress.ts';
import {CROWN,SPRING,vaulted} from './face.ts';

/** Floors and ceilings of the parallel house. `a` runs along the walk and `s` across it; where ways meet, `a` is z. */
const FLOOR:Readonly<Record<ParallelArea,MaterialKey>>={office:'parallelCarpet',hotel:'parallelCarpet',pool:'parallelTiles',station:'parallelTiles',service:'concrete',home:'planks',arcade:'concrete',bridge:'concrete',garden:'earth'};
/** What the edge of a step is made of: the eye counts the treads by it, on the way up as on the way down. */
const NOSE:Readonly<Record<ParallelArea,MaterialKey>>={office:'parallelCeiling',hotel:'hotelBrass',pool:'parallelBlue',station:'candyYellow',service:'candyYellow',home:'hotelOak',arcade:'parallelTiles',bridge:'steel',garden:'parallelTiles'};
type Lay=ReturnType<typeof layOf>;
function layOf(kit:Kit,c:Cell,bay:Bay){
  const x=c.x*4,z=c.z*4,turned=bay.run===1,ALONG=turned?PX|NX:PZ|NZ,ACROSS=turned?PZ|NZ:PX|NX;
  return {kit,c,bay,h:parallelHeight(c.kind),fine:!kit.mobile,ALONG,ACROSS,/** The side of a box that looks towards the middle from +s or −s. */inner:(s:number)=>turned?s>0?NZ:PZ:s>0?NX:PX,
    box(s:number,y:number,a:number,w:number,h:number,l:number,key:MaterialKey,faces=ALL){kit.box(x+(turned?a:s),y,z+(turned?s:a),turned?l:w,h,turned?w:l,key,faces);},
    /** Modelled with x across the walk, y up and z along it. */
    put(g:THREE.BufferGeometry,key:MaterialKey){kit.add((turned?g.rotateY(Math.PI/2):g).translate(x,0,z),key);},
    lamp(s:number,y:number,a:number,color:string,power=6){kit.fixture(x+(turned?a:s),y,z+(turned?s:a),color,0,.05,power);}};
}
/** A strip of another floor down the middle of the walk; where ways meet, a square with an arm to every way that goes on. */
function runner(l:Lay,w:number,key:MaterialKey,y=.006,offset=0){
  if(l.bay.run>=0){l.box(offset,y/2,0,w,y,4,key,PY);return;}
  l.box(0,y/2,0,w,y,w,key,PY);const arm=2-w/2,m=(2+w/2)/2;DIR.forEach(([dx,dz],d)=>{const e=l.bay.edges[d];if(e==='open'||e==='door')l.kit.box(l.c.x*4+dx*m,y/2,l.c.z*4+dz*m,dx?arm:w,y,dx?w:arm,key,PY);});
}
const FLOORING:Partial<Record<ParallelArea,(l:Lay)=>void>>={
  hotel(l){runner(l,1.72,'hotelBrass',.005);runner(l,1.64,'parallelVelvet',.010);},
  // A gutter with a grating runs along both walls of the bath.
  pool(l){if(l.bay.run>=0)for(const s of [-1,1])l.box(s*1.16,.003,0,.16,.006,4,'parallelBlue',PY);},
  station(l){if(l.bay.run<0)return;const s=l.bay.lined?.86:1.18;l.box(s,.003,0,.30,.006,4,'candyYellow',PY);if(l.fine)for(const v of [-.09,0,.09])l.box(s+v,.008,0,.03,.004,3.9,'concrete',PY);},
  service(l){if(l.bay.run<0)return;l.box(-.55,.003,0,.44,.006,4,'black',PY);const n=l.fine?14:7;for(let i=0;i<n;i++)l.box(-.55,.008,-2+(i+.5)*4/n,.44,.004,4/n*.45,'steel',PY);},
  arcade(l){runner(l,1.9,'parallelTiles');},
  office(l){if(l.bay.special>=0&&l.bay.run>=0)for(const s of [-1,1])l.box(0,.003,s*.62,4,.006,.05,'steel',PY);},
};
const SIX=6;
/** Six level treads, at the height that the slope has in their middle, so that nobody's feet are ever far off the ground they
 * think they walk on. Every nose is of another stuff than the tread: without it a climb is one dark board after the other. */
function treads(l:Lay){
  const {kit,c,bay}=l,{relief}=kit.layout,plane=relief.plane(c.x,c.z),x=c.x*4,z=c.z*4,ex=plane(x+2,z)-plane(x-2,z),alongX=Math.abs(ex)>.5,climb=alongX?ex:plane(x,z+2)-plane(x,z-2),up=climb>0?1:-1,rise=Math.abs(climb)/SIX,run=4/SIX,key=FLOOR[bay.area],nose=NOSE[bay.area],rug=bay.area==='hotel';
  const front=alongX?up>0?NX:PX:up>0?NZ:PZ,put=(t:number,y:number,w:number,h:number,m:MaterialKey,faces:number,wide=4)=>kit.box(x+(alongX?t:0),y,z+(alongX?0:t),alongX?w:wide,h,alongX?wide:w,m,faces);
  for(let i=0;i<=SIX;i++){
    const t=(-2+(i+.5)*run)*up,at=i<SIX?t:2*up,high=plane(x+(alongX?at:0),z+(alongX?0:at)),h=i&&i<SIX?rise:rise/2,edge=(-2+i*run)*up;
    kit.level(high);if(i<SIX){put(t,-.02,run,.04,key,PY);if(rug)put(t,-.01,run,.032,'parallelVelvet',PY|front,1.64);put(edge+up*.03,-.012,.075,.034,nose,PY|front);}
    put(edge+up*.01,-h/2-.01,.02,h+.02,key,front);
  }
  kit.stand(c.x,c.z);
}
const steep=(kit:Kit,c:Cell)=>{const p=kit.layout.relief.plane(c.x,c.z),x=c.x*4,z=c.z*4;return Math.abs(p(x+2,z)-p(x-2,z))>.501||Math.abs(p(x,z+2)-p(x,z-2))>.501;};

/** The barrel over a straight piece of bath or platform, and what closes it towards a higher ceiling. */
function barrel(l:Lay,base:number,rise:number,key:MaterialKey,ribs:MaterialKey|null){
  const n=l.fine?14:8,arc=(i:number,grow=0)=>{const a=Math.PI*(1-i/n);return [Math.cos(a)*(2-grow),base+Math.sin(a)*(rise-grow)] as const;},p:number[]=[],nn:number[]=[],uv:number[]=[],ix:number[]=[];
  for(let i=0;i<=n;i++){const [s,y]=arc(i),a=Math.PI*(1-i/n),nx=-Math.cos(a)*rise,ny=-Math.sin(a)*2,k=Math.hypot(nx,ny);for(const v of [-2,2]){p.push(s,y,v);nn.push(nx/k,ny/k,0);uv.push(i/n*5.0*.5,v*.5);}}
  for(let i=0;i<n;i++){const k=i*2;ix.push(k,k+2,k+1,k+1,k+2,k+3);}
  l.put(mesh(p,nn,uv,ix),key);
  // The ribs need a real grain: where all corners share one point of the picture, its relief has no direction and turns black.
  if(ribs){const r:number[]=[],m:number[]=[],w:number[]=[],j:number[]=[];for(const v of l.fine?[-1,1]:[0])for(let i=0;i<n;i++){const A=arc(i,.05),B=arc(i+1,.05),k=r.length/3,a=Math.PI*(1-(i+.5)/n);for(const [q,e] of [[A,-.09],[A,.09],[B,-.09],[B,.09]] as const){r.push(q[0],q[1],v+e);m.push(-Math.cos(a),-Math.sin(a),0);w.push(e*.5,(q===A?i:i+1)*.12);}j.push(k,k+2,k+1,k+1,k+2,k+3);}l.put(mesh(r,m,w,j),ribs);}
  // Towards a flat, higher ceiling the end of the barrel is a wall with a round hole.
  const {layout}=l.kit;for(const side of [-1,1]){
    const [dx,dz]=l.bay.run===1?[side,0]:[0,side],o=layout.grid.get((l.c.x+dx)+','+(l.c.z+dz));if(!o||parallelOpen(o.kind)||parallelHeight(o.kind)<4)continue;const b=bayAt(layout,l.kit.seed,o);if(vaulted(o,b)&&b.run===l.bay.run)continue;
    const q:number[]=[],m:number[]=[],w:number[]=[],j:number[]=[];for(let i=0;i<=n;i++){const [s,y]=arc(i);q.push(s,y,side*1.99,s,l.h+.02,side*1.99);m.push(0,0,side,0,0,side);w.push(s*.5,y*.5,s*.5,l.h*.5);}
    for(let i=0;i<n;i++){const k=i*2;if(side>0)j.push(k,k+2,k+1,k+1,k+2,k+3);else j.push(k,k+1,k+2,k+2,k+1,k+3);}l.put(mesh(q,m,w,j),key);
  }
}
function mesh(p:number[],n:number[],uv:number[],i:number[]){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(i);g.userData.surfaceUV='authored';return g;}
const CEILING:Partial<Record<ParallelArea,(l:Lay)=>void>>={
  office(l){
    const {h,bay,fine}=l,hole=bay.special===4&&!bay.sloping;
    if(hole){
      // Here the tiles have been taken down and not put back: one sees how little there is above them.
      const w=1.0,a=1.0,up=3.62;for(const s of [-1,1]){l.box(s*(1+w/2),h+.02,0,2-w,.04,4,'parallelCeiling',NY);l.box(0,h+.02,s*(1+a/2),2*w,.04,2-a,'parallelCeiling',NY);l.box(s*(w+.01),(h+up)/2,0,.02,up-h,2*a,'black',l.inner(s));l.box(0,(h+up)/2,s*(a+.01),2*w,up-h,.02,'black',l.ALONG);}
      l.box(0,up+.02,0,2*w,.04,2*a,'black',NY);l.box(.30,3.28,0,.62,.36,2*a,'steel',NY|l.ACROSS);l.box(-.55,3.18,0,.26,.05,2*a,'steel',NY|l.ACROSS);for(const s of fine?[-.62,-.55,-.47]:[-.55])l.box(s,3.225,0,.035,.04,2*a,s===-.55?'candyRed':'black',l.ACROSS);
      l.box(-.18,3.04,.1,.05,.05,1.3,'coolLight',NY|l.ACROSS);for(const [s,b] of [[-1,-1],[1,1]])l.box(s*(w-.04),h+.01,b*.0,.06,.03,2*a,'steel',NY);
      l.box(0,(h+up)/2+.2,0,2*w+.2,up-h+.2,2*a+.2,'concreteWall',ALL&~NY);
    }else l.box(0,h+.02,0,4,.04,4,'parallelCeiling',NY);
    for(let i=0;i<4;i++){const v=-2+i;if(!fine&&i&1)continue;if(hole&&Math.abs(v)<1)continue;l.box(v,h-.004,0,.026,.012,4,'steel',NY);l.box(0,h-.006,v,4,.012,.026,'steel',NY);}
  },
  hotel(l){
    // Low over the walls and high over the walk. The step between the two is where the light comes from.
    const {bay,fine}=l,low=3.32,high=l.h,b=1.12,glow:MaterialKey=bay.special>=0||bay.run<0?'light':'hotelBrass',x=l.c.x*4,z=l.c.z*4;l.box(0,high+.02,0,bay.run<0?4:2*b,.04,4,'parallelCeiling',NY);
    if(bay.run>=0){for(const s of [-1,1]){l.box(s*(2+b)/2,low+.02,0,2-b,.04,4,'parallelPaint',NY);l.box(s*(b+.02),(low+high)/2,0,.04,high-low,4,'parallelPaint',l.inner(s));l.box(s*(b-.012),low+.05,0,.024,.045,4,glow,l.inner(s));if(fine)l.box(s*(b-.03),high-.03,0,.06,.06,4,'hotelOak',l.inner(s)|NY);}return;}
    for(const sx of [-1,1])for(const sz of [-1,1]){l.kit.box(x+sx*(2+b)/2,low+.02,z+sz*(2+b)/2,2-b,.04,2-b,'parallelPaint',NY);l.kit.box(x+sx*(b+.02),(low+high)/2,z+sz*(2+b)/2,.04,high-low,2-b,'parallelPaint',sx>0?NX:PX);l.kit.box(x+sx*(2+b)/2,(low+high)/2,z+sz*(b+.02),2-b,high-low,.04,'parallelPaint',sz>0?NZ:PZ);}
    DIR.forEach(([dx,dz],d)=>{const shut=bay.edges[d]!=='open',m=(2+b)/2;if(shut){l.kit.box(x+dx*m,low+.02,z+dz*m,dx?2-b:2*b,.04,dx?2*b:2-b,'parallelPaint',NY);l.kit.box(x+dx*(b+.02),(low+high)/2,z+dz*(b+.02),dx?.04:2*b,high-low,dx?2*b:.04,'parallelPaint',dx>0?NX:dx<0?PX:dz>0?NZ:PZ);l.kit.box(x+dx*(b-.012),low+.05,z+dz*(b-.012),dx?.024:2*b,.045,dx?2*b:.024,glow,dx>0?NX:dx<0?PX:dz>0?NZ:PZ);}});
  },
  pool(l){
    if(vaulted(l.c,l.bay)){barrel(l,SPRING,CROWN,'parallelCeiling',l.bay.special>=0?'parallelBlue':'parallelTiles');return;}
    // Where ways meet, a roof of glass with the night on it.
    glass(l,'parallelTiles');
  },
  station(l){if(vaulted(l.c,l.bay)){barrel(l,SPRING,CROWN,l.bay.quiet?'parallelCeiling':'parallelTiles','steel');return;}l.box(0,l.h+.02,0,4,.04,4,'parallelCeiling',NY);for(const v of l.fine?[-1.5,-.5,.5,1.5]:[-1,1])l.box(0,l.h-.08,v,4,.16,.12,'steel',NY|l.ALONG);},
  service(l){
    const {h,fine}=l;l.box(0,h+.02,0,4,.04,4,'concrete',NY);if(l.bay.run<0){for(const v of [-1,1])l.box(v,h-.14,0,.22,.28,4,'steel',NY|l.ACROSS);return;}
    // The duct hangs to one side and changes over at every special bay.
    const s=l.bay.quiet?.62:-.62;if(l.bay.special>=0)l.box(0,h-.17,0,1.9,.30,.9,'steel',NY|l.ALONG|l.ACROSS);else l.box(s,h-.17,0,.62,.30,4,'steel',NY|l.ACROSS);if(fine)for(const a of [-1.3,1.3])l.box(l.bay.special>=0?0:s,h-.17,a,.70,.34,.05,'steel',NY|l.ALONG|l.ACROSS);
    for(const [t,r,key] of [[1.30,.07,'rust'],[1.50,.05,'steel'],[-1.42,.05,'candyRed']] as const)l.put(new THREE.CylinderGeometry(r,r,4,fine?8:5,1,true).rotateX(Math.PI/2).translate(t,h-.30,0),key);
  },
  home(l){const {h,fine}=l;l.box(0,h+.02,0,4,.04,4,'planks',NY);for(const a of fine?[-1.6,-.8,0,.8,1.6]:[-1,1])l.box(0,h-.02,a,4,.04,.05,'hotelOak',NY|(fine?l.ALONG:0));if(l.bay.run<0)for(const s of [-1,1])l.box(s*1.0,h-.045,0,.09,.09,4,'hotelOak',NY|l.ACROSS);},
  arcade(l){if(l.bay.run>=0&&l.c.section!=='hall'&&!l.bay.room){barrel(l,3.06,.60,'parallelWindow','steel');return;}glass(l,'steel');},
};
/** Panes in a frame over a crossing. */
function glass(l:Lay,frame:MaterialKey){const {h,fine}=l;l.box(0,h+.02,0,4,.04,4,'parallelWindow',NY);for(const v of fine?[-1,0,1]:[0]){l.box(v,h-.05,0,.07,.10,4,frame,NY|l.ACROSS);l.box(0,h-.045,v,4,.09,.07,frame,NY|l.ALONG);}for(const s of [-1,1]){l.box(s*1.9,h-.10,0,.2,.20,4,frame,NY|l.inner(s));l.box(0,h-.095,s*1.9,4,.19,.2,frame,NY|l.ALONG);}}
/** The lamp of a stretch that has no wall to bear it: between columns, and where four ways meet. */
const OVERHEAD:Partial<Record<ParallelArea,(l:Lay,color:string)=>void>>={
  office(l,color){l.box(.55,l.h-.03,.5,1.24,.06,.62,'steel',NY|l.ACROSS|l.ALONG);l.box(.55,l.h-.064,.5,1.12,.012,.50,'coolLight',NY);l.lamp(.55,l.h-.16,.5,color);},
  hotel(l,color){const n=l.fine?16:9;l.put(new THREE.CylinderGeometry(.42,.36,.20,n,1,true).translate(0,3.44,0),'light');l.put(new THREE.CircleGeometry(.36,n).rotateX(Math.PI/2).translate(0,3.34,0),'light');for(const y of [3.545,3.345])l.put(new THREE.TorusGeometry(y>3.4?.42:.36,.016,4,n).rotateX(Math.PI/2).translate(0,y,0),'hotelBrass');l.box(0,3.62,0,.04,.16,.04,'hotelBrass',l.ACROSS|l.ALONG);l.lamp(0,3.26,0,color);},
  service(l,color){const s=.98;l.box(s,l.h-.14,.6,.14,.28,.14,'steel');l.put(new THREE.SphereGeometry(.10,l.fine?12:8,l.fine?8:5).translate(s,l.h-.36,.6),'light');l.lamp(s,l.h-.42,.6,color);},
  home(l,color){const n=l.fine?20:12;l.put(new THREE.TorusGeometry(.24,.035,l.fine?7:5,n).rotateX(Math.PI/2).translate(.5,3.0,.5),'light');l.box(.5,3.08,.5,.30,.05,.30,'hotelOak');l.box(.5,3.17,.5,.02,.16,.02,'black',l.ACROSS|l.ALONG);l.lamp(.5,2.94,.5,color);},
};
/** Two tubes on a tray, off the middle: for baths, platforms and the street of shops. */
const tubes=(l:Lay,color:string)=>{const y=l.h-.62;l.box(.7,y+.07,0,.30,.05,1.9,'steel',ALL);for(const s of [-.08,.08])l.box(.7+s,y+.02,0,.05,.05,1.8,'coolLight',NY|l.ACROSS);if(l.fine)for(const a of [-.7,.7])l.box(.7,(y+l.h)/2+.04,a,.015,l.h-y-.08,.015,'steel',l.ACROSS|l.ALONG);l.lamp(.7,y-.05,0,color);};

function walkFloor(l:Lay){
  const {kit,c,bay,fine}=l,x=c.x*4,z=c.z*4,garden=bay.area==='garden',along=bay.run;let sides=PY|NY;DIR.forEach((_,d)=>{if(bay.edges[d]!=='open')sides|=[PX,NX,PZ,NZ][d];});
  kit.box(x,-.18,z,4,.36,4,garden?'earth':'concrete',sides);pier(kit,c,along);
  if(garden){runner(l,1.5,'parallelTiles',.02);if(bay.special>=0&&along>=0)for(const s of [-1,1])l.box(s*1.32,.022,0,.70,.044,3.4,'moss',PY|l.ALONG|l.ACROSS);return;}
  // The marks of a road: a line at each side, a broken one between them, and the steel comb where two pieces of the walk meet.
  if(along<0){for(const v of fine?[-1.1,-.55,0,.55,1.1]:[-.8,0,.8])l.box(v,.004,0,.26,.008,2.2,'parallelCeiling',PY);return;}
  for(const s of [-1,1])l.box(s*1.52,.004,0,.09,.008,4,'parallelCeiling',PY);l.box(0,.004,0,.12,.008,1.9,'parallelCeiling',PY);
  if(bay.special>=0){l.box(0,.005,1.86,3.6,.010,.20,'steel',PY);if(fine)for(let i=0;i<9;i++)l.box(-1.6+i*.4,.012,1.86,.14,.004,.14,'black',PY);}
}
/** A walk that has no rail to bear its lamp has it on a low post, in a corner behind which nothing goes on. Where even that is
 * missing, the light lies in the ground. */
function bollard(kit:Kit,c:Cell){
  const at=([[1,1],[-1,1],[1,-1],[-1,-1]] as const).find(([sx,sz])=>!kit.layout.grid.has((c.x+sx)+','+(c.z+sz))),x=c.x*4,z=c.z*4;
  if(!at){kit.box(x,.012,z,.62,.024,.62,'steel',PY);kit.box(x,.022,z,.50,.012,.50,'light',PY);kit.fixture(x,.62,z,'#e8cfa4',0,.05,5);return;}
  const [sx,sz]=at;kit.box(x+sx*1.915,.42,z+sz*1.915,.16,.84,.16,'concreteWall');kit.box(x+sx*1.915,.92,z+sz*1.915,.18,.16,.18,'light');kit.fixture(x+sx*1.76,1.0,z+sz*1.76,'#e8cfa4',0,.05,6);
}
/** Floor, ceiling and lamp of one cell. A wall that bears the lamp hangs it itself. */
export function layCell(kit:Kit,c:Cell){
  const bay=bayAt(kit.layout,kit.seed,c),l=layOf(kit,c,bay),climbs=steep(kit,c);
  if(parallelOpen(c.kind)){
    if(climbs)treads(l);else walkFloor(l);
    if(bay.lit&&bay.front<0)bollard(kit,c);
    return;
  }
  if(climbs)treads(l);else{kit.box(c.x*4,-.18,c.z*4,4,.36,4,FLOOR[bay.area],PY);FLOORING[bay.area]?.(l);}
  CEILING[bay.area]?.(l);kit.box(c.x*4,l.h+.18,c.z*4,4,.04,4,'concrete',PY);
  if(bay.lit&&bay.front<0)(OVERHEAD[bay.area]??tubes)(l,DRESSES[bay.area]!.color);
  // Where a door or a way leads out onto a walk, no wall goes down into the water: the sill does.
  bay.edges.forEach((e,d)=>{const [dx,dz]=DIR[d],n=kit.layout.grid.get((c.x+dx)+','+(c.z+dz));if((e!=='open'&&e!=='door')||n&&!parallelOpen(n.kind))return;footing(kit,c,d as 0|1|2|3);kit.box(c.x*4+dx*2.02,l.h+.09,c.z*4+dz*2.02,dx?.32:4.2,.34,dx?4.2:.32,'concrete',ALL);});
}
