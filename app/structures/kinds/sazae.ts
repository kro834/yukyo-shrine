import {ALL,NX,NY,PX,PY} from '../../static-batch.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {sounding} from '../lift.ts';
import {box,flat,plan,winder} from '../plan.ts';
import type {Kind} from '../types.ts';
import {raiseShell,SHAFT,styleOf,type Dress} from './sazae-crowns.ts';
import {around,face,plinth,quarter,type Line} from './sazae-wall.ts';

/** 栄螺堂. Two stairs wind up to one chamber and never meet. The house is its own image turned by half a circle, so one
 * half is built and laid down twice. STEP: what one cell climbs; the one number to turn if the climb makes people dizzy. */
const STEP=1.2,TOP=3*STEP,PLATE=5.9,TRUNK=1.2;
const sazae=plan({
  rows:['oo#','ooo','#oo'],mouths:[[0,1,2],[2,1,0]],need:2,stub:2,gain:6,shut:[[[0,1],[1,1],'lattice'],[[1,1],[2,1],'lattice']],
  lifts:{'0,1':winder(2,3,0,STEP),'0,0':winder(1,0,STEP,2*STEP),'1,0':winder(2,1,2*STEP,TOP),'1,1':flat(TOP),
    '1,2':winder(3,0,TOP,2*STEP),'2,2':winder(2,3,2*STEP,STEP),'2,1':winder(1,0,STEP,0)},
  zones:[{kind:'lookout',value:1.2,rects:[[-2,-2,2,2]]}],
  boxes:[[-2,-2],[2,2],[-6,-2],[6,2]].map(([x,z])=>box(x,z,TRUNK,TRUNK)),
});

/** Paper from hip to brow above the stair behind it: the band everyone sees climbing round the tower. */
const SILL=.97,HEAD=1.83,RISE=STEP/8;
const add=(l:Line,h:number):Line=>typeof l==='number'?l+h:[l[0]+h,l[1]+h];
/** Height of the stair behind the wall `u` metres along a face that it reaches at height `h`. */
const climb=(h:number,u0:number,u1:number):readonly [number,number]=>[h+RISE*u0,h+RISE*u1];

/** A quarter turn of the stair about the corner (x,z): from the open side along a to the one along b, h higher. */
function stair(b:Bench,s:Dress,fine:boolean,x:number,z:number,a:readonly [number,number],c:readonly [number,number],h:number){
  const at=(t:number,r:number,over=0,y=h+STEP*t):P3=>{const k=t*Math.PI/2,C=Math.cos(k),S=Math.sin(k),l=r<1?r:r-4+4/Math.max(C,S);return [x+l*(C*a[0]+S*c[0]),y+over,z+l*(C*a[1]+S*c[1])];};
  const n=fine?8:4,left=a[1]*c[0]-a[0]*c[1]>0;
  for(let i=0;i<n;i++){const p=at(i/n,.5),q=at(i/n,4),d=at((i+1)/n,4),e=at((i+1)/n,.5);if(left)b.quad(s.floor,p,q,d,e,[p,q]);else b.quad(s.floor,q,p,e,d,[p,q]);}
  // Cleats, level from trunk to wall, each on a joint of the boards. In the dark they are what tells the eye how steep it is.
  for(let i=0;i<n;i++){const t=i/n;b.beam(at(t,.55,.02),at(t,3.86,.02),.07,.05,s.cleat,false);}
}
/** One wall as seen from the stair: boards up to the hip, the climbing band, plaster to the ceiling. */
function inside(s:Dress,fine:boolean,f:ReturnType<typeof face>,long:number,h:number,lit:boolean,hole?:readonly [number,number]){
  const floor=climb(h,0,long),run:Line=s.wrong?[floor[1],floor[0]]:floor,low=add(run,SILL),high=add(run,HEAD),on=(l:Line,u:number)=>typeof l==='number'?l:l[0]+(l[1]-l[0])*u/long;
  f.fill(s.wall,0,long,add(floor,-.25),low);f.fill(lit?s.paper:s.panel,0,long,low,high);if(lit)f.bars(s.line,0,long,low,high,fine?.42:1);
  if(hole){const [u0,u1]=hole,sill=(u:number)=>on(high,u)+.2;f.fill(s.panel,0,u0,[on(high,0),on(high,u0)],PLATE);f.fill(s.panel,u1,long,[on(high,u1),on(high,long)],PLATE);f.fill(s.panel,u0,u1,[on(high,u0),on(high,u1)],[sill(u0),sill(u1)]);f.fill(s.panel,u0,u1,5.75,PLATE);}
  else f.fill(s.panel,0,long,high,PLATE);
  f.line(s.line,0,long,add(low,-.05),.13,.07);f.line(s.line,0,long,add(high,.05),.13,.07);
}
/** The boarded wall outside, the trunk by the door, the canopy, the half of the stair behind it. */
function* half(b:Bench,s:Dress,fine:boolean):Generator<void>{
  const west=face(b,-6,6,0,-1,-1,0),north=face(b,-6,-6,1,0,0,-1),strips=(f:typeof west,u0:number,u1:number,lo:Line,hi:Line)=>{if(fine&&s.strips)f.bars(s.wall,u0,u1,lo,hi,.67,.09);};
  // Outside, west: the end of the other stair's band, the door, the beginning of ours.
  const tail=climb(TOP,0,4),end=climb(TOP,0,3.13),a2=climb(STEP,0,4),n1=climb(1.5*STEP,0,12);
  west.fill(s.wall,0,4,0,add(tail,SILL));strips(west,0,4,0,add(tail,SILL));west.fill(s.painted,0,3.13,add(end,SILL),add(end,HEAD));west.fill(s.painted,3.13,4,[end[1]+SILL,tail[1]+SILL],PLATE);west.fill(s.wall,0,3.13,add(end,HEAD),PLATE);
  west.line(s.line,0,4,add(tail,SILL-.06),.16,.09);
  west.fill(s.wall,4,8,2.55,4.5);west.fill(s.wall,4,4.4,4.5,5.75);west.fill(s.wall,7.6,8,4.5,5.75);west.fill(s.wall,4,8,5.75,PLATE);
  west.fill(s.wall,8,12,0,add(a2,SILL));strips(west,8,12,0,add(a2,SILL));west.fill(s.lit,8,12,add(a2,SILL),add(a2,HEAD));west.bars(s.bar,8,12,add(a2,SILL),add(a2,HEAD),fine?.34:.8);west.fill(s.wall,8,12,add(a2,HEAD),PLATE);strips(west,8,12,add(a2,HEAD),PLATE);
  west.line(s.line,8,12,add(a2,SILL-.06),.16,.09);west.line(s.line,8,12,add(a2,HEAD+.06),.16,.09);
  // Outside, north: one band from corner to corner, and above it the opening of the lookout with its sill at a slant.
  const n=(u:number)=>1.5*STEP+RISE*u,sill=(u:number)=>n(u)+HEAD+.2;
  north.fill(s.wall,0,12,0,add(n1,SILL));strips(north,0,12,0,add(n1,SILL));north.fill(s.lit,0,12,add(n1,SILL),add(n1,HEAD));north.bars(s.bar,0,12,add(n1,SILL),add(n1,HEAD),fine?.34:.8);
  north.fill(s.wall,0,4.3,[n(0)+HEAD,n(4.3)+HEAD],PLATE);strips(north,0,4.3,[n(0)+HEAD,n(4.3)+HEAD],PLATE);north.fill(s.wall,7.7,12,[n(7.7)+HEAD,n(12)+HEAD],PLATE);north.fill(s.wall,4.3,7.7,[n(4.3)+HEAD,n(7.7)+HEAD],[sill(4.3),sill(7.7)]);north.fill(s.wall,4.3,7.7,5.75,PLATE);
  north.line(s.line,0,12,add(n1,SILL-.06),.16,.09);north.line(s.line,0,12,add(n1,HEAD+.06),.16,.09);
  b.done();yield;
  // Posts, plinth, wall plate.
  for(const [x,z] of [[-6,-6],[-6,6],[-6,2],[-2,-6],[2,-6]])b.box(x,PLATE/2,z,.3,PLATE,.3,s.post,ALL&~PY&~NY);
  for(const [p,q] of [[[-6,6],[-6,2]],[[-6,-2],[-6,-6]],[[-6,-6],[6,-6]]])b.beam([p[0],.11,p[1]],[q[0],.11,q[1]],.42,.22,'stone',false,true,false);
  // Trunks: the hinge of every quarter turn. One leans on them in the dark and feels the way round.
  b.post(-6,-2,0,PLATE,TRUNK/2,s.trunk,true,fine?14:9);b.post(-2,-2,0,PLATE+.05,TRUNK/2,s.trunk,false,fine?14:9);
  // The door: folded leaves on the wall beside it, a canopy over the lane, its lamp.
  b.beam([-6.02,2.63,2.1],[-6.02,2.63,-1.5],.34,.2,s.post);for(const [z,o] of [[2.98,0],[3.02,.07]] as const)b.box(-6.1-o,1.32,z,.06,2.3,1.5,s.wall,ALL&~PX&~NY);
  if(fine)for(const y of [.5,1.3,2.1])b.box(-6.215,y,3.02,.02,.09,1.42,s.metal,NX|PY);
  const eave=(x:number,y:number,z:number):P3=>[x,y,z];
  b.quad(s.roof,eave(-7.15,2.92,-2.2),eave(-7.15,2.92,2.2),eave(-6,3.5,2.2),eave(-6,3.5,-2.2));b.quad(s.dark,eave(-7.15,2.86,2.2),eave(-7.15,2.86,-2.2),eave(-6,3.3,-2.2),eave(-6,3.3,2.2));
  b.beam([-7.12,2.88,-2.25],[-7.12,2.88,2.25],.08,.17,s.dark);for(const z of [-2.18,0,2.18])b.beam([-6,z?3.36:3.24,z],[-7.1,z?2.93:2.82,z],.1,.18,s.dark,true,z!==0);
  b.box(-6.62,2.52,0,.28,.38,.28,s.shade,ALL&~PY&~NY);for(const y of [2.31,2.73])b.box(-6.62,y,0,.36,.04,.36,s.dark);// The light is entered a step before its shade: from there it reaches the front of the house, not only its own doorstep.
  b.fixture(-7.5,2.5,0,s.glow,6);
  b.done();yield;
  // The stair and its walls.
  stair(b,s,fine,-6,-2,[0,1],[1,0],0);stair(b,s,fine,-2,-2,[-1,0],[0,-1],STEP);stair(b,s,fine,-2,-2,[0,-1],[1,0],2*STEP);
  inside(s,fine,face(b,-6,1.86,1,0,0,-1),4,0,false);inside(s,fine,face(b,-5.86,-2,0,-1,1,0),4,STEP,true);
  inside(s,fine,face(b,-6,-5.86,1,0,0,1),8,1.5*STEP,true,[4.3,7.7]);inside(s,fine,face(b,1.86,-6,0,1,-1,0),4,2.5*STEP,false);
  const over=face(b,-5.86,2,0,-1,1,0);over.fill(s.panel,0,4,2.55,4.5);over.fill(s.panel,0,.4,4.5,5.75);over.fill(s.panel,3.6,4,4.5,5.75);over.fill(s.panel,0,4,5.75,PLATE);over.line(s.line,0,4,4.46,.12,.1);
  // Sills and heads of the two openings: a wall has a thickness, seen from within more than from anywhere.
  b.quad(s.line,[-6.05,4.5,2-.4],[-5.8,4.5,2-.4],[-5.8,4.5,-1.6],[-6.05,4.5,-1.6]);b.quad(s.line,[-1.7,sill(4.3),-5.8],[1.7,sill(7.7),-5.8],[1.7,sill(7.7),-6.05],[-1.7,sill(4.3),-6.05]);
  for(const [x0,z0,x1,z1] of [[-6,-6,-2,-2],[-6,-2,-2,2],[-2,-6,2,-2]])b.quad(s.dark,[x0,PLATE,z0],[x1,PLATE,z0],[x1,PLATE,z1],[x0,PLATE,z1]);
  b.done();yield;
  // Between stair and chamber only bars: whoever climbs the other side crosses the lamp in the middle.
  b.lattice([-2,0,1.98],[-2,0,-1.4],TOP+1,fine?.27:.55,.065,s.bar);b.beam([-2,TOP+1.04,2],[-2,TOP+1.04,-1.42],.14,.12,s.line,false);
  b.beam([-2,TOP-.13,2],[-2,TOP-.13,-1.42],.2,.25,s.line,false);if(fine)for(const y of [1.75,2.6])b.beam([-2,y,2],[-2,y,-1.42],.06,.08,s.bar,false);
  const chamber=face(b,-2,-1.9,1,0,0,1);chamber.fill(s.wall,0,4,0,TOP);
  // Below the boards of the first flight, or one would see through the bars and out under the house.
  b.quad(s.wall,[-2.02,-.02,2],[-2.02,-.02,-2],[-2.02,STEP,-2],[-2.02,STEP/2-.02,2]);
  b.done();yield;
}

function* build(...[kit,p,skin]:Parameters<Kind['build']>):Generator<void>{
  const fine=skin.fine&&!kit.mobile,s=styleOf(skin.stage),b=bench(kit,p.centre.x,p.centre.z,p.turn);
  for(const q of [0,2])yield* half(bench(kit,p.centre.x,p.centre.z,quarter(p.turn,q)),s,fine);
  plinth(kit,b,p,around(kit,p),fine);
  // The chamber on top, and under it the room with the lamp that nobody can enter.
  b.box(0,TOP-.06,0,4,.12,4,s.floor,PY);b.quad(s.dark,[-2,TOP-.12,-2],[2,TOP-.12,-2],[2,TOP-.12,2],[-2,TOP-.12,2]);b.box(0,-.06,0,4,.12,4,s.dark,PY);
  b.box(0,.2,0,1.1,.4,1.1,s.dark,ALL&~NY);b.box(0,1.45,0,.84,2.1,.84,s.shade,ALL&~PY&~NY);b.box(0,2.56,0,1.06,.12,1.06,s.dark);for(const [x,z] of [[1,1],[1,-1],[-1,1],[-1,-1]])b.box(x*.43,1.45,z*.43,.07,2.1,.07,s.line,ALL&~PY&~NY);
  if(fine)for(const y of [.95,1.5,2.05])for(const o of [-.43,.43]){b.box(0,y,o,.8,.04,.04,s.line,ALL&~PX&~NX);b.box(o,y,0,.04,.04,.8,s.line);}
  b.fixture(0,1.9,0,s.glow,3);
  // Ceiling round the shaft; through it the light of the crown falls on whoever stands still here.
  const k=SHAFT;for(const q of [0,1,2,3]){const r=bench(kit,p.centre.x,p.centre.z,quarter(p.turn,q));r.quad(s.dark,[-2,PLATE,-2],[2,PLATE,-2],[k,PLATE,-k],[-k,PLATE,-k]);r.box(0,PLATE-.09,-k,2*k+.2,.2,.16,s.line,ALL&~PY);r.done();}
  b.fixture(0,5.7,0,s.glow,5);b.done();yield;
  yield* raiseShell(kit,p,skin.stage,fine,s,skin.random);
}

const MARK=['....####....','..########..','.###....###.','.##..##..##.','##..####..##','##.##..##.##','##.##.###.##','##..##....##','.##..######.','.###...###..','..####......','....#####...'];
const kind:Kind={id:'sazae',name:()=>'栄螺堂',plans:[sazae],max:1,top:16.8,underDeck:false,tris:{high:8000,phone:3400,crown:3500},mark:()=>MARK,build,
  // No machine: only the boards, once a stride. How high they creak follows from the place of the cue.
  rule:(p,ctx)=>sounding(p,ctx,'creak',1.2)};
export default kind;
