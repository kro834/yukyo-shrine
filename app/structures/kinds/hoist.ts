import type {MoverPart} from '../movers.ts';
import type {Dir,Kind,Placed,Rule,RuleContext,Skin} from '../types.ts';
import type {Kit} from '../../build-kit.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {StageId} from '../../stage-profile.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import {box,plan} from '../plan.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {HOIST,Hoist} from '../ride.ts';
import {around,plinth} from './sazae-wall.ts';

// 水昇り: a plate, a rope over two pulleys, a barrel that is heavier than a body as long as it is full.
// Local metres: the lane lies south, and the upper deck begins above it: one rides up outside its edge and is swung in.

/** Middle of the barrel's shaft. */
const SHAFT=1.475,ARM=7.6,DECK=HOIST.rise;
/** Which side the deck lies on, in the plan's own directions: that of the lane. */
export const DECK_SIDE:Dir=1;
const PLAN=plan({rows:['o'],mouths:[[0,0,DECK_SIDE]],need:1,stub:0,
  boxes:[box(SHAFT,0,.75,1),...[-1.73,1.73].flatMap(x=>[-1.73,1.73].map(z=>box(x,z,.14,.14)))],
  zones:[{kind:'reserved',value:1,rects:[[-2,-2,2,2]]}]});

type Look={post:MaterialKey;tie:MaterialKey;pipe:MaterialKey;wall:MaterialKey;metal:MaterialKey;light:string;/** bars all round instead of a rail */cage:boolean};
const HOUSE:Look={post:'wood',tie:'dark',pipe:'wood',wall:'plaster',metal:'gold',light:'#ffc184',cage:false};
const LOOKS:Partial<Record<StageId,Look>>={
  outer:{...HOUSE,wall:'wood'},abyss:{...HOUSE,post:'steel',tie:'rust',pipe:'rust',wall:'concrete',metal:'rust',light:'#9fd3c4'},
  circus:{...HOUSE,post:'circusPaint',tie:'circusBrass',pipe:'circusBrass',wall:'circusIvory',metal:'circusBrass',light:'#ffd08a',cage:true},
  orchestra:{...HOUSE,post:'dark',tie:'steel',pipe:'steel',wall:'concrete',light:'#ffcf96'},
  parallel:{...HOUSE,post:'steel',tie:'steel',pipe:'steel',wall:'parallelPaint',metal:'steel',light:'#e8f0ff'},
};

/** Everything over the head hangs between the storeys: it belongs to the upper one for whoever decides what is drawn. */
function above(kit:Kit,b:Bench,draw:()=>void){b.done();const was=kit.ground;kit.ground=false;draw();b.done();kit.ground=was;}
/** The one bay of the deck's outer wall that the hoist takes out: a gate at the knee, open above, a lintel to grip. */
function gate(b:Bench,l:Look,low:boolean){
  const at=(x:number,y:number,w:number,h:number,t:number,key:MaterialKey,f=ALL)=>b.box(x,y,2,w,h,t,key,f);
  if(!low){for(const s of [-1,1])at(s*1.5,DECK+2.1,1,4.2,.3,l.wall,PZ|NZ|(s>0?NX:PX));at(0,DECK+3.5,2,1.4,.3,l.wall,PZ|NZ|NY);}
  for(const s of [-1,1])at(s*1.02,DECK+1.35,.16,2.7,.38,l.post,ALL&~(PY|NY));
  at(0,DECK+2.72,2.5,.2,.42,l.tie,ALL&~(PX|NX));at(0,DECK-.1,4,.24,.42,l.tie,ALL&~(PX|NX));
  // Two leaves that nobody opens: the plate swings over them.
  for(const s of [-1,1]){at(s*.47,DECK+.5,.86,.07,.06,l.post,ALL&~(PX|NX));at(s*.47,DECK+.86,.9,.08,.09,l.post,ALL&~(PX|NX));for(const k of [-.2,.2])at(s*.47+k,DECK+.45,.06,.78,.045,l.post,ALL&~(PY|NY));}
}
/** A shed of upright boards on three sides, shoulder high open under the ties: one sees the barrel hang in it. */
function shed(b:Bench,l:Look,fine:boolean){
  const n=fine?9:3,w=3.32/n;
  for(let k=0;k<n;k++){const u=-1.66+(k+.5)*w,h=2.62-(fine?.07*(k*5%3):0),y=h/2;
    b.box(u,y,-1.9,w-.015,h,.05,l.wall,PZ|NZ);b.box(-1.9,y,u,.05,h,w-.015,l.wall,PX|NX);b.box(1.9,y,u,.05,h,w-.015,l.wall,PX|NX);}
  for(const y of [.5,2.2]){b.box(0,y,-1.83,3.32,.1,.08,l.tie,PZ|PY|NY);for(const s of [-1,1])b.box(s*1.83,y,0,.08,.1,3.32,l.tie,(s>0?NX:PX)|PY|NY);}
}
/** Two discs on the arm, eight-cornered: three strips each. */
function pulley(b:Bench,l:Look,x:number){
  const y=ARM-.33,at=(k:number,z:number):P3=>[x+.17*Math.cos(k*Math.PI/4+Math.PI/8),y+.17*Math.sin(k*Math.PI/4+Math.PI/8),z];
  for(const [i,j,k,n] of [[0,1,2,3],[3,4,7,0],[4,5,6,7]]){b.quad(l.metal,at(i,.12),at(j,.12),at(k,.12),at(n,.12));b.quad(l.metal,at(n,-.12),at(k,-.12),at(j,-.12),at(i,-.12));}
}
function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),l=LOOKS[skin.stage]??HOUSE,fine=!kit.mobile&&skin.fine,X=SHAFT,low=kit.parallel||kit.mountain;
  if(!low)plinth(kit,b,p,around(kit,p),fine);
  // The floor of the cell, trodden wet round a sunk frame into which the plate settles.
  for(const [x,z,w,d] of [[-1.42,0,1.16,4],[1.42,0,1.16,4],[0,-1.42,1.68,1.16],[0,1.42,1.68,1.16]])b.box(x,-.04,z,w,.08,d,'stone',PY);
  b.box(0,-.09,0,1.68,.02,1.68,'dark',PY);for(const k of [-.86,.86]){b.box(k,-.005,0,.05,.05,1.76,l.tie,PY|PX|NX);b.box(0,-.005,k,1.76,.05,.05,l.tie,PY|PZ|NZ);}
  // Four posts, tied where a head passes and where the deck begins.
  for(const x of [-1.73,1.73])for(const z of [-1.73,1.73])b.box(x,3.62,z,.14,7.24,.14,l.post,ALL&~NY);
  for(const y of [2.7,DECK-.32])for(const k of [-1.73,1.73]){b.box(k,y,0,.1,.16,3.32,l.tie,ALL&~(PZ|NZ));if(k<0||y<3)b.box(0,y,k,3.32,.16,.1,l.tie,ALL&~(PX|NX));}
  // The shaft of the barrel: boards to the hip that are always wet, bars above, so that one sees how high it hangs.
  for(const z of [-.5,.5])b.box(X,.55,z,.75,1.1,.05,l.post,ALL&~NY);for(const k of [-.375,.375])b.box(X+k,.55,0,.05,1.1,.95,l.post,ALL&~NY);
  for(const [x,z] of [[X-.35,-.47],[X-.35,.47],[X+.35,-.47],[X+.35,.47]])b.box(x,3.1,z,.06,4,.06,l.tie,ALL&~(PY|NY));b.box(X,.02,0,.7,.03,.95,'water',PY);
  shed(b,l,fine);if(l.cage)for(let k=-1.45;k<1.5;k+=fine?.29:.58)b.box(-1.73,3.6,k,.03,1.7,.03,l.metal,ALL&~(PY|NY));
  b.done();yield;
  above(kit,b,()=>{
    // The arm reaches from the pulley over the plate to the one over the barrel and out over the eaves, where one sees it from.
    b.beam([-1.95,ARM-.12,0],[2.6,ARM+.1,0],.2,.26,l.post);b.beam([-1.73,6.5,0],[-.7,ARM-.15,0],.11,.13,l.tie,false);b.beam([1.73,6.5,0],[2.35,ARM,0],.11,.13,l.tie,false);
    for(const k of [-1.73,1.73]){b.box(k,7.18,0,.16,.16,3.62,l.tie);}
    for(const x of [0,SHAFT]){pulley(b,l,x);b.box(x,ARM-.24,0,.08,.36,.2,l.tie,PX|NX|PZ|NZ);}
    // A little roof keeps the rope dry, and a bamboo pipe comes down out of nowhere and lets one drop fall after the other.
    for(const t of [-1,1])b.beam([0,ARM+.62,t*.02],[0,ARM+.22,t*1.0],fine?4.6:4.4,.05,kit.stage==='outer'?'rope':'roofMetal');b.box(0,ARM+.66,0,4.7,.09,.14,l.tie,ALL&~NY);
    b.beam([X,6.42,0],[X+.55,6.62,-.9],.1,.1,l.pipe);b.beam([X+.55,6.62,-.9],[X+.6,7.1,-1.73],.1,.1,l.pipe);
    gate(b,l,low);
  });
  // One lamp, hung so that plate and barrel both throw their shadow on the lane.
  b.box(0,3.42,1.45,.3,.42,.3,'washiLit',ALL&~(PY|NY));for(const y of [3.18,3.66])b.box(0,y,1.45,.38,.05,.38,'dark');b.box(0,4.05,1.5,.03,.74,.03,'dark',ALL&~(PY|NY));
  b.fixture(0,3.4,1.2,l.light,4);b.done();
}

// ---- What moves ----------------------------------------------------------------------------------------------------
const PLATE=.08,BARREL=.92,movers=():readonly MoverPart[]=>[
  {part:'beam',key:'wood',size:[1.6,PLATE,1.6],group:'plate'},
  // The bail one holds on to: two uprights and the bar the rope is tied to.
  {part:'beam',key:'wood',size:[.07,2.26,.07],at:[-.74,1.17,0],group:'plate'},{part:'beam',key:'wood',size:[.07,2.26,.07],at:[.74,1.17,0],group:'plate'},{part:'beam',key:'wood',size:[1.6,.09,.09],at:[0,2.3,0],group:'plate'},
 {part:'beam',key:'gold',size:[.036,1,.036],group:'rope'},
  {part:'lathe',shape:'barrel',key:'wood',size:[.64,BARREL,.64],group:'barrel'},{part:'beam',key:'gold',size:[.036,1,.036],group:'line'},{part:'beam',key:'red',size:[.05,.5,.05],group:'float'}];
const LAST=.25;
function rule(p:Placed,ctx:RuleContext):Rule&{hoist:Hoist}{
  const hoist=new Hoist(p,DECK_SIDE,ctx);
  /** An upright piece about its middle, in the plan's own metres, stretched to `long`. */
  const put=(out:Float32Array,x:number,y:number,long=1)=>{out[12]=x;out[13]=y;out[5]=long;};
  return {hoist,state:()=>0,prompt:(q,floor)=>hoist.prompt(q,floor),use:(q,floor)=>hoist.use(q,floor),step:(dt,q,floor)=>hoist.step(dt,q,floor),reset:()=>hoist.reset(),
    pose(group,out){
      // The rope is one: what the plate gains the barrel loses.
      const y=hoist.plate,foot=DECK+LAST-y*(DECK+LAST-.06)/DECK,pulley=ARM-.33;
      if(group==='plate')put(out,0,y-PLATE/2+.02);else if(group==='rope')put(out,0,(y+2.3+pulley)/2,Math.max(.05,pulley-y-2.3));
      else if(group==='barrel')put(out,SHAFT,foot+BARREL/2);else if(group==='line')put(out,SHAFT,(foot+BARREL+pulley)/2,Math.max(.05,pulley-foot-BARREL));
      // A red rod swims in the barrel. Once it stands a hand's breadth over the rim, there is a storey in it.
      else put(out,SHAFT,foot+BARREL-.27+hoist.water*.30);
    }};
}
/** Barrel, rope over a beam, plate. */
const MARK=['............','.##########.','...#.....#..','...#.....#..','...#....###.','...#....###.','...#....###.','...#........','...#........','...#........','.#####......','############'];
const kind:Kind={id:'hoist',name:()=>'水昇り',plans:[PLAN],max:1,top:ARM,underDeck:true,tris:{high:1200,phone:700,crown:300},mark:()=>MARK,build,movers,rule};
export default kind;
