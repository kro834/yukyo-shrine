import * as THREE from 'three';
import {seededRandom} from '../seeded-random.ts';
import {bench} from '../structures/joinery.ts';
import {hotelSofa} from '../hotel-scenery.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ,SIDES,SOFFIT,facing,table,type Bench,type Kit,type Look,type MaterialKey} from './stair-hall-look.ts';

/** What stands along the walls of the aisles, written as one sees it from the room: x to the right, z out of the wall. Returns
 * the length and the depth that stop a body. */
type Piece=(kit:Kit,b:Bench,L:Look,random:()=>number,at:{x:number;z:number;turn:number})=>readonly [w:number,d:number,h:number];
const pick=<T>(random:()=>number,list:readonly T[])=>list[Math.min(list.length-1,Math.floor(random()*list.length))];

/** 下駄箱: every pair of clogs is in its place but one. Hung from the ceiling it is the same rack in エラー. */
const clogs=(hung:boolean):Piece=>(kit,b,L,random)=>{
  const Y=(y:number)=>hung?SOFFIT-.02-y:y,fine=!kit.mobile,W=3.3,H=1.86,D=.42,rows=5,cols=fine?9:6,gone=Math.floor(random()*rows*cols),red=Math.floor(random()*rows*cols);
  b.box(0,Y(H/2),.21,W,H,.03,'dark',PZ|(hung?0:0));for(const x of [-W/2,W/2])b.box(x,Y(H/2),.40,.06,H,D,'wood',ALL);for(let r=0;r<=rows;r++)b.box(0,Y(.10+r*.34),.40,W,.04,D,'wood',ALL);
  for(let c=1;c<cols;c++)b.box(-W/2+c*W/cols,Y(H/2),.40,.025,H-.14,D-.02,'wood',PZ|PX|NX);b.box(0,Y(H+.04),.42,W+.16,.07,D+.10,'wood',ALL);
  for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){const i=r*cols+c;if(i===gone||(i*7+r)%6===0)continue;const x=-W/2+(c+.5)*W/cols,y=.12+r*.34;for(const s of [-1,1]){b.box(x+s*.065,Y(y+.075),.46,.095,.03,.23,i===red?'vermilion':'wood',ALL);if(fine)for(const t of [-.05,.06])b.box(x+s*.065,Y(y+.03),.46+t,.085,.06,.025,'dark',ALL&~PY&~NY);}}
  return [hung?0:W+.2,.72,1.9];
};
/** 菰樽: barrels wrapped in straw, given by somebody whose mark has faded. */
const barrels:Piece=(kit,b)=>{
  const fine=!kit.mobile,n=fine?14:8,r=.36,h=.68,one=(x:number,y:number,z:number,mark:MaterialKey)=>{b.lathe([[r*.86,0],[r,.10],[r,.14]],y,'rope',n,x,z);b.lathe([[r,.14],[r,h-.14]],y,'linen',n,x,z);b.lathe([[r,h-.14],[r,h-.10],[r*.88,h]],y,'rope',n,x,z);b.lathe([[r*.88,h],[0,h+.01]],y,'wood',n,x,z);for(const k of fine?[.12,.34,.56]:[.12,.56])b.lathe([[r+.004,k-.03],[r+.03,k],[r+.004,k+.03]],y,'rope',n,x,z);const f=z+r+.02;facing(b,mark,[[x-.17,y+h/2,f],[x,y+h/2-.17,f+.012],[x+.17,y+h/2,f],[x,y+h/2+.17,f+.012]],[0,0,1]);};
  b.box(0,.07,.62,3.2,.14,.86,'wood',ALL&~NY);
  for(let i=0;i<4;i++)one(-1.14+i*.76,.14,.62,'vermilion');for(let i=0;i<3;i++)one(-.76+i*.76,.15+h,.62,i===1?'black':'vermilion');for(let i=0;i<2;i++)one(-.38+i*.76,.16+h*2,.62,'vermilion');
  return [3.2,1.06,2.3];
};
/** 奉納棚: trays with what was brought, on a long low table under a rope. */
const offerings:Piece=(kit,b,L,random)=>{
  const fine=!kit.mobile;b.box(0,.74,.48,3.2,.07,.62,L.beam,ALL);b.box(0,.62,.48,3.0,.16,.05,L.beam,PZ|NZ);for(const x of [-1.45,1.45])for(const z of [.26,.70])b.box(x,.35,z,.09,.72,.09,L.beam,SIDES);
  for(let i=0;i<5;i++){const x=-1.2+i*.6;b.box(x,.80,.48,.42,.05,.42,'wood',ALL);if(i%2)b.lathe([[.05,0],[.11,.08],[.10,.2],[.04,.3],[.055,.34]],.825,'pottery',fine?10:7,x,.48);else for(let k=0;k<(fine?6:3);k++)b.lathe([[.0,-.055],[.055,0],[0,.055]],.88+(k>3?.09:0),pick(random,['vermilion','candyYellow','linen'] as const),6,x-.10+(k%4)*.07,.44+(k&1)*.09);}
  b.beam([-1.7,1.9,.24],[0,1.74,.26],.09,.09,'rope',false);b.beam([0,1.74,.26],[1.7,1.9,.24],.09,.09,'rope',false);for(const x of [-1.1,-.4,.4,1.1])b.box(x,1.62,.27,.10,.30,.01,'paper',PZ|NZ);
  return [3.2,.82,.8];
};
/** A bench of a waiting room; the clock says that there is time. */
const seat:Piece=(kit,b)=>{for(let i=0;i<4;i++)b.box(0,.45,.34+i*.115,3.3,.035,.095,'wood',ALL);for(let i=0;i<3;i++)b.box(0,.66+i*.14,.27-i*.018,3.3,.10,.03,'wood',ALL);for(const x of [-1.4,0,1.4]){b.box(x,.22,.50,.06,.44,.46,'steel',ALL&~NY);b.box(x,.72,.23,.05,.60,.05,'steel',SIDES);}return [3.3,.86,.5];};
/** Trunks and cases that have been put down for a moment. */
const luggage:Piece=(kit,b,L,random)=>{
  const fine=!kit.mobile,keys:readonly MaterialKey[]=kit.hotel?['hotelLeather','hotelOak','parallelVelvet']:['wood','dark','civicPaint','rust'],one=(x:number,y:number,z:number,w:number,h:number,d:number)=>{const key=pick(random,keys);b.box(x,y+h/2,z,w,h,d,key,ALL&~NY);if(!fine)return;for(const s of [-.3,.3])b.box(x+s*w,y+h/2,z,.05,h+.012,d+.012,L.cap,ALL&~NY);b.box(x,y+h*.62,z+d/2+.02,.18,.035,.04,'black',ALL);};
  one(-1.1,0,.52,.98,.56,.60);one(-1.0,.57,.50,.72,.22,.44);one(.05,0,.46,.62,.70,.32);one(.78,0,.55,.66,.46,.62);one(.80,.47,.52,.56,.36,.40);one(1.40,0,.42,.30,.52,.42);return [3.1,.92,1];
};
/** The timetable: rows of slats that have all fallen to the same blank side, except a few. */
const board:Piece=(kit,b,L,random)=>{const rows=kit.mobile?5:9;b.box(0,2.05,.30,3.3,1.72,.14,'steel',ALL);b.box(0,2.05,.376,3.14,1.56,.01,'black',PZ);for(let r=0;r<rows;r++)for(let c=0;c<4;c++){if(random()<.12)continue;const w=[.42,1.2,.62,.42][c],x=[-1.28,-.36,.68,1.30][c];b.box(x,1.36+(r+.5)*1.5/rows,.388,w,1.1/rows,.012,random()<.18?'civicEnamel':'dark',PZ|PY|NY);}for(const x of [-1.5,1.5])b.box(x,.6,.30,.08,1.2,.08,'steel',SIDES);return [3.3,.44,2.9];};
/** Shelves of undressed stone, and the jars on them. */
const jars:Piece=(kit,b)=>{const fine=!kit.mobile;for(const y of [.34,1.02,1.70])b.box(0,y,.42,3.2,.12,.50,'stone',ALL);for(const x of [-1.45,0,1.45])b.box(x,.85,.36,.22,1.70,.34,'rock',SIDES);for(const y of [.40,1.08,1.76])for(let i=0;i<(fine?7:4);i++){const x=-1.25+i*(fine?.42:.8),k=.8+((i*5+Math.round(y*3))%4)*.09;if((i+Math.round(y))%5===0)continue;b.lathe([[.07,0],[.13,.08],[.15,.22],[.08,.36],[.10,.40],[.0,.42]].map(([r,h])=>[r*k,h*k] as const),y,'pottery',fine?9:6,x,.44);}return [3.3,.74,2];};
/** A small boat, drawn up on the boards. The water is a long way down. */
const boat:Piece=(kit,b)=>{
  const n=kit.mobile?5:9,p=(i:number,v:number,o:number):[number,number,number]=>{const t=i/n*2-1,wide=(1-t*t*.86)*.42*(.62+.38*v);return [t*1.75,.06+v*.42+t*t*.26*v+(1-v)*t*t*.12,.78+o*wide];};
  for(let i=0;i<n;i++)for(const s of [-1,1])for(const [v0,v1] of [[0,.55],[.55,1]] as const){facing(b,'wood',[p(i,v0,s),p(i+1,v0,s),p(i+1,v1,s),p(i,v1,s)],[0,0,s]);facing(b,'dark',[p(i,v0,s*.94),p(i+1,v0,s*.94),p(i+1,v1,s*.94),p(i,v1,s*.94)],[0,.2,-s]);}
  for(let i=0;i<n;i++){facing(b,'dark',[p(i,.12,-1),p(i+1,.12,-1),p(i+1,.12,1),p(i,.12,1)],[0,1,0]);for(const s of [-1,1])b.beam(p(i,1,s),p(i+1,1,s),.05,.05,'wood',false);}for(const x of [-.7,.6])b.box(x,.42,.78,.2,.035,.70,'wood',ALL);
  b.beam([-1.5,.10,1.2],[1.7,1.02,.42],.05,.05,'wood');return [3.6,1.22,.6];
};
/** Trunks of a troupe, with drums on them. */
const trunks:Piece=(kit,b,L,random)=>{
  const fine=!kit.mobile,n=fine?18:10,drum=(x:number,y:number,z:number,r:number,h:number,key:MaterialKey)=>{b.lathe([[r,0],[r,h]],y,key,n,x,z);b.lathe([[r,h],[0,h+.004]],y,'linen',n,x,z);for(const k of [.03,h-.03])b.lathe([[r+.005,k-.035],[r+.03,k],[r+.005,k+.035]],y,'circusBrass',n,x,z);if(fine)for(let i=0;i<9;i++){const a=i/9*Math.PI*2,c=(i+.5)/9*Math.PI*2;b.beam([x+Math.cos(a)*(r+.02),y+.06,z+Math.sin(a)*(r+.02)],[x+Math.cos(c)*(r+.02),y+h-.06,z+Math.sin(c)*(r+.02)],.016,.016,'rope',false);}};
  b.box(-1.0,.34,.58,1.2,.66,.70,'circusPaint',ALL&~NY);for(const s of [-.4,.4])b.box(-1.0+s,.34,.58,.09,.68,.72,'circusBrass',ALL&~NY);b.box(-1.0,.68,.58,1.24,.05,.74,'circusBrass',ALL);
  drum(-1.0,.71,.58,.32,.40,'candyBlue');drum(.28,0,.64,.48,.74,'circusRed');drum(1.24,0,.56,.34,.50,'circusIvoryPaint');drum(1.24,.51,.56,.27,.30,'circusRed');return [3.3,1.12,1.1];
};
/** The curved pieces of a ring, stacked, and a ball on top that nobody balances on. */
const curbs:Piece=(kit,b)=>{const fine=!kit.mobile;for(let i=0;i<4;i++)b.box((i%2-.5)*.12,.17+i*.33,.52,2.9,.30,.46,i%2?'circusIvoryPaint':'circusRed',ALL);const r=.42,n=fine?16:8,m=fine?9:5;for(let i=0;i<n;i++)for(let k=0;k<m;k++){const p=(a:number,t:number):[number,number,number]=>[.5+Math.sin(t/m*Math.PI)*Math.cos(a/n*Math.PI*2)*r,1.33+r-Math.cos(t/m*Math.PI)*r,.54+Math.sin(t/m*Math.PI)*Math.sin(a/n*Math.PI*2)*r],a=(i+.5)/n*Math.PI*2,t=(k+.5)/m*Math.PI;facing(b,(i>>1)%2?'candyYellow':'candyBlue',[p(i,k),p(i+1,k),p(i+1,k+1),p(i,k+1)],[Math.sin(t)*Math.cos(a),-Math.cos(t),Math.sin(t)*Math.sin(a)]);}return [3.1,.98,1.4];};
/** Gilded chairs that have been turned up on each other for the night, and stands without music. */
const chairs:Piece=(kit,b)=>{
  const fine=!kit.mobile,one=(x:number,y:number,z:number,up:1|-1)=>{const Y=(h:number)=>up>0?y+h:y+.98-h;b.box(x,Y(.46),z,.44,.06,.42,'circusRed',ALL);for(const s of [-.19,.19]){b.box(x+s,Y(.23),z+.18,.035,.44,.035,'gold',SIDES);b.box(x+s,Y(.48),z-.19,.035,.96,.035,'gold',ALL);}b.box(x,Y(.92),z-.19,.42,.07,.04,'gold',ALL);if(fine)for(const s of [-.09,0,.09])b.box(x+s,Y(.69),z-.19,.02,.40,.02,'gold',SIDES);};
  for(const x of [-1.35,-.75,-.15]){one(x,0,.50,1);one(x,.50,.50,-1);}for(const x of [.62,1.05,1.45]){b.box(x,.55,.5,.03,1.1,.03,'black',SIDES);b.beam([x-.24,1.14,.46],[x+.24,1.14,.46],.02,.05,'black');facing(b,'black',[[x-.24,1.12,.54],[x+.24,1.12,.54],[x+.24,1.42,.40],[x-.24,1.42,.40]],[0,.4,1]);facing(b,'black',[[x-.24,1.12,.54],[x+.24,1.12,.54],[x+.24,1.42,.40],[x-.24,1.42,.40]],[0,-.4,-1]);for(const s of [-1,1])b.beam([x,.24,.5],[x+s*.22,.02,.5+.12],.02,.02,'black',false);}return [3.3,.84,1.5];
};
/** A long roll of the red carpet and buckets of sand along the wall of the house. */
const roll:Piece=(kit,b)=>{const n=kit.mobile?8:16,r=.36,p=(i:number,x:number,k=1):[number,number,number]=>[x,r+Math.sin(i/n*Math.PI*2)*r*k,.62+Math.cos(i/n*Math.PI*2)*r*k];for(let i=0;i<n;i++){const a=(i+.5)/n*Math.PI*2;facing(b,'circusRed',[p(i,-1.6),p(i+1,-1.6),p(i+1,1.1),p(i,1.1)],[0,Math.sin(a),Math.cos(a)]);for(const [x,s] of [[-1.6,-1],[1.1,1]] as const){facing(b,'circusRed',[p(i,x),p(i+1,x),p(i+1,x,.5),p(i,x,.5)],[s,0,0]);facing(b,'black',[p(i,x,.5),p(i+1,x,.5),[x,r,.62],[x,r,.62]],[s,0,0]);}}for(const x of [-1,.5])b.lathe([[r+.006,-.04],[r+.02,0],[r+.006,.04]].map(([q,y])=>[q,y] as const),-9,'rope',4,x,0);b.lathe([[.13,0],[.17,.30]],0,'vermilion',10,1.55,.5);b.lathe([[.16,.26],[0,.27]],0,'earth',10,1.55,.5);return [3.4,1,.74];};
/** A sales table; the boxes on it are empty, as boxes on sales tables are. */
const sale:Piece=(kit,b,L,random)=>{b.box(0,.42,.62,3.1,.84,.84,'candyYellow',ALL&~NY);b.box(0,.86,.62,3.2,.05,.92,'parallelPaint',ALL);const keys=['candyRed','candyBlue','candyPink','parallelPaint'] as const;for(let r=0;r<3;r++)for(let i=0;i<8-r*2;i++)b.box(-1.3+(i+r)*.37,.99+r*.21,.50+(random()-.5)*.08+(r?0:.08),.33,.20,.42,pick(random,keys),ALL&~NY);return [3.2,1.1,1.5];};
/** A row of trolleys pushed into each other. */
const trolleys:Piece=(kit,b)=>{const n=kit.mobile?3:6;for(let i=0;i<n;i++){const x=-1.25+i*(kit.mobile?.8:.42);for(const z of [.36,.86])b.box(x,.68,z,.78,.36,.02,'glass',PZ|NZ);for(const z of [.36,.86])for(const y of [.50,.86])b.box(x,y,z,.80,.025,.03,'steel',ALL);b.box(x-.40,.68,.61,.025,.38,.5,'steel',ALL);b.box(x-.52,.98,.61,.05,.05,.54,'candyRed',ALL);for(const z of [.38,.84]){b.beam([x-.46,.92,z],[x-.30,.12,z],.03,.03,'steel',false);b.beam([x-.34,.16,z],[x+.40,.16,z],.03,.03,'steel',false);b.box(x+.34,.07,z,.12,.13,.04,'black',ALL);}}return [3.3,1.04,1];};
/** Palms in pots. Plastic does not wither, it only gathers dust. */
const palms:Piece=(kit,b,L,random)=>{const fine=!kit.mobile;for(const x of [-1.15,1.15]){b.lathe([[.20,0],[.28,.40],[.30,.46],[.24,.46],[.22,.40],[0,.40]],0,kit.hotel?'hotelBrass':'parallelBlue',fine?14:8,x,.62);b.lathe([[.035,.40],[.025,1.35]],0,'wood',5,x,.62);for(let i=0;i<(fine?11:6);i++){const a=i*2.4+random(),r=.42+random()*.22,h=1.35+random()*.4,dx=Math.cos(a),dz=Math.sin(a)*.62,m=[x+dx*r*.55,h+.22,.62+dz*r*.55] as const,e=[x+dx*r*1.2,h-.10,.62+dz*r*1.2] as const,o=.055;for(const s of [1,-1]){facing(b,'parallelGreen',[[x,1.30,.62],[m[0]-dz*o,m[1],m[2]+dx*o],[e[0],e[1],e[2]],[m[0]+dz*o,m[1],m[2]-dx*o]],[0,s,0]);}}}
  b.box(0,.25,.58,1.3,.09,.52,L.beam,ALL);for(const s of [-.55,.55])b.box(s,.11,.58,.06,.22,.44,L.beam,SIDES);return [2.9,1,1.2];};
/** Where one would ask for a room: the desk, the bell, and behind it a wall of keys. */
const reception:Piece=(kit,b)=>{
  const fine=!kit.mobile;b.box(0,.52,1.00,3.4,1.04,.52,'hotelOak',ALL&~NY);b.box(0,1.07,1.02,3.56,.07,.66,'parallelTiles',ALL);b.box(0,.08,1.27,3.42,.16,.04,'hotelBrass',ALL);for(let i=0;i<5;i++)b.box(-1.36+i*.68,.58,1.272,.56,.72,.03,'hotelShade',PZ);
  b.box(0,1.95,.24,3.2,1.5,.10,'hotelOak',ALL);const c=fine?12:7,r=fine?5:3;for(let i=0;i<c;i++)for(let k=0;k<r;k++){const x=-1.44+(i+.5)*2.88/c,y=1.28+(k+.5)*1.34/r;b.box(x,y,.294,2.4/c,1.1/r,.012,'black',PZ);if((i*5+k*3)%4)b.box(x,y-.02,.32,.028,.10,.03,'hotelBrass',ALL);}
  b.lathe([[.075,0],[.07,.02],[.05,.055],[0,.07]],1.105,'hotelBrass',fine?12:7,.9,1.1);b.box(-.7,1.13,1.08,.44,.04,.32,'hotelLinen',ALL);return [3.6,1.36,1.1];
};
/** The brass cage of a porter, loaded for somebody who has gone up already. */
const porter:Piece=(kit,b,L,random,at)=>{
  const n=kit.mobile?6:12;b.box(0,.22,.62,1.5,.07,.72,'parallelVelvet',ALL);for(const s of [-.68,.68])for(const z of [.32,.92])b.lathe([[.07,0],[.09,.09],[.03,.18]],0,'black',8,s,z);
  for(const z of [.30,.94]){for(const s of [-.72,.72])b.box(s,.80,z,.045,1.16,.045,'hotelBrass',SIDES);for(let i=0;i<n;i++){const p=(k:number):[number,number,number]=>[-Math.cos(k/n*Math.PI)*.72,1.38+Math.sin(k/n*Math.PI)*.42,z];b.beam(p(i),p(i+1),.045,.045,'hotelBrass',false);}}b.box(0,1.80,.62,.05,.05,.66,'hotelBrass',ALL);
  b.box(-.2,.45,.62,.86,.40,.50,'hotelLeather',ALL);b.box(-.1,.76,.60,.66,.22,.42,'hotelOak',ALL);b.box(.46,.56,.62,.28,.62,.46,'hotelLeather',ALL);return [1.7,1.1,1.2];
};
const sofa:Piece=(kit,b,L,random,at)=>{const [x,,z]=b.at([0,0,.72]);
  // The sofa of the hotel looks along one axis only: beside a wall that runs the other way stand trunks.
  if(at.turn&1)return luggage(kit,b,L,random,at);hotelSofa(((g,m)=>{if(!at.turn){g.translate(-x,0,-z).rotateY(Math.PI).translate(x,0,z);}kit.add(g,m);}) as Kit['add'],x,0,z,2.6);return [2.7,1.2,.9];};
/** Pit timber, waiting for a gallery that nobody will prop any more. */
const timber:Piece=(kit,b)=>{const n=kit.mobile?6:9,r=.17;for(const [row,count] of [[0,4],[1,3],[2,2]] as const)for(let i=0;i<count;i++){const z=.36+(i+row/2)*r*2.05,y=r+row*r*1.75,x=((i*7+row*3)%5-2)*.06,p=(k:number,X:number):[number,number,number]=>[X,y+Math.sin(k/n*Math.PI*2)*r,z+Math.cos(k/n*Math.PI*2)*r];for(let k=0;k<n;k++){const a=(k+.5)/n*Math.PI*2;facing(b,'wood',[p(k,x-1.6),p(k+1,x-1.6),p(k+1,x+1.6),p(k,x+1.6)],[0,Math.sin(a),Math.cos(a)]);for(const s of [-1,1])facing(b,'planks',[p(k,x+s*1.6),p(k+1,x+s*1.6),[x+s*1.6,y,z],[x+s*1.6,y,z]],[s,0,0]);}}return [3.4,1.5,1.1];};
/** The rack of the lamp room: a hook for every man of the shift, and the lamps that came back. */
const helmets:Piece=(kit,b,L,random)=>{const fine=!kit.mobile,cols=fine?8:5;b.box(0,1.25,.24,3.3,1.9,.06,'roofMetal',ALL);for(const y of [1.0,1.75]){b.box(0,y+.24,.32,3.3,.06,.16,'wood',ALL);for(let i=0;i<cols;i++){if(random()<.34)continue;const x=-1.45+(i+.5)*2.9/cols;b.lathe([[.17,0],[.15,.08],[.09,.15],[0,.17]],y+.02,i%3?'candyYellow':'civicEnamel',fine?12:7,x,.42);b.box(x,y+.09,.58,.06,.06,.05,'steel',ALL);}}b.box(0,.45,.55,3.0,.07,.36,'wood',ALL);for(const x of [-1.3,1.3])b.box(x,.21,.55,.08,.42,.3,'steel',SIDES);return [3.4,.80,2.2];};
/** A mine tub that has jumped its rails. */
const tub:Piece=(kit,b)=>{const Q=(x:number,y:number,z:number):[number,number,number]=>[x,y,z],W=.92,w=.66,D=.40,d=.30,z=.72,y0=.30,y1=1.02;facing(b,'rust',[Q(-w,y0,z+d),Q(w,y0,z+d),Q(W,y1,z+D),Q(-W,y1,z+D)],[0,-.2,1]);facing(b,'rust',[Q(-w,y0,z-d),Q(w,y0,z-d),Q(W,y1,z-D),Q(-W,y1,z-D)],[0,-.2,-1]);for(const s of [-1,1]){facing(b,'rust',[Q(s*w,y0,z-d),Q(s*w,y0,z+d),Q(s*W,y1,z+D),Q(s*W,y1,z-D)],[s,-.2,0]);b.box(s*W,y1,z,.07,.07,D*2,'steel',ALL);b.box(0,y1,z+s*D,W*2,.07,.07,'steel',ALL);for(const e of [-.42,.42])b.geometry(wheel(kit.mobile).translate(e,.17,z+s*.27),'steel');}
  facing(b,'rock',[Q(-W+.04,y1-.10,z-D+.03),Q(W-.04,y1-.16,z-D+.03),Q(W-.04,y1-.05,z+D-.03),Q(-W+.04,y1-.20,z+D-.03)],[0,1,0]);b.box(0,.27,z,1.5,.07,.4,'steel',ALL);for(const s of [-.27,.27])b.box(0,.035,z+s,3.3,.07,.05,'rust',ALL);return [2,1.2,1.1];};
const wheel=(mobile:boolean)=>new THREE.CylinderGeometry(.17,.17,.06,mobile?7:12).rotateX(Math.PI/2);
const PIECES:Record<Kit['stage'],readonly Piece[]>={shrine:[clogs(false),barrels,offerings],error:[clogs(true),barrels,clogs(false)],outer:[seat,luggage,board],abyss:[jars,boat,offerings],circus:[trunks,curbs],orchestra:[chairs,roll],parallel:[sale,trolleys,palms],ultrareal:[reception,porter,sofa,palms],mountain:[helmets,timber,tub]};
/** Along closed walls only, a whole bay from every mouth; what stands there leaves the middle of the aisle free. */
export function* buildGoods(kit:Kit,L:Look){
  const {grid,doors}=kit.layout,random=seededRandom(kit.seed^0x2bc4d9),list=PIECES[kit.stage];let k=0;
  const spots=[...[15,16,17,19,20,21].map(x=>({x,z:0,turn:0,dx:0,dz:-1})),...[14,15,17,18].map(x=>({x,z:8,turn:2,dx:0,dz:1})),...[1,4,6].map(z=>({x:12,z,turn:3,dx:-1,dz:0})),...[1,4,6].map(z=>({x:23,z,turn:1,dx:1,dz:0}))];
  for(const {x,z,turn,dx,dz} of spots){
    if(grid.has((x+dx)+','+(z+dz))||doors.some(d=>!d.floor&&Math.hypot(d.x-x*4-dx*2,d.z-z*4-dz*2)<3.2))continue;
    const px=x*4+dx*2,pz=z*4+dz*2,b=bench(kit,px,pz,turn),piece=list[k++%list.length],[w,d,h]=piece(kit,b,L,random,{x:px,z:pz,turn});b.done();
    // Beside the flights the aisle is no wider than a corridor: nothing stands out farther than a hand's breadth over a pace.
    if(w){const deep=Math.min(d,1.26),mid=deep/2;kit.block(px-dx*mid,pz-dz*mid,turn&1?deep:w,turn&1?w:deep,h);}yield;
  }
  if(kit.hotel){roundTable(kit,L);yield;}
}
/** Under the chandelier: flowers that were fresh when the last guest arrived. */
function roundTable(kit:Kit,L:Look){
  const b=table(kit),x=70,z=22,fine=!kit.mobile,random=seededRandom(kit.seed^0x2bd80f);b.lathe([[.55,0],[.50,.06],[.10,.14],[.09,.66],[.30,.74]],0,'hotelOak',fine?16:8,x,z);b.lathe([[1.0,.74],[1.04,.77],[1.0,.80],[0,.80]],0,'hotelOak',fine?28:12,x,z);
  b.lathe([[.10,0],[.20,.14],[.17,.34],[.09,.46],[.13,.52]],.80,'hotelPorcelain',fine?14:8,x,z);for(let i=0;i<(fine?16:8);i++){const a=i*2.4,r=.25+random()*.42,h=1.62+random()*.36,p=[x+Math.cos(a)*r*.7,h,z+Math.sin(a)*r*.7] as const,e=[x+Math.cos(a)*r*1.3,h-.28-random()*.2,z+Math.sin(a)*r*1.3] as const;b.beam([x,1.28,z],p,.014,.014,'wood',false);b.beam(p,e,.012,.012,'wood',false);b.lathe([[0,-.09],[.055,-.03],[.02,.03]],e[1],i%3?'dark':'parallelVelvet',5,e[0],e[2]);}
  for(let i=0;i<7;i++){const a=random()*6.28,r=.3+random()*.55;b.box(x+Math.cos(a)*r,.806,z+Math.sin(a)*r,.05,.006,.035,'parallelVelvet',PY);}kit.block(x,z,1.7,1.7,.82);b.done();
}
/** What lies on the ground: one lane from every mouth to the flights and through the void to the southern gate. */
export function buildLanes(kit:Kit,L:Look){
  const b=table(kit),{grid}=kit.layout,h=.9,row=4,put=(x1:number,z1:number,x2:number,z2:number)=>{const n=Math.ceil(Math.max(x2-x1,z2-z1)/7.9),ew=x2-x1>z2-z1;for(let i=0;i<n;i++)kit.box(ew?x1+(i+.5)*(x2-x1)/n:(x1+x2)/2,.008,ew?(z1+z2)/2:z1+(i+.5)*(z2-z1)/n,ew?(x2-x1)/n:x2-x1,.018,ew?z2-z1:(z2-z1)/n,L.lane,PY);};
  const hem=(x1:number,z1:number,x2:number,z2:number)=>{const n=Math.ceil(Math.max(x2-x1,z2-z1)/7.9),ew=x2-x1>z2-z1;for(let i=0;i<n;i++)b.box(ew?x1+(i+.5)*(x2-x1)/n:x1,.012,ew?z1:z1+(i+.5)*(z2-z1)/n,ew?(x2-x1)/n:.09,.024,ew?.09:(z2-z1)/n,L.hem,PY);};
  put(47.1,row-h,92.9,row+h);put(70-h,row+h,70+h,30-h);put(70-h,30-h,80+h,30+h);put(80-h,30+h,80+h,54);
  hem(47.1,row-h,92.9,row-h);hem(48.9,row+h,70-h,row+h);hem(70+h,row+h,91.1,row+h);hem(70-h,row+h,70-h,30+h);hem(70+h,row+h,70+h,30-h);hem(70+h,30-h,80+h,30-h);hem(70-h,30+h,80-h,30+h);hem(80-h,30+h,80-h,54);hem(80+h,30-h,80+h,54);
  for(const [x,next,out] of [[48,11,-1],[92,24,1]] as const)for(let z=0;z<=8;z++)if(grid.has(next+','+z)){const m=z*4,side=x+out*h,wall=x+out*2;
    if(m!==row){const [a,c]=m>row?[row+h,m+h]:[m-h,row-h];put(x-h,a,x+h,c);hem(x-out*h,a,x-out*h,c);hem(x+out*h,m>row?a:m+h,x+out*h,m>row?m-h:c);hem(x-h,m>row?c:a,x+h,m>row?c:a);}
    put(Math.min(side,wall),m-h,Math.max(side,wall),m+h);break;}
  b.done();
}
