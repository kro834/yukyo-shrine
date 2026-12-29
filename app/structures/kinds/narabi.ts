import type {Kit} from '../../build-kit.ts';
import type {Obstacle} from '../../movement.ts';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import type {MaterialKey} from '../../world-materials.ts';
import type {StageId} from '../../stage-profile.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import type {MoverPart} from '../movers.ts';
import {box,plan} from '../plan.ts';
import type {Kind,Placed,Rule,RuleContext,Skin} from '../types.ts';

/** One house of a row. Lengths along it grow with `s`, heights with `h`; `c` is half its clear width, `door` half the
 * width of its two doors, all in metres. */
type House={x:number;s:number;h:number;c:number;door:number};
/** Half the length and the height of the door in a house of full size, thickness of a wall. */
const HALF=1.7,LINTEL=2.1,THICK=.12;
const lintels=[2.1,1.81,1.75,1.45,1.2,.63,.25];
/** 入子: five to go through, a cat's, and one the size of a matchbox. */
export const NEST:readonly House[]=[1,.86,.74,.64,.55,.3,.12].map((s,k)=>({x:-12+4*k,s,h:lintels[k]/LINTEL,c:[1.36,1.18,1.02,.88,.76][k]??1.38*s,door:[.86,.815,.77,.725,.68][k]??.86*s}));
const POWER=[7,5,4,3,2],LAMP='#ffb873';
/** Sill of the window at the end, and where the cat's garden stops. */
const SILL=.35,END=13.6;
/** 小屋: all of one size, on every other cell. */
const hutsOf=(n:number):readonly House[]=>Array.from({length:(n+1)/2},(_,k)=>({x:(k*2-(n-1)/2)*4,s:1,h:1,c:1.36,door:.86}));
/** Things stand along the walls and leave as much room between them as a door. */
const BUNK={u:-.5,w:1.96,deep:.46},STOVE={u:1.0,w:.42},SHELF={u:-.62,w:1.1,deep:.4,y:.82};

/** Faces nobody sees: what stands on something, what hangs, what runs from floor to ceiling. */
const STANDS=ALL&~NY,HANGS=ALL&~PY,UPRIGHT=ALL&~(PY|NY);
const thick=(o:House)=>THICK*Math.min(1,o.s*1.8);
/** What stops a body in a house: two walls, and what stands beside the doors. */
function walls(o:House,back=true,front=o.c+THICK):Obstacle[]{
  const l=HALF*o.s,long=2*l,out:Obstacle[]=[];
  for(const d of [-1,1]){out.push(box(o.x,d*(o.c+THICK/2),long,THICK));for(const e of back?[-1,1]:[-1]){const to=e<0?front:o.c+THICK;out.push(box(o.x+e*(l-THICK/2),d*(o.door+to)/2,THICK,to-o.door));}}
  return out;
}
/** The way out of the fifth house is in its long side: the wall there is two pieces with the door between. */
function sideDoor(o:House):Obstacle[]{
  const l=HALF*o.s,w=l-o.door;return [box(o.x,-(o.c+THICK/2),2*l,THICK),...[-1,1].map(e=>box(o.x+e*(o.door+w/2),o.c+THICK/2,w,THICK)),
    ...[-1,1].map(d=>box(o.x-l+THICK/2,d*(o.door+o.c+THICK)/2,THICK,o.c+THICK-o.door)),box(o.x+l-THICK/2,0,THICK,2*o.c+2*THICK,.95),
    ...[-1,1].map(e=>box(o.x+e*(o.door+.18),(o.c+THICK+2)/2,THICK,2-o.c-THICK))];
}
/** From house to house: the fence stands as wide as the next one is inside. */
const gaps=(rooms:readonly House[])=>rooms.slice(1).map((o,k)=>{const from=rooms[k],x0=from.x+HALF*from.s,x1=o.x-HALF*o.s;return {x0,x1,z:o.c+THICK/2,h0:1.72*from.h,h1:1.72*o.h};});
const FIVE=NEST.slice(0,5),FIFTH=NEST[4];
const nested=plan({rows:['ooooo##'],mouths:[[0,0,2],[4,0,1]],need:2,stub:2,gain:8,
  // The niche behind the fifth house is there to be looked into.
  shut:[[[4,0],[5,0],'rail']],
  boxes:[...FIVE.slice(0,4).flatMap((o,k)=>walls(o,true,k?undefined:2)),...sideDoor(FIFTH),...gaps(FIVE).flatMap(g=>[-1,1].map(d=>box((g.x0+g.x1)/2,d*g.z,g.x1-g.x0,THICK)))],
  zones:[{kind:'low',value:lintels[3],rects:[[-2,-2,2,2]]},{kind:'low',value:lintels[4],rects:[[2,-2,6,2]]}]});
const row=(n:number)=>plan({rows:['o'.repeat(n)],mouths:[[0,0,2],[n-1,0,0]],need:2,stub:2,turns:[0,1],
  outer:i=>i&1?'rail':'wall',
  boxes:hutsOf(n).flatMap(o=>[...walls(o),box(o.x+BUNK.u,-1.36+BUNK.deep/2,BUNK.w,BUNK.deep,.56),box(o.x+STOVE.u,1.36-.24,STOVE.w,.48,.9),box(o.x+SHELF.u,1.36-SHELF.deep/2,SHELF.w,SHELF.deep,.84)])});

/** What both kinds of house are made of. */
type Style={floor:MaterialKey;dado:MaterialKey;inside:MaterialKey;low:MaterialKey;high:MaterialKey;frame:MaterialKey;roof:MaterialKey;eave:MaterialKey;ridge:MaterialKey;/** thickness of the roof at its edge */edge:number;rise:number;courses:number};
const TOWN:Style={floor:'tatami',dado:'wood',inside:'plaster',low:'wood',high:'plaster',frame:'dark',roof:'tile',eave:'dark',ridge:'tile',edge:.1,rise:1.3,courses:4};
const FARM:Style={floor:'tatami',dado:'wood',inside:'plaster',low:'wood',high:'plaster',frame:'dark',roof:'rope',eave:'rope',ridge:'dark',edge:.3,rise:1.4,courses:2};
const REFUGE:Style={floor:'planks',dado:'wood',inside:'wood',low:'rust',high:'wood',frame:'steel',roof:'roofMetal',eave:'steel',ridge:'steel',edge:.06,rise:1.1,courses:1};
const CEILING=2.34,EAVE=2.44;

/** Faces along the three axes; `face` is the side they are seen from. */
const alongX=(b:Bench,key:MaterialKey,x0:number,x1:number,y0:number,y1:number,z:number,face:number)=>{const [l,r]=face>0?[x0,x1]:[x1,x0];b.quad(key,[l,y0,z],[r,y0,z],[r,y1,z],[l,y1,z]);};
const alongZ=(b:Bench,key:MaterialKey,z0:number,z1:number,y0:number,y1:number,x:number,face:number)=>{const [l,r]=face>0?[z1,z0]:[z0,z1];b.quad(key,[x,y0,l],[x,y0,r],[x,y1,r],[x,y1,l]);};
const level=(b:Bench,key:MaterialKey,x0:number,x1:number,z0:number,z1:number,y:number,up=true)=>{const [n,f]=up?[z1,z0]:[z0,z1];b.quad(key,[x0,y,n],[x1,y,n],[x1,y,f],[x0,y,f]);};

type Ends={/** the far end is a window over a sill, not a door */sill?:boolean;/** a door in the south wall */side?:boolean};
/** Floor, walls, ceiling, doors and roof of one house; the same for all, only the measure differs. */
function shell(b:Bench,o:House,m:Style,detail:0|1|2,{sill=false,side=false}:Ends={}){
  const t=thick(o),l=HALF*o.s,x0=o.x-l,x1=o.x+l,Y=(y:number)=>y*o.h,out=o.c+t,X=(u:number)=>o.x+u*o.s,ye=Y(EAVE),dado=Y(.86),top=Y(CEILING),lintel=Y(LINTEL);
  level(b,m.floor,x0,x1,-o.c,o.c,.015*o.h);if(detail)level(b,'wood',x0+t,x1-t,-o.c,o.c,top,false);
  const town=m.floor==='tatami';
  if(detail===2){if(town)for(const d of [-1,1])b.box(o.x,.02*o.h,d*(o.c-.03*o.s),2*(l-t),.03*o.h,.06*o.s,'tatamiTrim',PY|(d<0?PZ:NZ));for(const u of town?[-.85,0,.85]:[-.75,.75])b.beam([X(u),top-.035*o.h,-o.c],[X(u),top-.035*o.h,o.c],.07*o.s,.07*o.h,m.frame,false,false);}
  for(const d of [-1,1]){
    const open=side&&d>0,cuts:readonly (readonly [number,number,number])[]=open?[[x0,o.x-o.door,0],[o.x-o.door,o.x+o.door,lintel],[o.x+o.door,x1,0]]:[[x0,x1,0]];
    for(const [a,e,from] of cuts){
      if(!from){if(detail)alongX(b,m.dado,a,e,0,dado,d*(o.c-.012*o.s),-d);alongX(b,m.low,a,e,0,Y(1.3),d*(out+.015*o.s),d);}
      alongX(b,m.inside,a,e,Math.max(from,detail?dado:0),top,d*o.c,-d);alongX(b,m.high,a,e,Math.max(from,Y(1.3)),ye,d*out,d);
    }
    if(detail===2&&town)for(const y of open?[]:[dado,Y(1.3)])b.beam([x0,y,d*(y===dado?o.c-.012*o.s:out+.015*o.s)],[x1,y,d*(y===dado?o.c-.012*o.s:out+.015*o.s)],.05*o.s,.055*o.h,m.frame,false);
  }
  if(side)frame(b,m,o,true,out-t/2,lintel,detail);
  for(const e of [-1,1]){
    const x=o.x+e*l,inner=x-e*t,window=sill&&e>0;
    for(const [at,face,upto] of [[x,e,ye],[inner,-e,top]] as const){
      for(const d of [-1,1]){const [a,c]=d<0?[-out,-o.door]:[o.door,out];alongZ(b,face===e?m.high:m.inside,a,c,0,upto,at,face);}
      alongZ(b,face===e?m.high:m.inside,-o.door,o.door,lintel,upto,at,face);if(window)alongZ(b,m.dado,-o.door,o.door,0,SILL,at,face);
    }
    // The gable, closed with boards.
    b.quad(m.dado,...(e>0?[[x,ye,out],[x,ye,-out],[x,ye+Y(m.rise)*.97,-.01],[x,ye+Y(m.rise)*.97,.01]]:[[x,ye,-out],[x,ye,out],[x,ye+Y(m.rise)*.97,.01],[x,ye+Y(m.rise)*.97,-.01]]) as [P3,P3,P3,P3]);
    frame(b,m,o,false,x-e*t/2,lintel,detail);if(window)b.box(x-e*t/2,SILL-.02,0,t+.08,.045,o.door*2,m.frame,PX|NX|PY);
  }
  roof(b,o,m,detail);
}
/** Posts and head of a door, a finger proud of the wall. In a gable `at` is its x, in the long side its z. */
function frame(b:Bench,m:Style,o:House,long:boolean,at:number,lintel:number,detail:0|1|2){
  const w=.09*Math.max(.3,o.s),deep=thick(o)+.07*o.s,put=(s:number,y:number,wide:number,high:number,through:number,faces:number)=>long?b.box(o.x+s,y,at,wide,high,through,m.frame,faces):b.box(at,y,s,through,high,wide,m.frame,faces);
  if(detail===2)for(const d of [-1,1])put(d*(o.door+w/2),lintel/2,w,lintel,deep,UPRIGHT);
  // On a phone the posts are the reveal alone: what one brushes past.
  else for(const d of [-1,1])if(long)alongZ(b,m.frame,at-deep/2,at+deep/2,0,lintel,o.x+d*o.door,-d);else alongX(b,m.frame,at-deep/2,at+deep/2,0,lintel,d*o.door,-d);
  put(0,lintel+.065*o.h,2*o.door+2*w+.16*o.s,.13*o.h,deep+.02,ALL);
}
/** 切妻: two slopes with a slight sag, their edges and the ridge. */
function roof(b:Bench,o:House,m:Style,detail:0|1|2){
  const t=thick(o),l=(HALF+.34)*o.s,x0=o.x-l,x1=o.x+l,out=o.c+t,far=out+Math.min(.44*o.s,1.96-1.48),ye=(EAVE-.16)*o.h,rise=(m.rise+.16)*o.h,edge=m.edge*o.h,n=detail===2?m.courses:detail?Math.min(2,m.courses):1;
  const y=(v:number)=>ye+edge+rise*(v-.32*v*(1-v)),z=(v:number)=>far*(1-v),lap=detail===2&&m.courses>2?.035*o.h:0;
  for(const d of [-1,1]){
    const slope=(key:MaterialKey,v0:number,v1:number,y0:number,y1:number,up:boolean)=>{const p:P3[]=[[x0,y0,d*z(v0)],[x1,y0,d*z(v0)],[x1,y1,d*z(v1)],[x0,y1,d*z(v1)]];if((d>0)!==up)p.reverse();b.quad(key,p[0],p[1],p[2],p[3],[[o.x,y0,d*z(v0)],[o.x,y1,d*z(v1)]]);};
    for(let i=0;i<n;i++){const v0=i/n,v1=(i+1)/n;slope(m.roof,v0,v1,y(v0)+(i?lap:0),y(v1),true);if(i&&lap)alongX(b,m.roof,x0,x1,y(v0),y(v0)+lap,d*z(v0),d);}
    const under=(far-out)/far+.06;slope('dark',0,under,ye,y(under)-edge,false);
    alongX(b,m.eave,x0,x1,ye,ye+edge,d*far,d);
    for(const e of detail?[-1,1]:[]){
      const x=e<0?x0:x1,face=(v0:number,v1:number)=>{const q:P3[]=[[x,y(v0)-edge*1.25,d*z(v0)],[x,y(v1)-edge*1.25,d*z(v1)],[x,y(v1)+.01,d*z(v1)],[x,y(v0)+.01,d*z(v0)]];if(d*e<0)q.reverse();b.quad(m.eave,q[0],q[1],q[2],q[3]);if(detail<2)return;const r=q.map(([,a,c])=>[x-e*.05*o.s,a,c] as P3).reverse();b.quad(m.eave,r[0],r[1],r[2],r[3]);};
      if(n>1){face(0,.5);face(.5,1);}else face(0,1);
    }
  }
  b.box(o.x,y(1)+.05*o.h,0,2*l+.06*o.s,(m.roof==='rope'?.26:.18)*o.h,(m.roof==='rope'?.5:.22)*o.s,m.ridge,detail?ALL:STANDS);
  if(detail===2&&m.roof==='tile')for(const e of [-1,1])b.box(o.x+e*(l+.02),y(1)+.09*o.h,0,.09*o.s,.27*o.h,.32*o.s,'dark');
  if(detail===2&&m.roof==='rope')for(const u of [-1.5,-.5,.5,1.5])b.box(o.x+u*o.s,y(1)+.2*o.h,0,.12*o.s,.13*o.h,.62*o.s,'wood');
}

// ---- 入子の家 -------------------------------------------------------------------------------------------------------
/** Along the wall that has no window: a chair without legs, a tray, a bowl with a chip, a lamp. */
const SEAT={u:-.62,d:.3},TRAY={u:.12,d:.28},ANDON={u:.96,d:.26,y:.38,w:.25,tall:.4};
const inRoom=(o:House,u:number,d:number,y:number):P3=>[o.x+u*o.s,y*o.h,-o.c+d*o.s];
function furnish(b:Bench,o:House,detail:0|1|2,first:boolean){
  const [ax,ay,az]=inRoom(o,ANDON.u,ANDON.d,ANDON.y),w=ANDON.w*o.s,tall=ANDON.tall*o.h;
  b.box(ax,ay,az,w,tall,w,'washiLit',UPRIGHT);b.box(ax,ay-tall/2-.06*o.h,az,w*1.25,.12*o.h,w*1.25,'dark',detail===2?ALL:STANDS);b.box(ax,ay+tall/2+.015*o.h,az,w*1.2,.03*o.h,w*1.2,'dark',ALL);
  if(detail===2)for(const i of [-1,1])for(const j of [-1,1])b.beam([ax+i*w/2,ay-tall/2,az+j*w/2],[ax+i*w/2,ay+tall/2,az+j*w/2],.022*o.s,.022*o.s,'dark',false);
  if(!detail)return;
  const [tx,,tz]=inRoom(o,TRAY.u,TRAY.d,0),fine=detail===2;b.box(tx,.09*o.h,tz,.42*o.s,.03*o.h,.34*o.s,'red');if(fine)for(const d of [-1,1])b.box(tx+d*.15*o.s,.045*o.h,tz,.03*o.s,.075*o.h,.3*o.s,'dark',UPRIGHT);
  const k=o.s;b.lathe(fine?[[.035*k,0],[.035*k,.015*k],[.085*k,.06*k],[.095*k,.085*k],[.075*k,.08*k],[0,.03*k]]:[[.035*k,0],[.095*k,.085*k],[0,.03*k]],.105*o.h,'dark',fine?9:5,tx,tz);
  // The chip sits in the rim of every bowl at the same place, and the wall has the same crack.
  b.quad('paper',[tx+.012*k,.105*o.h+.05*k,tz+.092*k],[tx+.045*k,.105*o.h+.058*k,tz+.086*k],[tx+.05*k,.105*o.h+.088*k,tz+.083*k],[tx+.004*k,.105*o.h+.088*k,tz+.097*k]);
  const line=[[.34,2.28],[.47,1.94],[.41,1.62],[.62,1.24],[.58,.95]] as const,z=-o.c+.004;
  for(let i=0;i<4;i++){const [u0,y0]=line[i],[u1,y1]=line[i+1],g=(.017-.003*i)*o.s,X=(u:number)=>o.x+u*o.s;b.quad('black',[X(u1)-g*.7,y1*o.h,z],[X(u1)+g*.7,y1*o.h,z],[X(u0)+g,y0*o.h,z],[X(u0)-g,y0*o.h,z]);}
  if(!first)seat(b,o);
}
/** In the first house the chair is one of the movers: it is the only one that will ever look the other way. */
const seatParts=(o:House)=>{const [x,,z]=inRoom(o,SEAT.u,SEAT.d,0),k=o.s;return [{at:[x,.05*o.h,z],size:[.46*k,.1*o.h,.44*k]},{at:[x-.2*k,.3*o.h,z],size:[.05*k,.42*o.h,.38*k]}] as const;};
const seat=(b:Bench,o:House)=>seatParts(o).forEach(({at,size},i)=>b.box(...at,...size,i?'dark':'red'));
/** The window to the street, seen from outside only, and its shutter beside it. */
const WINDOW={w:.94,y0:1.0,y1:1.74};
function pane(b:Bench,o:House,detail:0|1|2){
  const z=o.c+thick(o)+.03*o.s,w=WINDOW.w*o.s/2,y0=WINDOW.y0*o.h,y1=WINDOW.y1*o.h;alongX(b,'washiLit',o.x-w,o.x+w,y0,y1,z,1);
  if(!detail)return;
  for(const y of [y0,y1])b.beam([o.x-w-.05*o.s,y,z],[o.x+w+.05*o.s,y,z],.07*o.s,.06*o.h,'dark');
  const bars=detail===2?6:2;for(let k=detail===2?0:1;k<=bars-(detail===2?0:1);k++){const x=o.x-w+2*w*k/bars;b.beam([x,y0,z+.01],[x,y1,z+.01],.028*o.s,.03*o.s,'dark',false);}
}
/** 注連縄 over the way in, on every house. */
function cord(b:Bench,o:House){
  const x=o.x-HALF*o.s-.07*o.s,y=(LINTEL+.02)*o.h,z=o.door*.98;b.beam([x,y+.05*o.h,-z],[x,y-.03*o.h,0],.07*o.s,.075*o.h,'rope',false);b.beam([x,y-.03*o.h,0],[x,y+.05*o.h,z],.07*o.s,.075*o.h,'rope',false);
  for(const v of [-.62,-.2,.24,.6])for(const f of [-1,1]){const c=v*z,w=.04*o.s;alongZ(b,'paper',c-w,c+w,y-.17*o.h,y,x+f*.004,f);alongZ(b,'paper',c,c+2*w,y-.3*o.h,y-.17*o.h,x+f*.004,f);}
}
function* nest(b:Bench,skin:Skin,fine:boolean):Generator<void>{
  const style=skin.stage==='outer'?FARM:TOWN,detail=fine?2:1;let first=true;
  for(const [k,o] of FIVE.entries()){
    shell(b,o,style,detail,k===4?{sill:true,side:true}:{});furnish(b,o,detail,first);first=false;if(k<4)pane(b,o,detail);if(fine)cord(b,o);
    // On a level with the paper; the shades of the five overlap, and the smaller the house the redder it looks.
    const [x,y,z]=inRoom(o,ANDON.u,ANDON.d+.3,ANDON.y+.25);b.fixture(x,y,z,LAMP,POWER[k],'narabi-'+(k+1));
    if(k===1||k===3){b.done();yield;}
  }
  for(let k=0;k<5;k++)level(b,'earth',-14+5.6*k,-8.4+5.6*k,-2,2,-.004);
  for(const g of gaps(FIVE)){
    for(const d of [-1,1]){b.panel([g.x0,0,d*g.z],[g.x1,0,d*g.z],g.h0,g.h1,.06,'wood',false);b.beam([g.x0,g.h0+.02,d*g.z],[g.x1,g.h1+.02,d*g.z],.15,.05,'dark',false);if(fine)for(const f of [.33,.8])b.box(g.x0+(g.x1-g.x0)*f,(g.h0+(g.h1-g.h0)*f)/2,d*(g.z-.05),.06,g.h0+(g.h1-g.h0)*f,.05,'dark',UPRIGHT);}
    stones(b,g.x0,g.x1,0,g.h1/1.72,fine);
  }
  // Out at the side, between two fences as high as a child.
  for(const e of [-1,1]){const x=FIFTH.x+e*(FIFTH.door+.18);b.panel([x,0,FIFTH.c+THICK],[x,0,2],1.1,1.5,.06,'wood',false);b.beam([x,1.12,FIFTH.c+THICK],[x,1.52,2.02],.14,.05,'dark');}
  b.box(FIFTH.x,.03,1.45,1.0,.07,.5,'stone',STANDS);b.done();yield;niche(b,style,fine);
}
/** Stepping stones, each a little smaller than the one before. */
function stones(b:Bench,x0:number,x1:number,z:number,size:number,fine:boolean){
  const n=fine?Math.max(1,Math.round((x1-x0)/(.62*size))):1;for(let i=0;i<n;i++)b.box(x0+(x1-x0)*(i+.5)/n,.015*size,z+(i&1?.07:-.05)*size,.42*size,.06*size,.6*size,'stone',STANDS);
}
/** The last light stands on the axis, where it can be seen from the first door through all the others. */
const glow=()=>{const o=NEST[6];return {x:o.x+HALF*o.s-thick(o)-.004,y:.128,w:.19,tall:.17};};
/** What nobody can get to: a garden that narrows, a cat's house, a matchbox with a light in it, and nothing behind. */
function niche(b:Bench,style:Style,fine:boolean){
  const [cat,box]=NEST.slice(5),from=FIFTH.x+HALF*FIFTH.s;
  for(const o of [cat,box])shell(b,o,style,fine&&o===cat?1:0);
  furnish(b,cat,fine?1:0,false);pane(b,cat,fine?1:0);pane(b,box,0);const g=glow();alongZ(b,'light',-g.w/2,g.w/2,g.y-g.tall/2,g.y+g.tall/2,g.x,-1);
  stones(b,from,cat.x-HALF*cat.s,0,.42,fine);stones(b,cat.x+HALF*cat.s,box.x-HALF*box.s,0,.2,fine);
  for(const d of [-1,1]){
    b.panel([from,0,d*1.9],[END,0,d*1.9],1.5,1.5,.06,'dark',false);b.beam([from,1.52,d*1.9],[END,1.52,d*1.9],.16,.05,'dark',false);
    // Low hedges run together towards the end, and make the way look longer than it is.
    b.panel([from,0,d*.8],[cat.x,0,d*.56],.5,.3,.05,'wood');b.panel([cat.x,0,d*.56],[box.x+.4,0,d*.24],.3,.12,.03,'wood');
  }
  b.panel([END,0,1.9],[END,0,-1.9],2.3,2.3,.06,'black',false);b.done();
}

// ---- 同じ小屋 -------------------------------------------------------------------------------------------------------
/** Strokes on a board of 4 × 1 characters; a character is 1 × 1, its origin at the foot on the left. */
type Stroke=readonly [x0:number,y0:number,x1:number,y1:number];
const NUMBER:readonly (readonly Stroke[])[]=[[[.1,.5,.9,.5]],[[.2,.72,.8,.72],[.08,.2,.92,.2]],[[.15,.82,.85,.82],[.22,.5,.78,.5],[.06,.14,.94,.14]],[[.12,.85,.12,.12],[.88,.85,.88,.12],[.1,.84,.9,.84],[.1,.14,.9,.14],[.38,.82,.3,.4],[.6,.82,.62,.44],[.6,.44,.84,.42]]];
const REST:readonly (readonly Stroke[])[]=[
  [[.28,.94,.28,.62],[.72,.94,.72,.62],[.26,.92,.74,.92],[.26,.64,.74,.64],[.06,.48,.94,.48],[.34,.46,.28,.28],[.28,.28,.76,.28],[.76,.28,.62,.04]],
  [[.5,.94,.5,.06],[.28,.62,.1,.26],[.72,.62,.92,.26]],
  [[.18,.92,.86,.92],[.86,.92,.86,.72],[.18,.72,.86,.72],[.18,.92,.08,.06],[.26,.56,.9,.56],[.5,.54,.36,.38],[.36,.38,.78,.36],[.3,.2,.86,.2],[.58,.4,.58,.04],[.2,.04,.96,.04]]];
/** 一号小屋 to 四号小屋; the last one is the first again. */
export const signOf=(k:number,n:number)=>k===n-1?0:k%4;
/** Over the door at one end of the hut: the only thing in which two huts differ. */
function sign(b:Bench,o:House,e:number,number:number,fine:boolean){
  const x=o.x+e*(HALF*o.s+.06),size=.25,y=2.32;const high=size/2+.065,wide=2*size+.1;if(fine)b.box(x,y+size/2,0,.05,2*high,2*wide,'wood',e<0?ALL&~PX:ALL&~NX);else alongZ(b,'wood',-wide,wide,y+size/2-high,y+size/2+high,x+e*.025,e);
  // Written from left to right as somebody reads it who comes from that side.
  [NUMBER[number],...REST].forEach((strokes,c)=>{for(const [x0,y0,x1,y1] of strokes){
    const l=Math.hypot(x1-x0,y1-y0),nx=-(y1-y0)/l*.045,ny=(x1-x0)/l*.045,at=(u:number,v:number):P3=>[x+e*.028,y+v*size,-e*(-2+c+u)*size];
    b.quad('black',at(x0-nx,y0-ny),at(x1-nx,y1-ny),at(x1+nx,y1+ny),at(x0+nx,y0+ny));}});
}
/** Bunk, stove, a blanket, a cup, a book, a lamp. Everything is where it is in the others. */
function lodge(b:Bench,o:House,fine:boolean){
  const X=(u:number)=>o.x+u,north=-1.36,south=1.36,bz=north+BUNK.deep/2,out=o.c+THICK;
  b.box(X(BUNK.u),.42,bz,BUNK.w,.08,BUNK.deep,'wood');b.box(X(BUNK.u),.5,bz,BUNK.w-.06,.09,BUNK.deep-.04,'linen',STANDS);
  if(fine){
    for(const e of [-1,1])b.box(X(BUNK.u+e*(BUNK.w/2-.03)),.62,bz,.06,1.24,BUNK.deep,'wood');b.box(X(BUNK.u-.7),.6,bz,.4,.12,.34,'linen');
    b.box(X(BUNK.u),1.5,north+.12,1.5,.04,.24,'wood');for(const u of [-.9,-.1])b.box(X(u),1.6,north+.12,.16,.17,.16,'steel');
  }
  const sx=X(STOVE.u),sz=south-.24;b.box(sx,.5,sz,STOVE.w,.56,.42,'steel');if(fine)for(const i of [-1,1])b.box(sx+i*.16,.11,sz,.05,.22,.36,'steel');
  // Behind the little door there is always fire. Whether one sees it is a matter of the door.
  b.quad('light',[sx+.12,.37,sz-.213],[sx-.12,.37,sz-.213],[sx-.12,.6,sz-.213],[sx+.12,.6,sz-.213]);
  b.lathe([[.06,.78],[.06,CEILING]],0,'steel',fine?7:4,sx,sz+.04);b.lathe(fine?[[.07,2.5],[.07,4.0],[.15,4.0],[.02,4.16]]:[[.08,2.5],[.08,4.1]],0,'steel',fine?7:4,sx,sz+.04);
  const tz=south-SHELF.deep/2,tx=X(SHELF.u);b.box(tx,SHELF.y,tz,SHELF.w,.045,SHELF.deep,'wood');for(const e of fine?[-1,1]:[])b.beam([tx+e*.45,.42,south-.02],[tx+e*.45,SHELF.y-.03,south-SHELF.deep+.05],.05,.05,'steel',false);
  // The book lies open, the cup has lost a piece of its rim.
  const book=SHELF.y+.024;for(const e of [-1,1])b.quad('linen',[tx-.12+e*.09-.085,book+(e<0?.004:.022),tz+.12],[tx-.12+e*.09+.085,book+(e<0?.022:.004),tz+.12],[tx-.12+e*.09+.085,book+(e<0?.022:.004),tz-.12],[tx-.12+e*.09-.085,book+(e<0?.004:.022),tz-.12]);
  if(fine)for(let i=0;i<4;i++)level(b,'black',tx-.27+.006*i,tx-.15,tz-.08+i*.045,tz-.074+i*.045,book+.02);
  b.lathe(fine?[[.036,0],[.042,.09],[.028,.012]]:[[.036,0],[.042,.09]],book,'steel',fine?8:5,tx+.26,tz);if(fine)b.quad('black',[tx+.245,book+.065,tz-.0425],[tx+.225,book+.07,tz-.0405],[tx+.222,book+.092,tz-.041],[tx+.25,book+.092,tz-.043]);
  // The lamp hangs over the middle, and makes a square of light out of the door.
  const n=fine?7:5;if(fine)b.beam([o.x,2.24,0],[o.x,CEILING,0],.015,.015,'steel',false);b.lathe(fine?[[.075,1.98],[.095,2.06],[.075,2.15]]:[[.085,1.98],[.085,2.15]],0,'light',n,o.x,0);b.lathe([[.17,2.15],[.03,2.24]],0,'steel',n,o.x,0);b.lathe([[0,1.95],[.08,1.98]],0,'steel',n,o.x,0);
  for(const d of [-1,1]){
    alongX(b,'washiLit',o.x-.36,o.x+.36,1.32,1.84,d*(out+.02),d);
    if(fine){b.beam([o.x,1.3,d*(out+.03)],[o.x,1.86,d*(out+.03)],.04,.045,'steel',false);b.beam([o.x-.4,1.31,d*(out+.03)],[o.x+.4,1.31,d*(out+.03)],.09,.05,'steel');b.box(o.x,-.2,d*(o.c+.05),2*HALF+.3,.44,.3,'rock');}
  }
}
/** Between two huts the rock lies a step lower than their floors: trodden snow and gravel fill it up as far as one can walk,
 * and fall off beyond the ropes. */
function bank(b:Bench,x0:number,x1:number,fine:boolean){
  const n=fine?3:1,top=-.012,edge=(i:number)=>1.62+(i&1?.07:-.05);
  for(let i=0;i<n;i++){
    const a=x0+(x1-x0)*i/n,e=x0+(x1-x0)*(i+1)/n,za=edge(i),ze=edge(i+1);
    b.quad('rock',[a,top,za],[e,top,ze],[e,top,-ze],[a,top,-za]);
    b.quad('rock',[a,-.42,1.99],[e,-.42,1.99],[e,top,ze],[a,top,za]);b.quad('rock',[e,-.42,-1.99],[a,-.42,-1.99],[a,top,-za],[e,top,-ze]);
  }
}
/** Red poles in the snow, a rope from hut to hut at the height of a hand. */
function guide(b:Bench,x0:number,x1:number,fine:boolean){
  const points=[x0,x0+(x1-x0)*.25,x0+(x1-x0)*.75,x1],n=fine?2:1;
  for(const d of [-1,1]){
    for(const x of points.slice(1,3))b.beam([x,-.1,d*1.72],[x,1.5,d*1.72],.075,.075,'rust');
    for(let k=0;k<3;k++)for(let i=0;i<n;i++){const p=(f:number):P3=>[points[k]+(points[k+1]-points[k])*f,1.02-.42*f*(1-f),d*(!k&&!f||k===2&&f===1?1.5:1.72)];b.beam(p(i/n),p((i+1)/n),.032,.032,'rope',false);}
  }
}
function* huts(b:Bench,n:number,fine:boolean):Generator<void>{
  const row=hutsOf(n),detail=fine?2:1;
  for(const [k,o] of row.entries()){
    shell(b,o,REFUGE,detail);lodge(b,o,fine);for(const e of [-1,1])sign(b,o,e,signOf(k,row.length),fine);
    b.fixture(o.x,1.92,0,'#ffc184',5,'narabi-'+(k+1));if(k){guide(b,row[k-1].x+HALF,o.x-HALF,fine);bank(b,row[k-1].x+HALF,o.x-HALF,fine);}
    b.done();yield;
  }
  for(let x=-2*n;x<2*n;x+=4)level(b,'planks',x,x+4,-.62,.62,.008);
  b.done();
}

/** How many cells the plan has says which of the two rows it is. */
const same=(p:Placed)=>p.plan!==nested;
function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),fine=skin.fine&&!kit.mobile;
  if(same(p))yield* huts(b,p.plan.rows[0].length,fine);else yield* nest(b,skin,fine);
}

/** Paper with nothing burning behind it. */
const SHADE='#4b4336';
/** What the bells move: shades over the lamps, shutters, one chair; in the huts one blanket and the door of a stove. */
function movers(p:Placed):readonly MoverPart[]{
  if(same(p))return hutsOf(p.plan.rows[0].length).flatMap((o,k)=>[
    {part:'beam',key:'wood',size:[.44,.13,.36],group:'blanket'+k,at:[o.x+BUNK.u+.66,.61,-1.36+BUNK.deep/2],tint:'#4d2420',gloss:.95},
    {part:'beam',key:'steel',size:[.28,.27,.02],group:'stove'+k,at:[o.x+STOVE.u,.485,1.36-.24-.225]}]);
  const g=glow();
  return [...NEST.flatMap((o,k):MoverPart[]=>{
    const shutter:MoverPart={part:'beam',key:'wood',size:[1.02*o.s,(WINDOW.y1-WINDOW.y0+.02)*o.h,.03*o.s],group:'shutter'+k,at:[o.x,(WINDOW.y0+WINDOW.y1)/2*o.h,o.c+thick(o)+.075*o.s]};
    if(k===6)return [shutter,{part:'beam',key:'wood',size:[.008,g.tall+.004,g.w+.004],group:'shade6',at:[g.x-.006,g.y,0],tint:SHADE,gloss:.95}];
    const w=(ANDON.w+.012)*o.s,shade:MoverPart={part:'beam',key:'wood',size:[w,(ANDON.tall-.004)*o.h,w],group:'shade'+k,at:inRoom(o,ANDON.u,ANDON.d,ANDON.y),tint:SHADE,gloss:.95};
    // The fifth has its door where the others have their window.
    return k===4?[shade]:[shade,shutter];
  }),...seatParts(NEST[0]).map(({at,size},i):MoverPart=>({part:'beam',key:i?'wood':'red',size,group:'seat',at,tint:i?'#241a14':undefined,gloss:.9}))];
}

/** Which houses have a light after so many bells. At dusk the cat's house is dark and the matchbox is not; later the
 * light has come one house nearer, then it is in the last one that a man fits into, and then nowhere. */
const LIT:readonly (readonly boolean[])[]=[[1,1,1,1,1,0,1],[1,1,1,1,1,1,0],[0,0,0,0,1,0,0],[0,0,0,0,0,0,0]].map(r=>r.map(Boolean));
export const BOOK='一名、通過。異状なし',LATER='二名、通過。異状なし';
function nestRule(ctx:RuleContext):Rule{
  let bells=0;const light=(seconds:number)=>POWER.forEach((cd,k)=>ctx.power('narabi-'+(k+1),LIT[bells][k]?cd:0,seconds)),turnAt=inRoom(NEST[0],SEAT.u,SEAT.d,0);
  return {state:()=>bells,toll(n){bells=n;light(1);},reset(){bells=0;light(0);},
    pose(group,out){
      const k=Number(group.at(-1)),lit=LIT[bells][k];
      if(group==='seat'){if(bells<3)return;out[0]=out[10]=-1;out[12]=2*turnAt[0];out[14]=2*turnAt[2];}
      // Where a lamp burns the shade lies under the ground, and the shutter stands beside its window.
      else if(group.startsWith('shade')){if(lit)out[13]=-6;}
      else if(lit)out[12]=-1.06*NEST[k].s;
    }};
}
function hutRule(p:Placed,ctx:RuleContext):Rule{
  let bells=0;const reach=p.plan.rows[0].length*2+2,row=hutsOf(p.plan.rows[0].length),last=row.length-1,warm=row[Math.min(1,last)].x+BUNK.u;
  const glow=(seconds:number)=>ctx.power('narabi-'+(last+1),bells>2?1.6:5,seconds);
  return {state:()=>bells,toll(n){bells=n;if(n>2)glow(1);},reset(){bells=0;glow(0);},
    step(_dt,q,floor){
      if(floor>.5||Math.hypot(q.x-p.centre.x,q.z-p.centre.z)>reach)return null;const l=p.local(q.x,q.z);
      for(let k=0;k<row.length;k++)if(Math.abs(l.x-row[k].x-SHELF.u)<.7&&l.z>.05&&l.z<1.36){ctx.say(bells>1?LATER:BOOK,true);break;}
      return null;
    },
    pose(group,out){
      if(group==='blanket1'&&bells>0){
        // Spread over the bunk: the same piece of cloth, four times as long and a third as thick.
        const long=4.1,flat=.34,x=warm+.66;out[0]=long;out[5]=flat;out[10]=1.16;out[12]=warm-.02-x*long;out[13]=.565-.61*flat;out[14]=(1-1.16)*(-1.36+BUNK.deep/2);
      }else if(group==='stove'+last&&bells>2)out[12]=-.27;
    }};
}

const SHRINKING=['............','............','............','###.........','###.........','###.##......','###.##......','###.##.#....','###.##.#.#..','###.##.#.#.#','............','............'];
const EQUAL=['............','.##.........','.##.........','...##.......','...##.......','.....##.....','.....##.....','.......##...','.......##...','.........##.','.........##.','............'];
/** 入子の家 first; 同じ小屋 of 霧嶺 in its long and its short form after it. */
const kind:Kind={id:'narabi',name:stage=>stage==='mountain'?'同じ小屋':'入子の家',plans:[nested,row(9),row(5)],max:1,top:4.5,underDeck:true,tris:{high:4500,phone:2200,crown:0},
  mark:(stage:StageId)=>stage==='mountain'?EQUAL:SHRINKING,build,movers,rule:(p,ctx)=>same(p)?hutRule(p,ctx):nestRule(ctx)};
export default kind;
