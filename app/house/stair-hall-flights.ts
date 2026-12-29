import {seededRandom} from '../seeded-random.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ,SIDES,SOFFIT,STAIRS,U,facing,table,type Bench,type Kit,type Look,type MaterialKey} from './stair-hall-look.ts';

type Flight=(typeof STAIRS)[number];
const STEPS=24,RISE=U/STEPS;
/** The mass of a flight seen from one side: `out` points away from it, `z` runs along the foot, `top` is the height of the steps there. */
type Flank={b:Bench;L:Look;kit:Kit;x:number;out:1|-1;s:Flight;run:number;random:()=>number;face:number;top(z:number):number};
/** What fills the space under the steps. It keeps within the box that stops a body at the side of the flight. */
type Filling=(f:Flank)=>void;

/** Boards from step to step, so that no slit opens between the treads and what stands under them. */
function boarded(f:Flank,key:MaterialKey){for(let i=0;i<STEPS;i++){const z=f.s.minZ+i*f.run,h=(i+1)*RISE;facing(f.b,key,[[f.x,0,z],[f.x,0,z+f.run],[f.x,h,z+f.run],[f.x,h,z]],[f.out,0,0]);}}
/** Fields of `wide` steps by `high` risers under the slope, from the floor up. */
function fields(f:Flank,wide:number,high:number,put:(z:number,y:number,w:number,h:number,row:number,col:number)=>void){
  for(let col=0;col*wide<STEPS;col++){const low=(col*wide+1)*RISE,rows=Math.floor((low+.001)/(high*RISE));for(let row=0;row<rows;row++)put(f.s.minZ+(col+.5)*wide*f.run,row*high*RISE,wide*f.run,high*RISE,row,col);}
}
const plate=(f:Flank,z:number,y:number,w:number,h:number,deep:number,key:MaterialKey,faces=ALL)=>f.b.box(f.x+f.out*deep/2,y,z,deep,h,w,key,faces&~(f.out>0?NX:PX));
/** 箱階段: the whole flight is a chest of drawers. In エラー a few of them have been left open. */
const drawers:Filling=f=>{
  const {L,kit,b,out}=f,fine=!kit.mobile,odd=kit.stage==='error';boarded(f,'dark');
  fields(f,2,2,(z,y,w,h,row,col)=>{
    const two=fine&&(row*7+col*3)%4!==0,parts=two?2:1,pull=odd&&f.random()<.16?.34:.045;
    for(let i=0;i<parts;i++){const pw=w/parts,cz=z-w/2+(i+.5)*pw;plate(f,cz,y+h/2,pw-.05,h-.05,pull*(odd&&i?0.4:1)+.02,'wood');
      if(fine){const front=pull*(odd&&i?0.4:1)+.02;b.box(f.x+out*(front+.012),y+h*.52,cz,.022,.05,.17,L.cap,ALL&~(out>0?NX:PX));b.box(f.x+out*(front+.004),y+h*.60,cz,.008,.16,.20,'black',out>0?PX:NX);}}
  });
};
/** Coin lockers. Some doors stand open, and what is in them is dark. */
const lockers:Filling=f=>{
  const {kit,b,out}=f,fine=!kit.mobile;boarded(f,'steel');
  fields(f,1,3,(z,y,w,h,row,col)=>{const open=f.random()<.09;
    if(open){plate(f,z,y+h/2,w-.08,h-.08,.012,'black',out>0?PX:NX);b.box(f.x+out*.10,y+h/2,z-w/2+.05,.2,h-.08,.025,'civicEnamel',ALL);return;}
    plate(f,z,y+h/2,w-.06,h-.06,.04,(row+col)%5===0?'civicPaint':'civicEnamel');if(fine){plate(f,z+w*.32,y+h*.5,.05,.09,.065,'candyYellow');plate(f,z-w*.1,y+h*.74,.24,.10,.046,'dark',out>0?PX:NX);}});
};
/** Niches cut into the rock, with jars in them for whoever is still down there. */
const niches:Filling=f=>{
  const {kit,b,out}=f;boarded(f,'rock');
  fields(f,3,4,(z,y,w,h,row,col)=>{plate(f,z,y+h*.5,w-.42,h-.24,.012,'black',out>0?PX:NX);plate(f,z,y+.10,w-.30,.07,.16,'stone');
    if((col+row)%2===0)for(const s of kit.mobile?[0]:[-1,0,1])b.lathe([[.05,0],[.10,.06],[.115,.17],[.06,.26],[.075,.29]],y+.135,'pottery',kit.mobile?6:9,f.x+out*.02,z+s*.42);});
};
/** Painted panels as on the front of a show wagon: a lozenge in a frame. */
const lozenges:Filling=f=>{
  const {b,out}=f;boarded(f,'circusPaint');
  fields(f,2,4,(z,y,w,h,row,col)=>{plate(f,z,y+h/2,w-.12,h-.10,.03,'circusIvoryPaint');const x=f.x+out*.034,key:MaterialKey=(row+col)%2?'circusRed':'candyBlue',a=w*.36,c=h*.38,m=y+h/2;
    facing(b,key,[[x,m-c,z],[x,m,z+a],[x,m+c,z],[x,m,z-a]],[out,0,0]);plate(f,z,m,.10,.10,.06,'circusBrass');});
};
/** Dressed stone with blind arches, and a grille where the prompter used to sit. */
const arcade:Filling=f=>{
  const {b,out,L}=f;boarded(f,'stone');
  fields(f,3,1,(z,y,w,h,row,col)=>{if(row)return;const top=(col*3+1)*RISE-.35;if(top<.7){plate(f,z,.10,w,.20,.06,'dark');return;}
    const x=f.x+out*.012,a=w*.36,spring=top-Math.min(a,top*.45);facing(b,'black',[[x,.24,z-a],[x,.24,z+a],[x,spring,z+a],[x,spring,z-a]],[out,0,0]);
    const n=f.kit.mobile?5:12;for(let i=0;i<n;i++){const t=(k:number)=>k/n*Math.PI,p=(k:number):[number,number,number]=>[x,spring+Math.sin(t(k))*(top-spring),z+Math.cos(t(k))*a];facing(b,'black',[p(i),p(i+1),[x,spring,z],[x,spring,z]],[out,0,0]);b.beam([f.x+out*.05,p(i)[1],p(i)[2]],[f.x+out*.05,p(i+1)[1],p(i+1)[2]],.08,.10,L.cap,false);}
    // A row of slats stands in the arch, as in front of organ pipes.
    for(let u=-a+.16;u<a-.08;u+=.22){const y=spring+Math.sin(Math.acos(u/a))*(top-spring);plate(f,z+u,(y+.24)/2,.06,y-.24,.05,'dark');}
    for(const s of [-1,1])plate(f,z+s*a,(spring+.24)/2,.09,spring-.24,.09,L.cap);plate(f,z,.12,w,.24,.08,'dark');});
};
/** The truss of an escalator under its steel skirt. */
const skirt:Filling=f=>{
  const {b,out,s}=f;boarded(f,'parallelPaint');const x=f.x+out*.05;
  b.beam([x,.10,s.minZ],[x,U+.02,s.maxZ],.10,.42,'steel');b.beam([x,-.30,s.minZ+.2],[x,U-.50,s.maxZ],.05,.04,'candyRed',false);
  fields(f,3,5,(z,y,w,h)=>{plate(f,z,y+h/2,w-.06,h-.06,.03,'parallelBlue');});
};
/** Panels of oak, and a rack of pigeonholes with keys that nobody has asked for. */
const panels:Filling=f=>{
  const {L,kit}=f,fine=!kit.mobile;boarded(f,'hotelOak');
  fields(f,2,4,(z,y,w,h,row)=>{plate(f,z,y+h/2,w-.10,h-.10,.035,'hotelOak');plate(f,z,y+h/2,w-.42,h-.36,.05,row?'hotelLeather':'hotelOak');if(fine&&row)plate(f,z,y+h*.42,.05,.16,.075,L.cap);});
  plate(f,(f.s.minZ+f.s.maxZ)/2,.09,f.s.maxZ-f.s.minZ,.18,.09,'hotelBrass');
};
/** Pit props and the lagging of a heading. */
const props:Filling=f=>{
  const {b,out,s}=f;boarded(f,'roofMetal');for(let i=2;i<=STEPS;i+=3){const z=s.minZ+i*f.run-.12,h=i*RISE;plate(f,z,h/2,.18,h,.09,'wood');if(i>5)b.beam([f.x+out*.06,h-.9-i*.05,z],[f.x+out*.06,h-.1,z-1.6],.08,.14,'wood',false);}
  b.beam([f.x+out*.065,.14,s.minZ],[f.x+out*.065,U-.06,s.maxZ],.13,.24,'rust');
};
const FILL:Record<Kit['stage'],Filling>={shrine:drawers,error:drawers,outer:lockers,abyss:niches,circus:lozenges,orchestra:arcade,parallel:skirt,ultrareal:panels,mountain:props};
/** One of the two flights: steps, sides, handrails that begin and end at a post, and the lamps on these. */
export function* buildFlight(kit:Kit,L:Look,s:Flight){
  const b=table(kit),run=(s.maxZ-s.minZ)/STEPS,x=(s.minX+s.maxX)/2,w=s.maxX-s.minX,escalator=kit.parallel,random=seededRandom(kit.seed^0x2b91c3^Math.round(s.minX));
  for(let i=0;i<STEPS;i++){
    const y=(i+1)*RISE,z=s.minZ+i*run;kit.box(x,y-RISE/2,z+run/2,w,RISE,run,L.tread,PY|NZ);
    if(escalator){for(const t of kit.mobile?[0]:[-.45,-.15,.15,.45])b.box(x+t*2.6,y+.006,z+run/2,.05,.012,run,'black',PY);b.box(x,y+.012,z+.03,2.9,.026,.06,'candyYellow',PY|NZ);continue;}
    b.box(x,y+.004,z+.02,w-.06,.032,.07,L.cap==='rope'?'stone':L.cap,PY|NZ);
    if(L.runner)b.box(x,y-RISE/2+.012,z+run/2-.012,w*.56,RISE+.02,run,L.runner,PY|NZ);
  }
  b.done();yield;
  for(const out of [-1,1] as const){FILL[kit.stage]({b,L,kit,x:out<0?s.minX:s.maxX,out,s,run,random,face:0,top:z=>(z-s.minZ)/(s.maxZ-s.minZ)*U});b.done();yield;}
  // The back of the flight closes the aisle under the gallery: a pair of doors behind which the brooms are kept.
  kit.block(x,s.maxZ-.1,w,.2,SOFFIT);b.box(x,SOFFIT/2,s.maxZ-.06,w+.2,SOFFIT,.12,L.wall,PZ);
  for(const t of [-1,1]){b.box(x+t*.62,1.22,s.maxZ+.03,1.18,2.3,.06,L.dado,ALL&~NZ&~NY);b.box(x+t*.62,1.5,s.maxZ+.065,.9,1.4,.02,L.frame,PZ);b.box(x+t*.12,1.15,s.maxZ+.09,.05,.22,.05,L.cap,ALL&~NZ);}
  b.box(x,2.46,s.maxZ+.05,2.7,.16,.12,L.beam,ALL&~NZ);for(const t of [-1,1])b.box(x+t*1.29,1.2,s.maxZ+.05,.12,2.4,.12,L.beam,ALL&~NZ&~NY);
  rails(kit,b,L,s);b.done();
}
function rails(kit:Kit,b:Bench,L:Look,s:Flight){
  const fine=!kit.mobile,glassy=L.fill==='glass';
  for(const side of [-1,1]){
    const x=side<0?s.minX:s.maxX;
    b.beam([x,1.02,s.minZ],[x,U+1.02,s.maxZ],glassy?.16:.11,glassy?.10:.10,glassy?'black':L.rail);
    if(glassy){for(let i=0;i<5;i++){const z1=s.minZ+i*4+.05,z2=z1+3.9,h=(z:number)=>(z-s.minZ)/20*U;b.quad('glass',[x,h(z1)+.23,z1],[x,h(z2)+.23,z2],[x,h(z2)+.96,z2],[x,h(z1)+.96,z1]);b.quad('glass',[x,h(z2)+.23,z2],[x,h(z1)+.23,z1],[x,h(z1)+.96,z1],[x,h(z2)+.96,z2]);}}
    else{b.beam([x,.30,s.minZ],[x,U+.30,s.maxZ],.06,.07,L.rail,false);if(fine)b.beam([x,.66,s.minZ],[x,U+.66,s.maxZ],.045,.05,L.rail,false);const n=fine?20:10;for(let i=1;i<n;i++){const z=s.minZ+i*20/n,y=i*U/n;b.box(x,y+.52,z,i%2?.045:.09,.92,i%2?.045:.09,L.rail,SIDES);}}
    // It begins at a post with a lamp at the foot and ends at another on the gallery.
    for(const [z,y,warm] of [[s.minZ-.12,0,true],[s.maxZ+.12,U,false]] as const){
      b.box(x,y+.68,z,.24,1.36,.24,L.rail,ALL&~NY);b.box(x,y+1.39,z,.34,.07,.34,L.cap==='rope'?L.beam:L.cap,ALL);
      if(kit.hotel||kit.gothic||kit.circus)b.lathe([[.05,0],[.16,.10],[.19,.24],[.12,.40]],y+1.42,kit.circus?'circusGlow':kit.hotel?'hotelBulb':'light',fine?12:7,x,z);
      else{b.box(x,y+1.62,z,.24,.38,.24,kit.parallel||kit.mountain?'coolLight':'light',SIDES);b.box(x,y+1.84,z,.32,.05,.32,L.beam,ALL);if(fine)for(const [a,c] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(x+a*.12,y+1.62,z+c*.12,.03,.40,.03,L.beam,SIDES);}
      const held=kit.floor;kit.floor=y?U:0;kit.fixture(x-side*.02,y+1.66,z+(y?.2:-.2),warm?'#ffc27a':'#e7af68',kit.floor,0,warm?10:4);kit.floor=held;
    }
  }
}
