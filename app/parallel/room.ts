import * as THREE from 'three';
import {parallelHeight,type ParallelArea} from '../parallel-world.ts';
import {ALL,NY,NZ,PX,NX,PY,PZ} from '../static-batch.ts';
import type {Kit} from '../build-kit.ts';
import type {Room} from '../shrine-layout.ts';
import type {MaterialKey} from '../world-materials.ts';
import {chance,faultOf,minuteOf,numberOf} from './bays.ts';
import {figures} from './face.ts';

/** What stands in the rooms. Two pieces in opposite corners, on the ground that has always been theirs, so that doors, beads
 * and notes stay free; and over the middle, higher than any head, the one thing by which a room is remembered. */
type Piece={/** Footprint and height of its collision. */size:readonly [w:number,d:number,h:number];build(p:Bench,side:-1|1):void};
type Bench=ReturnType<typeof benchAt>;
/** A corner of the room with its own axes: x to the right, z towards the viewer, who always stands in the middle. */
function benchAt(kit:Kit,x:number,z:number,way:number){
  const flip=way>0?-1:1,front=way>0?NZ:PZ,back=way>0?PZ:NZ,ends=PX|NX;
  const p={kit,fine:!kit.mobile,x,z,FRONT:front,ROUND:front|back|ends,
    box(t:number,y:number,v:number,w:number,h:number,d:number,key:MaterialKey,faces=ALL&~NY){kit.box(x+t*flip,y,z+v*flip,w,h,d,key,faces);},
    strip(t:number,y:number,v:number,w:number,h:number,key:MaterialKey){p.box(t,y,v,w,h,.006,key,front);},
    put(g:THREE.BufferGeometry,t:number,y:number,v:number,key:MaterialKey){if(way>0)g.rotateY(Math.PI);kit.add(g.translate(x+t*flip,y,z+v*flip),key);},
    lamp(t:number,y:number,v:number,color:string,power:number){kit.fixture(x+t*flip,y,z+v*flip,color,0,.05,power);}};
  return p;
}
const cylinder=(r:number,h:number,n:number,below=r,open=false)=>new THREE.CylinderGeometry(r,below,h,n,1,open);
const PIECES:Partial<Record<ParallelArea,Piece>>={
  /** Two desks back to back. Every screen is on and shows the same three figures. */
  office:{size:[2.15,1.1,.85],build(p){
    const seed=p.kit.seed,turned=faultOf(seed)==='turned';p.box(0,.72,0,2.1,.05,1.06,'hotelOak');p.box(0,1.0,0,2.1,.52,.04,'civicEnamel');for(const s of [-1,1])p.box(s*1.0,.35,0,.05,.70,1.0,'steel',p.ROUND);
    for(const t of [-.52,.52])for(const v of p.fine?[1]:[1]){p.box(t,.96,v*.22,.44,.36,.30,'civicPaint');p.strip(t,.97,v*.375,.37,.27,'coolLight');p.box(t,.755,v*.46,.42,.02,.13,'black',PY|p.FRONT);figures({strip:(a,y,_r,w,h,key)=>p.strip(a,y,.381,w,h,key)},t,.97,0,.11,String(numberOf(seed,0,0)),'black');}
    for(const t of [-.52,.52]){const v=.80;p.box(t,.46,v,.42,.06,.40,'black');p.box(t,.76,v+(turned?-.20:.20),.40,.40,.05,'black');p.box(t,.24,v,.05,.42,.05,'steel',p.ROUND);}
    p.box(.98,.80,-.2,.24,.10,.32,'parallelCeiling');p.lamp(0,1.25,.62,'#cfe0dc',2.4);}},
  /** A sofa in the light of a standing lamp, a table with one cup. */
  hotel:{size:[2.4,1.1,1.1],build(p){
    p.box(0,.12,0,2.2,.16,.86,'hotelOak',p.ROUND);p.box(0,.32,.04,2.3,.26,.90,'circusRed');for(const t of [-.55,.55]){p.box(t,.49,.06,1.04,.12,.80,'circusRed');p.box(t,.80,-.36,1.02,.52,.18,'circusRed');}for(const s of [-1,1])p.box(s*1.08,.45,.02,.20,.52,.96,'circusRed');
    p.put(cylinder(.17,.30,p.fine?16:9,.26,true),.95,1.72,-.40,'light');p.put(cylinder(.015,1.56,6),.95,.80,-.40,'hotelBrass');p.lamp(.9,1.88,-.1,'#e8c49c',5);}},
  /** A bath above the floor. Its water carries the light of the whole room. */
  pool:{size:[2.5,2.5,.6],build(p,side){
    const rim=.28;for(const s of [-1,1]){p.box(s*(1.25-rim/2),.29,0,rim,.58,2.5,'parallelTiles');p.box(0,.29,s*(1.25-rim/2),2.5-2*rim,.58,rim,'parallelTiles');}p.box(0,.47,0,2.5-2*rim,.01,2.5-2*rim,'coolLight',PY);for(const v of p.fine?[-.6,-.2,.2,.6]:[-.4,.4])p.box(0,.476,v,2.5-2*rim,.01,.03,'parallelBlue',PY);
    p.box(0,.545,1.255,2.5,.07,.01,'parallelBlue',p.FRONT);for(const s of [-1,1])p.put(new THREE.TorusGeometry(.22,.022,p.fine?6:4,p.fine?12:7,Math.PI).rotateY(Math.PI/2),s*.22+.6,.62,1.0,'steel');if(side>0)p.box(-.5,.72,.1,.42,.05,2.2,'parallelCeiling');p.lamp(0,.95,0,'#a9d8d0',5);}},
  /** A kiosk with its shutter down, a clock over it, and one lit frame. */
  station:{size:[1.7,.9,2.3],build(p){
    p.box(0,1.1,0,1.62,2.2,.82,'civicEnamel');p.strip(0,1.32,.415,1.40,1.0,'steel');for(let i=0;i<(p.fine?7:4);i++)p.strip(0,.90+i*(p.fine?.145:.26),.42,1.38,.02,'black');p.box(0,.76,.47,1.5,.05,.14,'hotelOak');p.strip(0,.40,.415,1.40,.55,'candyBlue');
    p.box(0,2.06,.46,1.62,.24,.10,'steel');p.strip(0,2.06,.515,1.52,.17,'coolLight');p.lamp(0,2.06,.75,'#c4d2d6',4.5);}},
  /** A generator under its bonnet. The dial says what all of them say. */
  service:{size:[1.7,.9,2.3],build(p){
    const n=p.fine?18:10;p.box(0,.14,0,1.7,.28,.88,'concreteWall');p.box(-.32,.82,0,.92,1.06,.70,'civicPaint');for(let i=0;i<(p.fine?6:3);i++)p.strip(-.32,.50+i*(p.fine?.13:.26),.355,.70,.04,'black');p.put(cylinder(.32,.36,n).rotateZ(Math.PI/2),.42,.86,0,'rust');p.box(.42,.42,0,.30,.30,.5,'steel',p.ROUND);
    p.put(cylinder(.07,1.05,p.fine?10:6),-.55,1.80,-.1,'rust');p.box(.35,1.62,-.30,.86,.92,.10,'steel');for(let i=0;i<2;i++){p.put(new THREE.CircleGeometry(.14,n),.14+i*.40,1.80,-.243,'parallelCeiling');p.put(new THREE.PlaneGeometry(.02,.13).translate(0,.05,0).rotateZ(2.2+chance(p.kit.seed,5,5)*2),.14+i*.40,1.80,-.238,'candyRed');}
    p.strip(.35,1.42,-.243,.6,.06,'light');p.lamp(.35,1.6,.2,'#e6bf84',4);}},
  /** A table laid for four, and the lamp drawn down over it. Nobody has begun. */
  home:{size:[2.4,1.1,1.1],build(p,side){
    const n=p.fine?14:8;if(side<0){
      p.box(0,.68,0,1.5,.05,.92,'hotelOak');for(const s of [-1,1])for(const v of [-1,1])p.box(s*.68,.33,v*.40,.06,.66,.06,'hotelOak',p.ROUND);
      for(const s of [-1,1])for(const v of [-1,1]){p.put(cylinder(.10,.012,n),s*.38,.712,v*.26,'parallelTiles');p.put(cylinder(.065,.055,n,.035),s*.38+.16,.735,v*.26-.05,s*v>0?'candyBlue':'rust');}
      p.put(cylinder(.12,.12,n,.09),0,.77,0,'rust');for(const s of [-1,1]){p.box(s*1.0,.42,0,.36,.05,.40,'hotelOak');p.box(s*(faultOf(p.kit.seed)==='turned'?.84:1.17),.70,0,.04,.52,.40,'hotelOak');}
      p.put(cylinder(.05,.20,n,.24,true),0,1.72,0,'light');p.put(cylinder(.006,1.38,4),0,2.5,0,'black');p.lamp(0,1.60,0,'#f0c896',6);
    }else{
      p.box(0,.26,-.1,1.7,.46,.52,'hotelOak');p.box(-.12,.80,-.1,.84,.62,.48,'hotelOak');p.strip(-.22,.82,.145,.56,.46,'coolLight');p.strip(.18,.82,.145,.13,.46,'black');p.put(cylinder(.025,.03,8).rotateX(Math.PI/2),.18,.95,.15,'gold');for(const s of [-1,1])p.put(cylinder(.006,.44,4).rotateZ(s*.5),-.12+s*.1,1.30,-.1,'steel');
      p.box(.62,.62,-.1,.26,.26,.24,'candyYellow');p.box(-.55,.07,.35,.55,.10,.40,'circusRed');p.box(.45,.07,.35,.55,.10,.40,'circusRed');p.lamp(-.2,1.0,.52,'#c9d6e0',3);
    }}},
  /** A market stall under its awning, swept and empty but for the scales. */
  arcade:{size:[2.7,.9,2.2],build(p){
    p.box(0,.38,0,2.6,.76,.80,'hotelOak');for(let i=0;i<(p.fine?5:3);i++){const w=2.5/(p.fine?5:3);p.box(-1.25+(i+.5)*w,.80,.05,w-.06,.09,.62,i&1?'parallelGreen':'candyBlue');}for(const s of [-1,1])p.box(s*1.28,1.1,-.36,.05,2.2,.05,'steel',p.ROUND);
    const n=p.fine?8:4;for(let i=0;i<n;i++)p.put(new THREE.PlaneGeometry(2.66/n,.92).rotateX(-1.18),-1.33+(i+.5)*2.66/n,2.08,.02,i&1?'parallelCeiling':'circusRed');p.box(0,1.86,.40,2.66,.03,.03,'steel');
    for(const t of p.fine?[-.8,0,.8]:[-.5,.5])p.put(new THREE.SphereGeometry(.07,8,6),t,1.74,.1,'light');p.box(.8,1.0,.0,.30,.22,.26,'civicEnamel');p.put(new THREE.CircleGeometry(.10,12),.8,1.05,.135,'parallelCeiling');p.lamp(0,1.74,.45,'#f0c88c',5);}},
};
PIECES.garden={size:[2.7,2.7,2.1],build(p,side){
  // A bed of moss in concrete, and in it one tree that has kept its leaves.
  p.box(0,.28,0,2.6,.56,2.6,'concreteWall');p.box(0,.57,0,2.36,.02,2.36,'moss',PY);p.put(cylinder(.07,1.5,p.fine?8:5,.12),.1*side,1.30,0,'hotelOak');
  for(let i=0;i<(p.fine?6:3);i++){const a=i*2.4+side,g=new THREE.IcosahedronGeometry(.72-.05*i,p.fine&&i<2?2:1),q=g.getAttribute('position');for(let k=0;k<q.count;k++){const f=1+.13*Math.sin(q.getX(k)*9+i)*Math.cos(q.getZ(k)*11+q.getY(k)*7);q.setXYZ(k,q.getX(k)*f,q.getY(k)*f*.72,q.getZ(k)*f);}g.computeVertexNormals();p.put(g,.1*side+(i?Math.cos(a)*.6:0),2.15+(i%3)*.26,i?Math.sin(a)*.6:0,'parallelGreen');}
  p.box(.9,.66,.9,.16,.18,.16,'steel');p.box(.9,.79,.9,.20,.09,.20,'light');p.lamp(.9,.95,1.1,'#e8cfa4',5);}};
/** What hangs over the middle. */
const CROWNS:Partial<Record<ParallelArea,(kit:Kit,x:number,z:number,h:number)=>void>>={
  office(kit,x,z,h){for(const a of [-2.4,0,2.4])for(const b of [-1.3,1.3]){const on=a!==2.4;kit.box(x+a,h-.03,z+b,1.3,.06,.66,'steel',ALL&~PY);kit.box(x+a,h-.064,z+b,1.18,.012,.54,on?'coolLight':'parallelWindow',NY);}kit.fixture(x-.8,h-.18,z,'#c3d0b1',0,.05,11);},
  hotel(kit,x,z){
    const fine=!kit.mobile,n=fine?28:14;kit.box(x,.005,z,5.4,.010,5.4,'hotelBrass',PY);kit.box(x,.010,z,5.2,.014,5.2,'parallelVelvet',PY);
    for(const [r,y] of [[.95,3.12],[.55,2.96]] as const){kit.add(new THREE.TorusGeometry(r,.045,fine?6:4,n).rotateX(Math.PI/2).translate(x,y,z),'light');kit.add(new THREE.TorusGeometry(r,.03,4,n).rotateX(Math.PI/2).translate(x,y+.07,z),'hotelBrass');}
    for(let i=0;i<4;i++){const a=i*Math.PI/2;kit.box(x+Math.cos(a)*.95,3.42,z+Math.sin(a)*.95,.014,.56,.014,'hotelBrass',PX|NX|PZ|NZ);}kit.fixture(x,2.9,z,'#e8c49c',0,.05,10);},
  pool(kit,x,z){
    // A well of light in the ceiling, as over an operating table that somebody took for a bath.
    const w=1.9;kit.box(x,3.98,z,2*w,.02,2*w,'coolLight',NY);for(const v of kit.mobile?[0]:[-.95,0,.95]){kit.box(x+v,3.95,z,.06,.05,2*w,'steel',NY);kit.box(x,3.945,z+v,2*w,.05,.06,'steel',NY);}for(const s of [-1,1]){kit.box(x+s*w,3.80,z,.10,.6,2*w+.1,'parallelTiles',ALL&~PY);kit.box(x,3.80,z+s*w,2*w+.1,.6,.10,'parallelTiles',ALL&~PY);}kit.fixture(x,3.55,z,'#a9d8d0',0,.05,9);},
  station(kit,x,z){
    // The clock of the hall, seen from all four sides, over a board on which every train has left.
    const m=minuteOf(kit.seed),n=kit.mobile?14:24;kit.box(x,3.72,z,.06,.8,.06,'steel',PX|NX|PZ|NZ);kit.box(x,3.30,z,.92,.92,.92,'steel',ALL);
    for(let i=0;i<4;i++){const at=(g:THREE.BufferGeometry,r:number,key:MaterialKey)=>kit.add(g.translate(0,0,.462+r).rotateY(i*Math.PI/2).translate(x,3.30,z),key);at(new THREE.CircleGeometry(.40,n),0,'light');for(const [turn,long,wide] of [[m/720,.22,.05],[m%60/60,.33,.034]])at(new THREE.PlaneGeometry(wide,long).translate(0,long*.4,0).rotateZ(-turn*Math.PI*2),.004,'black');}
    kit.fixture(x,2.8,z,'#d8d6c4',0,.05,10);},
  service(kit,x,z,h){
    const fine=!kit.mobile;for(const [s,r,key] of [[-1.2,.21,'rust'],[-.55,.15,'steel'],[1.1,.22,'steel']] as const)kit.add(new THREE.CylinderGeometry(r,r,8,fine?14:8,1,true).rotateZ(Math.PI/2).translate(x,h-.06-r,z+s),key);
    const n=fine?12:7;for(const s of [-1,1]){kit.add(new THREE.CylinderGeometry(.07,.26,.16,n,1,true).translate(x+s*2.2,2.96,z+.2),'steel');kit.add(new THREE.SphereGeometry(.09,8,6).translate(x+s*2.2,2.90,z+.2),'light');kit.box(x+s*2.2,(3.04+h)/2,z+.2,.02,h-3.04,.02,'black',PX|NX|PZ|NZ);}kit.fixture(x+2.2,2.86,z+.2,'#e6bf84',0,.05,9);},
  home(kit,x,z,h){
    const n=kit.mobile?16:28;kit.box(x,.006,z,4.6,.012,4.6,'black',PY);kit.box(x,.011,z,4.44,.014,4.44,'parallelCarpet',PY);kit.add(new THREE.TorusGeometry(.34,.04,kit.mobile?5:7,n).rotateX(Math.PI/2).translate(x,2.98,z),'light');kit.add(new THREE.TorusGeometry(.22,.034,kit.mobile?5:7,n).rotateX(Math.PI/2).translate(x,3.0,z),'light');kit.box(x,3.09,z,.62,.05,.62,'hotelOak',ALL);kit.box(x,(3.1+h)/2,z,.03,h-3.1,.03,'black',PX|NX|PZ|NZ);kit.box(x+.05,2.89,z,.008,.16,.008,'linen');kit.fixture(x,2.9,z,'#f0c896',0,.05,8);},
  arcade(kit,x,z){
    // Paper globes on a wire from wall to wall. One of them has gone out.
    const n=kit.mobile?8:12,dead=Math.floor(chance(kit.seed,x,z)*7);for(let i=0;i<7;i++){const t=-4.2+i*1.4,y=3.12+t*t*.014;kit.add(new THREE.SphereGeometry(.17,n,n>>1).translate(x+t,y,z),i===dead?'parallelWindow':'light');if(i<6){const u=t+.7,w=3.12+u*u*.014+.18;kit.box(x+u,w,z,1.42,.014,.014,'black',ALL);}}kit.fixture(x,2.94,z,'#f0dcb4',0,.05,10);},
};
export function furnishRoom(kit:Kit,room:Room,reserved:boolean){
  if(reserved)return;const area=room.themeId?.slice(9) as ParallelArea,cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2,dx=(room.x2-room.x1+1)*2-1.7,dz=(room.z2-room.z1+1)*2-1.7,kind=kit.layout.grid.get(Math.round(cx/4)+','+Math.round(cz/4))?.kind??'hall';
  CROWNS[area]?.(kit,cx,cz,parallelHeight(kind));const piece=PIECES[area];if(!piece)return;
  for(const side of [-1,1] as const){const x=cx+side*dx,z=cz+side*dz;piece.build(benchAt(kit,x,z,side),side);kit.block(x,z,...piece.size);}
}
