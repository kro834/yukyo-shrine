import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import type {StageId} from '../../stage-profile.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {Bench,P3} from '../joinery.ts';
import type {MoverPart} from '../movers.ts';

// What stands on the bell tower above all roofs. One outline per place, one lamp at the top of each: whoever sees it over
// a court knows where he is, and whoever has struck the bell sees from anywhere that the lamp is out.

/** Metres. Deck, the beam everything hangs from, the log, the way it has to go to the bronze. */
export const DECK=4.2,PIVOT=7.2,LOG_Y=5.35,GAP=.32;
export const CROWN_LAMP='shoro-crown',CROWN_POWER=6;
const LAMP_Y=12.1;
const SIDES=[[0,1],[1,0],[0,-1],[-1,0]] as const;
/** Upright faces only: what lies on top or stands on something is never seen. */
const ROUND=ALL&~PY&~NY,CAP=ALL&~NY;

/** A lamp house with four windows: half its width, middle and size of the windows, and which shade burns in it. */
type Lamp={half:number;y:number;w:number;h:number};
const TEMPLE:Lamp={half:1.02,y:LAMP_Y,w:1.9,h:.86};
const LAMPS:Record<StageId,Lamp>={shrine:TEMPLE,error:{half:1.12,y:11.72,w:1.9,h:.5},outer:{half:.36,y:LAMP_Y,w:.72,h:.7},abyss:{half:.42,y:LAMP_Y,w:.84,h:.9},circus:{half:.72,y:12.45,w:1.44,h:1.1},
  orchestra:{half:.44,y:14.1,w:.88,h:.66},mountain:{half:.5,y:LAMP_Y,w:1,h:.7},parallel:{half:.62,y:11.7,w:1.24,h:.9},ultrareal:{half:1.02,y:LAMP_Y,w:1.9,h:.9}};
const LIGHT:Partial<Record<StageId,string>>={abyss:'#9fd0c4',parallel:'#e4f0c4',mountain:'#ffe2b0',error:'#f2dcc4'};

function windows(b:Bench,stage:StageId,fine:boolean,shade:MaterialKey,frame:MaterialKey,bars=5){
  const {half,y,w,h}=LAMPS[stage];b.box(0,y,0,half*2-.04,h,half*2-.04,shade,ROUND);
  for(const [sx,sz] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(sx*half,y,sz*half,.17,h+.12,.17,frame,ROUND);
  for(const e of [h/2+.06,-h/2-.06])b.box(0,y+e,0,half*2+.22,.14,half*2+.22,frame);
  if(fine)for(const [nx,nz] of SIDES)for(let i=1;i<bars;i++){const t=(i/bars-.5)*w;b.box(nx?nx*half:t,y,nz?nz*half:t,nx?.03:.05,h,nz?.03:.05,frame,(nx?nx>0?PX:NX:nz>0?PZ:NZ)|(nx?PZ|NZ:PX|NX));}
  b.fixture(0,LAMP_Y,0,LIGHT[stage]??'#ffb066',CROWN_POWER,CROWN_LAMP);
}
/** Four leaning posts and the frame the bell hangs in; the same bones under most of the roofs. */
function frame(b:Bench,fine:boolean,post:MaterialKey,beam:MaterialKey,top=7.6,w=.28){
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.leg([x*1.84,DECK,z*1.84],[x*1.56,top,z*1.56],w,post);
  // Every beam runs on past the posts: that is how one sees that they are pushed through and not nailed on.
  for(const [y,h,over] of fine?[[top-.12,.22,.42],[top-.78,.15,.22]]:[[top-.12,.24,.42]])for(const o of [1.6,-1.6]){b.box(o,y,0,.15,h,3.2+2*over,beam,ALL&~PY);b.box(0,y+.02,o,3.2+2*over,h,.15,beam,ALL&~PY);}
  hanger(b,beam);
}
function hanger(b:Bench,beam:MaterialKey){b.box(0,PIVOT+.17,0,.26,.34,3.4,beam,ALL&~PY);b.box(1.22,PIVOT+.12,0,2.9,.17,.17,beam,ALL&~PY);}
/** The post and arm of the rope where no eave is wide enough to tie it to. */
function davit(b:Bench,key:MaterialKey){b.box(3.35,5.75,1.9,.15,3.1,.15,key,CAP);b.beam([3.35,7.2,1.9],[4,7.2,2.42],.13,.14,key);b.beam([3.35,6.3,1.9],[3.8,7.1,2.26],.08,.1,key,false);}

/** 袴腰鐘楼: one wide roof with lifted corners, on it a small lit storey under a gable with two fins. */
function temple(b:Bench,stage:StageId,fine:boolean,skin:MaterialKey='tile'){
  frame(b,fine,'red','dark');
  // Bearing blocks under the wall plate; from 4.2 m one looks straight up into them.
  for(const [nx,nz] of SIDES){if(fine)b.arm(nx?nx*1.6:-1.6*nz,7.62,nz?nz*1.6:1.6*nx,nx,nz,1.5,.15,.2,'dark');b.block(nx*1.6,7.6,nz*1.6,.36,.42,'dark',true);b.block(nx?nx*1.6:-1.6*nz,7.8,nz?nz*1.6:1.6*nx,.42,.24,'dark',true);}
  for(const [nx,nz] of SIDES)b.beam([nx?nx*2.1:-2.5,8.1,nz?nz*2.1:-2.5],[nx?nx*2.1:2.5,8.1,nz?nz*2.1:2.5],.18,.2,'dark',false,false);
  b.quad('dark',[-2.3,8.3,-2.3],[2.3,8.3,-2.3],[2.3,8.3,2.3],[-2.3,8.3,2.3]);
  b.roof({e:4.8,ye:8,i:1.3,yi:11.3,wall:2.2,lift:.46,sag:.15,courses:4,across:6,pitch:fine?1.2:9,skin,timber:'dark',edge:'dark',rafter:[.10,.13],laps:false,ceiling:false,under:8.44});
  b.box(0,11.32,0,2.75,.3,2.75,'dark',CAP);
}
/** The small gable over the lamp (入母屋), ridge from east to west, a fin at either end. */
function gable(b:Bench,fine:boolean,skin:MaterialKey){
  b.roof({e:2.05,ye:12.74,i:1.12,yi:13.28,wall:1.12,lift:.2,sag:.1,courses:2,across:4,pitch:9,skin,timber:'dark',edge:'dark',laps:false,ceiling:false,under:12.8});
  for(const o of [1,-1]){
    const s=(x:number,y:number,z:number):P3=>[x*o,y,z*o];
    b.quad(skin,s(-1.24,13.24,1.18),s(1.24,13.24,1.18),s(1.24,13.62,.62),s(-1.24,13.62,.62));b.quad(skin,s(-1.24,13.62,.62),s(1.24,13.62,.62),s(1.24,14.24,0),s(-1.24,14.24,0));
    b.quad('plaster',s(1.06,13.24,1.1),s(1.06,13.24,-1.1),s(1.06,13.62,-.6),s(1.06,13.62,.6));b.quad('plaster',s(1.06,13.62,.6),s(1.06,13.62,-.6),s(1.06,14.2,-.02),s(1.06,14.2,.02));
    for(const z of [1,-1]){b.beam(s(1.2,13.2,1.2*z),s(1.2,13.6,.62*z),.12,.16,'dark',true);b.beam(s(1.2,13.6,.62*z),s(1.2,14.2,.02*z),.12,.16,'dark',false);}
    b.leg(s(1.16,14.3,0),s(1.34,14.62,0),.24,'dark');b.leg(s(1.34,14.62,0),s(1.2,14.84,0),.16,fine?'gold':'dark');
  }
  b.box(0,14.32,0,2.5,.26,.26,'dark');
}
/** 火の見櫓: nothing but legs and rungs, one lamp under a hat, a hoop bell where one can reach it. */
function lookout(b:Bench,fine:boolean){
  const w=(y:number)=>1.84-(y-DECK)*.152,levels=[DECK,6.1,8.1,9.9,11.4],at=(x:number,z:number,y:number):P3=>[x*w(y),y,z*w(y)];
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.leg(at(x,z,DECK),at(x,z,12.9),.17,'wood');
  levels.slice(1).forEach((y,n)=>{const low=levels[n];for(const [nx,nz] of SIDES){const a=(s:number,h:number):P3=>nx?at(nx,s,h):at(s,nz,h);b.beam(a(-1.12,y),a(1.12,y),.09,.13,'wood');
    if(n||!fine&&nx)continue;b.beam(a(-1,low+1.2),a(1,y),.05,.1,'wood',false);}
    if(n)for(const [nx,nz] of SIDES){const a=(s:number,h:number):P3=>nx?at(nx,s,h):at(s,nz,h);b.beam(a(-1,low),a(1,y),.05,.09,'wood',false);if(fine)b.beam(a(1,low),a(-1,y),.05,.09,'wood',false);}});
  // Ladder on the lane side, and the boards the watchman stood on.
  for(let y=7.6;fine&&y<11.3;y+=.42)b.box(0,y,w(y)+.02,.5,.05,.06,'wood',ALL&~NZ);b.box(0,11.42,0,2,.1,2,'wood');
  b.roof({e:1.75,ye:12.82,i:0,yi:14.3,wall:.6,lift:.16,sag:.12,courses:3,across:4,pitch:9,skin:'roofMetal',timber:'dark',edge:'dark',laps:false,under:12.9});b.box(0,14.5,0,.12,.6,.12,'steel');
  hanger(b,'wood');davit(b,'wood');
}
/** Abyss: four rock ribs bend over the bell; the chain comes out of the dark above, with a lamp in its links. */
function ribs(b:Bench,fine:boolean,random:()=>number){
  const bend:readonly P3[]=[[2.25,DECK-.1,.62],[2.35,6.6,.5],[1.95,8.7,.38],[1.12,10.5,.24],[.42,11.2,.1]];
  SIDES.forEach((_,q)=>{const a=(q+.5)*Math.PI/2,c=Math.cos(a),s=Math.sin(a),stop=q===2?3:5,k=.92+random()*.16;for(let i=0;i<stop-1;i++){const [r,y,w]=bend[i],[r2,y2]=bend[i+1];b.leg([c*r,y,s*r],[c*r2*k,y2*(i?k*.5+.5:1),s*r2*k],w,'rock');}});
  const links=fine?12:8;for(let i=0;i<links;i++){const y=PIVOT+.25+(14.8-PIVOT-.25)*(i+.5)/links,h=(14.8-PIVOT)/links*.62,flat=i&1;if(Math.abs(y-LAMP_Y)<.6)continue;
    for(const o of [-.13,.13])b.box(flat?o:0,y,flat?0:o,.075,h,.075,'steel',ROUND);for(const e of [-1,1])b.box(0,y+e*h/2,0,flat?.33:.075,.075,flat?.075:.33,'steel');}
  b.box(0,PIVOT+.17,0,.4,.3,.4,'steel');b.box(1.22,PIVOT+.12,0,2.9,.13,.13,'steel');for(const e of [.55,-.55])b.box(0,LAMP_Y+e,0,1.06,.08,1.06,'steel');davit(b,'steel');
}
/** 力試しの塔: a scale as high as a house, bulbs down both sides, a globe on top. */
function striker(b:Bench,fine:boolean){
  const stripes=fine?9:5,step=7/stripes;
  for(let i=0;i<stripes;i++){const w=1.75-i*.6/stripes;b.box(0,DECK+step*(i+.5),0,w,step,.46,i&1?'circusIvoryPaint':'circusRed',ROUND);b.box(0,DECK+step*(i+.5),0,.46,step,w,i&1?'circusRed':'circusIvoryPaint',ROUND);}
  for(let i=0;i<(fine?7:4);i++){const y=5.1+i*(fine?.9:1.5);for(const x of [-1,1])b.box(x*(.93-i*(fine?.036:.06)),y,.0,.13,.13,.5,'circusGlow');}
  b.box(0,11.3,0,1.5,.22,1.5,'circusBrass');b.box(0,11.6,0,.5,.5,.5,'circusRed',ROUND);
  b.lathe([[.3,0],[.62,.16],[.74,.5],[.62,.86],[.3,1.08]],11.9,'circusGlow',fine?12:8);for(const y of [11.86,12.96])b.lathe([[0,0],[.42,0],[.34,.1],[0,.12]],y,'circusBrass',fine?12:8);
  for(let q=0;q<4;q++){const a=q*Math.PI/2+.4,r=.1;b.leg([Math.cos(a)*.34,13,Math.sin(a)*.34],[Math.cos(a)*r,13.9,Math.sin(a)*r],.1,'circusBrass');}b.box(0,14.2,0,.08,1.2,.08,'circusBrass');b.quad('circusRed',[.04,14.3,0],[1.1,14.42,0],[1.1,14.56,0],[.04,14.8,0]);b.quad('circusRed',[1.1,14.42,0],[.04,14.3,0],[.04,14.8,0],[1.1,14.56,0]);
  // The arm of the bell high up, the arm the hammer swings from.
  b.box(.95,11.24,0,1.1,.1,.12,'circusBrass');b.box(1.65,PIVOT+.1,0,2,.14,.14,'circusBrass');davit(b,'circusBrass');
}
/** Tubular bells nine metres long: a row that hangs like the pipes of an organ, the longest in the middle. */
function tubes(b:Bench,fine:boolean){
  for(const z of [-2.35,2.35]){b.box(0,9,z,.24,9.6,.24,'gold',ROUND);b.box(0,DECK+.2,z,.7,.4,.5,'dark',CAP);b.box(0,13.9,z,.44,.3,.44,'gold');}
  b.box(0,13.55,0,.34,.42,5.4,'dark');b.box(0,13.82,0,.44,.12,5.6,'gold');for(const [y,z] of [[6.3,2.15],[6.3,-2.15]] as const)b.box(0,y,z,.12,.12,.4,'gold');
  for(let i=1;i<=3;i++)for(const s of [-1,1]){const long=8.2-i*1.15+(s>0?.35:0),r=.15-i*.012,z=s*i*.62;b.lathe([[0,0],[r,0],[r,long],[r*.5,long+.06]],13.3-long,'gold',fine?8:6,0,z);b.box(0,13.36,z,.03,.24,.03,'rope',ROUND);}
  for(const z of [-1.05,1.05])b.beam([0,13.95,z*2.1],[0,14.4,z*.4],.1,.14,'gold',false);
  b.lathe([[.18,0],[.36,.14],[.4,.32],[.28,.52],[.1,.62]],13.8,'light',fine?10:6);b.lathe([[.14,0],[.05,.12],[.09,.2],[0,.34]],14.42,'gold',6);
  b.box(1.22,PIVOT+.12,0,2.9,.14,.14,'dark');davit(b,'gold');
}
/** A station of the ropeway: concrete portal, flat slab, and the pylon with its two sheaves. */
function pylon(b:Bench,fine:boolean){
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.leg([x*1.8,DECK,z*1.8],[x*1.6,7.7,z*1.6],.4,'concrete');hanger(b,'steel');
  b.box(0,7.92,0,6.6,.38,6.6,'concrete');b.box(0,8.2,0,6.2,.18,6.2,'roofMetal',CAP);
  const w=(y:number)=>.95-(y-8.2)*.11,at=(x:number,z:number,y:number):P3=>[x*w(y),y,z*w(y)];for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.leg(at(x,z,8.2),at(x,z,13.4),.13,'steel');
  const rows=[8.3,9.5,10.6,11.5];rows.forEach((y,n)=>{if(n)for(const [nx,nz] of SIDES){const a=(s:number,h:number):P3=>nx?at(nx,s,h):at(s,nz,h);b.beam(a(n&1?-1:1,rows[n-1]),a(n&1?1:-1,y),.06,.08,'steel',false);if(fine)b.beam(a(-1,y),a(1,y),.06,.08,'steel',false);}});
  b.box(0,13.4,0,4.6,.24,.36,'steel');b.box(0,13.85,0,.2,.7,.2,'steel');for(const x of [-2.1,2.1]){b.beam([x,13.5,0],[0,14.15,0],.07,.09,'steel',false);for(const z of [-.24,.24])b.box(x,13.15,z,.62,.34,.08,'steel');b.box(x,13.36,0,.12,.1,1.5,'steel');}
  b.beam([4,7.75,1.2],[4,7.75,2.5],.12,.14,'steel');
}
/** The signal of a level crossing where no road is: two crossed boards, two lamps, a gong on the pole. */
function crossing(b:Bench,fine:boolean){
  for(const o of [1.7,-1.7]){b.box(o,5.9,-1.7,.14,3.4,.14,'steel',ROUND);b.box(o,5.9,1.7,.14,3.4,.14,'steel',ROUND);b.box(o,7.6,0,.14,.14,3.54,'steel');b.box(0,7.6,o,3.54,.14,.14,'steel');}hanger(b,'steel');
  b.box(0,10.9,0,.26,6.4,.26,'steel',ROUND);
  // Yellow and black in short lengths, on both sides of the pole: from every street it is the same cross.
  const n=fine?7:5;for(const face of [0,1])for(const s of [1,-1])for(let i=0;i<n;i++){const t=(i-(n-1)/2)*3.7/n,y=13.1,u=(d:number,e:number):P3=>{const x=(t+d)*.82-s*e*.57,h=y+s*(t+d)*.57+e*.82;return face?[0,h,x]:[x,h,0];},l=1.85/n,key:MaterialKey=i&1?'black':'candyYellow';
    b.quad(key,u(-l,-.17),u(l,-.17),u(l,.17),u(-l,.17));b.quad(key,u(l,-.17),u(-l,-.17),u(-l,.17),u(l,.17));}
  b.box(0,10.65,0,1.5,.2,1.5,'steel');for(const [x,z] of SIDES)b.box(x*.68,11.05,z*.68,x?.12:.62,.5,z?.12:.62,'candyRed');b.box(0,12.28,0,1.4,.12,1.4,'steel');davit(b,'steel');
}
/** The bell on the porter's desk, as a pavilion: a dome of brass ribs, a lit ring, the button. */
function pavilion(b:Bench,fine:boolean){
  for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.lathe([[.2,0],[.2,.2],[.1,.32],[.1,2.8],[.2,3.05],[.24,3.4]],DECK,'gold',fine?8:5,x*1.7,z*1.7);hanger(b,'dark');
  const sides=fine?16:10;b.lathe([[2.75,0],[2.9,.1],[2.9,.34],[2.72,.4]],7.5,'gold',sides);b.lathe([[2.75,0],[2.85,.5],[2.62,1.4],[2.1,2.35],[1.35,3.1],[1.1,3.5]],7.9,'hotelOak',sides);b.lathe([[0,0],[2.75,0]].reverse() as [number,number][],7.52,'dark',sides);
  for(let i=0;i<(fine?8:4);i++){const a=i/(fine?8:4)*Math.PI*2,c=Math.cos(a),s=Math.sin(a),pts=[[2.92,8.4],[2.68,9.32],[2.15,10.28],[1.38,11.05]];for(let k=0;k<3;k++)b.leg([pts[k][0]*c,pts[k][1],pts[k][0]*s],[pts[k+1][0]*c,pts[k+1][1],pts[k+1][0]*s],.1,'gold');}
  b.lathe([[1.55,0],[1.6,.12],[1.3,.5],[.7,.86],[.24,.98],[.24,1.3],[.42,1.42],[.42,1.6],[0,1.72]],12.72,'gold',sides);b.lathe([[1.1,0],[1.35,.1],[1.35,.22],[1.1,.24]],11.36,'gold',sides);davit(b,'gold');
}
/** 道成寺: the great roof again, and on it, where the lamp should be, something round and black with light under it. */
function eclipse(b:Bench,fine:boolean){
  const n=fine?14:8,r=1.62,y=12.98,row=(k:number)=>[Math.max(.001,Math.sin(k*Math.PI/7))*r,-Math.cos(k*Math.PI/7)*r] as const;
  b.lathe(Array.from({length:8},(_,k)=>row(k)),y,'black',n);b.box(0,12.1,0,2.3,.1,2.3,'dark');
}

export function* raiseCrown(b:Bench,stage:StageId,fine:boolean,random:()=>number):Generator<void>{
  const roofed=(skin:MaterialKey)=>{temple(b,stage,fine,skin);};
  if(stage==='outer')lookout(b,fine);else if(stage==='abyss')ribs(b,fine,random);else if(stage==='circus')striker(b,fine);else if(stage==='orchestra')tubes(b,fine);
  else if(stage==='mountain')pylon(b,fine);else if(stage==='parallel')crossing(b,fine);else if(stage==='ultrareal')pavilion(b,fine);else roofed('tile');
  b.done();yield;
  // Round lamps burn in their own shade; the field needs their light all the same.
  if(stage==='circus'||stage==='orchestra')b.fixture(0,LAMP_Y,0,'#ffc27c',CROWN_POWER,CROWN_LAMP);
  else windows(b,stage,fine,stage==='parallel'?'coolLight':'light',stage==='mountain'||stage==='abyss'||stage==='parallel'?'steel':stage==='ultrareal'?'gold':'dark',stage==='outer'||stage==='abyss'||stage==='mountain'?2:4);
  if(stage==='shrine')gable(b,fine,'tile');else if(stage==='error')eclipse(b,fine);
}

// ---- What hangs and moves ----------------------------------------------------------------------------------------------
type Part=Omit<MoverPart,'group'>;
export type Hanging={/** height of whatever the rope over the edge is tied to */rope:number;/** the beam or hook the bell swings from */pivot:number;bell:readonly Part[];log:readonly Part[];puck?:boolean};
const bronze=(size:P3,y:number,pivot:number,tint?:string,key:MoverPart['key']='steel'):Part[]=>[{part:'lathe',shape:'bell',key,size,at:[0,y,0],...(tint?{tint}:{})},{part:'beam',key,size:[.09,pivot-y-size[1]/2+.06,.3],at:[0,(pivot+y+size[1]/2)/2,0],...(tint?{tint}:{})}];
const LOG:readonly Part[]=[{part:'beam',key:'wood',size:[1.7,.2,.2],at:[1.82,LOG_Y,0]}],GREEN='#4a5246';
const great:Hanging={rope:8.05,pivot:PIVOT,bell:bronze([1.3,1.64,1.3],5.72,PIVOT,GREEN),log:LOG};
export const HANGING:Record<StageId,Hanging>={
  shrine:great,
  // The bell of the story comes down over whoever hides beneath it: it hangs a hand's breadth lower than it should.
  error:{...great,bell:bronze([1.62,2.02,1.62],5.42,PIVOT,'#2c2b2a')},
  outer:{rope:7.2,pivot:PIVOT,bell:bronze([.62,.86,.62],5.75,PIVOT,'#46463c'),log:[{part:'beam',key:'wood',size:[1.9,.09,.09],at:[1.62,LOG_Y+.12,0]},{part:'beam',key:'wood',size:[.34,.2,.2],at:[.84,LOG_Y+.12,0]}]},
  abyss:{rope:7.2,pivot:PIVOT,bell:bronze([1.44,1.7,1.44],5.7,PIVOT,'#4d6a5c'),log:LOG},
  circus:{rope:7.2,pivot:11.2,bell:bronze([.8,.72,.8],10.7,11.2,undefined,'gold').map(q=>({...q,at:[1.3,q.at![1],0] as P3})),log:[{part:'beam',key:'red',size:[.7,.46,.46],at:[1.62,LOG_Y,0]},{part:'beam',key:'wood',size:[1.3,.08,.08],at:[2.4,LOG_Y,0]}],puck:true},
  orchestra:{rope:7.2,pivot:13.3,bell:[{part:'lathe',shape:'rod',key:'gold',size:[.36,8.6,.36],at:[0,9,0]}],log:[{part:'beam',key:'red',size:[.4,.3,.3],at:[.76,LOG_Y,0]},{part:'beam',key:'wood',size:[1.6,.07,.07],at:[1.72,LOG_Y,0]}]},
  mountain:{rope:7.7,pivot:PIVOT,bell:bronze([.8,.9,.8],5.85,PIVOT,undefined,'gold'),log:LOG},
  parallel:{rope:7.2,pivot:PIVOT,bell:bronze([1.2,.62,1.2],5.75,PIVOT,'#8d918c'),log:LOG},
  ultrareal:{rope:7.2,pivot:PIVOT,bell:bronze([1.5,1.05,1.5],5.6,PIVOT,undefined,'gold'),log:LOG},
};
/** The heights a rule needs travel in the name of the group: a rule does not know the place it runs in. */
export function strikerParts(stage:StageId):MoverPart[]{
  const h=HANGING[stage],lamp=LAMPS[stage],into=(group:string,parts:readonly Part[]):MoverPart[]=>parts.map(p=>({...p,group})),rope='#5f5238',dust='#77705f';
  const cord=(x:number):Part=>({part:'beam',key:'wood',size:[.035,PIVOT-LOG_Y,.035],at:[x,(PIVOT+LOG_Y)/2,0],tint:rope});
  return [
    ...into('bell:'+h.pivot,h.bell),...into('log',h.log),...into('sling',[cord(1.3),cord(2.35)]),
    ...into('pull',[{part:'beam',key:'wood',size:[.045,.95,.045],at:[2.58,LOG_Y-.5,0],tint:rope}]),
    // The same rope, afterwards: three turns on the boards.
    ...into('coil',[[.5,.1,0],[.44,.2,.9],[.34,.28,1.9]].map(([w,y,a]):Part=>({part:'beam',key:'wood',size:[w,.05,w*.7],at:[3.1,DECK+y*.4,.55],turn:[0,a,0],tint:rope}))),
    ...into('cord',[{part:'beam',key:'red',size:[.12,.3,.3],at:[2.2,LOG_Y,0],tint:'#8f1f18'}]),
    // Dust lies everywhere but where the bell keeps it off; after the first toll it is gone there too.
    ...into('dust',[0,1,2].map((k):Part=>({part:'beam',key:'wood',size:[1.36,.006,.785],at:[0,DECK+.008+k*.002,0],turn:[0,k*Math.PI/3,0],tint:dust,gloss:1}))),
    ...(h.pivot===PIVOT?into('hook:'+h.pivot,[{part:'beam',key:'steel',size:[.06,.5,.06],at:[0,PIVOT-.25,0]},{part:'beam',key:'steel',size:[.26,.06,.06],at:[.1,PIVOT-.5,0]},{part:'beam',key:'steel',size:[.06,.2,.06],at:[.21,PIVOT-.41,0]}]):[]),
    ...(h.puck?into('puck',[{part:'beam',key:'gold',size:[.34,.16,.62],at:[0,DECK+.9,0]}]):[]),
    ...SIDES.flatMap(([nx,nz],n)=>into('shutter'+n,[{part:'beam',key:'wood',size:[nx?.05:lamp.w+.16,lamp.h+.06,nx?lamp.w+.16:.05],at:[nx*(lamp.half+.13),lamp.y,nz*(lamp.half+.13)],tint:'#1d1712'}])),
  ];
}
