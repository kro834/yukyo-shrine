import * as THREE from 'three';
import type {Kit} from '../../build-kit.ts';
import type {MaterialKey} from '../../world-materials.ts';
import {ALL,NY,PY} from '../../static-batch.ts';
import {areaLamp} from '../../stage-look.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {box,openMouths,plan} from '../plan.ts';
import type {MoverPart} from '../movers.ts';
import type {Placed,Plan,Rule,RuleContext,Skin} from '../types.ts';
import type {Court} from './court.ts';

// さかさの家: a dwelling that hangs from the sky, floor up. The visitor stands under its ridge. Everything in the house
// obeys the gravity of the house, except the cord of its lamp, which obeys his.

/** The first court is four cells deep or five; its north edge is where the grid begins. Both courts of this pair are drawn
 * about the middle of the deep one: this is how far the middle of the shallow one lies north of it. */
export const off=(p:Pick<Placed,'plan'>|{plan:Pick<Plan,'rows'>})=>p.plan.rows.length===4?2:0;
/** A quad whose corners may come in either sense: `n` says from where it is seen. */
export function facing(b:Bench,key:MaterialKey,p:readonly [P3,P3,P3,P3],n:P3){
  const [a,c,d,e]=p,u=[d[0]-a[0],d[1]-a[1],d[2]-a[2]],v=[e[0]-c[0],e[1]-c[1],e[2]-c[2]];
  const out=(u[1]*v[2]-u[2]*v[1])*n[0]+(u[2]*v[0]-u[0]*v[2])*n[1]+(u[0]*v[1]-u[1]*v[0])*n[2];
  if(out<0)b.quad(key,a,e,d,c,[a,c]);else b.quad(key,a,c,d,e);
}
/** Level of the house's floor and of its garden: both face down. Lamplight is kept by storeys, and the third begins at
 * 9.42: a floor above that would stay black over the lamp that hangs from it. */
const FLOOR=9,GARDEN=9.38,RIDGE=3,HALF=3.5,DEEP=4.5,EAVE=4.1,VERGE=4.85;
/** Where the roof has lost its skin, one looks up into the room. */
const TORN=-1.7;
const LAMP={x:1.3,z:.6},LAST={x:2,z:2.2},LAST_CD=5,CORD=1.25,REACH=1.35;
/** Mercury vapour: the street is colder than any room. */
const COLD='#BFD8D2';
const roofAt=(x:number)=>RIDGE+Math.abs(x);

// ---- Your floor --------------------------------------------------------------------------------------------------------
/** The house stands on nothing here, so this floor is as bare as the sky of a house: tiles where it hangs over you. */
function* ground(b:Bench,p:Placed,skin:Skin):Generator<void>{
  for(const {i,j} of p.cells){const x=(i-2)*4,z=(j-2)*4,inner=Math.abs(x)<8&&Math.abs(z)<8;b.box(x,-.06,z,4,.12,4,inner?'parallelTiles':'pavement',PY);}
  // Closed sides are clipped hedges: low enough to see the house from every lane round it.
  const open=new Set(openMouths(p).map(m=>m.join()));
  const rows=p.plan.rows.length,south=rows*4-10;
  for(let k=0;k<5;k++){const at=(k-2)*4;
    if(k<rows)for(const x of [-10,10])b.box(x,.475,at,.36,.95,4,'moss',ALL&~NY);
    if(!open.has(k+',0,3'))b.box(at,.475,-10,4,.95,.36,'moss',ALL&~NY);if(!open.has(k+','+(rows-1)+',1'))b.box(at,.475,south,4,.95,.36,'moss',ALL&~NY);}
  // What has fallen out of the open half of the roof lies where it fell.
  for(let n=skin.fine?9:4;n>0;n--){const x=1.1+skin.random()*3.1,z=-1.2+skin.random()*5.4,a=skin.random()*Math.PI,c=Math.cos(a)*.15,s=Math.sin(a)*.15,y=.012+skin.random()*.05;
    facing(b,'tile',[[x-c-s,.012,z-s+c],[x+c-s,y,z+s+c],[x+c+s,y,z+s-c],[x-c+s,.012,z-s-c]],[0,1,0]);}
  b.done();yield;
}

// ---- What the house hangs from -----------------------------------------------------------------------------------------
function* soil(b:Bench,skin:Skin):Generator<void>{
  const {fine,random}=skin;
  // A piece of garden torn out of its district: turf below, broken earth all round.
  for(let i=0;i<4;i++)for(let j=0;j<4;j++){const x=-7+i*3.5,z=-6.4+j*3.2;facing(b,'moss',[[x,GARDEN,z],[x+3.5,GARDEN,z],[x+3.5,GARDEN,z+3.2],[x,GARDEN,z+3.2]],[0,-1,0]);}
  const n=fine?28:16,rim:P3[]=[],lip:P3[]=[],top:P3[]=[];
  for(let k=0;k<n;k++){
    const t=k/n*4,side=Math.floor(t),f=(t-side)*2-1,[ex,ez]=[[f,-1],[1,f],[-f,1],[-1,-f]][side],out=.1+random()*.6;
    rim.push([ex*7,GARDEN,ez*6.4]);lip.push([ex*(7+out),GARDEN+.22+random()*.2,ez*(6.4+out)]);top.push([ex*(5.4+random()*.9),10.3+random()*.3,ez*(4.8+random()*.9)]);
  }
  for(let k=0;k<n;k++){const m=(k+1)%n,o:P3=[rim[k][0],-.6,rim[k][2]];
    facing(b,'earth',[rim[k],rim[m],lip[m],lip[k]],[o[0],-6,o[2]]);facing(b,'earth',[lip[k],lip[m],top[m],top[k]],[o[0],3,o[2]]);facing(b,'earth',[top[k],top[m],[0,10.7,0],[0,10.7,0]],[0,1,0]);}
  // Drains and roots that ended here.
  for(const [x,z,w,d] of [[7.3,-1.6,.9,.16],[-7.3,2.4,.8,.13]] as const)b.box(x,GARDEN+.42,z,w,d*2,d*2,'steel',ALL);
  // The path to the door, a hedge on three sides, a letter box at the gate.
  for(let k=0;k<4;k++)b.box(1.9+(k%2?.12:-.1),GARDEN-.03,4.95+k*.42,.62,.06,.34,'pavement',ALL&~PY);
  for(const s of [-1,1])b.box(s*6.6,GARDEN-.45,0,.55,.9,7.8,'moss',ALL&~PY);
  b.box(-1.9,GARDEN-.45,6,6.6,.9,.5,'moss',ALL&~PY);b.box(4.6,GARDEN-.45,6,3.4,.9,.5,'moss',ALL&~PY);
  b.box(2.75,GARDEN-.55,6,.07,1.1,.07,'steel',ALL&~PY);b.box(2.75,GARDEN-1.2,6,.34,.42,.26,'candyRed');
  b.done();yield;
  // 柿: a tree that lets nothing fall.
  b.beam([-5.4,GARDEN,3.1],[-5.25,GARDEN-1.5,3.25],.22,.2,'rope',false,false);if(fine)for(const [x,z] of [[-5.9,2.7],[-4.8,3.7]] as const)b.beam([-5.3,GARDEN-1.2,3.2],[x,GARDEN-2,z],.09,.09,'rope',false,false);
  for(const [x,y,z,r] of fine?[[-5.75,2.05,2.75,.85],[-4.95,2.3,3.6,.8],[-5.35,2.85,3.05,.62]]:[[-5.3,2.2,3.15,1.05]])b.geometry(new THREE.SphereGeometry(r,fine?8:7,fine?6:4).scale(1.1,.72,1).translate(x,GARDEN-y,z),'moss');
  if(fine)for(let k=0;k<7;k++){const a=random()*6.3;b.box(-5.3+Math.cos(a)*1.05,GARDEN-1.9-random()*1.1,3.2+Math.sin(a)*1,.09,.09,.09,'candyRed');}
  b.done();yield;
  // Washing on the line. It hangs upward.
  const line=FLOOR-1.75;for(const z of [-3.2,2.6])b.box(5.4,(GARDEN+line-.1)/2,z,.06,GARDEN-line+.1,.06,'steel',ALL&~PY);
  b.beam([5.4,line,-3.2],[5.4,line,2.6],.02,.02,'linen',false,false);
  const wash=(z:number,w:number,h:number,key:MaterialKey)=>{const a:P3=[5.4,line,z-w/2],c:P3=[5.4,line,z+w/2],d:P3=[5.47,line+h,z+w/2-.03],e:P3=[5.33,line+h*.96,z-w/2+.04];facing(b,key,[a,c,d,e],[1,0,0]);facing(b,key,[a,c,d,e],[-1,0,0]);};
  wash(-2.5,.9,1.15,'linen');wash(-1.35,.62,.72,'candyBlue');wash(-.6,.5,.66,'linen');if(fine){wash(.15,.24,.62,'parallelVelvet');wash(.5,.24,.6,'parallelVelvet');}wash(1.4,.95,1.2,'candyYellow');wash(2.2,.4,.45,'candyRed');
  b.done();yield;
}
/** 電柱: rooted up there, their heads stuck in your floor. They are the only things that touch both. */
function poles(b:Bench,skin:Skin){
  const {fine}=skin,arms=[2.45,2.95];
  for(const x of [-6,6])for(const z of [-6,6]){
    b.post(x,z,0,5.2,.17,'concrete',false,fine?8:6);b.post(x,z,5.2,9.9,.2,'concrete',false,fine?8:6);
    const s=Math.sign(x);for(const y of arms.slice(0,fine?2:1)){b.box(x,y,z,1.7,.09,.1,'steel');for(const u of [-.75,-.35,.35,.75])b.box(x+u,y+.12,z,.07,.15,.07,'parallelTiles',ALL&~NY);}
    if(fine)for(let k=0;k<6;k++)b.box(x+(k%2?.27:-.27),4.6+k*.8,z,.2,.03,.03,'steel');
    if(x*z>0){b.lathe([[0,0],[.27,.03],[.29,.1],[.29,.75],[.24,.86],[0,.88]],3.5,'steel',fine?10:6,x+s*.02,z-Math.sign(z)*.52);b.box(x,3.95,z-Math.sign(z)*.24,.12,.1,.36,'steel');}
  }
  // Two street lamps, on the same wire as the house: whoever pulls the cord has the whole court dark.
  for(const s of [-1,1]){const x=-s*6,z=s*6;b.beam([x,3.9,z],[x+s*1.05,4.1,z-s*.35],.05,.05,'steel',false);b.box(x+s*1.1,4.06,z-s*.37,.5,.1,.24,'steel',ALL&~NY);b.box(x+s*1.1,4,z-s*.37,.4,.05,.16,'coolLight',ALL&~PY);b.fixture(x+s*1.1,3.85,z-s*.37,COLD,4.5,s<0?'hang-east':'hang-west');}
  // The wires sag toward their own ground.
  const wire=(p:P3,q:P3)=>{const n=fine?5:3,at=(t:number):P3=>[p[0]+(q[0]-p[0])*t,p[1]+2.6*t*(1-t),p[2]+(q[2]-p[2])*t];for(let k=0;k<n;k++)b.beam(at(k/n),at((k+1)/n),.022,.022,'black',false,false);};
  for(const x of [-6,6])for(const u of fine?[-.75,.35]:[-.75])wire([x+u,2.65,-6],[x+u,2.65,6]);
  for(const z of [-6,6])wire([-5.25,2.65,z],[5.25,2.65,z]);
}

// ---- The house ---------------------------------------------------------------------------------------------------------
/** Roof coordinates: `s` the side, `t` metres of ground plan from the ridge, `o` metres out of the skin. */
const slope=(s:number,t:number,z:number,o=0):P3=>[s*(t+o*.707),RIDGE+t-o*.707,z];
function* roof(b:Bench,skin:Skin):Generator<void>{
  const {fine,random}=skin,courses=fine?9:3;
  const tiles=(s:number,z0:number,z1:number)=>{
    for(let c=0;c<courses;c++){const t0=EAVE*c/courses,t1=EAVE*(c+1)/courses;facing(b,'tile',[slope(s,t0,z0),slope(s,t0,z1),slope(s,t1,z1,.05),slope(s,t1,z0,.05)],[s,-1,0]);if(fine&&c)facing(b,'tile',[slope(s,t0,z0,.05),slope(s,t0,z1,.05),slope(s,t0,z1),slope(s,t0,z0)],[s,1,0]);}
    const n=Math.round((z1-z0)/(fine?.46:.95));for(let k=0;k<=n;k++){const z=z0+(z1-z0)*k/n;b.beam(slope(s,.06,z,.05),slope(s,EAVE+.04,z,.08),.13,.1,'tile',fine,false);}
    // 鼻隠し: from below the board behind the gutter is a long dark line against the garden.
    b.box(s*(EAVE+.02),RIDGE+EAVE+.08,(z0+z1)/2,.09,.26,z1-z0,'steel');
  };
  tiles(-1,-VERGE,0);tiles(-1,0,VERGE);b.done();yield;
  tiles(1,-VERGE,TORN);
  // The open half: rafters, purlins, and the last boards nobody took down.
  const n=fine?8:5;for(let k=0;k<=n;k++){const z=TORN+.25+(VERGE-TORN-.35)*k/n;b.beam(slope(1,.1,z,-.05),slope(1,EAVE,z,-.05),.07,.13,'planks',true,false);}
  for(const t of [1.15,2.35,3.6])b.beam([t,RIDGE+t+.17,TORN],[t,RIDGE+t+.17,VERGE-.1],.12,.14,'planks',true,false);
  for(let k=0;k<(fine?9:4);k++){const t=.35+k*(fine?.42:.9),z0=k%3===1?TORN:TORN+random()*.4,l=.6+random()*1.5;facing(b,'planks',[slope(1,t,z0,.02),slope(1,t,z0+l,.02),slope(1,t+.2,z0+l-.05,.02),slope(1,t+.2,z0,.02)],[1,-1,0]);}
  for(let k=0;k<3;k++){const t=.5+k*1.15,l=.5+random()*.8;facing(b,'planks',[slope(1,t,VERGE-l,.02),slope(1,t,VERGE-.05,.02),slope(1,t+.2,VERGE-.05,.02),slope(1,t+.2,VERGE-l*.8,.02)],[1,-1,0]);}
  // 棟: the ridge is the lowest line of the house and the first thing overhead.
  // In two lengths: the batch never hides a longer piece, and a box is not cut by the bench.
  for(const s of [-1,1]){b.box(0,RIDGE-.03,s*VERGE/2,.42,.13,VERGE,'tile',ALL&~PY);b.box(0,RIDGE-.13,s*(VERGE+.03)/2,.26,.1,VERGE+.03,'tile',ALL&~PY);}
  for(const z of [-VERGE,VERGE]){b.box(0,RIDGE+.08,z+Math.sign(z)*.06,.5,.5,.1,'tile');for(const s of [-1,1])b.beam(slope(s,.1,z+Math.sign(z)*.03,-.08),slope(s,EAVE+.05,z+Math.sign(z)*.03,-.08),.07,.26,'steel',true,false);}
  // An aerial for a programme from below.
  b.box(1,3,-2.4,.04,1.9,.04,'steel');b.box(1,2.2,-2.4,.03,.03,1.2,'steel');for(let k=0;k<(fine?6:3);k++)b.box(1,2.2,-2.95+k*(fine?.22:.5),.9-k*.09,.022,.022,'steel');
  b.done();yield;
}
const wall=(b:Bench,key:MaterialKey,p:readonly [P3,P3,P3,P3],n:P3)=>facing(b,key,p,n);
/** A window in a wall whose outside looks along (nx,nz). */
function pane(b:Bench,x:number,h:number,z:number,w:number,tall:number,nx:number,nz:number,key:MaterialKey,bars=1){
  const y=FLOOR-h,ax=Math.abs(nz),az=Math.abs(nx),p=(u:number,v:number,o:number):P3=>[x+ax*u+nx*o,y+v,z+az*u+nz*o];
  facing(b,key,[p(-w/2,-tall/2,.03),p(w/2,-tall/2,.03),p(w/2,tall/2,.03),p(-w/2,tall/2,.03)],[nx,0,nz]);
  const bar=(u:number,v:number,l:number,t:number)=>b.box(x+ax*u+nx*.05,y+v,z+az*u+nz*.05,ax*l+az*.09,t,az*l+ax*.09,'steel');
  for(const v of [-tall/2,tall/2])bar(0,v,w+.12,.07);for(const u of [-w/2,w/2])bar(u,0,.07,tall);for(let k=1;k<=bars;k++)bar(-w/2+w*k/(bars+1),0,.05,tall);
}
function* walls(b:Bench,skin:Skin):Generator<void>{
  const eave=RIDGE+HALF,paint:MaterialKey='parallelPaint';
  for(const s of [-1,1]){
    const z=s*DEEP,n:P3=[0,0,s];
    wall(b,paint,[[-HALF,eave,z],[HALF,eave,z],[HALF,FLOOR,z],[-HALF,FLOOR,z]],n);wall(b,paint,[[-HALF,eave,z],[0,RIDGE+.05,z],[HALF,eave,z],[HALF,eave,z]],n);
    wall(b,paint,[[s*HALF,eave,-DEEP],[s*HALF,eave,DEEP],[s*HALF,FLOOR,DEEP],[s*HALF,FLOOR,-DEEP]],[s,0,0]);for(const e of [-1,1])b.box(s*(HALF+.02),(FLOOR+GARDEN)/2-.1,e*DEEP/2,.08,GARDEN-FLOOR+.2,DEEP,'concrete',ALL&~PY);
    // 見切り: without its dark lines a pale gable is a sheet of paper.
    b.box(0,eave,z+s*.03,HALF*2+.1,.16,.07,'steel');b.box(0,(FLOOR+GARDEN)/2-.1,z+s*.02,HALF*2+.1,GARDEN-FLOOR+.2,.08,'concrete',ALL&~PY);
    for(const x of [-HALF,HALF])b.box(x,(eave+FLOOR)/2,z+s*.02,.14,FLOOR-eave,.08,'steel',ALL&~(PY|NY));
    if(skin.fine)for(let k=1;k<7;k++)b.box(0,eave+.1+k*.33,z+s*.012,HALF*2,.035,.03,'parallelPaint',ALL&~PY);
    if(skin.fine)for(const x of [-1.75,0,1.75])b.box(x,(roofAt(x)+eave)/2+.05,z+s*.02,.08,eave-roofAt(x)-.05,.06,'steel',ALL&~(PY|NY));
  }
  // Somebody is at home behind the curtain; the door stands in the garden, out of anybody's reach.
  pane(b,-1.6,1.55,DEEP,1.9,1.3,0,1,'washiLit',2);b.box(1.9,FLOOR-1.02,DEEP+.04,.95,2.05,.07,'parallelBlue');b.box(1.9,FLOOR-2.25,DEEP+.42,1.4,.08,.85,'steel');b.box(1.55,FLOOR-1,DEEP+.1,.05,.18,.06,'gold');
  pane(b,0,4.55,DEEP,.6,.6,0,1,'black',1);pane(b,.4,1.5,-DEEP,2.2,1.2,0,-1,'parallelWindow',2);
  for(const s of [-1,1])for(const z of [-2.4,1.6])pane(b,s*HALF,1.5,z,1.7,1.2,s,0,'parallelWindow',1);
  b.done();yield;
}

// ---- The room ----------------------------------------------------------------------------------------------------------
/** A box in the measures of the house: `h` metres over its floor. */
const inside=(b:Bench,x:number,h:number,z:number,w:number,t:number,d:number,key:MaterialKey,f=ALL)=>b.box(x,FLOOR-h,z,w,t,d,key,f);
function chair(b:Bench,x:number,z:number,s:number,fine:boolean){
  inside(b,x,.45,z,.42,.04,.42,'planks');inside(b,x,.72,z+s*.2,.42,fine?.2:.36,.03,'planks');
  for(const u of [-.18,.18]){inside(b,x+u,fine?.45:.6,z+s*.2,.04,fine?.9:.4,.04,'planks',ALL&~PY);if(fine)inside(b,x+u,.215,z-s*.18,.04,.43,.04,'planks',ALL&~PY);}
}
function* room(b:Bench,skin:Skin):Generator<void>{
  const {fine}=skin,eave=RIDGE+HALF,e=.03,paint:MaterialKey='parallelPaint';
  // Only what faces down or stands upright can ever be seen from here.
  facing(b,'parallelCarpet',[[-HALF,FLOOR,TORN],[HALF,FLOOR,TORN],[HALF,FLOOR,DEEP],[-HALF,FLOOR,DEEP]],[0,-1,0]);
  facing(b,'parallelVelvet',[[.1,FLOOR-.015,-.7],[2.6,FLOOR-.015,-.7],[2.6,FLOOR-.015,1.95],[.1,FLOOR-.015,1.95]],[0,-1,0]);
  facing(b,'planks',[[-HALF,eave,TORN],[-.2,eave,TORN],[-.2,eave,DEEP],[-HALF,eave,DEEP]],[0,-1,0]);b.box(-.2,eave+.06,(TORN+DEEP)/2,.08,.12,DEEP-TORN,'planks');
  wall(b,paint,[[HALF-e,eave,TORN],[HALF-e,eave,DEEP],[HALF-e,FLOOR,DEEP],[HALF-e,FLOOR,TORN]],[-1,0,0]);
  wall(b,paint,[[-HALF,eave,DEEP-e],[HALF,eave,DEEP-e],[HALF,FLOOR,DEEP-e],[-HALF,FLOOR,DEEP-e]],[0,0,-1]);wall(b,'planks',[[0,RIDGE+.1,DEEP-e],[HALF,eave,DEEP-e],[-.2,eave,DEEP-e],[-.2,RIDGE+.3,DEEP-e]],[0,0,-1]);
  wall(b,paint,[[-HALF,eave,TORN],[HALF,eave,TORN],[HALF,FLOOR,TORN],[-HALF,FLOOR,TORN]],[0,0,1]);wall(b,'planks',[[.05,RIDGE+.1,TORN],[HALF,eave,TORN],[-HALF,eave,TORN],[-.05,RIDGE+.1,TORN]],[0,0,1]);
  if(fine)for(const z of [TORN+.02,DEEP-.05])inside(b,(HALF-.2)/2,.05,z,HALF+.2,.1,.03,'steel');
  // Dinner, laid for three.
  inside(b,LAMP.x,.72,LAMP.z,1.5,.05,.85,'planks');for(const u of [-.68,.68])for(const v of [-.36,.36])inside(b,LAMP.x+u,.35,LAMP.z+v,.06,.7,.06,'planks',ALL&~(PY|NY));
  const seats=[[-.36,-1],[.36,-1],[-.36,1]] as const;for(const [u,s] of seats)chair(b,LAMP.x+u,LAMP.z+s*.74,s,fine);
  b.done();yield;
  for(const [u,s] of seats){const x=LAMP.x+u,z=LAMP.z+s*.24,cup=(r:number,h:number,dx:number,dz:number,key:MaterialKey,sides:number)=>{const y=FLOOR-.745,q=(a:number,k:number,yy:number):P3=>[x+dx+Math.cos(a)*r*k,yy,z+dz+Math.sin(a)*r*k];
      for(let i=0;i<sides;i++){const a=i/sides*Math.PI*2,c=(i+1)/sides*Math.PI*2;facing(b,key,[q(a,.55,y),q(c,.55,y),q(c,1,y-h),q(a,1,y-h)],[Math.cos(a+.1),0,Math.sin(a+.1)]);if(i%2===0)facing(b,key,[q(a,1,y-h*.8),q(c,1,y-h*.8),q(c+Math.PI*2/sides,1,y-h*.8),[x+dx,y-h*.8,z+dz]],[0,-1,0]);}};
    cup(.12,.03,0,0,'parallelTiles',fine?8:4);if(fine){cup(.065,.065,-.19,.02*s,'candyRed',6);inside(b,x+.17,.755,z,.018,.012,.24,'candyRed');}}
  // The set talks to an empty room, and it is what one sees moving on the walls of the lanes.
  inside(b,2.35,.25,TORN+.28,1.5,.5,.42,'planks');inside(b,2.35,.85,TORN+.3,.86,.62,.4,'black');facing(b,'coolLight',[[1.99,FLOOR-1.1,TORN+.505],[2.71,FLOOR-1.1,TORN+.505],[2.71,FLOOR-.6,TORN+.505],[1.99,FLOOR-.6,TORN+.505]],[0,0,1]);
  inside(b,3,.22,2.75,.85,.44,1.9,'parallelBlue',ALL&~PY);inside(b,3.32,.6,2.75,.22,.5,1.9,'parallelBlue');for(const v of [-.98,.98])inside(b,3,.38,2.75+v,.85,.6,.16,'parallelBlue');
  inside(b,.85,.9,DEEP-.22,1.3,1.8,.34,'planks');if(fine)for(let k=0;k<4;k++)for(let c=0;c<3;c++)inside(b,.4+c*.42,.32+k*.42,DEEP-.42,.34,.24+.06*((k+c)%3),.1,(['candyBlue','linen','parallelVelvet','candyRed','linen'] as const)[(k*3+c*2)%5]);
  inside(b,3.1,.85,.05,.62,1.7,.62,'linen',ALL&~PY);inside(b,2.78,1.05,.24,.03,.5,.04,'steel');
  if(fine){for(const u of [0,.17])inside(b,.35+u,.03,3.1,.1,.06,.27,'candyPink');facing(b,'linen',[[.4,FLOOR-1.75,TORN+.02],[.95,FLOOR-1.75,TORN+.02],[.95,FLOOR-1.05,TORN+.02],[.4,FLOOR-1.05,TORN+.02]],[0,0,1]);inside(b,.675,1.62,TORN+.03,.55,.2,.02,'candyRed');}
  b.done();yield;
}
/** 傘: an opal bowl on its stem. `up` is −1 where it hangs by the gravity of the house. */
function shade(b:Bench,x:number,y:number,z:number,up:1|-1,r:number,sides:number){
  const ring=(rr:number,yy:number):P3[]=>Array.from({length:sides},(_,i)=>[x+Math.cos(i/sides*Math.PI*2)*rr,y+yy*up,z+Math.sin(i/sides*Math.PI*2)*rr]);
  const rows=[ring(r*.25,.2),ring(r*.72,.13),ring(r,-.05)];
  for(let k=0;k<2;k++)for(let i=0;i<sides;i++){const m=(i+1)%sides,a=(i+.5)/sides*Math.PI*2;facing(b,'light',[rows[k][i],rows[k][m],rows[k+1][m],rows[k+1][i]],[Math.cos(a),up*.2,Math.sin(a)]);}
  for(let i=0;i<sides;i+=2){const m=(i+1)%sides,o=(i+2)%sides;if(up>0)facing(b,'light',[rows[2][i],rows[2][m],rows[2][o],[x,y,z]],[0,-1,0]);else facing(b,'light',[rows[0][i],rows[0][m],rows[0][o],[x,y+.22*up,z]],[0,-1,0]);}
}
function lamps(b:Bench,skin:Skin){
  const color=areaLamp(skin.stage,'home'),{x,z}=LAMP,sides=skin.fine?10:6,hang=RIDGE+HALF+1.35;
  b.beam([x,RIDGE+HALF+.1,z],[x,hang-.2,z],.025,.025,'black',false);b.box(x,RIDGE+HALF+.09,z,.7,.06,.1,'planks');shade(b,x,hang,z,-1,.3,sides);
  b.fixture(x,hang+.25,z,color,6,'hang-room');b.fixture(-1.6,FLOOR-1.6,DEEP-.5,color,2.5,'hang-window');
  // Over the door, so that the first look from the south finds a front and not a shadow.
  b.box(2.75,FLOOR-2.2,DEEP+.16,.18,.26,.2,'light');b.fixture(2.6,FLOOR-2.3,DEEP+.75,color,3.5,'hang-porch');
  // Its light falls through the rafters: the field knows storeys, so the pool on your floor has a source of its own.
  b.fixture(x,4.4,z,color,6,'hang-low');
  // Dark from the first picture on: only the last bell lights it, and the title is drawn before any rule has spoken. The minus says so:
  // the light map takes it for a lamp that is out, while the rules, who ask for a share of this figure, still find the five candela. Built
  // with nothing at all it could never be lit, for no share of nothing is a light.
  b.beam([LAST.x,roofAt(LAST.x)+.1,LAST.z],[LAST.x,2.78,LAST.z],.02,.02,'black',false);shade(b,LAST.x,2.6,LAST.z,1,.2,sides);b.fixture(LAST.x,2.5,LAST.z,color,-LAST_CD,'hang-last');
}
function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z+off(p),p.turn);
  yield* ground(b,p,skin);yield* soil(b,skin);poles(b,skin);b.done();yield;yield* roof(b,skin);yield* walls(b,skin);yield* room(b,skin);lamps(b,skin);b.done();
}

// ---- What moves --------------------------------------------------------------------------------------------------------
/** The fourth chair, the fourth place and the cord. A chair is given in its own measures, seat up. */
const movers=():MoverPart[]=>{
  const wood={part:'beam',key:'wood',tint:'#8f7a60'} as const,seat:MoverPart[]=[{...wood,size:[.42,.04,.42],at:[0,.45,0],group:'chair'},{...wood,size:[.42,.2,.03],at:[0,.76,.2],group:'chair'}];
  for(const u of [-.18,.18])seat.push({...wood,size:[.04,.9,.04],at:[u,.45,.2],group:'chair'},{...wood,size:[.04,.43,.04],at:[u,.215,-.18],group:'chair'});
  return [...seat,{part:'beam',key:'steel',tint:'#b6c4bd',gloss:.3,size:[.22,.03,.22],at:[0,0,0],group:'laid'},{part:'beam',key:'red',tint:'#8c2f2c',size:[.11,.07,.11],at:[-.19,-.02,0],group:'laid'},{part:'beam',key:'red',tint:'#8c2f2c',size:[.018,.012,.24],at:[.17,0,0],group:'laid'},
    {part:'beam',key:'wood',tint:'#cdc4ab',size:[.016,RIDGE+HALF+1.35-CORD,.016],at:[LAMP.x,(RIDGE+HALF+1.35+CORD)/2,LAMP.z],group:'cord'},{part:'beam',key:'red',tint:'#a13430',gloss:.4,size:[.055,.12,.055],at:[LAMP.x,CORD,LAMP.z],group:'cord'}];
};
/** Not drawn: too small to see, but still a matrix a normal can be taken from. */
export const gone=(out:Float32Array)=>{out[0]=out[5]=out[10]=.001;};
const PULL=.4,DIP=.11;
function rule(p:Placed,ctx:RuleContext):Rule{
  let lit=true,tolls=0,since=PULL,told=false;
  const north=off(p),cord=p.point(LAMP.x,LAMP.z+north);
  const near=(at:{x:number;z:number},floor:number)=>floor<.5&&Math.hypot(at.x-cord.x,at.z-cord.z)<REACH;
  /** One lamp of the room burns at a time: after the last bell it is the one that hangs down to you. */
  const burn=(seconds:number)=>{const last=tolls>2;for(const [name,cd] of [['hang-room',6],['hang-window',2.5],['hang-low',6]] as const)ctx.power(name,lit&&!last?cd:0,seconds);ctx.power('hang-last',lit&&last?LAST_CD:0,seconds);for(const [name,cd] of [['hang-east',4.5],['hang-west',4.5],['hang-porch',3.5]] as const)ctx.power(name,lit?cd:0,seconds);told=true;};
  return {
    state:()=>tolls?1:0,
    prompt:(at,floor)=>near(at,floor)?'紐を引く':'',
    use(at,floor){if(since<PULL||!near(at,floor))return false;lit=!lit;since=0;ctx.cue('cord',cord);burn(PULL);return true;},
    step(dt){if(!told)burn(0);since=Math.min(since+dt,9);return null;},
    toll(count){tolls=Math.max(tolls,count);if(count===3)burn(0);},
    pose(group,out){
      out[14]=north;
      if(group==='cord')out[13]=since<PULL?-DIP*Math.sin(since/PULL*Math.PI):0;
      else if(group==='laid'){if(tolls<2)gone(out);else out[5]=out[10]=-1;out[12]=LAMP.x+.36;out[13]=FLOOR-.76;out[14]+=LAMP.z+.24;}
      else if(tolls){const a=2.2;out[0]=out[10]=Math.cos(a);out[8]=Math.sin(a);out[2]=-Math.sin(a);out[12]=LAST.x;out[14]+=LAST.z;}
      else{out[0]=-1;out[5]=-1;out[10]=1;out[12]=LAMP.x+.36;out[13]=FLOOR;out[14]+=LAMP.z+.74;}
    },
    reset(){lit=true;tolls=0;since=PULL;burn(0);},
  };
}
/** A house on its roof. */
const MARK=['############','.##########.','.#..####..#.','.#..####..#.','.##########.','.##########.','############','.##########.','..########..','...######...','....####....','.....##.....'];
const under=(rows:4|5):Plan=>{
  const all=[0,1,2,3,4],shift=off({plan:{rows:Array.from({length:rows},()=>'')}}),at=(x:number,z:number,w:number,maxY:number)=>box(x,z+shift,w,w,maxY);
  return plan({rows:Array.from({length:rows},()=>'ooooo'),mouths:[...all.map(i=>[i,0,3] as const),...all.map(i=>[i,rows-1,1] as const)],need:2,stub:0,turns:[0],
    outer:()=>'rail',boxes:[-6,6].flatMap(x=>[-6,6].map(z=>at(x,z,.4,3.4))),gates:[[],[at(LAST.x,LAST.z,.45,.95)]]});
};
const court:Court={name:'さかさの家',plan:under(4),plans:[under(5),under(4)],top:11,tris:{high:6500,phone:2800,crown:6500},mark:MARK,build,movers,rule};
export default court;
