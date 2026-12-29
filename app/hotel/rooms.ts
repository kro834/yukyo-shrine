import * as THREE from 'three';
import type {Room} from '../shrine-layout.ts';
import type {HotelRoom} from '../hotel-layout.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {ALL,NX,NY,NZ,PX,PZ} from '../static-batch.ts';
import {box,hotelLamp,hotelSofa,pile,turned,type HotelAdd,type HotelBed,type HotelFixture} from './furniture.ts';
import {CLOCK,NEWSPAPER,SPINES,type Print,SHEET} from './papers.ts';
import {sheet,type Dye} from './pen.ts';
import {HEM,WIDE,rug} from './cells.ts';
import {lightCentre} from './centres.ts';

type Block=(x:number,z:number,w:number,d:number,h?:number)=>void;
type P=(x:number,y:number,z:number,w:number,h:number,d:number,m:MaterialKey,round?:number)=>void;
/** Where things stand in a room: its middle, half its length and breadth, and the place by the north-western corner that every plan keeps free of doors. */
type Place={add:HotelAdd;fixture:HotelFixture;block:Block;p:P;cx:number;cz:number;hx:number;hz:number;x:number;z:number;kit?:Kit};
const SIDES=PX|NX|PZ|NZ;
/** Only the batch needs the cut list. The survey of the room can still take whole boxes. */
function panel({kit,p}:Place,x:number,y:number,z:number,w:number,h:number,d:number,m:MaterialKey,faces:number){
  if(kit)kit.box(x,y,z,w,h,d,m,faces);else p(x,y,z,w,h,d,m);
}
/** A print on something that stands: `yaw` 0 looks towards −z. */
function card({kit}:Place,q:Print,x:number,y:number,z:number,w:number,h:number,yaw=0,lying=false){
  if(!kit)return;const [a,v,pw,ph]=q,l=a/SHEET,r=(a+pw)/SHEET,t=1-v/SHEET,b=1-(v+ph)/SHEET,c=Math.cos(yaw),s=Math.sin(yaw),at=(px:number,py:number):[number,number,number]=>lying?[x+px*c-py*s,y,z-px*s-py*c]:[x-px*c,y+py,z+px*s];
  sheet(kit,'hotelPrint',[at(-w/2,-h/2),at(w/2,-h/2),at(w/2,h/2),at(-w/2,h/2)],lying?[0,1,0]:[-s,0,-c],[l,b,r,b,r,t,l,t],[1,1,1]);
}
/** A carpet of its own under the furniture, with its hem all round. */
function carpet({kit}:Place,x:number,z:number,w:number,d:number,dye:Dye){
  if(!kit)return;const e=HEM*WIDE,a=w/2-e,b=d/2-e,n=Math.max(1,Math.round(b*2/1.366)),y=.012;
  for(let i=0;i<n;i++)rug(kit,x-a,x+a,z-b+i*2*b/n,z-b+(i+1)*2*b/n,y,true,HEM,1-HEM,dye);
  rug(kit,x-a-e,x+a+e,z-b-e,z-b,y,true,0,HEM,dye);rug(kit,x-a-e,x+a+e,z+b,z+b+e,y,true,HEM,0,dye);rug(kit,x-a-e,x-a,z-b,z+b,y,false,0,HEM,dye);rug(kit,x+a,x+a+e,z-b,z+b,y,false,HEM,0,dye);
}
const BEDS=new Set(['single','double','twin','suite','executive','penthouse']);
function bedroom(o:Place,type:HotelRoom,beds:HotelBed[]){
  const {add,fixture,block,p,cx,cz,hx,hz,x,z}=o,width=type==='single'||type==='twin'?1.05:1.65,sites=type==='twin'?[x,x+2.7]:[x],silk:MaterialKey=type==='executive'||type==='penthouse'?'parallelVelvet':'hotelShade';
  for(const bx of sites){
    beds.push({x:bx,z,yaw:0,width});block(bx,z,width+.25,2.45,1.13);
    // A quilted head to lean against, framed in oak.
    p(bx,.841,z-1.12,width+.24,1.658,.07,'hotelOak',.02);const n=width>1.2?5:3,w=(width+.08)/n;for(let i=0;i<n;i++)p(bx-(width+.08)/2+(i+.5)*w,1.08,z-1.075,w-.01,1.02,.07,silk,.025);
    if(bx>x)continue;
    // Twin beds share the table between them: a second one would stand right behind the door in the middle of the wall.
    const tx=bx+width/2+.52;p(tx,.26725,z-.65,.62,.5105,.56,'hotelOak',.012);p(tx,.54,z-.65,.70,.035,.65,'hotelOak',.012);for(const y of [.18,.40]){p(tx,y,z-.362,.54,.17,.012,'hotelOak',.006);p(tx,y,z-.345,.10,.018,.022,'hotelBrass');}
    hotelLamp(add,tx,.56,z-.72,fixture);block(tx,z-.65,.75,.72,.57);p(tx+.20,.578,z-.55,.15,.03,.21,'hotelLeather',.006);p(tx-.21,.60,z-.50,.055,.08,.055,'hotelGlass');
  }
  desk(o,type);
  if(type==='suite'||type==='executive'||type==='penthouse'){hotelSofa(add,cx+hx-2,0,cz-hz+2.5,2.3);block(cx+hx-2,cz-hz+2.5,2.4,1,1);for(const s of [-1,1])p(cx+hx-2+s*.72,.60,cz-hz+2.52,.36,.34,.12,s>0?'parallelVelvet':'hotelShade',.05);}
}
/** The desk of every bedroom, and on it the one thing that makes this room somebody's. */
function desk(o:Place,type:HotelRoom){
  const {p,block,cx,cz,hx,hz,add}=o,x=cx+hx-2,z=cz+hz-1.25;p(x,.735,z,2.5,.05,.74,'hotelOak',.012);p(x-.02,.665,z,2.3,.09,.62,'hotelOak');for(const s of [-1,1])for(const d of [-.28,.28])p(x+s*1.12,.355,z+d,.045,.71,.045,'hotelOak');p(x+.75,.42,z,.62,.40,.60,'hotelOak',.01);for(const y of [.30,.46,.56])p(x+.75,y,z-.31,.12,.016,.02,'hotelBrass');
  block(x,z,2.6,.82,1.4);p(x-.45,1.02,z+.20,.92,.54,.035,'black',.01);p(x-.45,.775,z+.20,.30,.03,.18,'black');p(x+.83,.765,z+.20,.30,.012,.24,'hotelLeather');card(o,NEWSPAPER,x+.30,.763,z-.06,.26,.35,.3,true);
  switch(type){
    case 'single':// Somebody has called, or wanted to: the receiver lies beside its cradle.
      p(x+.83,.79,z-.02,.24,.05,.20,'black',.015);for(const dx of [-.04,0,.04])for(const dz of [-.035,0,.035])p(x+.83+dx,.818,z-.05+dz,.022,.007,.02,'hotelShade');p(x+.52,.785,z-.24,.24,.045,.055,'black',.018);for(const s of [-1,1])p(x+.52+s*.09,.775,z-.24,.055,.03,.06,'black',.012);for(let i=0;i<7;i++)p(x+.64+i*.022,.767,z-.21+Math.sin(i*1.4)*.025,.024,.010,.014,'black');break;
    case 'twin':// Everything twice, laid out at the same angle.
      for(const s of [-1,1]){turned(add,x+.62+s*.17,.76,z-.18,[[0,.004],[.06,.006],[.085,.018]],'hotelPorcelain',12);turned(add,x+.62+s*.17,.77,z-.18,[[.024,0],[.040,.05]],'hotelPorcelain',10);p(x+.62+s*.17,.776,z-.30,.10,.006,.016,'steel');}break;
    case 'double':// Breakfast for two, one egg opened.
      p(x+.62,.775,z-.08,.62,.02,.42,'hotelBrass',.006);for(const s of [-1,1]){turned(add,x+.62+s*.17,.786,z-.14,[[.020,0],[.012,.02],[.026,.05]],'hotelPorcelain',10);turned(add,x+.62+s*.17,.835,z-.14,s>0?[[.022,0],[.021,.012]]:[[.023,-.005],[.021,.02],[0,.036]],'hotelLinen',10);}turned(add,x+.62,.786,z+.04,[[.05,0],[.055,.10],[.035,.14],[.04,.16]],'steel',10);break;
    case 'suite':turned(add,x+.62,.76,z-.05,[[.09,0],[.105,.13],[.115,.20]],'steel',14);p(x+.62,.95,z-.05,.05,.24,.05,'parallelGreen',.018);for(const s of [-1,1])turned(add,x+.36+s*.05,.76,z-.22-s*.05,[[.026,0],[.004,.01],[.004,.10],[.024,.13],[.020,.20]],'hotelGlass',8);break;
    case 'executive':// A case that was packed and never picked up.
      p(x+.62,.80,z-.06,.50,.08,.36,'hotelLeather',.012);{const lid=new THREE.BoxGeometry(.50,.34,.05).translate(0,.17,0).rotateX(-.25).translate(x+.62,.84,z+.12);add(lid,'hotelLeather');}for(let i=0;i<3;i++)p(x+.48+i*.13,.845,z-.08,.11,.012+i*.006,.28,'hotelLinen');break;
    default:{turned(add,x+.62,.76,z-.06,[[.06,0],[.10,.08],[.07,.20],[.03,.27],[.05,.31]],'parallelBlue',14);for(let i=0;i<8;i++){const a=i*2.4;add(new THREE.CylinderGeometry(.002,.003,.34,3).translate(0,.17,0).rotateX(Math.sin(a)*.42).rotateZ(Math.cos(a)*.42).translate(x+.62,1.05,z-.06),'earth');}}
  }
}
/** A napkin left on one seat. The cloth follows the tilted cushion, then hangs straight down the back. */
function napkin(kit:Kit,x:number,z:number){
  const folds=[[.53,.433],[.565,.433],[.585,.433],[.845,.433],[.944,.359],[.944,.253],[.87,.212],[.59,.177]];
  let v=0;
  for(let i=1;i<folds.length;i++){
    const [y0,z0]=folds[i-1],[y1,z1]=folds[i],dy=y1-y0,dz=z1-z0,l=Math.hypot(dy,dz),end=v+l*3.5;
    sheet(kit,i===2?'hotelLeather':'hotelLinen',[[x-.21,y0,z+z0],[x+.21,y0,z+z0],[x+.21,y1,z+z1],[x-.21,y1,z+z1]],
      [0,-dz/l,dy/l],[0,v,1.47,v,1.47,end,0,end]);v=end;
  }
}
/** Where one ate, drank or waited. */
function salon(o:Place,type:HotelRoom){
  const {add,fixture,block,p,cx,cz,hx,hz,x,z,kit}=o,counter=type==='lobby'||type==='bar';
  for(const side of [-1,1]){
    const bx=cx+side*(hx-2.2),bz=cz+side*(hz-2);
    // The north-west seat lies wholly inside the counter. The floor plan still reserves its place, in the same order.
    if(!counter||side>0)hotelSofa(add,bx,0,bz,2.4);
    if(type==='restaurant'&&kit)napkin(kit,bx+side*.68,bz);
    block(bx,bz,2.5,1,1);block(bx,bz-1.3,1.5,.70,.5);
    p(bx,.425,bz-1.3,1.45,.035,.65,'hotelOak',.012);p(bx,.20,bz-1.3,1.25,.02,.48,'hotelOak');for(const a of [-1,1])for(const d of [-.24,.24])panel(o,bx+a*.62,.21,bz-1.3+d,.04,.42,.04,'hotelBrass',SIDES);hotelLamp(add,bx-.42,.44,bz-1.3,fixture);
    if(type==='lounge')for(let i=0;i<9;i++){const a=i*1.3;p(bx+.12+Math.cos(a)*.16*(i%3)*.5,.447+i*.0008,bz-1.3+Math.sin(a)*.10,.062,.0012,.088,i%2?'hotelLinen':'parallelVelvet');}
    else if(type==='breakfast'){turned(add,bx+.22,.443,bz-1.3,[[0,.0],[.15,.008],[.17,.02]],'hotelPorcelain',16);add(new THREE.SphereGeometry(.13,14,6,0,Math.PI*2,0,Math.PI/2).translate(bx+.22,.458,bz-1.3),'steel');}
    else{turned(add,bx+.16,.443,bz-1.36,[[.032,0],[.034,.07],[.012,.17],[.013,.24]],'hotelGlass',9);for(const s of [0,1])turned(add,bx+.34+s*.10,.443,bz-1.22-s*.07,[[.028,0],[.033,.08]],'hotelGlass',8);}
  }
  if(counter){
    // The counter: fluted oak under stone, a brass rail at foot height, and behind it nobody.
    panel(o,x,.6125,z-.015,3.3,.985,.85,'hotelOak',SIDES);
    const n=kit?.mobile?9:22;for(let i=0;i<n;i++)panel(o,x-1.62+(i+.5)*3.24/n,.60,z+.42,3.24/n*.62,.90,.03,'hotelOak',ALL&~NZ);
    panel(o,x,.06,z-.01,3.34,.12,.92,'black',ALL&~NY);p(x,1.13,z,3.5,.05,.98,'hotelPorcelain',.015);p(x,1.09,z+.44,3.42,.025,.03,'hotelBrass');p(x,.22,z+.50,3.3,.03,.03,'hotelBrass');block(x,z,3.6,1.1,1.3);
    if(type==='lobby'){
      // Keep the registers in a shallow oak case behind the open book, clear of the bell.
      panel(o,x,1.345,z-.36,2.48,.38,.18,'hotelOak',ALL&~NY);
      for(const s of [-1,1])card(o,SPINES,x+s*.61,1.345,z-.267,1.18,.30,Math.PI);
      p(x,1.18,z-.26,2.46,.022,.028,'hotelBrass');
      add(new THREE.SphereGeometry(.055,14,7,0,Math.PI*2,0,Math.PI/2).translate(x+.55,1.165,z+.24),'hotelBrass');p(x+.55,1.158,z+.24,.13,.012,.13,'hotelOak');p(x+.55,1.225,z+.24,.012,.02,.012,'hotelBrass');
      for(const s of [-1,1]){const g=new THREE.BoxGeometry(.24,.018,.34).rotateZ(s*-.05).translate(x-.25+s*.125,1.172,z+.12);add(g,'hotelLinen');}p(x-.25,1.160,z+.12,.52,.008,.36,'hotelLeather');p(x+.02,1.19,z+.12,.012,.012,.15,'black');
      for(let i=0;i<4;i++)p(x+1.05+i*.10,1.17,z+.20,.03,.012,.10,'hotelBrass');
    }else{for(let i=0;i<7;i++)turned(add,x-1.2+i*.17,1.155,z-.16,[[.03,0],[.032,.09],[.026,.10]],'hotelGlass',8);for(let i=0;i<5;i++)turned(add,x+.45+i*.17,1.155,z-.24+(i%2)*.06,[[.036,0],[.038,.16],[.013,.23],[.014,.30]],i%2?'parallelGreen':'hotelGlass',9);p(x+.05,1.160,z+.18,.34,.008,.20,'hotelLinen');}
  }
  if(type==='cloak'){// Forty numbers and nothing hanging from them.
    p(cx,2.02,cz-hz+.42,2*Math.min(hx-2.6,2),.04,.04,'hotelBrass');for(let i=0;i<14;i++){const px=cx-Math.min(hx-2.6,2)+(i+.5)*Math.min(hx-2.6,2)/7;p(px,1.965,cz-hz+.42,.008,.09,.008,'steel');p(px,1.90,cz-hz+.42,.34*.12,.012,.34,'hotelOak');if(i%3)p(px,1.84,cz-hz+.30,.05,.09,.006,'hotelLinen');}
  }
}
function bathing(o:Place,type:HotelRoom){
  const {add,block,p,cx,cz,hx,hz,x,z}=o;block(x,z,2.5,1.7,.8);
  if(type==='bath'){// A tub of stone, filled to the brim and still.
    for(const s of [-1,1]){p(x+s*1.08,.31,z,.16,.62,1.54,'hotelPorcelain',.045);p(x,.31,z+s*.70,2.04,.62,.14,'hotelPorcelain',.04);}p(x,.10,z,2.05,.20,1.30,'hotelPorcelain');p(x,.555,z,2.02,.012,1.28,'hotelGlass');p(x,.05,z,2.42,.10,1.64,'tile');
    p(x-.7,.72,z-.72,.05,.24,.05,'hotelBrass');p(x-.7,.84,z-.62,.045,.035,.24,'hotelBrass');for(const s of [-1,1])p(x-.7+s*.14,.68,z-.70,.05,.05,.05,'hotelBrass',.012);pile(add,x+.95,.62,z+.55,.28,.24,2,'hotelLinen');
  }else{p(x,.30,z,1.9,.10,.66,'hotelOak',.02);for(const a of [-1,1])for(const d of [-1,1])p(x+a*.85,.13,z+d*.25,.07,.26,.07,'hotelOak');p(x,.44,z,2.0,.18,.74,'hotelLinen',.06);p(x+.25,.545,z,1.30,.03,.78,'hotelShade',.012);const roll=new THREE.CylinderGeometry(.075,.075,.60,12).rotateX(Math.PI/2).translate(x-.80,.60,z);add(roll,'hotelLinen');for(let i=0;i<6;i++)add(new THREE.SphereGeometry(.045,10,6).scale(1,.5,.8).translate(x-.32+i*.17,.585,z),'black');}
  const sx=cx+hx-1.25,sz=cz+hz-1.5;block(sx,sz,1.8,.95,2.4);p(sx,.82,sz+.02,1.6,.08,.82,'hotelPorcelain',.02);p(sx,.40,sz+.12,1.5,.74,.54,'hotelOak');p(sx,1.63,sz+.40,1.5,1.25,.02,'hotelGlass');for(const s of [-1,1]){p(sx+s*.77,1.63,sz+.39,.04,1.33,.04,'hotelBrass');p(sx,1.63+s*.645,sz+.39,1.58,.04,.04,'hotelBrass');turned(add,sx+s*.38,.865,sz-.06,[[.10,0],[.17,.05],[.19,.115],[.17,.105],[.02,.03]],'hotelPorcelain',16);p(sx+s*.38,.95,sz+.22,.03,.18,.03,'hotelBrass');p(sx+s*.38,1.03,sz+.14,.025,.022,.18,'hotelBrass');}
  p(sx,.885,sz-.10,.18,.05,.12,'hotelLinen',.015);
}
function garden(o:Place,type:HotelRoom){
  const {add,block,p,cx,cz,hx,hz,kit}=o;
  for(const side of [-1,1]){
    const bx=cx+side*(hx-1.7),bz=cz+side*(hz-1.7);block(bx,bz,2.3,2.3,1.9);for(const s of [-1,1]){p(bx+s*1.03,.27,bz,.14,.54,2.2,'stone');p(bx,.27,bz+s*1.03,1.92,.54,.14,'stone');p(bx+s*1.03,.56,bz,.20,.04,2.26,'hotelPorcelain');p(bx,.56,bz+s*1.03,1.86,.04,.20,'hotelPorcelain');}p(bx,.47,bz,1.95,.02,1.95,'earth');
    // Fronds that bend under their own weight.
    const n=kit?.mobile?12:30;for(let i=0;i<n;i++){const a=i*2.4,r=.10+(i%5)*.13,l=.62+(i*7%5)*.16,w=.10+(i%3)*.03,g=new THREE.PlaneGeometry(w,l,1,3).translate(0,l/2,0),q=g.getAttribute('position');for(let k=0;k<q.count;k++){const t=q.getY(k)/l;q.setZ(k,t*t*l*.55);q.setX(k,q.getX(k)*(1-t*t*.85)*(t<.2?.45:1));q.setY(k,q.getY(k)*(1-t*t*.25));}g.computeVertexNormals();add(g.rotateY(a).translate(bx+Math.sin(a)*r,.47,bz+Math.cos(a)*r),'parallelGreen');}
    if(type==='conservatory'){add(new THREE.CylinderGeometry(.05,.07,1.0,7).translate(bx,.95,bz),'hotelOak');for(let i=0;i<5;i++)add(new THREE.IcosahedronGeometry(.30,1).scale(1,.8,1).translate(bx+Math.cos(i*1.26)*.24,1.52+(i%2)*.14,bz+Math.sin(i*1.26)*.24),'parallelGreen');for(let i=0;i<7;i++)add(new THREE.SphereGeometry(.045,8,6).translate(bx+Math.cos(i*2.1)*.50,1.42+(i%3)*.12,bz+Math.sin(i*2.1)*.50),'hotelBrass');}
    else{turned(add,bx,.47,bz,[[.30,0],[.16,.06],[.09,.30],[.30,.48],[.46,.56],[.42,.545],[.05,.50]],'stone',14);add(new THREE.CircleGeometry(.40,14).rotateX(-Math.PI/2).translate(bx,1.0,bz),'hotelGlass');}
  }
}
/** The index tabs face the aisle on both racks. A few volumes lie flat, awaiting their turn on the shelf. */
function records(o:Place,x:number,y:number,z:number,front:number,v:number){
  const mobile=o.kit?.mobile,face=front>0?PZ:NZ;
  if(v<3||mobile&&v===5){
    const cloth=v%2?'hotelLeather':'hotelShade',h=v===1?.27:.31;
    panel(o,x,y+h/2,z,.43,h,.56,cloth,SIDES);
    o.p(x,y+h+.016,z,.45,.032,.58,cloth);
    panel(o,x,y+h*.57,z+front*.28,.17,.071,.006,'hotelLinen',face);
    return;
  }
  if(v===6){
    for(let i=0;i<(mobile?3:4);i++){
      const px=x+(i%2?-.012:.012),py=y+.033+i*.066,pz=z+front*(i%3)*.022;
      panel(o,px,py,pz,.40,.066,.48,i%2?'hotelShade':'hotelLeather',i?ALL:ALL&~NY);
      panel(o,px,py,pz+front*.24,.37,.045,.006,'hotelLinen',face);
    }
    return;
  }
  const count=mobile?3:5,w=.45/count;
  for(let i=0;i<count;i++){
    const px=x+(i-(count-1)/2)*w,pz=z+front*((i+v)%3)*.022,h=.29+((i*2+v)%4)*.023;
    panel(o,px,y+h/2,pz,w-.01,h,.50,i%2?'hotelLeather':mobile?'hotelShade':'parallelVelvet',ALL&~NY);
    panel(o,px,y+h*.72,pz+front*.25,w-.032,.051,.006,'hotelLinen',face);
  }
}
/** Back of house: two racks, and what each of them is for. */
function stores(o:Place,type:HotelRoom){
  const {add,block,p,cx,cz,hx,hz,kit}=o,mobile=!!kit?.mobile;
  for(const side of [-1,1]){
    const bx=cx+side*(hx-1.5),bz=cz+side*(hz-1.5);block(bx,bz,2.3,1,2.1);
    if(type==='laundry'){// Three drums in a row. The last one stands open.
      for(let i=0;i<3;i++){const mx=bx-.74+i*.74;p(mx,.52,bz,.70,1.04,.72,'hotelShade',.02);p(mx,.95,bz-.365,.62,.12,.012,'steel');for(const s of [-1,0,1])p(mx+s*.12,.95,bz-.376,.03,.03,.014,'black');add(new THREE.CircleGeometry(.20,18).rotateY(Math.PI).translate(mx,.52,bz-.366),'hotelGlass');if(!(i===2&&side>0))add(new THREE.TorusGeometry(.215,.028,6,20).translate(mx,.52,bz-.375),'steel');else add(new THREE.TorusGeometry(.215,.028,6,20).rotateY(1.45).translate(mx+.23,.52,bz-.42),'steel');}
      p(bx,1.62,bz+.20,2.2,.04,.42,'steel');for(const t of [-.8,-.1,.62])pile(add,bx+t,1.64,bz+.20,.42,.34,2+(t>0?1:0));continue;
    }
    if(type==='security'){// Nine screens. What they would show is switched off, but one of them still glows from it.
      p(bx,.74,bz-.10,2.2,.05,.78,'steel');for(const s of [-1,1])p(bx+s*1.02,.36,bz-.10,.06,.72,.70,'steel');for(let i=0;i<9;i++){const mx=bx-.70+(i%3)*.70,my=1.02+Math.floor(i/3)*.40;p(mx,my,bz+.20,.64,.37,.32,'black',.015);p(mx,my+.01,bz+.036,.50,.28,.01,i===4&&side>0?'parallelWindow':'hotelGlass');}p(bx-.3,.775,bz-.30,.44,.02,.16,'hotelShade');card(o,CLOCK,bx,2.35,bz+.34,.30,.30);continue;
    }
    if(type==='kitchen'){
      if(side<0){p(bx,.45,bz,2.2,.90,.86,'steel',.012);for(let i=0;i<4;i++){const a=bx-.75+i*.5;add(new THREE.TorusGeometry(.13,.014,5,16).rotateX(Math.PI/2).translate(a,.915,bz),'black');p(a,.80,bz-.44,.05,.05,.03,'black');}turned(add,bx-.75,.92,bz,[[.17,0],[.18,.24],[.19,.25]],'steel',16);turned(add,bx+.25,.92,bz,[[.12,0],[.13,.12],[.14,.125]],'rust',14);for(const s of [-1,1])p(bx+s*.55,.42,bz-.435,1.0,.52,.012,'black');for(const s of [-1,1])p(bx+s*.55,.70,bz-.46,.80,.022,.022,'steel');p(bx,2.03,bz+.05,2.2,.10,.90,'steel');continue;}
      p(bx,.88,bz,2.2,.05,.86,'steel',.01);p(bx,.30,bz,2.1,.03,.76,'steel');for(const s of [-1,1])for(const d of [-1,1])p(bx+s*1.03,.44,bz+d*.36,.05,.88,.05,'steel');for(let i=0;i<4;i++)turned(add,bx-.7+i*.44,.315,bz,[[.13,0],[.15,.22+(i%2)*.06]],'steel',12);p(bx-.4,.925,bz-.10,.46,.035,.30,'hotelOak',.01);p(bx+.02,.945,bz-.12,.26,.004,.035,'steel');for(let i=0;i<5;i++)turned(add,bx+.62,.905+i*.022,bz,[[0,.0],[.12,.006],[.14,.018]],'hotelPorcelain',14);continue;
    }
    const wood=type==='linen'||type==='archive',frame:MaterialKey=wood?'hotelOak':'steel';for(const a of [-1.08,0,1.08])for(const d of [-.36,.36])p(bx+a,1.02,bz+d,.045,2.04,.045,frame);for(const y of [.14,.62,1.10,1.58,2.02])p(bx,y,bz,2.2,.03,.80,frame);
    for(const [j,y] of [.155,.635,1.115,1.595].entries())for(let i=0;i<4;i++){
      const mx=bx-.82+i*.54+(i>1?.04:0),v=(i*5+j*3+(side>0?2:0))%7;if(v===0)continue;
      if(type==='linen'){pile(add,mx,y,bz,.44,.60,mobile?1:2+v%3,v%3?'hotelLinen':'hotelShade',mobile?.26:.085);}
      else if(type==='archive')records(o,mx,y,bz,-side,v);
      else if(v%3===0)p(mx,y+.13,bz,.46,.26,.52,'hotelOak',.012);else if(v%3===1){add(new THREE.SphereGeometry(.21,10,7).scale(1,.72,1).translate(mx,y+.13,bz),'hotelLinen');}else for(let k=0;k<(mobile?1:3);k++)turned(add,mx-.14+k*.14,y,bz-.10+(k%2)*.16,[[.062,0],[.062,.20],[.05,.22],[.05,.24]],k%2?'steel':'hotelPorcelain',10);
    }
  }
}
/** Furnishes one room. What stops a body stands where it always stood: doors, beads and notes were dealt around it. */
export function buildHotelRoom(r:Room,add:HotelAdd,fixture:HotelFixture,block:Block,beds:HotelBed[],reserved:boolean,kit?:Kit){
  if(reserved)return;const type=(r.themeId?.slice(6)??'pantry') as HotelRoom,cx=(r.x1+r.x2)*2,cz=(r.z1+r.z2)*2,hx=(r.x2-r.x1+1)*2,hz=(r.z2-r.z1+1)*2;
  const o:Place={add,fixture,block,p:(x,y,z,w,h,d,m,round=0)=>box(add,x,y,z,w,h,d,m,kit?.mobile&&Math.min(w,h,d)<.10?0:round),cx,cz,hx,hz,x:cx-hx+2.1,z:cz-hz+2,kit};
  if(BEDS.has(type))bedroom(o,type,beds);
  else if(['restaurant','bar','breakfast','lounge','lobby','cloak'].includes(type))salon(o,type);
  else if(type==='bath'||type==='spa')bathing(o,type);
  else if(type==='atrium'||type==='conservatory')garden(o,type);
  else stores(o,type);
  if(kit)lightCentre(kit,r,type);
  if(kit&&(BEDS.has(type)||type==='lounge'))carpet(o,cx,cz,hx*2-1.1,hz*2-1.1,BEDS.has(type)?'wine':'night');
}
