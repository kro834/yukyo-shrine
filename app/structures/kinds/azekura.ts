import {belowUpperDeck} from '../../ground-clearance.ts';
import type {Kit} from '../../build-kit.ts';
import type {Position} from '../../movement.ts';
import {ALL,NY,PY} from '../../static-batch.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {StageId} from '../../stage-profile.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {box,DIR,openMouths,plan} from '../plan.ts';
import type {Dir,Kind,Placed,Rule,RuleContext,Skin} from '../types.ts';

/** Half the side of the footprint, the wall of the hull, the lattice under its rim, and the posts: six by six, two metres
 * apart, so that every cell line runs free between two rows of them. */
const SIDE=6,HULL=5.5,RIM=5.72,PITCH=2,ROWS=[-5,-3,-1,1,3,5];
/** Clear height under the beams, underside of the floor, top of the walls. The rim hangs lower than the beams: from
 * within, whoever passes outside is cut off at the knee. */
export const CLEAR=1.08,RIM_LOW=.9,DECK=1.36,WALL=4.4;
/** Half the width of a mouth. */
const MOUTH=.8;
const LAMP='#ffc184';
/** What hangs under something, and what stands on it, keeps that face to itself. */
const HANGS=ALL&~PY,STANDS=ALL&~NY;
/** Seconds inside until the boards give the place away, and outside until nobody looks for you there any more. */
export const CREAK=10;
/** Metres at which the nearest pursuer hears the board, when none is looking for you yet. */
const HEARD=18;

const cheeks=[-1,1].flatMap(a=>[-1,1].flatMap(b=>[box(a*SIDE,b*1.4,.36,1.2,.95),box(b*1.4,a*SIDE,1.2,.36,.95)]));
const footprint=plan({rows:['ooo','ooo','ooo'],mouths:[[0,1,2],[2,1,0],[1,0,3],[1,2,1]],need:2,stub:0,turns:[0],gain:14,
  // Open to eyes on all sides: feet and lamplight going round are what one lies there for. What a mask may see of a body
  // in here is the business of `Den` below, because no box can say "only below the rim".
  outer:()=>'lattice',
  boxes:[...ROWS.flatMap(x=>ROWS.map(z=>box(x,z,.3,.3,1.2))),...cheeks],
  // Thin and a hand inside the rim: whoever stands before one stands outside of it.
  crawl:[box(-SIDE+.15,0,.16,1.8),box(SIDE-.15,0,.16,1.8),box(0,-SIDE+.15,1.8,.16),box(0,SIDE-.15,1.8,.16)],
  zones:[{kind:'low',value:CLEAR,rects:[[-SIDE,-SIDE,SIDE,SIDE]]}]});

/** A point on side `d`: `s` along it to the right as seen from outside, `out` from the middle. */
const on=(d:Dir,s:number,out:number,y:number):P3=>{const [nx,nz]=DIR[d];return [nz*s+nx*out,y,-nx*s+nz*out];};
/** Upright rectangle on side `d`, seen from outside, or from within when `inner`. */
const face=(b:Bench,key:MaterialKey,d:Dir,s0:number,s1:number,y0:number,y1:number,out:number,inner=false)=>{
  const c=[on(d,s0,out,y0),on(d,s1,out,y0),on(d,s1,out,y1),on(d,s0,out,y1)] as const,up:readonly [P3,P3]=y1-y0>s1-s0?[c[0],c[3]]:[c[0],c[1]];
  if(inner)b.quad(key,c[1],c[0],c[3],c[2],up);else b.quad(key,c[0],c[1],c[2],c[3],up);
};
/** A member that stands out from side `d`: front, top, bottom and both ends. */
const strip=(b:Bench,key:MaterialKey,d:Dir,s0:number,s1:number,y0:number,y1:number,out:number,deep:number)=>{
  face(b,key,d,s0,s1,y0,y1,out+deep);
  b.quad(key,on(d,s0,out+deep,y1),on(d,s1,out+deep,y1),on(d,s1,out,y1),on(d,s0,out,y1));b.quad(key,on(d,s1,out+deep,y0),on(d,s0,out+deep,y0),on(d,s0,out,y0),on(d,s1,out,y0));
  b.quad(key,on(d,s1,out+deep,y0),on(d,s1,out,y0),on(d,s1,out,y1),on(d,s1,out+deep,y1));b.quad(key,on(d,s0,out,y0),on(d,s0,out+deep,y0),on(d,s0,out+deep,y1),on(d,s0,out,y1));
};
const SIDES=[0,1,2,3] as const;

type Look={post:MaterialKey;foot:MaterialKey|null;radius:number;beam:MaterialKey;deck:MaterialKey;rim:MaterialKey;bar:MaterialKey;ground:MaterialKey;/** 鼠返し, the plates no rat gets past */plates?:boolean;/** brass rollers instead of footing stones */wheels?:MaterialKey;seals?:boolean};
const WOODEN:Look={post:'dark',foot:'stone',radius:.15,beam:'dark',deck:'planks',rim:'dark',bar:'wood',ground:'earth',seals:true};
const LOOKS:Partial<Record<StageId,Look>>={
  outer:{...WOODEN,post:'wood',radius:.14,plates:true},
  abyss:{post:'rust',foot:'concrete',radius:.14,beam:'steel',deck:'concrete',rim:'concreteWall',bar:'rust',ground:'stone'},
  orchestra:{post:'dark',foot:'stone',radius:.13,beam:'dark',deck:'planks',rim:'concrete',bar:'gold',ground:'stone'},
  circus:{post:'circusDark',foot:'wood',radius:.13,beam:'circusDark',deck:'planks',rim:'circusPaint',bar:'circusIvoryPaint',ground:'earth'},
  mountain:{post:'steel',foot:'concrete',radius:.15,beam:'steel',deck:'roofMetal',rim:'rust',bar:'rust',ground:'rock'},
  parallel:{post:'concrete',foot:null,radius:.15,beam:'steel',deck:'steel',rim:'steel',bar:'steel',ground:'concrete'},
  ultrareal:{post:'hotelBrass',foot:null,radius:.07,beam:'steel',deck:'parallelTiles',rim:'steel',bar:'hotelBrass',ground:'parallelTiles',wheels:'black'},
};

/** Everything under the floor, the same place in every world: posts, beams, the hatch, the hanging rim, the lattice. */
function* underneath(b:Bench,p:Placed,look:Look,fine:boolean,random:()=>number):Generator<void>{
  for(let x=-4;x<=4;x+=4)for(let z=-4;z<=4;z+=4){
    b.quad(look.ground,[x-2,0,z+2],[x+2,0,z+2],[x+2,0,z-2],[x-2,0,z-2]);b.quad(look.deck,[x-2,DECK,z-2],[x+2,DECK,z-2],[x+2,DECK,z+2],[x-2,DECK,z+2]);
  }
  for(const d of SIDES)for(const s of [-3,3])b.quad('stone',on(d,s-3,SIDE+.12,-.5),on(d,s+3,SIDE+.12,-.5),on(d,s+3,SIDE,0),on(d,s-3,SIDE,0));
  for(const z of ROWS)b.beam([-RIM,CLEAR+.13,z],[RIM,CLEAR+.13,z],.24,.26,look.beam,false,false);
  const sides=fine?6:4;
  for(const x of ROWS)for(const z of ROWS){
    const r=look.radius*(.88+random()*.24),outer=Math.abs(x)===5||Math.abs(z)===5;
    b.post(x,z,look.wheels?.2:0,CLEAR,r,look.post,false,sides);
    if(look.wheels&&fine){b.box(x,.11,z,.06,.22,.2,look.wheels);b.box(x,.2,z,.12,.05,.13,look.post);}
    if(look.foot&&(fine||outer))footing(b,x,z,.25+random()*.07,look.foot,random);
    if(look.plates&&outer)b.box(x,CLEAR-.09,z,.66,.05,.66,'dark',fine?ALL:HANGS);
  }
  b.done();yield;
  if(look.seals)hatch(b,fine);
  const mouths=openMouths(p).map(m=>m[2]);
  for(const d of SIDES){
    const open=mouths.includes(d),deep=HULL-.36;
    // The ledge on top of the rim: whoever stands before it looks down behind its edge, and saw through the whole house there.
    b.quad(look.rim,on(d,-RIM,RIM,DECK+.06),on(d,RIM,RIM,DECK+.06),on(d,deep,deep,DECK+.06),on(d,-deep,deep,DECK+.06));
    if(open){
      for(const e of [-1,1]){const [a,c]=e<0?[-RIM,-MOUTH-.1]:[MOUTH+.1,RIM];rim(b,look,d,a,c,RIM_LOW);skirt(b,look,d,a,c,fine,random);b.quad(look.rim,...(e<0?[on(d,c,RIM,RIM_LOW),on(d,c,HULL,RIM_LOW),on(d,c,HULL,CLEAR),on(d,c,RIM,CLEAR)] as const:[on(d,a,HULL,RIM_LOW),on(d,a,RIM,RIM_LOW),on(d,a,RIM,CLEAR),on(d,a,HULL,CLEAR)] as const));}
      rim(b,look,d,-MOUTH-.1,MOUTH+.1,CLEAR);
      // A worn step: here somebody has gone in before.
      const [x,z]=middle(d,SIDE-.12);b.box(x,.03,z,d&1?1.5:.5,.06,d&1?.5:1.5,look.foot??'stone',fine?STANDS:PY);
    }else{rim(b,look,d,-RIM,RIM,RIM_LOW);skirt(b,look,d,-RIM,RIM,fine,random);}
  }
  b.done();yield;
}
const middle=(d:Dir,out:number):[number,number]=>[DIR[d][0]*out,DIR[d][1]*out];
/** A field stone, never twice the same. */
function footing(b:Bench,x:number,z:number,r:number,key:MaterialKey,random:()=>number){
  const n=4,h=.05+random()*.05,start=random()*6,ring=(k:number,y:number):P3=>{const a=start+k/n*Math.PI*2,q=k%n===2?1.14:1,v=y>0?r*.8:r;return [x+Math.cos(a)*v*q,y,z-Math.sin(a)*v*q];};
  for(let k=0;k<n;k++)b.quad(key,ring(k,-.02),ring(k+1,-.02),ring(k+1,h),ring(k,h));
  b.quad(key,ring(0,h),ring(1,h),ring(2,h),ring(3,h));
}
const rim=(b:Bench,look:Look,d:Dir,s0:number,s1:number,low:number)=>{
  face(b,look.rim,d,s0,s1,low,DECK+.06,RIM);face(b,look.rim,d,s0,s1,low,DECK,HULL,true);
  b.quad(look.rim,on(d,s1,RIM,low),on(d,s0,RIM,low),on(d,s0,HULL,low),on(d,s1,HULL,low));
};
/** Thin bars between ground and rim: a body does not get through, a lamp does. Some are gone, none is quite upright. */
function skirt(b:Bench,look:Look,d:Dir,s0:number,s1:number,fine:boolean,random:()=>number){
  const pitch=fine?.34:.72,n=Math.round((s1-s0)/pitch),out=RIM-.1;
  for(let k=0;k<=n;k++){
    const gone=random()<.09,lean=(random()-.5)*.07,s=s0+(s1-s0)*k/n,stout=k===0||k===n||k%7===3,w=stout?.055:.021;if(gone&&!stout)continue;
    const top=RIM_LOW+.02,at=(e:number,o:number,y:number)=>on(d,s+e*w+(y?lean:0),out+o,y);
    b.quad(look.bar,at(-1,0,0),at(1,0,0),at(1,0,top),at(-1,0,top),[at(0,0,0),at(0,0,top)]);b.quad(look.bar,at(1,0,0),at(-1,0,0),at(-1,0,top),at(1,0,top),[at(0,0,0),at(0,0,top)]);
  }
  for(const y of fine?[.24,.62]:[.4]){face(b,look.bar,d,s0,s1,y,y+.05,out+.02);face(b,look.bar,d,s0,s1,y,y+.05,out-.02,true);}
}
/** The way up into the store, over the middle where all rows meet: barred, tied and sealed from below. */
function hatch(b:Bench,fine:boolean){
  b.box(0,DECK-.03,0,1.3,.05,1.3,'wood',HANGS);
  for(const s of [-.4,.4])b.box(s,DECK-.08,0,.12,.06,1.7,'dark',HANGS);b.box(0,DECK-.13,0,1.76,.07,.13,'red',HANGS);
  for(const [x,z,w,d] of [[-.18,.24,.1,.32],[.2,-.2,.1,.32],[.05,.46,.32,.1]] as const)b.quad('paper',[x-w/2,DECK-.062,z-d/2],[x+w/2,DECK-.062,z-d/2],[x+w/2,DECK-.062,z+d/2],[x-w/2,DECK-.062,z+d/2]);
  // 紙垂 under the beams, well to the side of the lane: nobody crawls through one with his face.
  for(const z of [-1,1]){
    b.beam([-1,CLEAR-.015,z],[1,CLEAR-.015,z],.035,.03,'rope',false,false);
    for(const x of [-.66,.62])for(const [dx,y0,y1] of [[0,.95,1.07],[.05,.82,.95]] as const)for(const t of [1,-1])b.quad('paper',[x+dx-.045*t,y0,z],[x+dx+.045*t,y0,z],[x+dx+.045*t,y1,z],[x+dx-.045*t,y1,z]);
  }
  if(fine)for(const [x,z,d,y] of [[-1,1,0,.62],[1,-1,2,.55],[3,1,3,.66],[-3,-1,1,.6],[1,3,3,.5],[-1,-3,1,.64]] as const){const [nx,nz]=DIR[d as Dir],o=.17,at=(s:number,h:number):P3=>[x+nx*o+nz*s,h,z+nz*o-nx*s];b.quad('paper',at(-.055,y),at(.055,y),at(.055,y+.3),at(-.055,y+.3));}
}

/** 校木: logs with three edges, one of them pointing out; the courses of two neighbouring walls lie half a log apart. */
function* logs(b:Bench,fine:boolean):Generator<void>{
  const n=fine?10:5,base=DECK+.06,h=(WALL-base)/n,e=HULL+.42,bulge=.17;
  for(const d of SIDES)for(let i=0;i<=n;i++){
    const y=Math.max(base,base+(i-(d&1?.5:0))*h),top=Math.min(WALL,base+(i+(d&1?.5:1))*h),mid=(y+top)/2,A=(s:number,o:number,v:number)=>on(d,s,HULL-.12+o,v);if(top-y<.01)continue;
    b.quad('wood',A(-e,0,y),A(e,0,y),A(e,bulge,mid),A(-e,bulge,mid));b.quad('wood',A(-e,bulge,mid),A(e,bulge,mid),A(e,0,top),A(-e,0,top));
    for(const s of [-e,e]){
      const c=[A(s,-.12,mid),A(s,0,y),A(s,bulge,mid),A(s,0,top)] as const;if(s<0)b.quad('dark',c[0],c[1],c[2],c[3]);else b.quad('dark',c[3],c[2],c[1],c[0]);
      if(fine){const l=s<0?-e:HULL-.1,r=s<0?.1-HULL:e;b.quad('wood',A(r,0,y),A(l,0,y),A(l,-.12,mid),A(r,-.12,mid));b.quad('wood',A(r,-.12,mid),A(l,-.12,mid),A(l,0,top),A(r,0,top));}
    }
  }
  b.done();yield;
}
/** What nobody may open: two iron-bound leaves, a beam across, the great lock, slips pasted over the gap. */
function door(b:Bench,d:Dir,fine:boolean,leaf:MaterialKey='dark',iron:MaterialKey='steel',seal=true){
  const y0=DECK+.16,y1=3.72,o=HULL+.04;
  strip(b,leaf,d,-1.32,-1.14,y0-.1,y1+.12,o,.24);strip(b,leaf,d,1.14,1.32,y0-.1,y1+.12,o,.24);strip(b,leaf,d,-1.5,1.5,y1,y1+.2,o,.3);strip(b,leaf,d,-1.6,1.6,y0-.2,y0,o,.42);
  for(const s of [-1,1]){
    face(b,leaf,d,Math.min(0,s*1.14)+(s>0?.012:0),Math.max(0,s*1.14)-(s<0?.012:0),y0,y1,o+.12);
    for(const y of [y0+.22,y1-.34]){face(b,iron,d,Math.min(s*.2,s*1.12),Math.max(s*.2,s*1.12),y,y+.11,o+.135);if(fine)for(let k=0;k<4;k++)face(b,'gold',d,s*(.3+k*.24)-.022,s*(.3+k*.24)+.022,y+.034,y+.078,o+.145);}
  }
  strip(b,iron,d,-1.24,1.24,2.34,2.5,o+.16,.09);strip(b,iron,d,-.24,.24,2.2,2.58,o+.26,.13);
  if(fine){strip(b,'gold',d,-.05,.05,2.3,2.44,o+.39,.012);strip(b,iron,d,-.34,.34,2.66,2.71,o+.3,.05);for(const s of [-.3,.3])strip(b,iron,d,s-.025,s+.025,2.5,2.68,o+.3,.05);}
  if(seal){const slip=(s0:number,q0:number,s1:number,q1:number,w:number)=>b.quad('paper',on(d,s0-w,o+.15,q0),on(d,s0+w,o+.15,q0),on(d,s1+w,o+.15,q1),on(d,s1-w,o+.15,q1));slip(-.5,1.75,.44,2.2,.06);slip(.5,1.7,-.46,2.2,.06);slip(0,2.72,.02,3.46,.09);}
}
/** The one lamp of the place, on an iron arm over the lock. */
function lockLamp(b:Bench,d:Dir,fine:boolean){
  const [lx,,lz]=on(d,.62,HULL+.42,0),n=fine?6:4;
  b.beam(on(d,.62,HULL+.05,3.36),on(d,.62,HULL+.58,3.36),.045,.05,'steel',true);
  b.lathe([[.11,0],[.135,.3]],2.82,'light',n,lx,lz);b.lathe([[.21,.31],[.05,.42],[.02,.52]],2.82,'dark',n,lx,lz);b.lathe([[0,-.06],[.15,-.05],[.15,0]],2.82,'dark',n,lx,lz);
  b.fixture(lx,2.6,lz,LAMP,3);
}
/** Courses of board or sheet one over the other, each a little proud of the one above. */
function courses(b:Bench,key:MaterialKey,n:number,y0:number,y1:number,out0:number,out1:number,lap:number){
  const h=(y1-y0)/n;
  for(const d of SIDES)for(let i=0;i<n;i++){
    const o0=out0+(out1-out0)*i/n+lap,o1=out0+(out1-out0)*(i+1)/n,y=y0+i*h,q=[on(d,-o0,o0,y),on(d,o0,o0,y),on(d,o1,o1,y+h),on(d,-o1,o1,y+h)] as const;
    b.quad(key,...q,h>1?[q[0],q[3]]:[q[0],q[1]]);if(lap>.03)b.quad(key,on(d,o0,o0,y),on(d,-o0,o0,y),on(d,-o0,o0-lap,y),on(d,o0,o0-lap,y));
  }
}
/** Ring and spokes standing on side `d`: cart wheels, valves. */
function wheel(b:Bench,key:MaterialKey,d:Dir,s:number,y:number,out:number,r:number,thick:number,n:number,spokes:number,both=false){
  const at=(a:number,q:number)=>on(d,s+Math.cos(a)*q,out,y+Math.sin(a)*q),put=(p:P3,q:P3,u:P3,v:P3)=>{b.quad(key,p,q,u,v);if(both)b.quad(key,q,p,v,u);};
  for(let k=0;k<n;k++){const a=k/n*Math.PI*2,c=(k+1)/n*Math.PI*2;put(at(a,r-thick),at(a,r),at(c,r),at(c,r-thick));}
  for(let k=0;k<spokes;k++){const a=k/spokes*Math.PI*2+.2,w=thick*.32,dx=-Math.sin(a)*w,dy=Math.cos(a)*w,e=(q:number,side:number)=>on(d,s+Math.cos(a)*q+dx*side,out,y+Math.sin(a)*q+dy*side);put(e(0,-1),e(r-thick,-1),e(r-thick,1),e(0,1));}
}

/** Closed from above, for whoever looks down from a tower. */
const lid=(b:Bench,key:MaterialKey,half:number,y:number)=>b.quad(key,[-half,y,half],[half,y,half],[half,y,-half],[-half,y,-half]);

type Site={b:Bench;kit:Kit;fine:boolean;/** side of the lock */front:Dir;/** no room above the walls: an upper deck runs over it */flat:boolean;random:()=>number};
/** Closes the wall towards the roof: a dark frieze, the plate on the logs, arms that carry the outer purlin. */
function eaves({b,fine}:Site,purlin:number,arms:number){
  for(const d of SIDES){
    face(b,'dark',d,-HULL,HULL,WALL,5.98,HULL-.12);b.beam(on(d,-HULL-.3,HULL,WALL+.13),on(d,HULL+.3,HULL,WALL+.13),.34,.26,'dark');
    if(!fine)continue;
    b.beam(on(d,-purlin-.35,purlin,5.0),on(d,purlin+.35,purlin,5.0),.17,.2,'dark');
    for(let k=0;k<arms;k++){const s=-HULL+k*2*HULL/(arms-1);b.beam(on(d,s,HULL-.1,4.76),on(d,s,purlin+.3,4.76),.18,.26,'dark',true,false);}
  }
}
function* store(site:Site):Generator<void>{
  const {b,fine,front,flat}=site;yield* logs(b,fine);door(b,front,fine);lockLamp(b,front,fine);
  if(flat){for(const d of SIDES)b.beam(on(d,-HULL-.4,HULL+.1,WALL-.02),on(d,HULL+.4,HULL+.1,WALL-.02),.5,.14,'dark');b.done();return;}
  eaves(site,6.5,5);b.done();yield;
  b.roof({e:7.1,ye:5.2,i:1,yi:9.2,wall:HULL,lift:.4,sag:.09,courses:4,across:6,pitch:.78,skin:'tile',timber:'dark',edge:'dark',ceiling:false});
  b.box(0,9.38,0,2.3,.4,2.3,'dark',ALL);b.box(0,9.72,0,2.7,.24,.5,'tile');for(const s of [-1,1])b.box(s*1.3,9.72,0,.14,.36,.62,'dark');b.done();
}
/** 高倉 of the fields: boards that lean outwards, plates on the posts, a thatch as thick as an arm is long. */
function* granary({b,fine,front,flat,random}:Site):Generator<void>{
  courses(b,'wood',fine?8:4,DECK+.06,WALL,HULL-.3,HULL-.02,.05);for(const x of [-1,1])for(const z of [-1,1])b.beam([x*(HULL-.3),(DECK+WALL)/2,z*(HULL-.3)],[x*(HULL-.3),(DECK+WALL)/2,z*(HULL-.3)+.02],.3,WALL-DECK,'dark',false,false);
  door(b,front,fine);lockLamp(b,front,fine);b.done();yield;if(flat)return;
  const lines=[[6.95,5.2],[7.1,5.68],[5.5,6.85],[3.7,8.1],[1.5,9.35]] as const,n=fine?7:3;
  for(const d of SIDES){
    const rows=lines.map(([o,y],r)=>Array.from({length:n+1},(_,k)=>{const u=-1+2*k/n,edge=k===0||k===n,w=edge||r===4?0:(random()-.5)*.13;return on(d,u*o,o+w*.6,y+w+(r<2?Math.abs(u)**3*.22:0));}));
    for(let r=0;r<rows.length-1;r++)for(let k=0;k<n;k++)b.quad('rope',rows[r][k],rows[r][k+1],rows[r+1][k+1],rows[r+1][k],[rows[r][k],rows[r+1][k]]);
    for(let k=0;k<n;k++)b.quad('dark',rows[0][k+1],rows[0][k],on(d,(-1+2*k/n)*(HULL-.1),HULL-.1,5.74),on(d,(-1+2*(k+1)/n)*(HULL-.1),HULL-.1,5.74));
    face(b,'dark',d,-HULL,HULL,WALL,5.76,HULL-.12);b.beam(on(d,-HULL-.2,HULL-.05,WALL+.1),on(d,HULL+.2,HULL-.05,WALL+.1),.26,.22,'dark');
    if(fine)for(const s of [-4.4,-2.2,0,2.2,4.4])b.beam(on(d,s,HULL-.1,5.0),on(d,s,6.8,5.16),.11,.12,'wood',true,false);
  }
  // 棟: bark over the ridge, held down by pairs of crossed poles.
  lid(b,'rope',1.5,9.35);b.box(0,9.42,0,3.3,.3,1.5,'dark');b.beam([-1.75,9.68,0],[1.75,9.68,0],.3,.2,'dark');
  for(const x of [-1.4,-.5,.4,1.3])for(const s of [-1,1])b.beam([x,8.95,s*1.15],[x+.02,9.86,-s*.3],.1,.12,'wood',true,fine);
  b.done();
}
/** Pump house: poured walls with pilasters, a main round it, sheet roof and two vents. */
function* pumps({b,fine,front,flat}:Site):Generator<void>{
  courses(b,'concreteWall',2,DECK+.06,WALL,HULL,HULL,0);
  for(const d of SIDES){for(const s of [-5.36,-2.7,2.7,5.36])strip(b,'concreteWall',d,s-.2,s+.2,DECK+.06,WALL,HULL,.16);b.beam(on(d,-HULL-.2,HULL+.2,WALL),on(d,HULL+.2,HULL+.2,WALL),.5,.24,'concrete');
    if(d!==front){b.beam(on(d,-HULL-.3,HULL+.3,3.5),on(d,HULL+.3,HULL+.3,3.5),.2,.2,'rust');for(const s of fine?[-4,0,4]:[])strip(b,'steel',d,s-.05,s+.05,3.34,3.66,HULL,.46);}
    if(fine&&d!==front)for(const s of [-1.35,1.35]){strip(b,'steel',d,s-.6,s+.6,2.15,2.95,HULL,.05);for(let k=0;k<4;k++)b.quad('rust',on(d,s-.5,HULL+.12,2.22+k*.17),on(d,s+.5,HULL+.12,2.22+k*.17),on(d,s+.5,HULL+.06,2.36+k*.17),on(d,s-.5,HULL+.06,2.36+k*.17));}}
  door(b,front,fine,'rust','steel',false);wheel(b,'steel',front,0,3.15,HULL+.3,.36,.07,fine?10:6,fine?5:3);lockLamp(b,front,fine);b.done();yield;if(flat)return;
  b.roof({e:6.7,ye:5.2,i:1.6,yi:7.1,wall:HULL,lift:.05,sag:.02,courses:fine?3:2,across:4,pitch:9,skin:'roofMetal',timber:'steel',edge:'rust',laps:false,ceiling:false});
  for(const d of SIDES)face(b,'concreteWall',d,-HULL,HULL,WALL,5.75,HULL-.1);lid(b,'roofMetal',1.62,7.1);
  for(const [x,z,y] of [[0,0,8.7],[2.3,-1.6,7.9]] as const){b.lathe([[.62,6.1],[.62,y-.5],[.98,y-.5],[.98,y-.36],[.1,y]],0,'rust',fine?12:6,x,z);}
  b.done();
}
/** The rake of a stalls block, seen from behind: a wall with a door, rows of folded chairs going down behind it. */
function* stalls({b,fine,front,flat}:Site):Generator<void>{
  const back=(front+2&3) as Dir,sides=[(front+1&3) as Dir,(front+3&3) as Dir],n=7,deep=2*HULL/n,rise=.41,top=(k:number)=>WALL-.05-k*rise;
  face(b,'concrete',front,-HULL,HULL,DECK,top(0)+.02,HULL);face(b,'concrete',back,-HULL,HULL,DECK,top(n-1),HULL);strip(b,'red',front,-HULL,HULL,top(0)-.02,top(0)+.1,HULL-.2,.3);
  for(const s of [-4.2,-2.7,2.7,4.2])strip(b,'concrete',front,s-.14,s+.14,DECK,top(0),HULL,.12);
  for(let k=0;k<n;k++){
    const o=k*deep-HULL,y=top(k);b.quad('red',on(back,-HULL,o+deep,y),on(back,HULL,o+deep,y),on(back,HULL,o,y),on(back,-HULL,o,y));if(k<n-1)face(b,'dark',back,-HULL,HULL,y-rise,y,o+deep);
    for(const d of sides){const sign=d===(front+1&3)?1:-1,p=-sign*(o+deep),q=-sign*o;face(b,'concrete',d,Math.min(p,q),Math.max(p,q),DECK,y,HULL);}
    if(k===n-1)strip(b,'gold',back,-HULL,HULL,y+.5,y+.55,o+deep-.1,.05);
    if(k<2&&flat)continue;const chairs=fine?9:4;
    // Two aisles, and one seat in the fourth row that somebody has not folded up.
    for(let c=0;c<chairs;c++){const s=-4.6+c*9.2/(chairs-1),w=9.2/chairs*.42;if(fine&&(c===2||c===6))continue;strip(b,'red',back,s-w,s+w,y+.3,y+.86,o+.22,.09);if(k===4&&c===4)strip(b,'red',back,s-w,s+w,y+.38,y+.46,o+.3,.44);}
  }
  door(b,front,fine,'dark','gold',false);lockLamp(b,front,fine);b.done();yield;
}
/** A show wagon that has not been on the road for long: striped panels, a barrel roof, wheels sunk in up to the axle. */
function* wagon({b,fine,front,flat}:Site):Generator<void>{
  const n=fine?10:6,y0=DECK+.06,H=HULL-.04;
  for(const d of SIDES){
    for(let k=0;k<n;k++){const s=-H+k*2*H/n;face(b,k&1?'circusIvoryPaint':'circusPaint',d,s,s+2*H/n,y0,WALL,H);}
    b.beam(on(d,-H-.2,H+.05,y0+.1),on(d,H+.2,H+.05,y0+.1),.2,.2,'circusBrass');b.beam(on(d,-H-.25,H+.1,WALL-.06),on(d,H+.25,H+.1,WALL-.06),.3,.22,'circusBrass');
    if(d!==front){strip(b,'circusDark',d,-1.7,1.7,2.1,3.7,H,.1);face(b,'black',d,-1.5,1.5,2.25,3.55,H+.105);for(let k=0;k<(fine?9:4);k++){const s=-1.36+k*2.72/(fine?8:3);b.beam(on(d,s,H+.2,2.9),on(d,s,H+.2,2.9),.05,.05,'circusMetal',false);face(b,'circusMetal',d,s-.025,s+.025,2.2,3.6,H+.2);}}
    for(const s of [-3.7,3.7])wheel(b,'circusPaint',d,s,.52,RIM+.03,.56,.1,fine?14:8,fine?8:4,fine);
  }
  door(b,front,fine,'circusDark','circusBrass',false);lockLamp(b,front,fine);b.done();yield;if(flat)return;
  const m=fine?10:6,arc=(k:number)=>{const a=Math.PI*(1-k/m);return [Math.cos(a)*(H+.35),WALL+Math.sin(a)*1.9] as const;};
  for(let k=0;k<m;k++){const [s0,q0]=arc(k),[s1,q1]=arc(k+1);
    b.quad(k&1?'circusIvory':'circusRed',on(front,s0,H+.5,q0),on(front,s1,H+.5,q1),on(front,s1,-H-.5,q1),on(front,s0,-H-.5,q0));
    for(const d of [front,(front+2&3) as Dir])b.quad('circusPaint',on(d,s0,H,WALL),on(d,s1,H,WALL),on(d,s1,H,q1),on(d,s0,H,q0));
    for(const d of [front,(front+2&3) as Dir])b.quad('circusBrass',on(d,s0*.97,H+.5,q0-.16),on(d,s1*.97,H+.5,q1-.16),on(d,s1,H+.5,q1),on(d,s0,H+.5,q0));}
  b.lathe([[.3,6.15],[.34,6.6],[.6,6.7],[.1,7.2]],0,'circusMetal',fine?10:6,-2.6,-2.2);b.done();
}
/** Water tank of the mine: a riveted drum on a square platform. */
function* tank({b,fine,front,flat}:Site):Generator<void>{
  const n=fine?20:12,r=5.05,at=(k:number,q:number,y:number):P3=>{const a=(k+.5)/n*Math.PI*2;return [Math.cos(a)*q,y,-Math.sin(a)*q];},levels=[DECK+.06,2.45,3.5,flat?WALL:4.9];
  for(let i=-4;i<=4;i+=4)for(let j=-4;j<=4;j+=4)b.quad('roofMetal',[i-1.9,DECK+.06,j+1.9],[i+1.9,DECK+.06,j+1.9],[i+1.9,DECK+.06,j-1.9],[i-1.9,DECK+.06,j-1.9]);
  for(let k=0;k<n;k++){
    for(let l=0;l<3;l++){b.quad('rust',at(k,r,levels[l]),at(k+1,r,levels[l]),at(k+1,r,levels[l+1]),at(k,r,levels[l+1]));if(l||fine)b.quad('steel',at(k,r+.05,levels[l]),at(k+1,r+.05,levels[l]),at(k+1,r+.05,levels[l]+.14),at(k,r+.05,levels[l]+.14));}
    if(!flat){b.quad('roofMetal',at(k,r+.14,4.88),at(k+1,r+.14,4.88),at(k+1,1.1,5.95),at(k,1.1,5.95));}
  }
  for(const d of SIDES){for(const y of fine?[1.95,2.4]:[2.4])b.beam(on(d,-HULL,HULL,y),on(d,HULL,HULL,y),.05,.05,'steel',false);for(const s of [-HULL,-2.75,0])if(d!==front||s)b.beam(on(d,s,HULL,1.92),on(d,s,HULL,1.92),.07,.07,'steel');for(const s of fine?[-4,4]:[]){b.beam(on(d,s-.94,5.02,.14),on(d,s+.94,5.02,1.0),.05,.06,'rust',false);b.beam(on(d,s+.94,5.02,.14),on(d,s-.94,5.02,1.0),.05,.06,'rust',false);}}
  wheel(b,'steel',front,0,2.75,r+.22,.62,.12,fine?14:8,0);wheel(b,'steel',front,0,2.75,r+.3,.3,.06,fine?10:6,4);strip(b,'steel',front,-.24,.24,2.0,2.36,r+.08,.18);
  for(const s of [-1.5,-1.1])strip(b,'steel',front,s-.02,s+.02,DECK+.06,flat?WALL:5.1,r+.12,.04);for(let k=0;k<(fine?flat?8:9:4);k++)strip(b,'steel',front,-1.5,-1.1,1.75+k*(fine?.36:.8),1.78+k*(fine?.36:.8),r+.12,.03);
  lockLamp(b,front,fine);if(!flat)b.lathe([[1.1,5.95],[1.1,6.2],[.2,6.45]],0,'rust',fine?12:6);b.done();yield;
}
/** Two freight containers, the upper one set down in a hurry. */
function* freight({b,fine,front,flat}:Site):Generator<void>{
  const n=fine?15:7,y0=DECK+.06,H=HULL-.06;
  for(const d of SIDES)for(let k=0;k<n;k++){
    const w=2*H/n,s=-H+k*w,q=[s,s+w*.36,s+w*.5,s+w*.86,s+w],o=[H,H,H+.1,H+.1,H];if(d===front&&Math.abs(s+w/2)<1.5)continue;
    for(let i=0;i<4;i++)if(fine||i!==2)b.quad('parallelBlue',on(d,q[i],o[i],y0),on(d,q[i+1],o[i+1],y0),on(d,q[i+1],o[i+1],WALL-.1),on(d,q[i],o[i],WALL-.1),[on(d,q[i],o[i],y0),on(d,q[i],o[i],WALL)]);
  }
  for(const d of SIDES){b.beam(on(d,-HULL,HULL,WALL-.1),on(d,HULL,HULL,WALL-.1),.24,.22,'parallelBlue');b.beam(on(d,-HULL,HULL,y0+.08),on(d,HULL,HULL,y0+.08),.24,.16,'parallelBlue');strip(b,'parallelBlue',d,-HULL-.1,-HULL+.2,y0,WALL,HULL-.1,.24);strip(b,'parallelBlue',d,HULL-.2,HULL+.1,y0,WALL,HULL-.1,.24);}
  face(b,'parallelBlue',front,-1.83,1.83,y0,WALL-.1,H);door(b,front,fine,'parallelPaint','steel',false);for(const s of [-.75,.75])strip(b,'steel',front,s-.03,s+.03,DECK+.2,3.7,HULL+.18,.05);lockLamp(b,front,fine);b.done();yield;if(flat)return;
  lid(b,'parallelBlue',H,WALL-.02);
  const yaw=.14,c=Math.cos(yaw),sn=Math.sin(yaw),put=(u:number,v:number,y:number):P3=>[.7+u*c-v*sn,y,-.9+u*sn+v*c],L=5.6,W=2.6,ring=[[-L,W],[L,W],[L,-W],[-L,-W]] as const,lo=WALL+.02,hi=6.9;
  for(let k=0;k<4;k++){const [u0,v0]=ring[k],[u1,v1]=ring[(k+1)%4],m=fine?k&1?5:11:2;for(let i=0;i<m;i++){const a=i/m,e=(i+1)/m,push=i&1?.0:.08,at=(t:number,y:number)=>{const nu=v1-v0,nv=u0-u1,l=Math.hypot(nu,nv);return put(u0+(u1-u0)*t-nu/l*push,v0+(v1-v0)*t-nv/l*push,y);};b.quad('parallelGreen',at(a,lo),at(e,lo),at(e,hi),at(a,hi),[at(a,lo),at(a,hi)]);}}
  b.quad('parallelGreen',put(-L,W,hi),put(L,W,hi),put(L,-W,hi),put(-L,-W,hi));for(let k=0;k<4;k++){const [u0,v0]=ring[k],[u1,v1]=ring[(k+1)%4];for(const y of [lo+.08,hi-.08])b.beam(put(u0,v0,y),put(u1,v1,y),.24,.18,'steel');}
  b.done();
}
/** The cold store of the kitchens, on brass castors: enamel panels, a lever as long as a forearm, covers of silver on top. */
function* pantry({b,fine,front,flat}:Site):Generator<void>{
  courses(b,'parallelTiles',2,DECK+.06,3.95,HULL,HULL,0);lid(b,'steel',HULL,3.97);
  for(const d of SIDES){for(let s=-HULL;s<=HULL+.01;s+=2*HULL/4)if(d!==front||Math.abs(s)>1.6)strip(b,'hotelBrass',d,s-.05,s+.05,DECK+.06,3.95,HULL,.05);b.beam(on(d,-HULL-.12,HULL+.02,3.98),on(d,HULL+.12,HULL+.02,3.98),.3,.16,'hotelOak');b.beam(on(d,-HULL,HULL-.1,4.36),on(d,HULL,HULL-.1,4.36),.05,.05,'hotelBrass',false);for(const s of [-HULL,-1.8,1.8])b.beam(on(d,s,HULL-.1,4.2),on(d,s,HULL-.1,4.2),.05,.05,'hotelBrass',false);}
  b.done();yield;
  for(let k=0;k<(fine?6:2);k++){const [x,,z]=on(front,-4.4+k*(fine?1.75:6),HULL-.9,0);b.lathe([[.5,0],[.5,.05],[.44,.1],[.36,.3],[.16,.42],[.05,.44],[.06,.5],[0,.52]],flat?3.98:4.05,'steel',fine?12:6,x,z);}
  door(b,front,fine,'parallelTiles','hotelBrass',false);strip(b,'hotelBrass',front,.55,.62,2.0,2.95,HULL+.3,.06);lockLamp(b,front,fine);b.done();yield;
}
const BODIES:Partial<Record<StageId,(site:Site)=>Generator<void>>>={outer:granary,abyss:pumps,orchestra:stalls,circus:wagon,mountain:tank,parallel:freight,ultrareal:pantry};

function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),fine=skin.fine&&!kit.mobile,mouths=openMouths(p).map(m=>m[2]),{x,z}=p.centre;
  // The lock hangs where most visitors come from; without a way in from the south it hangs over the first mouth there is.
  const front=mouths.includes(1)?1:mouths[0]??1,flat=belowUpperDeck(x-7,x+7,z-7,z+7);
  yield* underneath(b,p,LOOKS[skin.stage]??WOODEN,fine,skin.random);
  yield* (BODIES[skin.stage]??store)({b,kit,fine,front,flat,random:skin.random});
}

/** Over the footprint, or nearer to it than `margin`. A square turned by quarters is the same square, so nothing has to be turned back. */
const below=(centre:Position,q:{x:number;z:number},margin=0)=>Math.abs(q.x-centre.x)<SIDE+margin&&Math.abs(q.z-centre.z)<SIDE+margin;

/** Seconds inside add up, seconds outside count down: whoever pops out for a breath has not started afresh. */
function rule(p:Placed,ctx:RuleContext):Rule{
  let strain=0,open=false,known=false;
  const under=(q:{x:number;z:number})=>below(p.centre,q);
  return {
    state:()=>open||known?1:0,
    step(dt,q,floor){
      const inside=floor<1&&under(q);strain=Math.max(0,Math.min(CREAK,strain+(inside?dt:-dt)));
      if(!open&&inside&&strain>=CREAK){open=true;const at={x:q.x,z:q.z};ctx.cue('creak',at);ctx.hear(at,{radius:HEARD,limit:1,cause:'leap'});}
      // Nothing falls shut on a back: a mask still in there, or in a mouth, keeps all of them open.
      else if(open&&strain===0&&!ctx.masksNear(p.centre,Math.SQRT2*(SIDE+1)))open=false;
      return null;
    },
    finale(){known=true;},reset(){strain=0;open=known=false;}
  };
}

// ---- What the pursuers do about it --------------------------------------------------------------------------------
/** Seconds bent at a mouth, and waiting there afterwards; metres one sees along a row, and at which hands find a body in
 * the dark, at first and at most; seconds between two boards that creak; by how much they get faster in there; how far before a mouth one stands. */
export const DEN={bend:3,wait:6,row:8,reach:1.5,most:4,renew:1.5,haste:.32,sill:.75} as const;
/** What a mask does next: walk to `goal`, or stand there and look towards `face`. `done`: it has looked everywhere. */
export type Errand={goal:Position|null;face:number;done:boolean};
type Search={mouth:number;been:number;clock:number;bent:boolean;/** the board whose promise turned out empty */empty:number;/** whether it has come to ask since the last step */asked:boolean};
/** Metres from the walls at which he begins to matter: from there on it is remembered how he moves. */
const NEAR=6;
const LANE=2,snap=(v:number)=>Math.max(-4,Math.min(4,Math.round(v/LANE)*LANE));
/** Both on one line between two rows of posts: the way from one to the other is straight. A body that leans against a post
 * is .43 off the line, and has to count: else whoever presses himself into a corner could not be reached there. */
const row=(a:number,b:number)=>Math.abs(a-snap(b))<.44&&Math.abs(b-snap(b))<.44;
/** One dark place under a floor, as the pursuers know it. The class of the enemies asks; nothing in here touches it.
 * `open`: they come in. `small`: those that need no gate to be opened. Points and errands are written over by the next question. */
export class Den{
  private readonly sills:readonly {x:number;z:number;to:Dir}[];private readonly searches=new Map<number,Search>();
  /** Bodies that went in to look for somebody, and leave by the nearest mouth. Whoever is only passing through goes where the graph of the house sends it. */
  private guests=new WeakSet<Position>();
  private readonly errand:Errand={goal:null,face:0,done:false};private readonly way:Position={x:0,z:0};
  private inside=false;private aim=-1;/** Seconds he has stayed since they may come in. */private stayed=0;private readonly last={x:0,z:0};private since=0;private boards=0;private readonly before={x:NaN,z:NaN};
  /** His pace as he crawls, and the same at the last board: nobody is caught on a round by whoever only follows. */
  private readonly pace={x:0,z:0};private readonly lead={x:0,z:0};
  constructor(private readonly p:Placed,private readonly open:()=>boolean){
    this.sills=openMouths(p).map(([,,to])=>({x:DIR[to][0]*(SIDE+DEN.sill),z:DIR[to][1]*(SIDE+DEN.sill),to}));
  }
  private local(q:Position){return this.p.local(q.x,q.z);}
  private world(x:number,z:number):Position{const q=this.p.point(x,z);this.way.x=q.x;this.way.z=q.z;return this.way;}
  private static under(l:Position,margin=0){return Math.abs(l.x)<SIDE+margin&&Math.abs(l.z)<SIDE+margin;}
  /** Once per step, before the masks. Keeps two things only: where he was heading as he went in, and the last board that gave way. */
  step(dt:number,visitor:Position,floor:number){
    // Whoever has stopped asking (sent home, given up) looks for nobody any more: its mouth is free, its back straight.
    if(dt>0&&this.searches.size)for(const [id,s] of this.searches)if(s.asked)s.asked=false;else this.searches.delete(id);
    if(!below(this.p.centre,visitor,NEAR)){this.inside=false;this.stayed=0;this.since+=dt;this.before.x=this.before.z=NaN;this.pace.x=this.pace.z=0;return;}
    const l=this.local(visitor),inside=floor<1&&Den.under(l);
    if(inside&&!this.inside){
      const dx=l.x-(Number.isNaN(this.before.x)?0:this.before.x),dz=l.z-(Number.isNaN(this.before.z)?0:this.before.z);let best=-Infinity;this.aim=-1;
      // The way he was looking when he was last seen; never the mouth he went in by, if there is another.
      this.sills.forEach((s,i)=>{const w=s.x*dx+s.z*dz-(Math.hypot(s.x-l.x,s.z-l.z)<2?1e3:0);if(w>best){best=w;this.aim=i;}});
    }
    const blend=1-Math.exp(-dt*3),speed=(now:number,then:number)=>dt>0&&Math.abs(now-then)<1?(now-then)/dt:0;this.pace.x+=(speed(l.x,this.before.x)-this.pace.x)*blend;this.pace.z+=(speed(l.z,this.before.z)-this.pace.z)*blend;
    this.stayed=inside&&this.open()?this.stayed+dt:0;this.since+=dt;const moved=Math.hypot(l.x-this.last.x,l.z-this.last.z);
    if(inside&&(!this.inside||this.since>=DEN.renew&&moved>.5)){this.last.x=l.x;this.last.z=l.z;this.lead.x=this.pace.x;this.lead.z=this.pace.z;this.since=0;this.boards++;}
    this.inside=inside;this.before.x=l.x;this.before.z=l.z;
  }
  holds(q:Position|null|undefined,margin=0):boolean{return !!q&&below(this.p.centre,q,margin);}
  /** Is a body under the floor out of this mask's sight? Whoever stands outside sees boards. Bent down at a mouth it sees the row before it. */
  hides(id:number,from:Position,body:Position,small=false):boolean{
    if(!this.holds(body)||this.holds(from))return false;
    if(!small&&!this.searches.get(id)?.bent)return true;
    const b=this.local(body),a=this.local(from);
    for(const s of this.sills)if(Math.hypot(a.x-s.x,a.z-s.z)<1.2){const along=s.x?Math.abs(a.x-b.x):Math.abs(a.z-b.z),aside=Math.abs(s.x?b.z:b.x);return along>DEN.row||aside>1.1;}
    return true;
  }
  /** Both under the floor and near enough to be felt. The longer he stays, the farther his breath is heard: no round is endless. */
  finds(from:Position,body:Position):boolean{return this.holds(from)&&this.holds(body)&&Math.hypot(from.x-body.x,from.z-body.z)<Math.min(DEN.most,DEN.reach+this.stayed*.18);}
  /** Factor on the pace of a mask in there: the longer he stays, the surer they get on their knees. */
  haste(at:Position){return this.stayed&&this.holds(at)?1+Math.min(DEN.haste,this.stayed*.016):1;}
  /** Is this mask down on its hands: under the floor, or before a mouth? */
  bent(id:number,at:Position):boolean{return this.searches.get(id)?.bent===true||this.holds(at);}
  /** Whether masks of this size may go in now. */
  admits(small=false){return small||this.open();}
  /** The next metres on the way from `at` to `goal`, wherever one of the two lies under the floor; null: walk as anywhere.
   * The graph of the house has nodes four metres apart, the rows between the posts lie two apart. `at` is the body's own
   * point, the same object from step to step. */
  path(at:Position,goal:Position,small=false):Position|null{
    const to=this.holds(goal),inside=this.holds(at);
    // In the open, with nothing to look for in here or nobody let in: two guides who disagree would keep it on the sill.
    if(!inside&&(!to||!this.admits(small))||!to&&!this.guests.has(at)){if(!inside)this.guests.delete(at);return null;}
    if(to&&inside)this.guests.add(at);
    const a=this.local(at),g=this.local(goal),within=Den.under(a,.7);
    let sill=this.sills[0],least=Infinity;for(const s of this.sills){const d=Math.hypot(s.x-a.x,s.z-a.z)+Math.hypot(s.x-g.x,s.z-g.z);if(d<least){least=d;sill=s;}}
    if(!sill)return null;
    if(!within)return Math.hypot(sill.x-a.x,sill.z-a.z)<.5?this.world(Math.sign(sill.x)*4,Math.sign(sill.z)*4):this.world(sill.x,sill.z);
    // Straight at him when he is near; from farther off to where he will be.
    const ahead=to&&Math.hypot(g.x-this.before.x,g.z-this.before.z)<.4?this.early(a,g):0;
    if(ahead){g.x+=this.pace.x*ahead;g.z+=this.pace.z*ahead;}
    const u=to?snap(g.x):Math.sign(sill.x)*4,v=to?snap(g.z):Math.sign(sill.z)*4,x=snap(a.x),z=snap(a.z);
    // Beside the walls outside, not in a mouth: that is still the lane.
    if(!Den.under(a)&&Math.min(Math.abs(a.x),Math.abs(a.z))>.6)return this.world(sill.x,sill.z);
    if(to&&!ahead&&(row(a.z,g.z)||row(a.x,g.x)))return this.world(g.x,g.z);
    if(Math.abs(a.x-u)<.3&&Math.abs(a.z-v)<.3||!to&&this.leaving(a,sill))return to?ahead?this.world(u,v):this.world(g.x,g.z):this.world(sill.x,sill.z);
    // First onto the line he crawls along, then along it: beside him one would only keep him company.
    const along=Math.abs(this.pace.x)>Math.abs(this.pace.z);
    if(to&&along&&Math.abs(a.x-x)<.25&&Math.abs(a.z-v)>=.25)return this.world(x,v);
    if(Math.abs(a.z-z)<.25&&Math.abs(a.x-u)>=.25)return this.world(u,z);
    if(Math.abs(a.x-x)<.25&&Math.abs(a.z-v)>=.25)return this.world(x,v);
    return this.world(x,z);
  }
  /** Seconds he crawls on while a mask gets there. */
  private early(a:Position,g:Position){const d=Math.hypot(a.x-g.x,a.z-g.z);return d<1.6?0:Math.min(2.6,d/1.9);}
  /** Between the last crossing and the open. */
  private leaving(a:Position,s:Position){return s.x?a.x*Math.sign(s.x)>3.7&&Math.abs(a.z)<.5:a.z*Math.sign(s.z)>3.7&&Math.abs(a.x)<.5;}
  /** A mask that believes him under the floor. `about`: the point it is looking into. Null: it has no business here. */
  search(id:number,at:Position,about:Position|null,dt:number,small=false):Errand|null{
    let s=this.searches.get(id);
    if(!s){if(!this.holds(about,1.6))return null;this.searches.set(id,s={mouth:-1,been:0,clock:0,bent:false,empty:-1,asked:true});}
    s.asked=true;const e=this.errand,a=this.local(at);e.goal=null;e.done=false;s.clock+=dt;
    if(this.admits(small)){
      s.bent=false;s.mouth=-1;const crawls=s.empty!==this.boards&&Math.hypot(this.lead.x,this.lead.z)>.6,t=crawls?this.early(a,this.last)+Math.min(this.since,2*DEN.renew):0;
      // Every board tells it where he was; it goes to where he must be by now, and if he is not, to the board itself.
      const x=crawls?snap(this.last.x+this.lead.x*t):this.last.x,z=crawls?snap(this.last.z+this.lead.z*t):this.last.z,near=Math.hypot(a.x-x,a.z-z)<.7;
      if(!near){s.clock=0;const q=this.p.point(x,z);this.way.x=q.x;this.way.z=q.z;e.goal=this.way;return e;}
      if(crawls){s.empty=this.boards;s.clock=0;}
      // On its knees at the board that creaked, it turns once round.
      e.face=s.clock*1.6;if(s.clock>DEN.wait)this.end(id,e);return e;
    }
    if(s.mouth<0){
      let best=-1,least=Infinity;
      this.sills.forEach((m,i)=>{if(s.been>>i&1||this.taken(i,id))return;const d=s.been===0&&i===this.aim?-1:Math.hypot(m.x-a.x,m.z-a.z);if(d<least){least=d;best=i;}});
      if(best<0){this.end(id,e);return e;}
      s.mouth=best;s.clock=0;
    }
    const m=this.sills[s.mouth];
    if(!s.bent&&s.clock<=60&&!(s.been>>s.mouth&1)&&Math.hypot(a.x-m.x,a.z-m.z)>.35){const q=this.p.point(m.x,m.z);this.way.x=q.x;this.way.z=q.z;e.goal=this.way;return e;}
    if(!(s.been>>s.mouth&1)){s.been|=1<<s.mouth;s.clock=0;s.bent=true;}
    if(s.bent&&s.clock>=DEN.bend)s.bent=false;
    const o=this.p.point(0,0),here=this.p.point(m.x,m.z),turn=s.bent?1:-1;e.face=Math.atan2((o.x-here.x)*turn,(o.z-here.z)*turn);
    if(s.clock>=DEN.bend+DEN.wait)s.mouth=-1;
    return e;
  }
  private taken(mouth:number,id:number){for(const [k,s] of this.searches)if(k!==id&&s.mouth===mouth)return true;return false;}
  private end(id:number,e:Errand){this.searches.delete(id);e.done=true;}
  /** It has seen him, or been called away, or been blinded: whatever it does next, it starts anew. */
  leave(id:number){this.searches.delete(id);}
  busy(id:number){return this.searches.has(id);}
  reset(){this.searches.clear();this.guests=new WeakSet();this.inside=false;this.aim=-1;this.since=this.stayed=0;this.before.x=this.before.z=NaN;this.pace.x=this.pace.z=this.lead.x=this.lead.z=0;}
}

const MARK=['............','.....##.....','...######...','.##########.','############','..########..','..########..','..########..','..########..','..#.#..#.#..','..#.#..#.#..','............'];
const MARKS:Partial<Record<StageId,readonly string[]>>={
  outer:['.....##.....','....####....','...######...','..########..','.##########.','############','...######...','...######...','..########..','...#.##.#...','...#.##.#...','............'],
  orchestra:['............','............','..##........','..####......','..######....','..########..','..##########','..##########','..##########','..#.#..#..#.','..#.#..#..#.','............'],
  circus:['............','....####....','..########..','.##########.','.#.##..##.#.','.#.##..##.#.','.##########.','.##########.','..##....##..','.#..#..#..#.','..##....##..','............'],
  mountain:['............','.....##.....','...######...','.##########.','.##########.','.##########.','.##########.','############','..#..##..#..','..#.#..#.#..','..##....##..','............'],
  parallel:['............','....########','....#.#.#.##','....########','.##########.','.#.#.#.#.##.','.#.#.#.#.##.','.##########.','..#..##..#..','..#..##..#..','............','............'],
  ultrareal:['............','............','..#...#...#.','.##########.','.#...##...#.','.#...##...#.','.#...##...#.','.##########.','..#..##..#..','..#..##..#..','............','............']};
const kind:Kind={id:'azekura',name:()=>'校倉',plans:[footprint],max:1,top:9.95,underDeck:true,tris:{high:4500,phone:1900,crown:1800},mark:stage=>MARKS[stage]??MARK,build,rule};
export default kind;
