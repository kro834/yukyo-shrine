import {ALL,NX,NY,PX,PY} from '../../static-batch.ts';
import type {Position} from '../../movement.ts';
import {stageLook} from '../../stage-look.ts';
import type {StageId} from '../../stage-profile.ts';
import type {MaterialKey} from '../../world-materials.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {flat,openMouths,plan,ramp} from '../plan.ts';
import type {Dir,Kind,Mouth,Placed,Rule,RuleContext} from '../types.ts';
import {around,plinth} from './sazae-wall.ts';
import {CROWN_LAMP,CROWN_POWER,DECK,GAP,HANGING,LOG_Y,PIVOT,raiseCrown,strikerParts} from './shoro-crowns.ts';

/** 鐘楼. A ramp winds round a boarded skirt up to an open loft at DECK. */
const LANDING=2.1,RAIL=1.05,/** Over the deck: where the map of the light changes storeys. The middle rail lies before that line. */SEAM=4.62-DECK;
const CAP=ALL&~NY;
/** Where one stands to swing the log, and how near is near enough. */
export const STRIKER:Position={x:2.9,z:0},REACH=1.8;
/** On this side of the line the hand goes to the rope over the edge, not to the log. */
const ROPE_SIDE=.9;
/** On the edge of two cells, one raised and one not. */
const LOFT_LAMP=[2,1.84] as const,/** Just under the line between the storeys. */LOFT_LOW=4.6;

const shoro=plan({
  rows:['ooo','o#o','ooo'],mouths:[[0,2,2],[2,2,0],[1,2,1]],need:2,stub:2,shut:[[[2,1],[2,2],'rail']],
  // The foot row is a walled forecourt; above, everything is open to the sky and to whoever looks up.
  outer:(i,j,to)=>j===2||i===0&&j===1&&to===0?'wall':'rail',
  lifts:{'0,1':ramp(3,0,LANDING),'0,0':flat(LANDING),'1,0':ramp(0,LANDING,DECK),'2,0':flat(DECK),'2,1':flat(DECK)},
  zones:[{kind:'lookout',value:1.2,rects:[[2,-6,6,2]]}],
  drop:{edge:[4,2,1,1.2],to:[4,3.2],hold:.25,fall:.6,stagger:.45,noise:0,prompt:'縄をつたう',carries:false},
});

// ---- The night --------------------------------------------------------------------------------------------------------
/** Seconds the log is on its way: drawn back, let go, and still swinging long after the note. */
const SWING=1.9,FADE=2.4,OUT=.8,REST=9;
/** Metres the log hangs from its rest; negative towards the bell, never through it. */
export function logSway(t:number){
  if(!(t>=0&&t<REST))return 0;return Math.max(-GAP,OUT*Math.sin(t*2*Math.PI/SWING)*Math.exp(-t/FADE)*(1-t/REST));
}
/** The moment wood meets bronze. */
export const HIT=SWING*.64;
/** Seconds after a blow in which the next bell asks for no second one. */
export const SETTLED=.5;
function rule(p:Placed,ctx:RuleContext):Rule{
  const foot=p.point(0,4),loft=p.point(0,0);
  let struck=false,tied=false,tolls=0,phase:number|null=null,since=Infinity,shut=-1,left=0;
  /** `left`: where a log still swinging was when the next bell called it back; let go of within a quarter of a second. */
  const sway=()=>left?Math.max(-GAP,logSway(since)+left*Math.max(0,1-(since-SWING/2)/.25)):logSway(since);
  // Asked in every picture while he is about the tower, so in numbers: metres of the structure along its own two axes.
  const e=p.point(1,0),s=p.point(0,1),ex=e.x-loft.x,ez=e.z-loft.z,sx=s.x-loft.x,sz=s.z-loft.z;
  const near=(at:Position,floor:number)=>{if(floor>.5)return false;const dx=at.x-loft.x,dz=at.z-loft.z,u=dx*ex+dz*ez,v=dx*sx+dz*sz;return v<ROPE_SIDE&&u>2&&Math.hypot(u-STRIKER.x,v-STRIKER.z)<REACH;};
  const poses:Record<string,(out:Float32Array,pivot:number)=>void>={
    // Bronze hardly moves: a hand's breadth at the rim, a moment after the blow.
    bell:(out,pivot)=>{if(tolls>=2){hide(out);return;}const t=since-HIT;if(t>0&&t<REST)tip(out,.035*Math.sin(t*3.1)*Math.exp(-t/2.2),pivot);},
    log:out=>{out[12]=sway();},
    // Two ropes that lean but never turn: sheared about the beam they are tied to, so that the log stays level.
    sling:out=>{const lean=-sway()/(PIVOT-LOG_Y);out[4]=lean;out[12]=-lean*PIVOT;},
    pull:out=>{if(struck)hide(out);else out[12]=sway();},
    coil:out=>{if(!struck)hide(out);},
    cord:out=>{if(!tied)hide(out);else out[12]=sway();},
    // The weight on the scale of the fair: up with the blow, down by itself.
    puck:out=>{const t=since-HIT;if(t>0&&t<1.6)out[13]=5*Math.sin(Math.min(1,t/.8)*Math.PI/2)*(t<.8?1:1-((t-.8)/.8)**2);},
    dust:out=>{if(tolls>=1)hide(out);},
    hook:(out,pivot)=>{if(tolls>=3)tip(out,.5,pivot);},
  };
  // Four boards over four windows, one after the other: from afar the tower closes its eyes.
  for(let n=0;n<4;n++)poses['shutter'+n]=out=>{const t=(shut-.35*n)/.28;if(t<=0)hide(out);else if(t<1)out[13]=(1-t*t)*.85;};
  const named=new Map<string,readonly [string,number]>();
  return {
    state:()=>0,
    prompt:(at,floor)=>!struck&&near(at,floor)?'鐘を撞く':'',
    use(at,floor){
      if(struck||!near(at,floor))return false;
      // Refused or not, the hand was on the log: nobody slides down a rope because the bell kept silent.
      if(!ctx.strike(foot)){ctx.say('鐘は、まだ鳴り終わらない',true);ctx.cue('creak',loft);return true;}
      struck=true;since=shut=left=0;ctx.cue('rope',loft);ctx.power(CROWN_LAMP,0,1.5);return true;
    },
    step(dt){
      if(!(dt>0))dt=0;
      const before=since;since+=dt;if(struck)shut+=dt;if(before<HIT&&since>=HIT)ctx.cue('log',loft);
      // The first two bells of the night are this one; the phase is what the night shows of them. After the second it is
      // gone from its beam, and whatever tolls then, no log has struck it. The note is already in the
      // air, so the log comes in on its way to the bronze, through the place where it was at rest. One that a hand has
      // let go is on that way already, or has only just met it: that blow is the one.
      const now=ctx.phase();if(phase!==null&&now>phase&&!(since<HIT+SETTLED)){left=logSway(since);since=SWING/2;}phase=now;return null;
    },
    toll(count){tolls=Math.max(tolls,count);},
    pose(group,out){let n=named.get(group);if(!n){const [name,pivot]=group.split(':');named.set(group,n=[name,+pivot]);}poses[n[0]]?.(out,n[1]);},
    finale(){tied=true;},
    reset(){if(struck)ctx.power(CROWN_LAMP,CROWN_POWER,0);struck=tied=false;tolls=0;phase=null;since=Infinity;shut=-1;left=0;},
  };
}
/** No size at all is the one way for a mover not to be there. */
const hide=(out:Float32Array)=>{out.fill(0);out[15]=1;};
/** Leans a hanging thing about the beam it hangs from. */
function tip(out:Float32Array,angle:number,y:number){const c=Math.cos(angle),s=Math.sin(angle);out[0]=out[5]=c;out[1]=s;out[4]=-s;out[12]=s*y;out[13]=y-c*y;}

// ---- The carpentry -----------------------------------------------------------------------------------------------------
type Style={skirt:MaterialKey;post:MaterialKey;rail:MaterialKey;wall:MaterialKey;cap:MaterialKey;ground:MaterialKey;boards:boolean};
const WOOD:Style={skirt:'dark',post:'red',rail:'red',wall:'plaster',cap:'tile',ground:'stone',boards:true};
const STYLES:Partial<Record<StageId,Style>>={
  outer:{...WOOD,skirt:'wood',post:'wood',rail:'wood',cap:'roofMetal',ground:'earth'},
  abyss:{...WOOD,skirt:'rock',wall:'rock',post:'dark',rail:'dark',cap:'rock',boards:false},
  circus:{...WOOD,skirt:'circusRed',post:'circusIvoryPaint',rail:'circusBrass',wall:'circusRed',cap:'circusIvoryPaint'},
  orchestra:{...WOOD,skirt:'dark',post:'gold',rail:'gold',wall:'dark',cap:'dark'},
  mountain:{...WOOD,skirt:'concrete',post:'steel',rail:'steel',wall:'concrete',cap:'concrete',ground:'concrete',boards:false},
  parallel:{...WOOD,skirt:'plaster',post:'steel',rail:'parallelGreen',wall:'plaster',cap:'steel',ground:'concrete',boards:false},
  ultrareal:{...WOOD,skirt:'wood',post:'gold',rail:'gold',wall:'plaster',cap:'gold'},
};

/** Boards that lean out towards the ground (袴腰), from p to q as read from outside, left to right. `reach`: how far the
 * foot stands out; `turnsP`, `turnsQ`: the skirt goes on round that corner, so the boards there fan out with it. */
function skirt(b:Bench,s:Style,fine:boolean,p:readonly [x:number,z:number],q:readonly [x:number,z:number],n:readonly [x:number,z:number],reach:number,foot:readonly [number,number],top:readonly [number,number],turnsP=false,turnsQ=false){
  const long=Math.hypot(q[0]-p[0],q[1]-p[1]),dx=(q[0]-p[0])/long,dz=(q[1]-p[1])/long,count=s.boards?Math.max(2,Math.round(long/(fine?.5:1.34))):Math.max(1,Math.ceil(long/4)),rows=fine?3:2;
  const out=(y:number)=>reach*Math.pow(Math.max(0,1-y/DECK),1.9);
  const at=(t:number,f:number,over=0):P3=>{
    const y=foot[0]+(foot[1]-foot[0])*t,h=top[0]+(top[1]-top[0])*t,yy=y+(h-y)*f,o=out(yy),along=long*t+(turnsQ?t*o:0)-(turnsP?(1-t)*o:0);
    return [p[0]+dx*along+n[0]*(o+over),yy,p[1]+dz*along+n[1]*(o+over)];
  };
  for(let i=0;i<count;i++){const t0=i/count,t1=(i+1)/count;
    for(let r=0;r<rows;r++)b.quad(s.skirt,at(t0,r/rows),at(t1,r/rows),at(t1,(r+1)/rows),at(t0,(r+1)/rows),[at(t0,0),at(t0,1)]);
    // 目板: a strip over every joint, which is what makes a black wall read as boards by the light of one lamp.
    if(fine&&s.boards&&i){const w=.035/long;for(let r=0;r<rows;r++)b.quad(s.skirt,at(t0-w,r/rows,.022),at(t0+w,r/rows,.022),at(t0+w,(r+1)/rows,.022),at(t0-w,(r+1)/rows,.022),[at(t1,0),at(t1,1)]);}}
}
/** 高欄 along one edge, from p to q at the height of the floor there. */
function railing(b:Bench,s:Style,fine:boolean,p:P3,q:P3,high=RAIL,posts=3){
  const up=(e:P3,h:number):P3=>[e[0],e[1]+h,e[2]],mix=(t:number):P3=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t,p[2]+(q[2]-p[2])*t];
  for(let i=0;i<posts;i++){const m=mix((i+.5)/posts);b.box(m[0],m[1]+high/2-.04,m[2],.09,high-.08,.09,s.rail,ALL&~PY&~NY);}
  b.beam(up(p,high-.04),up(q,high-.04),.13,.09,s.rail,false);if(fine)b.beam(up(p,SEAM-.02),up(q,SEAM-.02),.11,.07,s.rail,false);b.beam(up(p,.10),up(q,.10),.09,.10,s.rail,false,fine);
}
/** A little saddle roof over a wall or a gate; the ridge runs along the edge. */
function saddle(b:Bench,key:MaterialKey,p:readonly [number,number],q:readonly [number,number],y:number,half:number,rise:number){
  const l=Math.hypot(q[0]-p[0],q[1]-p[1]),nx=-(q[1]-p[1])/l*half,nz=(q[0]-p[0])/l*half,e=(c:readonly [number,number],o:number,h:number):P3=>[c[0]+nx*o,h,c[1]+nz*o];
  for(const o of [1,-1] as const){const [a,c]=o>0?[p,q]:[q,p];b.quad(key,e(a,o,y),e(c,o,y),e(c,0,y+rise),e(a,0,y+rise));b.quad('dark',e(c,o,y),e(a,o,y),e(a,0,y+.04),e(c,0,y+.04));}
  for(const [c,o] of [[p,1],[q,-1]] as const)b.quad('dark',e(c,-o,y),e(c,o,y),e(c,.04*o,y+rise),e(c,-.04*o,y+rise));
}
/** One edge of the forecourt: a wall with a little roof, or the gate where a lane comes in. */
function enclosure(b:Bench,s:Style,fine:boolean,[i,j,to]:Mouth,open:boolean){
  const cx=(i-1)*4+(to===0?1.94:to===2?-1.94:0),cz=(j-1)*4+(to===1?1.94:0),alongX=to===1,on=(t:number):readonly [number,number]=>alongX?[cx+t,cz]:[cx,cz+t];
  if(open){
    for(const t of [-1.82,1.82]){const [x,z]=on(t);b.box(x,1.5,z,.26,3,.26,s.post,ALL&~NY);b.box(x,.12,z,.42,.24,.42,'stone',ALL&~NY);}
    const lo=on(-2.05),hi=on(2.05);b.beam([lo[0],2.62,lo[1]],[hi[0],2.62,hi[1]],.13,.2,s.post);b.beam([lo[0],3.02,lo[1]],[hi[0],3.02,hi[1]],.3,.2,s.post);saddle(b,s.cap,lo,hi,3.14,.62,.42);return;
  }
  const lo=on(-2),hi=on(2);b.beam([lo[0],.2,lo[1]],[hi[0],.2,hi[1]],.34,.4,'stone',false);
  b.panel([lo[0],.4,lo[1]],[hi[0],.4,hi[1]],1.95,1.95,.16,s.wall,false);
  for(const t of fine?[-1.9,-.63,.63,1.9]:[-1.9,1.9]){const [x,z]=on(t);b.box(x,1.37,z,alongX?.16:.24,1.94,alongX?.24:.16,s.boards?'dark':s.wall,ALL&~PY&~NY);}
  b.beam([lo[0],2.38,lo[1]],[hi[0],2.38,hi[1]],.3,.14,s.boards?'dark':s.wall,false);saddle(b,s.cap,lo,hi,2.44,.46,.3);
}
/** Boards of a ramp: one worn surface exactly as high as one walks, and the cleats that keep wet soles on it. */
function climb(b:Bench,s:Style,fine:boolean,p:P3,q:P3){
  const dx=q[0]-p[0],dz=q[2]-p[2],l=Math.hypot(dx,dz),nx=-dz/l*2,nz=dx/l*2,edge=(e:P3,o:number):P3=>[e[0]+nx*o,e[1],e[2]+nz*o],floor:MaterialKey=s.boards?'planks':s.ground;
  b.quad(floor,edge(p,1),edge(q,1),edge(q,-1),edge(p,-1));
  const n=fine?9:4;for(let i=0;i<n;i++){const t=(i+.5)/n,m:P3=[p[0]+dx*t,p[1]+(q[1]-p[1])*t+.018,p[2]+dz*t];b.beam(edge(m,.86),edge(m,-.86),.06,.04,'dark',false);}
}

function* build(...[kit,p,skin]:Parameters<Kind['build']>):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),fine=skin.fine&&!kit.mobile,s=STYLES[skin.stage]??WOOD,mouths=openMouths(p),isOpen=(i:number,j:number,to:Dir)=>mouths.some(m=>m[0]===i&&m[1]===j&&m[2]===to);
  // Forecourt, and what stands round it.
  for(const x of [-4,0,4])b.box(x,-.06,4,4,.12,4,s.ground,PY);
  for(const edge of [[0,2,2],[0,2,1],[1,2,1],[2,2,1],[2,2,0]] as Mouth[])enclosure(b,s,fine,edge,isOpen(...edge));
  plinth(kit,b,p,around(kit,p),fine);
  // The skirt: south front, east and north under the decks, west under the ramp, and the core the ramps lean against.
  skirt(b,s,fine,[-2,1.98],[6,1.98],[0,1],.46,[0,0],[DECK,DECK],true);
  skirt(b,s,fine,[5.86,2],[5.86,-6],[1,0],.26,[0,0],[DECK,DECK],false,true);
  skirt(b,s,fine,[6,-5.86],[2,-5.86],[0,-1],.26,[0,0],[DECK,DECK],true);
  skirt(b,s,fine,[2,-5.86],[-2,-5.86],[0,-1],.26,[0,0],[DECK,LANDING]);
  skirt(b,s,fine,[-2,-5.86],[-6,-5.86],[0,-1],.26,[0,0],[LANDING,LANDING],false,true);
  skirt(b,s,fine,[-5.86,-6],[-5.86,-2],[-1,0],.26,[0,0],[LANDING,LANDING],true);
  skirt(b,s,fine,[-5.86,-2],[-5.86,2],[-1,0],.26,[0,0],[LANDING,0]);
  b.done();yield;
  skirt(b,s,fine,[-1.98,-2],[-1.98,2],[-1,0],.46,[LANDING,0],[DECK,DECK],true,true);
  skirt(b,s,fine,[2,-1.98],[-2,-1.98],[0,-1],.46,[DECK,LANDING],[DECK,DECK],false,true);
  b.beam([-2.46,.08,2.44],[6,.08,2.44],.36,.18,'stone');
  // Floors. The loft lies level with the deck, so that from below one bell hangs in one black gap.
  climb(b,s,fine,[-4,0,2],[-4,LANDING,-2]);climb(b,s,fine,[-2,LANDING,-4],[2,DECK,-4]);
  const boards:MaterialKey=s.boards?'planks':s.ground;
  b.box(-4,LANDING-.06,-4,4,.12,4,boards,PY);for(const z of [-4,0])b.box(4,DECK-.06,z,4,.12,4,boards,PY);b.box(0,DECK-.06,0,4,.12,4,boards,PY);
  // Edge boards of the decks: the line that parts black skirt and red rail.
  const lip:[P3,P3][]=[[[2,DECK-.12,-5.92],[6,DECK-.12,-5.92]],[[5.92,DECK-.12,-6],[5.92,DECK-.12,2]],[[-2.1,DECK-.12,2.02],[6,DECK-.12,2.02]],[[-2.02,DECK-.12,2.1],[-2.02,DECK-.12,-2]],[[-6,LANDING-.12,-5.92],[-2,LANDING-.12,-5.92]],[[-5.92,LANDING-.12,-6],[-5.92,LANDING-.12,-2]],[[-5.92,-.12,2],[-5.92,LANDING-.12,-2]],[[-2,LANDING-.12,-5.92],[2,DECK-.12,-5.92]]];
  for(const [u,v] of lip)b.beam(u,v,.18,.26,s.post,false);
  const rail=(u:P3,v:P3,high?:number,posts?:number)=>railing(b,s,fine,u,v,high,posts);
  rail([-5.9,0,2],[-5.9,LANDING,-2]);rail([-5.9,LANDING,-2],[-5.9,LANDING,-5.9]);rail([-5.9,LANDING,-5.9],[-2,LANDING,-5.9]);rail([-2,LANDING,-5.9],[2,DECK,-5.9]);rail([2,DECK,-5.9],[5.9,DECK,-5.9]);rail([5.9,DECK,-5.9],[5.9,DECK,-2]);rail([5.9,DECK,-2],[5.9,DECK,1.9]);
  // The gap in the south rail, and round the bell a rail so low that the log passes over it.
  rail([2,DECK,1.9],[3.35,DECK,1.9],RAIL,1);rail([4.65,DECK,1.9],[5.9,DECK,1.9],RAIL,1);rail([2,DECK,-1.9],[2,DECK,1.9],.75,2);rail([2,DECK,-2],[-1.9,DECK,-2],.75,2);
  b.done();yield;
  if(fine)for(const [x,y,z] of [[-5.9,0,2],[-5.9,LANDING,-5.9],[5.9,DECK,-5.9],[5.9,DECK,1.9]] as const){b.box(x,y+.6,z,.15,1.2,.15,s.rail,ALL&~PY&~NY);b.lathe([[.1,0],[.05,.07],[.1,.17],[0,.32]],y+1.2,'gold',5,x,z);if(y===DECK)b.box(x,y+(SEAM+.01)/2,z,.19,SEAM+.01,.19,s.rail,ALL&~NY);}
  for(const x of [3.35,4.65]){b.box(x,DECK+.6,1.9,.14,1.2,.14,s.rail,CAP);if(fine)b.box(x,DECK+(SEAM+.01)/2,1.9,.19,SEAM+.01,.19,s.rail,ALL&~NY);}
  // The way down: a rope with knots, tied to the beam above and swinging free over the forecourt.
  b.beam([4,HANGING[skin.stage].rope,2.34],[4,.55,2.34],.045,.045,'rope',false);for(let y=1.2;y<6.6;y+=fine?.9:1.8)b.box(4,y,2.34,.1,.11,.1,'rope',ALL&~PY&~NY);
  // Where the climb begins: two posts, a beam, the lamp of the foot. The posts stand where no shoulder comes: a body keeps
  // .60 m from the middle of the walls.
  for(const x of [-5.72,-2.32])b.box(x,1.55,2.12,.16,3.1,.16,s.post,ALL&~NY);b.box(-4.02,3.14,2.12,3.9,.16,.2,s.post);b.box(-4.02,2.86,2.12,3.32,.09,.1,s.post,ALL&~PX&~NX);
  b.box(-4.02,2.45,2.12,.32,.44,.32,skin.stage==='parallel'?'coolLight':'light',ALL&~PY&~NY);for(const y of [2.21,2.69])b.box(-4.02,y,2.12,.4,.05,.4,'dark');b.fixture(-4,2.6,3.2,stageLook(skin.stage).lamp,4);
  // A lamp on the corner post between loft and deck. What lies above the height of a storey has a light of its own in the
  // field, and the storey a lamp belongs to follows from its height and from the cell under it: one flame is entered three
  // times. A hand to the west for bell, posts and the inside of the roof, a hand to the east for the deck, and once more
  // low over the boards under the bell, which no other lamp of the ground storey sees.
  {const glow=skin.stage==='parallel'?'coolLight':'light',[x,z]=LOFT_LAMP,lamp=stageLook(skin.stage).lamp;b.box(x,DECK+.98,z,.3,.5,.3,glow,ALL&~PY&~NY);b.box(x,DECK+1.26,z,.38,.05,.38,'dark',CAP);b.box(x,DECK+.36,z,.14,.72,.14,s.post,ALL&~PY&~NY);b.fixture(x-.08,DECK+1,z,lamp,8);b.fixture(x+.08,DECK+1,z,lamp,5);b.fixture(1.2,LOFT_LOW,1.2,lamp,3);}
  b.done();yield;
  yield* raiseCrown(b,skin.stage,fine,skin.random);b.done();
}

const NAMES:Partial<Record<StageId,string>>={outer:'火の見櫓',circus:'力試しの塔',error:'道成寺'};
const MARK=['.....##.....','...######...','.....##.....','..########..','.##########.','##.######.##','...#.##.#...','...#.##.#...','...#....#...','..########..','.##########.','############'];
const kind:Kind={id:'shoro',name:stage=>NAMES[stage]??'鐘楼',plans:[shoro],max:1,top:14.8,underDeck:false,tris:{high:6000,phone:2500,crown:2000},mark:()=>MARK,build,rule,
  movers:(_,skin)=>strikerParts(skin.stage)};
export default kind;
