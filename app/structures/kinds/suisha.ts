import * as THREE from 'three';
import {ALL,NX,NY,NZ,PX,PY,PZ} from '../../static-batch.ts';
import {belowUpperDeck} from '../../ground-clearance.ts';
import type {Kit} from '../../build-kit.ts';
import type {Position} from '../../movement.ts';
import type {StageId} from '../../stage-profile.ts';
import type {MaterialKey} from '../../world-materials.ts';
import {bench,type Bench,type P3} from '../joinery.ts';
import {box,floorAt,openMouths,plan} from '../plan.ts';
import type {MoverPart} from '../movers.ts';
import type {Kind,Placed,Rule,RuleContext,Skin} from '../types.ts';

const S=[-1,1] as const,UPRIGHT=ALL&~PY&~NY;
/** Middle of the wheel in metres of the structure; its disc faces the passage. */
export const AXIS={x:0,y:1.9,z:2.4} as const;
const RADIUS=2.1,PADDLES=16;
const WHEEL='wheel',BACKWARDS='wheel-back';
/** Seven turns a minute, and so a paddle every .54 s: the beat that the sound of the wheel keeps. */
export const TURN=60/7,PADDLE=TURN/PADDLES;
/** Within so many metres steps, doors and slams carry a quarter as far. Voices, bells and light are not drowned. */
export const HUSH=14,HUSHED=.25;
/** The round place where the water is loud, laid out in strips: the zones of a plan are rectangles. */
const drowned=()=>Array.from({length:HUSH},(_,i)=>{const z=i*2-HUSH,half=Math.sqrt(HUSH*HUSH-(z+1)**2);return [AXIS.x-half,AXIS.z+z,AXIS.x+half,AXIS.z+z+2] as const;});
const house=plan({rows:['ooo','###'],mouths:[[0,0,2],[2,0,0],[1,0,3]],need:2,stub:1,outer:(i,_,to)=>i===1&&to===1?'rail':'wall',boxes:[box(3.6,-3.2,2.4,.9,1.1)],zones:[{kind:'hush',value:HUSHED,rects:drowned()}]});

// ---- Rule --------------------------------------------------------------------------------------------------------------
/** Second step, switched off until people have shown that the first one is too weak: open the sluice, and for a while the
 * whole quarter hears next to nothing of you, but somebody comes to see who did it. */
export const SLUICE:boolean=false;
/** Seconds open and seconds to fill again; metres that it drowns and that a step still carries meanwhile; who is called. */
export const FLOOD={open:40,refill:75,reach:40,cap:14,call:70} as const;
export function wheelRule(p:Placed,ctx:RuleContext,sluice=SLUICE):Rule{
  const axis=p.point(AXIS.x,AXIS.z);let clock=0,open=0,refill=0;
  const prompt=(at:Position,floor:number)=>{if(!sluice||open>0||refill>0||floor>.5)return '';const l=p.local(at.x,at.z);return Math.abs(l.x)<1.6&&l.z>-1.6&&l.z<0?'樋をあける':'';};
  return {
    state:()=>open>0?1:0,prompt,
    use(at,floor){if(!prompt(at,floor))return false;open=FLOOD.open;ctx.hear(axis,{radius:FLOOD.call,limit:1,cause:'sluice'});return true;},
    step(dt){
      // One bad reading of the clock would stop the wheel for the rest of the night: what is no angle stays none.
      if(!(dt>0&&dt<Infinity))return null;
      clock=(clock+dt*(open>0?1.6:1))%TURN;
      if(open>0){open-=dt;if(open<=0)refill=FLOOD.refill;}else if(refill>0)refill-=dt;
      return null;
    },
    /** Turned about its own axle, not carried round the middle of the house. Where time is out of joint it runs the other way. */
    pose(group,out){
      if(group!==WHEEL&&group!==BACKWARDS)return;
      const a=(group===WHEEL?1:-1)*clock/TURN*Math.PI*2,c=Math.cos(a),s=Math.sin(a);out[0]=c;out[1]=s;out[4]=-s;out[5]=c;out[12]=AXIS.x*(1-c)+AXIS.y*s;out[13]=AXIS.y*(1-c)-AXIS.x*s;
    },
    reset(){open=refill=0;},
  };
}

// ---- What turns --------------------------------------------------------------------------------------------------------
type Works='mill'|'pump'|'sluice'|'organ'|'bellows'|'fan'|'cooler'|'boiler';
const WORKS:Record<StageId,Works>={shrine:'mill',error:'mill',outer:'pump',abyss:'sluice',circus:'organ',orchestra:'bellows',mountain:'fan',parallel:'cooler',ultrareal:'boiler'};
type Key=MoverPart['key'];
/** The wheel, and the water on it. In every place it is as large and as slow, so that it is known again at once. */
export function wheelParts(skin:Skin):readonly MoverPart[]{
  const works=WORKS[skin.stage],{fine}=skin,group=skin.stage==='error'?BACKWARDS:WHEEL,out:MoverPart[]=[];
  /** A part that stands `r` from the axle in the direction `a`; `size` is radial, along the rim, along the axle. */
  const arm=(key:Key,a:number,r:number,dz:number,size:P3,more:Partial<MoverPart>={},twist=0)=>out.push({part:'beam',key,size,at:[AXIS.x+Math.cos(a)*r,AXIS.y+Math.sin(a)*r,AXIS.z+dz],turn:[twist,0,a],group,...more});
  const rim=(key:Key,r:number,n:number,dz:number,high:number,thick:number,more:Partial<MoverPart>={})=>{for(let i=0;i<n;i++)arm(key,(i+.5)/n*Math.PI*2,r*Math.cos(Math.PI/n),dz,[high,2*(r+high/2)*Math.sin(Math.PI/n)+.01,thick],more);};
  const spokes=(key:Key,n:number,dz:number,r:number,w:number,more:Partial<MoverPart>={})=>{for(let i=0;i<n;i++)arm(key,i/n*Math.PI,0,dz+(i%2-.5)*.004,[2*r,w,w*.62],more);};
  const axle=(key:Key,w:number,long=1.5)=>{for(const a of [0,Math.PI/4])arm(key,a,0,0,[w,w,long+(a?.004:0)],{gloss:.35});};
  const wet={gloss:.30,tint:'#2c241b'},soaked={gloss:.24,tint:'#241f19'};
  if(works==='fan'||works==='cooler'||works==='pump'){
    // Blades: few and broad where it blows, many and narrow where it is blown.
    const n=works==='fan'?6:works==='cooler'?8:14,wide=works==='fan'?.86:works==='cooler'?.62:.42,key:Key=works==='cooler'?'wood':'steel';
    for(let i=0;i<n;i++)arm(key,i/n*Math.PI*2,1.18,0,[1.62,wide,.035],works==='cooler'?{}:{look:'plates'},.62);
    if(works==='pump')rim('steel',1.5,14,.1,.05,.03);else rim(key,.42,8,-.1,.12,.3);
    for(let i=0;i<4;i++)arm('steel',i*Math.PI/4+.1,0,.16,[1.1,.1,.07]);axle('steel',.24);
    if(works==='pump')water(out,skin);return out;
  }
  if(works==='organ'){
    // The barrel that knows the tune: brass pins on painted wood, and a wheel to keep it going.
    out.push({part:'lathe',shape:'barrel',key:'wood',size:[2.5,.62,2.5],at:[AXIS.x,AXIS.y,AXIS.z+.12],turn:[Math.PI/2,0,0],group,gloss:.45});
    rim('red',1.92,16,-.3,.24,.09);spokes('gold',4,-.34,1.85,.11);for(let i=0;i<(fine?14:6);i++){const a=i*2.399;arm('gold',a,1.27,.12+((i*7)%5-2)*.11,[.10,.035,.035]);}
    axle('steel',.2);return out;
  }
  if(works==='bellows'||works==='boiler'){
    const key:Key=works==='boiler'?'steel':'wood';rim(key,1.92,18,0,.34,.24,works==='boiler'?{tint:'#4d2420',gloss:.42}:{});
    if(fine)rim('gold',2.075,18,0,.035,.26);spokes(key,3,0,1.8,.2,works==='boiler'?{tint:'#4d2420',gloss:.42}:{});axle('steel',.34);
    // The crank on its face, by which one sees from the far end of the hall that it turns.
    arm('gold',.3,.78,-.26,[.16,.16,.34]);return out;
  }
  const rust=works==='sluice';
  for(let i=0;i<PADDLES;i++){const a=i/PADDLES*Math.PI*2;
    arm(rust?'steel':'wood',a,1.80,0,[.60,.04,.74],rust?{look:'plates',gloss:.4}:i%5===3?{gloss:.4,tint:'#4a3a28'}:soaked);
    if(rust&&fine)arm('red',a+.13,2.04,0,[.04,.44,.74],{gloss:.5});}
  for(const dz of fine&&!rust?[-.38,.38]:[-.38]){rim(rust?'red':'wood',1.78,16,dz,.26,.055,rust?{}:wet);}
  spokes(rust?'red':'wood',4,-.39,1.86,.13,rust?{}:wet);if(fine&&!rust)spokes('wood',4,.39,1.86,.13,wet);
  axle(rust?'steel':'wood',.34);water(out,skin);return out;
}
/** Falling water: from the lip of the trough on to the paddles, and over the side of them down into the pit. */
function water(out:MoverPart[],skin:Skin){
  // Upside down it runs up.
  const up=skin.stage==='error'?Math.PI:0,sheet=(size:P3,at:P3,turn:P3)=>out.push({part:'beam',key:'steel',look:'stream',size,at,turn:[turn[0],turn[1],up],group:'water',gloss:.12});
  sheet([.62,1.05,.03],[-1.32,3.10,AXIS.z],[0,Math.PI/2,0]);sheet([.70,3.75,.03],[-1.66,1.62,AXIS.z-.44],[0,0,0]);
}

// ---- The house ---------------------------------------------------------------------------------------------------------
type Dress={post:MaterialKey;wall:MaterialKey;inner:MaterialKey;dado:MaterialKey;roof:MaterialKey;floor:MaterialKey;kerb:MaterialKey;pit:MaterialKey;lamp:string;/** behind the wheel, where it differs: against a cold way the warm one draws the eye */back?:string;glow:MaterialKey};
const MILL:Dress={post:'dark',wall:'planks',inner:'plaster',dado:'wood',roof:'tile',floor:'planks',kerb:'stone',pit:'stone',lamp:'#ffb469',glow:'light'};
const DRESSES:Record<StageId,Dress>={shrine:MILL,error:MILL,
  outer:{...MILL,post:'wood',roof:'roofMetal',inner:'planks'},
  abyss:{...MILL,post:'rust',wall:'concrete',inner:'concrete',dado:'rust',roof:'roofMetal',floor:'concrete',kerb:'concrete',pit:'concrete',lamp:'#a4cfc2',back:'#ffa860',glow:'coolLight'},
  circus:{...MILL,post:'circusBrass',wall:'circusRed',inner:'circusIvory',dado:'circusPaint',roof:'circusRed',kerb:'circusPaint',pit:'circusDark',lamp:'#ffcb8c'},
  orchestra:{...MILL,wall:'wood',inner:'wood',dado:'dark',roof:'roofMetal',kerb:'dark',pit:'dark',lamp:'#ffbe85'},
  mountain:{...MILL,post:'rust',wall:'planks',inner:'planks',dado:'rust',roof:'roofMetal',kerb:'concrete',pit:'concrete'},
  parallel:{...MILL,wall:'plaster',dado:'plaster',roof:'plaster',floor:'parallelTiles',kerb:'plaster',pit:'plaster',lamp:'#dfe9e6',glow:'coolLight'},
  ultrareal:{...MILL,wall:'plaster',roof:'roofMetal',floor:'parallelTiles',kerb:'concrete',pit:'concrete',lamp:'#e8bd86'}};
const EAVE=4.95,RIDGE=5.32;
/** Underside of the roof: steep in the middle, flatter over the eaves. */
const pitch=(z:number)=>{const d=Math.abs(z);return d<2.6?RIDGE-d*.46:RIDGE-1.196-(d-2.6)*.30;};

/** Upright surfaces, named by the side from which they are seen. */
function faces(b:Bench){
  const z=(key:MaterialKey,x0:number,x1:number,y0:number,y1:number,at:number,s:number,y2=y1)=>{const [l,r,a,c]=s>0?[x0,x1,y1,y2]:[x1,x0,y2,y1];b.quad(key,[l,y0,at],[r,y0,at],[r,c,at],[l,a,at],[[l,y0,at],[l,y0+1,at]]);};
  const x=(key:MaterialKey,z0:number,z1:number,y0:number,y1:number,at:number,s:number,y2=y1)=>{const [l,r,a,c]=s>0?[z1,z0,y2,y1]:[z0,z1,y1,y2];b.quad(key,[at,y0,l],[at,y0,r],[at,c,r],[at,a,l],[[at,y0,l],[at,y0+1,l]]);};
  return {x,z};
}
type Faces=ReturnType<typeof faces>;

/** Over this height the light map counts a point as outdoors: pale walls would stand there in the moon, as if the roof were
 * open. So everything above it is boarded dark. */
const SOOT=4.5;
/** The passage as one walks it: walls with a dado, posts, and the opening towards the wheel. */
function passage(b:Bench,f:Faces,d:Dress,p:Placed,fine:boolean,top:(z:number)=>number,open:(i:number,to:number)=>boolean){
  for(let i=0;i<3;i++){const c=(i-1)*4,x0=c-2,x1=c+2,side=i-1;if(!floorAt(p,i,0))continue;
    b.box(c,-.06,-2,4,.12,4,d.floor,d.floor==='planks'?ALL:PY);
    if(side){f.z(d.dado,x0,x1,0,1.15,-.2,-1);f.z(d.inner,x0,x1,1.15,Math.min(SOOT,top(0)),-.2,-1);if(top(0)>SOOT)f.z('dark',x0,x1,SOOT,top(0),-.2,-1);b.box(c,1.17,-.24,4,.09,.09,d.post,NZ|PY|NY);b.box(c,.09,-.24,4,.18,.08,d.post,NZ|PY);}
    if(!open(i,3)){f.z(d.dado,x0,x1,0,1.15,-3.8,1);f.z(d.inner,x0,x1,1.15,top(-3.8),-3.8,1);b.box(c,1.17,-3.76,4,.09,.09,d.post,PZ|PY|NY);b.box(c,.09,-3.76,4,.18,.08,d.post,PZ|PY);}
    // Where the next cell has lost its lane it is boarded up.
    for(const s of S)if((i+s<0||i+s>2)?!open(i,s>0?0:2):!floorAt(p,i+s,0)){f.x(d.dado,-4,0,0,1.15,c+s*1.8,-s);if(top(0)>SOOT){f.x(d.inner,-4,0,1.15,3.3,c+s*1.8,-s);f.x('dark',-4,0,3.3,top(-4),c+s*1.8,-s,top(0));}else f.x(d.inner,-4,0,1.15,top(-4),c+s*1.8,-s,top(0));b.box(c+s*1.76,1.17,-2,.09,.09,4,d.post,(s>0?NX:PX)|PY|NY);}
  }
  if(fine)for(const s of S)if(floorAt(p,s+1,0)){b.box(s*4,top(-.2)/2,-.22,.16,top(-.2),.12,d.post,UPRIGHT&~PZ);if(!open(s+1,3))b.box(s*4,top(-3.8)/2,-3.78,.16,top(-3.8),.12,d.post,UPRIGHT&~NZ);b.box(s*4,2.42,-.23,4,.13,.07,d.post,NZ|PY|NY);if(!open(s+1,3))b.box(s*4,2.42,-3.77,4,.13,.07,d.post,PZ|PY|NY);}
  for(const x of [-2,2]){b.box(x,top(-.2)/2,-.2,.26,top(-.2),.26,d.post,UPRIGHT);b.box(x,top(-3.8)/2,-3.84,.22,top(-3.8),.22,d.post,UPRIGHT);}
  // Tie beams with a king post: under them one walks, over them it is dark.
  if(fine)for(const x of [-2,2]){b.box(x,3.42,0,.22,.26,7.8,d.post,ALL&~PZ&~NZ);if(top(0)>4.6){b.box(x,(3.55+top(0))/2,0,.18,top(0)-3.55,.18,d.post,UPRIGHT);for(const s of S)b.beam([x,3.55,s*2.7],[x,top(0)-.35,s*.12],.12,.14,d.post,false);}}
  b.box(0,3.2,-.2,4,.24,.24,d.post,ALL&~PX&~NX);
}
/** Kerb, rail and the walls of the pit in which the wheel hangs. */
function pit(b:Bench,f:Faces,d:Dress,fine:boolean,top:(z:number)=>number,wet:boolean){
  b.box(0,.16,-.02,4,.32,.36,d.kerb,ALL&~NY&~PX&~NX);for(const y of fine?[.64,.95]:[.95])b.box(0,y,-.04,4,.085,.09,d.post,ALL&~PX&~NX);for(const x of fine?[-1,0,1]:[0])b.box(x,.62,-.04,.09,.62,.09,d.post,UPRIGHT);
  for(const s of S){f.x(d.pit,.1,3.86,-.8,.9,s*1.98+s*.32,-s);f.x(d.dado,.1,3.86,.9,top(.1),s*1.98+s*.32,-s,top(3.86));}
  f.z(d.pit,-2.3,2.3,-.8,.9,3.86,-1);f.z(d.dado,-2.3,2.3,.9,top(3.86),3.86,-1);
  if(wet)b.quad('water',[-2.3,-.32,3.86],[2.3,-.32,3.86],[2.3,-.32,.1],[-2.3,-.32,.1]);else b.quad(d.floor==='planks'?'stone':d.floor,[-2.3,-.3,3.86],[2.3,-.3,3.86],[2.3,-.3,.1],[-2.3,-.3,.1]);
  f.z(d.pit,-2.3,2.3,-.8,0,.12,1);
  // The bearings carry the axle on two sills across the pit.
  for(const z of [AXIS.z-.68,AXIS.z+.68]){b.box(0,1.60,z,4.5,.19,.2,d.post,ALL&~PX&~NX);b.box(0,1.86,z,.52,.36,.24,'steel',ALL&~NY);if(fine)for(const s of S)b.beam([s*1.55,-.4,z],[s*.5,1.48,z],.16,.16,d.post,false);}
}
/** What one sees of it from the lanes and over the walls. */
function outside(b:Bench,f:Faces,d:Dress,fine:boolean,top:(z:number)=>number,open:(i:number,to:number)=>boolean){
  const lay=(z:number)=>top(z)+.02,row=(s:number,x0:number,x1:number)=>{
    f.z(d.wall,x0,x1,.3,lay(4.1),s*4.12,s);b.box((x0+x1)/2,.13,s*4.2,x1-x0,.4,.3,d.kerb,(s>0?PZ:NZ)|PY);
    if(fine)for(let x=Math.ceil(x0)+.0;x<=x1-.3;x++)b.box(x+.02,1.95,s*4.145,.07,3.3,.05,d.post,(s>0?PZ:NZ)|PX|NX);
  };
  row(1,-6.1,0);row(1,0,6.1);for(let i=0;i<3;i++)if(!open(i,3))row(-1,i?i*4-6:-6.1,i===2?6.1:i*4-2);
  for(const x of [-4,4]){f.z(d.glow,x-.75,x+.75,1.55,2.75,4.14,1);b.box(x,1.48,4.2,1.8,.12,.16,d.post,PZ|PY|NY);b.box(x,2.80,4.2,1.8,.12,.16,d.post,PZ|PY|NY);if(fine)b.lattice([x-.75,1.55,4.19],[x+.75,1.55,4.19],1.2,.15,.06,d.post,true);else for(const u of S)b.box(x+u*.3,2.15,4.18,.09,1.2,.05,d.post,PZ);}
  if(open(1,3)){b.box(0,3.12,-4.02,4,.3,.36,d.post,ALL&~PX&~NX);f.z(d.wall,-2,2,3.27,lay(4.1),-4.12,-1);f.z(d.inner,-2,2,3.27,top(3.9),-3.86,1);}
  for(const s of S){const at=s*6.1,mouth=open(s+1,s>0?0:2),out=s>0?PX:NX;
    f.x(d.wall,0,4.12,.3,lay(0),at,s,lay(4.1));b.box(s*6.18,.13,2.1,.3,.4,4.3,d.kerb,out|PY);
    if(mouth){f.x(d.wall,-4.12,0,3.3,lay(4.1),at,s,lay(0));f.x(top(0)>SOOT?'dark':d.inner,-4,0,3.3,top(4),s*5.86,-s,top(0));b.box(s*5.98,3.18,-2,.38,.28,4.1,d.post,ALL&~PZ&~NZ);
      // A small lamp on the post of the way in, so that one finds it from across the water. It shines, but lights nothing.
      b.box(s*6.36,2.36,-.2,.2,.34,.2,d.back?'light':d.glow,UPRIGHT);for(const y of [2.17,2.55])b.box(s*6.36,y,-.2,.26,.045,.26,d.post);b.box(s*6.26,2.62,-.2,.26,.04,.05,d.post,ALL&~(s>0?NX:PX));}
    else{f.x(d.wall,-4.12,0,.3,lay(4.1),at,s,lay(0));b.box(s*6.18,.13,-2.1,.3,.4,4.2,d.kerb,out|PY);}
    for(const z of [-4.02,0,4.02])b.box(s*6.02,lay(z)/2,z,.3,lay(z),.3,d.post,UPRIGHT);
    if(fine){b.box(s*6.15,3.42,2.05,.09,.2,4.1,d.post,out|PY|NY);for(const z of [1.05,2.05,3.05])b.box(s*6.125,1.85,z,.05,3.1,.07,d.post,out|PZ|NZ);}
  }
}
function roof(b:Bench,d:Dress,fine:boolean){
  const END=6.75,wood:MaterialKey=d.post==='rust'||d.post==='circusBrass'?d.roof:'wood',steps=fine?[0,1.3,2.6,3.8,EAVE]:[0,2.6,EAVE],thick=.16;
  for(const s of S){
    for(let k=0;k+1<steps.length;k++)for(let g=0;g<(fine?4:2);g++){
      const n=fine?4:2,x0=-END+2*END*g/n,x1=x0+2*END/n,[a,c]=s>0?[x0,x1]:[x1,x0],z0=steps[k],z1=steps[k+1],lap=fine?.045:0,y0=pitch(z0)+thick,y1=pitch(z1)+thick+lap;
      b.quad(d.roof,[a,y1,s*z1],[c,y1,s*z1],[c,y0,s*z0],[a,y0,s*z0],[[a,y1,s*z1],[a,y0,s*z0]]);
      if(fine&&k+2<steps.length)b.quad(d.roof,[a,y1-lap-.01,s*z1],[c,y1-lap-.01,s*z1],[c,y1,s*z1],[a,y1,s*z1]);
    }
    // Boarded underside: seen from the passage over the ties and from the lane under the eaves.
    for(const [z0,z1] of [[0,2.6],[2.6,EAVE]] as const)for(const h of S){const x0=h<0?-END:0,x1=h<0?0:END,[a,c]=s>0?[x1,x0]:[x0,x1];b.quad(wood,[a,pitch(z1),s*z1],[c,pitch(z1),s*z1],[c,pitch(z0),s*z0],[a,pitch(z0),s*z0],[[a,pitch(z1),s*z1],[a,pitch(z0),s*z0]]);}
    for(const h of S)b.beam([h*3.375-3.375,pitch(EAVE)+.07,s*EAVE],[h*3.375+3.375,pitch(EAVE)+.07,s*EAVE],.07,.2,d.post);
    for(const x of [-END,END]){b.beam([x,pitch(EAVE)+.08,s*EAVE],[x,pitch(2.6)+.08,s*2.6],.09,.26,d.post,false);b.beam([x,pitch(2.6)+.08,s*2.6],[x,RIDGE+.10,0],.09,.26,d.post,false);}
    if(fine)for(let i=0;i<9;i++){const x=-6+i*1.5;if(s<0)b.beam([x,pitch(2.9)-.07,-2.9],[x,RIDGE-.10,0],.08,.13,wood,false,false);b.beam([x,pitch(2.9)-.07,s*2.9],[x,pitch(EAVE-.12)-.07,s*(EAVE-.12)],.08,.13,wood,true,false);}
  }
  for(const h of S)b.box(h*3.42,RIDGE+.22,0,6.84,.24,.34,d.roof==='tile'?'tile':d.post,ALL&~NY&~(h>0?NX:PX));
}

// ---- Works: what the wheel is there for ----------------------------------------------------------------------------------
/** The trough that feeds the wheel, and in the passage a mill that has ground nothing for years. */
function trough(b:Bench,d:Dress,fine:boolean){
  const wood:MaterialKey=d.kerb==='concrete'?'rust':'wood';
  b.beam([-2.3,3.66,AXIS.z],[-1.30,3.60,AXIS.z],.74,.05,wood);for(const s of S)b.beam([-2.3,3.78,AXIS.z+s*.37],[-1.24,3.72,AXIS.z+s*.37],.05,.28,wood);
  b.quad('water',[-2.3,3.77,AXIS.z+.35],[-1.30,3.71,AXIS.z+.35],[-1.30,3.71,AXIS.z-.35],[-2.3,3.77,AXIS.z-.35]);
  if(fine){b.box(-1.95,2.6,AXIS.z+.5,.12,2.1,.12,d.post,UPRIGHT);b.beam([-2.28,2.8,AXIS.z-.37],[-1.6,3.58,AXIS.z-.37],.09,.1,d.post,false);}
}
function stones(b:Bench,fine:boolean){
  const x=3.45,z=-3.18,n=fine?16:9;b.box(3.6,.24,-3.2,2.4,.48,.86,'wood',ALL&~NY&~NZ);
  b.lathe([[.42,0],[.42,.24],[.40,.26],[.06,.26]],.48,'stone',n,x,z);b.lathe([[.38,0],[.40,.03],[.40,.26],[.33,.31],[.12,.27],[.09,.2]],.75,'stone',n,x,z);b.beam([x-.12,.98,z+.3],[x+.02,1.05,z+.62],.05,.05,'wood');
  // Sacks that have settled into each other.
  for(const [u,v,k,h] of [[4.45,-3.3,.27,.62],[2.68,-3.28,.25,.55],...(fine?[[4.28,-2.98,.2,.44]]:[])] as const)b.lathe([[k*.86,0],[k,h*.3],[k*.92,h*.66],[k*.4,h*.88],[k*.5,h]],.48,'rope',fine?9:6,u,v);
}
/** Along the way in: what a wheel wright leaves behind. Three spare paddles, a coil of rope, a straw cape on its peg. */
function spares(b:Bench,fine:boolean){
  for(const [x,l,k] of [[-5.15,1.05,.20],[-4.78,1.12,.24],[-4.45,.98,.17],...(fine?[[-5.5,1.6,.26]]:[])] as const){const a=[x,.02,-.36-k] as P3,e=[x+.03,l,-.30] as P3;b.beam(a,e,x<-5.4?.09:.30,.05,'wood');}
  if(!fine)return;
  b.box(-3.0,1.86,-.29,.05,.05,.16,'steel');for(let i=0;i<8;i++){const a=i/8*Math.PI*2,c=(i+1)/8*Math.PI*2,p=(t:number):P3=>[-3.0+Math.cos(t)*.19,1.66+Math.sin(t)*.23,-.30];b.beam(p(a),[p(c)[0]+.001,p(c)[1],p(c)[2]],.07,.06,'rope',false);}
  // Three layers of straw, each stalk bundle ending where it likes.
  for(const [y0,y1,w0,w1,out] of [[2.05,1.50,.10,.36,.12],[1.74,1.10,.30,.42,.17],[1.34,.66,.36,.47,.21]] as const)for(let i=0;i<6;i++){
    const u=(k:number,w:number)=>-5.0+w*(k/3-1),z=(k:number,o:number)=>-3.78+o*(1-.5*((k-3)/3)**2),end=y1-.09*((i*5)%3)+.05;
    b.quad('tatami',[u(i,w1),end,z(i,out+.04)],[u(i+.94,w1),end+.03,z(i+1,out+.04)],[u(i+1,w0),y0,z(i+1,out-.05)],[u(i,w0),y0,z(i,out-.05)],[[u(i,w0),y0,-3.7],[u(i,w0),y1,-3.7]]);}
}
/** A square mouth in a sheet of boards or tin, in which something round turns. */
function shroud(b:Bench,key:MaterialKey,trim:MaterialKey,fine:boolean){
  const n=fine?20:12,z=1.80,R=2.16,edge=(a:number):[number,number]=>{const c=Math.cos(a),s=Math.sin(a),k=2.3/Math.max(Math.abs(c),Math.abs(s));return [c*k,s*k];};
  for(let i=0;i<n;i++){const a=i/n*Math.PI*2,e=(i+1)/n*Math.PI*2,p=edge(a),q=edge(e),at=(x:number,y:number,w=z):P3=>[x,AXIS.y+y,w],r=(t:number,w=z):P3=>at(Math.cos(t)*R,Math.sin(t)*R,w);
    b.quad(key,r(a),r(e),at(...q),at(...p));b.quad(trim,r(e),r(a),r(a,2.95),r(e,2.95));}
  if(!fine)return;
  for(const r of [.62,1.34])for(let i=0;i<8;i++){const a=i/8*Math.PI*2,e=(i+1)/8*Math.PI*2;b.beam([Math.cos(a)*r,AXIS.y+Math.sin(a)*r,1.74],[Math.cos(e)*r+.001,AXIS.y+Math.sin(e)*r,1.74],.02,.03,trim,false,false);}
  for(let i=0;i<4;i++){const a=i*Math.PI/4;b.beam([-Math.cos(a)*2.2,AXIS.y-Math.sin(a)*2.2,1.72],[Math.cos(a)*2.2+.001,AXIS.y+Math.sin(a)*2.2,1.72],.03,.04,trim,false,false);}
}
function boiler(b:Bench,fine:boolean){
  // It lies in the wall behind the mill's place and still holds pressure.
  const n=fine?14:8,g=new THREE.CylinderGeometry(.44,.44,2.3,n).rotateZ(Math.PI/2).translate(3.6,.62,-3.2);b.geometry(g,'rust');
  for(const x of [2.75,3.6,4.45]){const r=new THREE.CylinderGeometry(.47,.47,.07,n,1,false).rotateZ(Math.PI/2).translate(x,.62,-3.2);b.geometry(r,'steel');}
  for(const [x,r] of [[2.9,.09],[4.2,.13]] as const){b.post(x,-3.3,1.0,3.3,r,x<3?'gold':'steel',false,fine?9:6);b.beam([x,3.3,-3.3],[x,3.3,3.2],r*1.8,r*1.8,x<3?'gold':'steel',false);}
  b.lathe([[0,0],[.13,0],[.13,.05],[0,.05]],1.10,'gold',10,3.6,-2.95);b.box(3.6,.6,-2.76,.44,.44,.05,'black',PZ|PX|NX|PY);b.box(3.6,.56,-2.735,.30,.10,.02,'light',PZ);
}
function organ(b:Bench,fine:boolean){
  const n=fine?13:7;b.box(0,.3,3.55,4.2,1.5,.5,'circusPaint',NZ|PY);
  for(let i=0;i<n;i++){const x=-2+4*(i+.5)/n,m=Math.abs(x)/2;b.post(x,3.52,1.05,2.5+1.35*m*m,.115,'circusBrass',false,fine?8:6);}
  b.box(3.6,.5,-3.2,2.3,1.0,.8,'circusPaint',ALL&~NY&~NZ);b.box(3.6,1.03,-3.2,2.4,.07,.9,'circusBrass',ALL&~NZ);for(let i=0;i<(fine?3:1);i++)b.box(2.85+i*.75,.52,-2.79,.5,.62,.03,'circusIvoryPaint',PZ);
}
/** Three lungs of leather and board. They stand at three heights, as if one of them had just breathed out. */
function bellows(b:Bench,fine:boolean){
  for(const [i,h] of [.92,.5,1.24].entries()){const x=-1.45+i*1.45,z=3.35,n=fine?5:3,y0=.55;b.box(x,y0-.05,z,1.25,.1,.9,'dark');
    for(let k=0;k<n;k++){const a=y0+h*k/n,m=y0+h*(k+.5)/n,e=y0+h*(k+1)/n;b.quad('circusRed',[x+.58,a,z-.40],[x-.58,a,z-.40],[x-.52,m,z-.30],[x+.52,m,z-.30]);b.quad('circusRed',[x+.52,m,z-.30],[x-.52,m,z-.30],[x-.58,e,z-.40],[x+.58,e,z-.40]);}
    b.box(x,y0+h+.05,z,1.25,.1,.9,'wood',ALL&~NY);b.box(x,y0+h+.17,z,.34,.14,.3,'stone',ALL&~NY);b.post(x,3.72,y0+h,3.4,.07,'gold',false,6);}
  b.box(3.6,.42,-3.2,2.3,.84,.8,'dark',ALL&~NY&~NZ);for(let i=0;i<(fine?9:5);i++){const w=2.1/(fine?9:5),x=2.55+w*(i+.5),h=.95+.8*Math.abs(Math.sin(i*1.3));b.post(x,-3.3,.84,.84+h,w*.40,'steel',false,fine?8:6);}
}
function crates(b:Bench,key:MaterialKey,trim:MaterialKey){for(const [x,w,h] of [[3.1,1.3,1.06],[4.3,.95,.78]] as const){b.box(x,h/2,-3.22,w,h,.8,key,ALL&~NY&~NZ);b.box(x,h*.5,-2.81,w-.12,.08,.03,trim,PZ|PY|NY);}}

function* build(kit:Kit,p:Placed,skin:Skin):Generator<void>{
  const b=bench(kit,p.centre.x,p.centre.z,p.turn),f=faces(b),d=DRESSES[skin.stage],works=WORKS[skin.stage],{fine}=skin,wet=works==='mill'||works==='pump'||works==='sluice';
  const flat=belowUpperDeck(p.centre.x-7,p.centre.x+7,p.centre.z-7,p.centre.z+7),top=flat?()=>4.3:pitch,mouths=openMouths(p),open=(i:number,to:number)=>mouths.some(m=>m[0]===i&&m[2]===to);
  passage(b,f,d,p,fine,top,open);b.done();yield;
  pit(b,f,d,fine,top,wet);
  if(wet)trough(b,d,fine);
  if(works==='fan'||works==='cooler')shroud(b,d.dado,works==='fan'?'steel':'paper',fine);
  else if(works==='organ')organ(b,fine);else if(works==='bellows')bellows(b,fine);
  if(floorAt(p,2,0)){if(works==='mill'||works==='pump')stones(b,fine);else if(works==='boiler')boiler(b,fine);else if(wet||works==='fan'||works==='cooler')crates(b,d.dado,d.post);}
  if(floorAt(p,0,0)&&(works==='mill'||works==='pump')&&!open(0,3))spares(b,fine);
  // One lamp for the way, one behind the spokes: that is the picture.
  const hang=(x:number,y:number,z:number,k:number,glow=d.glow)=>{b.box(x,y,z,.24*k,.36*k,.24*k,glow,UPRIGHT);for(const s of S)b.box(x,y+s*.2*k,z,.30*k,.045,.30*k,d.post);b.box(x,(y+.2+top(z))/2,z,.022,top(z)-y-.2,.022,d.post,UPRIGHT);};
  hang(0,2.9,-2,1);b.fixture(0,2.9,-2,d.lamp,6);hang(1.35,2.62,3.42,1.15,d.back?'light':d.glow);b.fixture(1.35,2.62,3.42,d.back??d.lamp,4.5);b.done();yield;
  outside(b,f,d,fine,top,open);
  if(flat)for(const x of S){b.box(x*3.3,4.36,0,6.6,.12,9.2,d.roof,ALL&~(x>0?NX:PX));}else roof(b,d,fine);
  b.done();
}

const MARK=['....####....','..##.##.##..','.#.#.##.#.#.','.##..##..##.','#..#.##.#..#','############','############','#..#.##.#..#','.##..##..##.','.#.#.##.#.#.','..##.##.##..','....####....'];
const kind:Kind={id:'suisha',name:()=>'水車小屋',plans:[house],max:1,top:5.7,underDeck:true,tris:{high:3500,phone:1500,crown:600},mark:()=>MARK,build,movers:(_,skin)=>wheelParts(skin),rule:wheelRule};
export default kind;
