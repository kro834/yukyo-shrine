import * as THREE from 'three';
import type {Kit} from '../../build-kit.ts';
import type {MaterialKey} from '../../world-materials.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import {seededRandom} from '../../seeded-random.ts';
import {leafCard} from '../../garden-materials.ts';
import {areaLamp} from '../../stage-look.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {box,openMouths,plan} from '../plan.ts';
import type {MoverPart} from '../movers.ts';
import type {Placed,Plan,Rule,RuleContext,Skin} from '../types.ts';
import type {Court} from './court.ts';
import {facing,gone,off} from './court-hanging.ts';

// 遠見の橋: the bridge of a stage, sixteen metres long, built so that it looks two and a half times as long. Everything on it
// shrinks at the same rate toward the curtain: boards, rails, frames, lanterns, their light, and the pines beside it. Whoever
// walks it grows.

/** Bridge from z = START to END, about the middle of the deep court; there a landing of plain stone lies before it. */
const START=6,END=-10,LENGTH=START-END,SHRINK=.483,RATE=SHRINK/LENGTH;
/** Where the visitor wakes: the picture is drawn for the eye that stands there. */
const EYE=14,D0=EYE-START;
/** What is left of a metre at z. */
const scale=(z:number)=>1-SHRINK*Math.min(1,Math.max(0,(START-z)/LENGTH));
const half=(z:number)=>1.45*scale(z);
/** The lintels give up less than the rest: a head has to pass under the last one. */
const lintel=(z:number)=>3.4-1.55*(START-z)/LENGTH;
/** The far end seems to lie at this distance from the eye; a thing at apparent distance D stands at z = seen(D). */
const FAR=(D0+LENGTH)/(1-SHRINK),seen=(D:number)=>EYE-D*(1+RATE*D0)/(1+RATE*D);
const GRAVEL=-.55,CURTAIN=END+.45;
/** From here on eyes pass the curtain; the metres count from the edge behind it. */
const NEAR=3.6;
const SEGMENTS=8;
/** Rails as bodies: each piece as wide as its narrower end, so that nobody ever stands in the wood. */
const rails=(shift:number)=>Array.from({length:SEGMENTS},(_,k)=>{const z=START-(k+.5)*LENGTH/SEGMENTS,near=half(z-LENGTH/SEGMENTS/2),w=2-near;return [-1,1].map(s=>box(s*(near+w/2),z+shift,w,LENGTH/SEGMENTS,Math.max(.5,1.05*scale(z))));}).flat();

/** Heights of the six pines and where they stand; the last three are planted by the bells. */
const PINES=[[2.4,1.6,1.75],[1.5,-1.9,1.3],[.9,-4.6,.95],[.55,-6.6,.66],[.35,-8.05,.5],[.22,-9.1,.4]] as const;
/** The needle clouds of a pine as shares of its height: out from the trunk, up, and their half width. */
const CLOUDS=[[-.20,.36,.27],[.22,.55,.25],[-.10,.74,.21],[.04,.93,.16]] as const;
const pineAt=(z:number,off:number)=>half(z)+off+.35*scale(z);

// ---- Body --------------------------------------------------------------------------------------------------------------
/** White raked gravel, as round every stage of this kind; dry, so no lamp makes a glare of it. */
function ground(b:Bench,p:Placed,skin:Skin){
  for(const {i,j} of p.cells)b.box((i-2)*4,GRAVEL-.06,(j-2)*4,4,.12,4,'gravel',PY);
  const rows=p.plan.rows.length;
  for(let k=0;k<5;k++)for(const s of [-1,1]){const at=(k-2)*4;if(k<rows)b.box(s*10.1,GRAVEL/2,at,.2,-GRAVEL,4,'stone',s>0?NX:PX);if(k!==2)b.box(at,GRAVEL/2,s>0?rows*4-9.9:-10.1,4,-GRAVEL,.2,'stone',s>0?NZ:PZ);}
  // Stepping stones to nowhere, set at the pace of the bridge: they carry the lie out into the open.
  const n=skin.fine?9:4;for(let k=0;k<n;k++){const z=seen(D0+1+(FAR-D0-2)*(k+.5)/n),s=scale(z);b.box(-pineAt(z,1.5*s)-.5*s,GRAVEL+.05*s,z,.95*s,.1*s,.62*s,'rock',ALL&~NY);}
}
function landing(b:Bench,skin:Skin){
  b.box(0,-.06,8,4,.12,4,'pavement',PY);b.box(0,GRAVEL/2,8,4,-GRAVEL,4,'stone',PX|NX|NZ);
  for(const s of [-1,1]){for(const z of [6.15,8,9.85])b.box(s*2,.47,z,.16,.94,.16,'wood',ALL&~NY);for(const y of skin.fine?[.45,.86]:[.86])b.beam([s*2,y,6.1],[s*2,y,9.95],.09,.11,'wood',false);}
}
/** A mouth without a lane behind it gets the rail of the landing. */
function shut(b:Bench,p:Placed){
  const open=new Set(openMouths(p).map(m=>m[2])),south=p.plan.rows.length*4-10;
  for(const [to,z,w] of [[1,south,2],[3,END,1]] as const)if(!open.has(to))for(const y of [.45,.86])b.box(0,y,z,w*2,.11,.09,'wood');
}
/** Boards narrower and narrower, over the dark. */
function boards(b:Bench,skin:Skin){
  for(let z=START;z>END;z-=4){const w0=half(z)+.12,w1=half(z-4)+.12;facing(b,'black',[[-w0,-.05,z],[w0,-.05,z],[w1,-.05,z-4],[-w1,-.05,z-4]],[0,1,0]);
    for(const s of [-1,1])facing(b,'wood',[[s*w0,-.34*scale(z),z],[s*w1,-.34*scale(z-4),z-4],[s*w1,0,z-4],[s*w0,0,z]],[s,0,0]);}
  const wide=skin.fine?.24:.48;
  for(let z=START;z>END+.02;){const d=Math.min(wide*scale(z),z-END),gap=.05*d,a=z,c=z-d+gap,out=.12+(skin.random()-.5)*.05*scale(z);
    facing(b,'planks',[[-half(a)-out,0,a],[half(a)+out,0,a],[half(c)+out,0,c],[-half(c)-out,0,c]],[0,1,0]);z-=d;}
}
/** Posts, rails and roof of one bay after the other, each as long as it would look if it were like the first. */
function* bays(b:Bench,skin:Skin):Generator<void>{
  const {fine}=skin,n=fine?11:7,at=Array.from({length:n+1},(_,k)=>k===n?END+.12:k?seen(D0+(FAR-D0)*k/n):START-.12);
  const ridge=(z:number)=>lintel(z)+.95*scale(z),eave=(z:number)=>half(z)+.78*scale(z);
  for(let k=0;k<=n;k++){
    const z=at[k],s=scale(z),h=lintel(z),w=half(z)+.09*s,t=.17*s;
    for(const e of [-1,1]){b.box(e*w,(h+GRAVEL)/2,z,t,h-GRAVEL,t,'wood',ALL&~(PY|NY));b.beam([e*w,h+.05*s,z],[0,ridge(z)-.05*s,z],.09*s,.13*s,'wood',false);if(fine&&k<5)b.beam([e*w,h-.5*s,z],[e*(w-.5*s),h-.03,z],.07*s,.07*s,'wood',false);}
    b.box(0,h+.1*s,z,(w+.3*s)*2,.2*s,.13*s,'wood');if(fine&&k<8)b.box(0,h+.52*s,z,.1*s,.66*s,.1*s,'wood',ALL&~(PY|NY));
    if(k===n)break;
    const y=at[k+1],r=scale(y);
    for(const e of [-1,1]){
      const P=(z:number,f:number,o:number):P3=>[e*eave(z)*(1-f),lintel(z)-.16*scale(z)+(ridge(z)-lintel(z)+.16*scale(z))*f+o,z];
      facing(b,'wood',[P(z,0,.05*s),P(y,0,.05*r),P(y,1,.05*r),P(z,1,.05*s)],[e,2,0]);facing(b,'dark',[P(z,0,-.03*s),P(y,0,-.03*r),P(y,1,-.03*r),P(z,1,-.03*s)],[-e*.2,-1,0]);
      facing(b,'wood',[P(z,0,-.03*s),P(y,0,-.03*r),P(y,0,.05*r),P(z,0,.05*s)],[e,0,0]);
      if(fine){const f=.45;b.beam(P(z,f,-.06*s),P(y,f,-.06*r),.05*s,.05*s,'wood',false,false);}
      const w1=half(y)+.09*r;for(const v of fine||k<3?[1.02,.56]:[1.02])b.beam([e*w,v*s,z],[e*w1,v*r,y],(v>1?.1:.06)*(s+r)/2,(v>1?.09:.06)*(s+r)/2,'red',false,v>1);
      const bars=fine?k<6?3:2:k<4?2:1;for(let m=1;m<bars;m++){const c=z+(y-z)*m/bars,g=scale(c),x=e*(half(c)+.09*g);b.box(x,.5*g,c,.05*g,1*g,.05*g,'red',ALL&~(PY|NY));}
    }
    b.beam([0,ridge(z)+.07*s,z],[0,ridge(y)+.07*r,y],.2*s,.16*s,'dark',k===0,true);
    if(k===4){b.done();yield;}
  }
  // The first gable faces whoever wakes.
  const s=1,z=START+.02,h=lintel(START);for(const e of [-1,1])b.beam([e*(half(START)+.8*s),h-.13,z],[0,ridge(START)+.04,z],.07,.24,'red',true);
  b.done();yield;
}
/** 揚幕: the rod it hangs from. The cloths themselves are moved, see below. */
const TOP=lintel(CURTAIN)-.02;
function rod(b:Bench){b.box(0,TOP+.01,CURTAIN,half(CURTAIN)*2+.1,.05,.05,'black');}
/** A clipped cloud of needles: a dome with lumps where the shears went round, and flat underneath. Moss is the picture nearest to
 * needles that the house has. */
function cloud(r:number,random:()=>number,fine:boolean){
  const g=new THREE.SphereGeometry(r,fine?8:5,fine?5:3,random()*3),at=g.getAttribute('position'),lumps=3+Math.floor(random()*2),turn=random()*6;
  for(let i=0;i<at.count;i++){const x=at.getX(i),y=at.getY(i),z=at.getZ(i),a=Math.atan2(z,x),k=1+.16*Math.sin(a*lumps+turn)*Math.min(1,Math.hypot(x,z)/r);at.setXYZ(i,x*1.12*k,y*(y<0?.16:.62+.12*Math.cos(a*lumps+turn)),z*.95*k);}
  g.computeVertexNormals();return g;
}
/** A pine clipped into clouds. Its proportions never change, which is why the eye believes the distance. */
function pine(b:Bench,h:number,x:number,z:number,skin:Skin,seed:number){
  const {fine}=skin,random=seededRandom(seed),y=GRAVEL,knee:P3=[x+.10*h,y+.32*h,z+.04*h],neck:P3=[x-.05*h,y+.62*h,z-.03*h];
  b.beam([x-.02*h,y-.12*h,z-.01*h],knee,.085*h,.085*h,'dark',false,false);b.beam(knee,neck,.066*h,.066*h,'dark',false,false);b.beam(neck,[x+.03*h,y+.92*h,z],.045*h,.045*h,'dark',false,false);
  for(const [u,v,r] of CLOUDS){
    const dz=(random()-.5)*.16*h,from:P3=v<.6?[knee[0]*.6+neck[0]*.4,y+(v-.09)*h,z]:[neck[0],y+(v-.09)*h,z];if(fine)b.beam(from,[x+u*h,y+(v-.03)*h,z+dz],.03*h,.03*h,'dark',false,false);
    b.geometry(cloud(r*h,random,fine&&h>1).translate(x+u*h,y+(v-.03)*h,z+dz),'moss');
    // Shoots that have grown out since the shears were here.
    if(fine&&h>1)for(let k=0;k<2;k++){const a=random()*Math.PI*2,w=r*h*1.1;b.geometry(leafCard('cedar',w,w*.7).rotateY(a).translate(x+u*h+Math.cos(a)*r*h*.35,y+(v+.02)*h,z+dz+Math.sin(a)*r*h*.35),'foliage');}
  }
  if(h>(fine?1:2))b.box(x,y+.05,z,.34*h,.12,.3*h,'rock',ALL&~NY);
}
/** Paper lanterns on the side of the pines. Size and light shrink with the bridge: a lamp of a quarter of the strength at half the
 * distance is, to the eye, the same lamp twice as far away. */
function lanterns(b:Bench,skin:Skin){
  const color=areaLamp(skin.stage,'shrine'),n=skin.fine?4:3;
  for(let k=0;k<n;k++){const z=k?seen(D0+(FAR-D0)*(k+.12)/n):START-1.1,s=scale(z),x=half(z)+.42*s,y=1.95*scale(z)+.1,r=.17*s,h=.52*s,sides=skin.fine?8:5;
    b.beam([half(z)+.02,y+h*.58,z],[x+.05*s,y+h*.58,z],.04*s,.04*s,'black',false);
    b.lathe([[r*.62,-h/2],[r,-h*.22],[r,h*.22],[r*.62,h/2]],y,'washiLit',sides,x,z);
    for(const e of [-1,1])b.box(x,y+e*h*.52,z,r*1.35,h*.07,r*1.35,'black',ALL&~(e>0?NY:PY));
    b.fixture(x,y,z,color,6.5*s*s,'far-'+k);}
}
function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z+off(p),p.turn);
  ground(b,p,skin);if(p.plan.rows.length>4)landing(b,skin);shut(b,p);boards(b,skin);b.done();yield;yield* bays(b,skin);
  rod(b);PINES.slice(0,3).forEach(([h,z,off],k)=>pine(b,h,pineAt(z,off),z,skin,0x9143+k*77));lanterns(b,skin);b.done();
}

// ---- The curtain and the bells -----------------------------------------------------------------------------------------
/** The fourth, fifth and sixth pine are planted one by one: so small that boards will do for their clouds. */
const planted=():MoverPart[]=>PINES.slice(3).flatMap(([h,z,off],k)=>{
  const group='pine'+(k+4),x=pineAt(z,off),parts:MoverPart[]=[{part:'beam',key:'wood',tint:'#5b4a38',size:[.07*h,.95*h,.07*h],at:[x,GRAVEL+.46*h,z],turn:[0,.4,.10],group}];
  for(const [u,v,r] of CLOUDS)for(const turn of k?[.5]:[.2,.98])parts.push({part:'beam',key:'wood',tint:'#253a2a',gloss:1,size:[r*1.85*h,r*.42*h,r*1.6*h],at:[x+u*h,GRAVEL+v*h,z],turn:[0,turn,0],group});
  return parts;
});
/** The five colours of every such curtain, weighted at the foot; each hangs a little askew, so that the seams throw a shadow. */
const COLOURS=['#a8822f','#24473a','#8a2a27','#a39c8a','#3d2a4a'],DROP=TOP-.17;
const cloths=():MoverPart[]=>COLOURS.map((tint,k)=>{const w=half(CURTAIN)*2/5;return {part:'beam',key:'wood',tint,gloss:1,size:[w-.012,DROP,.012],at:[(k-2)*w,-DROP/2,(k%2-.5)*.02],turn:[0,(k%2-.5)*.16,0],group:'curtain'};});
const movers=():MoverPart[]=>[...planted(),...cloths()];
/** Nobody stands at its poles, and yet it is raised as for an actor: away from the visitor, in time for one who runs, and before a
 * mask only when that one walks into it. The eyes are let through by the plan a little earlier, so nothing is missing behind it. */
const RAISED=1.66,CALL=2.2,TOUCH=1.1,UP=.3,DOWN=.25;
function rule(p:Placed,ctx:RuleContext):Rule{
  let tolls=0,lift=0,way=1;
  const hem=p.point(0,CURTAIN+off(p));
  return {state:()=>0,toll(count){tolls=Math.max(tolls,count);},
    step(dt,at,floor){
      const near=floor<.5&&Math.hypot(at.x-hem.x,at.z-hem.z)<CALL;if(!lift)way=near&&p.local(at.x,at.z).z<CURTAIN+off(p)?-1:1;
      lift=Math.min(1,Math.max(0,lift+(near||ctx.masksNear(hem,TOUCH)>0?dt/UP:-dt/DOWN)));return null;
    },
    pose(group,out){
      out[14]=off(p);
      if(group==='curtain'){const a=way*RAISED*lift*lift*(3-2*lift);out[5]=out[10]=Math.cos(a);out[6]=Math.sin(a);out[9]=-out[6];out[13]=TOP;out[14]+=CURTAIN;}
      else if(+group.slice(4)-3>tolls)gone(out);
    },
    reset(){tolls=lift=0;}};
}
/** A bridge that grows narrow. */
const MARK=['.....##.....','.....##.....','....#..#....','....#..#....','....####....','...#....#...','...#....#...','...######...','..#......#..','..#......#..','..########..','.#........#.'];
const stage=(rows:4|5):Plan=>{const at=Array.from({length:rows},()=>'##o##');return plan({rows:at,mouths:[[2,0,3],[2,rows-1,1]],need:2,stub:0,turns:[0],outer:()=>'rail',cloth:[{mouth:0,near:NEAR}],boxes:rails(off({plan:{rows:at}}))});};
const court:Court={name:'遠見の橋',plan:stage(4),plans:[stage(5),stage(4)],top:4.6,tris:{high:3300,phone:1600,crown:0},mark:MARK,build,movers,rule};
export default court;
