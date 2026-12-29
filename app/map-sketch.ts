import type {CorridorPlan,Motif} from './corridor-plans.ts';
import {HALF,SPAN,cellIndex,type Ink} from './ink-map.ts';
import type {MapSkin} from './ink-raster.ts';
import type {Movers} from './movers.ts';
import type {Relief} from './relief.ts';
/** What stands on the sheet between the walls of the corridors: water, moss, trees, gates, columns, moons and the names of the houses. Everything here has cells whose ink lets it appear, so the sheet
 * never tells more than the visitor has seen. Pure but for the two functions that paint, and those get their canvas from `ink-raster.ts`. */
export type SketchMark={kind:'torii'|'column'|'grove'|'moon'|'gate'|'step'|'court';/** In cells. */x:number;z:number;/** The way it stands across runs 0 along x, 1 along z. */along:0|1;
 /** moon: 0 crescent … 11 full; gate: 0 white, 1 black; step: 1 when the floor climbs toward + and −1 when it falls; court: which of `COURTS`; otherwise its number. */n:number;/** It shows once one of these cells has ink. */by:readonly number[]};
/** `x`, `z`: the middle of an upright column of signs, where it covers the least floor; `also`: other good places, should something lie on the first. */
export type SketchName={x:number;z:number;text:string;building:number;/** The crossing whose ink brings it out. */by:number;also:readonly (readonly [x:number,z:number])[]};
export type MapSketch={/** 0 nothing, 1 water, 2 moss, gravel and floors of light, 3 a hole in the ground, 4 the inside of the big top */ground:Uint8Array;/** 0 none, otherwise its place in `rim` + 1 */gardens:Uint16Array;
 /** The floor from which each garden is seen, over an open rail. */rim:readonly (readonly number[])[];/** A moat is long and comes out bit by bit, any other garden is seen at one glance. */long:Uint8Array;
 marks:readonly SketchMark[];names:readonly SketchName[];
 /** By cell of floor: the gardens it looks at, and the marks it brings out. */looks:ReadonlyMap<number,readonly number[]>;shows:ReadonlyMap<number,readonly number[]>};
export type SketchSource={plan:CorridorPlan;movers:Movers;relief:Relief;structures:{at(x:number,z:number):number}};

/** East, west, south, north, as `Dir` of the plan counts them. Written down once more because the page paints with this file and must not load the planner for it. */
const DIR=[[1,0],[-1,0],[0,1],[0,-1]] as const;
/** The one thing by which a great court is remembered. */
export const COURTS=['torii','cherry','vermilion','gravel','bamboo','jizo','shaft','well','arena','seats'] as const satisfies readonly Motif[];
const WATER:ReadonlySet<Motif>=new Set(['torii','pond','moat']),HOLE:ReadonlySet<Motif>=new Set(['shaft','well']),/** The four quarters of the ring and the eight wedges of seats around it, all of them about the middle of the sheet. */TENT:ReadonlySet<Motif>=new Set(['arena','seats']);
/** How far along a moat one sees from one spot of its rim, and over how many cells that view fades. In cells. */
const VIEW={reach:7,fade:3} as const;
/** A floor that climbs less than this from one end of a cell to the other looks level. */
const STEEP=.2;
const push=(map:Map<number,number[]>,key:number,value:number)=>{const list=map.get(key);if(!list)map.set(key,[value]);else if(!list.includes(value))list.push(value);};

export function createSketch(source:SketchSource):MapSketch{const work=sketchWork(source);for(;;){const s=work.next();if(s.done)return s.value;}}
/** The same a few milliseconds at a time, for a world that is raised behind a picture. */
export function* sketchWork({plan,movers,relief,structures}:SketchSource):Generator<void,MapSketch>{
 const ground=new Uint8Array(SPAN*SPAN),gardens=new Uint16Array(SPAN*SPAN),long=new Uint8Array(plan.gardens.length),rims=plan.gardens.map(()=>new Set<number>()),numbers=new Map(plan.gardens.map((g,k)=>[g.id,k])),marks:SketchMark[]=[];
 const section=(x:number,z:number)=>plan.grid.get(x+','+z)?.section;
 plan.gardens.forEach((g,k)=>{long[k]=g.type==='moat'?1:0;const kind=WATER.has(g.motif)?1:HOLE.has(g.motif)?3:TENT.has(g.motif)?4:2;for(const [x,z] of g.cells){const i=cellIndex(x,z);if(i>=0){gardens[i]=k+1;ground[i]=kind;}}});
 for(const e of plan.edges)if(e.bay==='rail'){const k=numbers.get(e.garden);if(k!==undefined)rims[k].add(cellIndex(e.x,e.z));}
 // Open country has no rails: from its rim one looks over the dyke.
 plan.gardens.forEach((g,k)=>{if(!rims[k].size)for(const [x,z] of g.cells)for(const [dx,dz] of DIR)if(section(x+dx,z+dz))rims[k].add(cellIndex(x+dx,z+dz));});
 const rim=rims.map(r=>[...r]);yield;
 for(const c of plan.cells){
  const here=cellIndex(c.x,c.z);
  if(c.section==='torii'){
   const [e,w,s,n]=DIR.map(([dx,dz])=>!!section(c.x+dx,c.z+dz)),x=e&&w,z=s&&n;
   // Three gates to a cell are too many for a brush: every second one, and none where the way turns.
   if(x!==z){const odd=(x?c.x:c.z)&1;for(const o of odd?[0]:[-1/3,1/3])marks.push({kind:'torii',x:c.x+(x?o:0),z:c.z+(x?0:o),along:x?0:1,n:marks.length,by:[here]});}
  }else if(c.section==='hall'&&section(c.x+1,c.z)==='hall'&&section(c.x,c.z+1)==='hall'&&section(c.x+1,c.z+1)==='hall')marks.push({kind:'column',x:c.x+.5,z:c.z+.5,along:0,n:0,by:[here,here+1,here+SPAN,here+SPAN+1]});
 }
 for(const c of relief.climbs)if(Math.abs(c.to-c.from)>=STEEP&&!['torii','room','structure',undefined].includes(section(c.x,c.z)))marks.push({kind:'step',x:c.x,z:c.z,along:c.alongX?0:1,n:c.to>c.from?1:-1,by:[cellIndex(c.x,c.z)]});
 plan.gardens.forEach((g,k)=>{
  const n=(COURTS as readonly Motif[]).indexOf(g.motif);if(n<0||!g.cells.length||!(g.great||g.motif==='torii'||HOLE.has(g.motif)||TENT.has(g.motif))||g.type==='side'||g.type==='yard')return;
  const mx=g.cells.reduce((a,p)=>a+p[0],0)/g.cells.length,mz=g.cells.reduce((a,p)=>a+p[1],0)/g.cells.length;let [x,z]=g.cells[0];if(TENT.has(g.motif)){marks.push({kind:'court',x:mx,z:mz,along:0,n,by:rim[k]});return;}for(const [a,b] of g.cells)if(Math.hypot(a-mx,b-mz)<Math.hypot(x-mx,z-mz))[x,z]=[a,b];
  // A house may stand in the middle of the court by now; then its own plate says enough.
  if(structures.at(x,z)>=0||structures.at(Math.round(mx),Math.round(mz))>=0)return;marks.push({kind:'court',x,z,along:0,n,by:rim[k]});
 });
 yield;
 const groves=new Map<number,{x:number;z:number;by:Set<number>}>();
 for(const b of plan.backs){
  const [dx,dz]=DIR[b.dir],x=b.x+dx,z=b.z+dz,k=numbers.get(b.garden),mx=corner(x),mz=corner(z);if(k===undefined||mx===null||mz===null)continue;
  const key=cellIndex(Math.floor(mx),Math.floor(mz));let g=groves.get(key);if(!g)groves.set(key,g={x:mx,z:mz,by:new Set()});
  for(const i of rim[k])if(Math.hypot(i%SPAN-HALF-mx,(i/SPAN|0)-HALF-mz)<=VIEW.reach+2)g.by.add(i);
 }
 let n=0;for(const g of groves.values())if(g.by.size)marks.push({kind:'grove',x:g.x,z:g.z,along:0,n:n++,by:[...g.by]});
 for(const m of movers.moons){const x=m.x/4,z=m.z/4;marks.push({kind:'moon',x,z,along:1,n:m.index,by:[cellIndex(x,Math.floor(z)),cellIndex(x,Math.ceil(z))]});}
 for(const g of movers.gates){const x=g.x/4,z=g.z/4,[dx,dz]=g.out;marks.push({kind:'gate',x,z,along:g.alongX?1:0,n:g.colour==='white'?0:1,by:[cellIndex(x+dx/2,z+dz/2),cellIndex(x-dx/2,z-dz/2)]});}
 const looks=new Map<number,number[]>(),shows=new Map<number,number[]>();rim.forEach((r,k)=>{for(const i of r)push(looks,i,k);});marks.forEach((m,k)=>{for(const i of m.by)push(shows,i,k);});
 yield;const names=yield* placeNames(plan,structures);
 return {ground,gardens,rim,long,marks,names,looks,shows};
}
/** The middle of the strip of four between two houses in which a cell lies; null inside a house. Houses stand 19 cells apart, the middle one round the origin. */
const corner=(v:number)=>{const c=(Math.floor(v/19)+.5)*19;return Math.abs(v-c)<2&&Math.abs(c)<40?c:null;};
/** 縁の下・一の渦 is two columns, the place small on the right as on a board: this is what stands large. */
export const nameColumns=(text:string):{place:string;what:string}=>{const cut=text.indexOf('・');return cut<0?{place:'',what:text}:{place:text.slice(0,cut),what:text.slice(cut+1)};};
/** Cells a sign of a name takes on a sheet that shows the whole house. */
const SIGN=1.9;
function* placeNames(plan:CorridorPlan,structures:SketchSource['structures']):Generator<void,SketchName[]>{
 // What lies above and to the left of each corner, so that the floor under a sign is four numbers and not sixty cells.
 const W=SPAN+1,sum=new Float64Array(W*W),names:SketchName[]=[];
 for(let b=0;b<SPAN;b++)for(let a=0,row=0;a<SPAN;a++){const x=a-HALF,z=b-HALF;row+=plan.grid.has(x+','+z)?1:structures.at(x,z)>=0?1.6:0;sum[(b+1)*W+a+1]=sum[b*W+a+1]+row;}
 const under=(x1:number,z1:number,x2:number,z2:number)=>{const l=Math.max(0,x1+HALF),t=Math.max(0,z1+HALF),r=Math.min(SPAN,x2+HALF+1),b=Math.min(SPAN,z2+HALF+1);return sum[b*W+r]-sum[t*W+r]-sum[b*W+l]+sum[t*W+l];};
 yield;
 for(const b of plan.buildings){
  const {place,what}=nameColumns(b.name),h=Math.max(what.length,place.length*.74)*SIGN,w=place?SIGN*1.74:SIGN,[lx,lz]=plan.lanterns[b.index]??[b.cx,b.cz],found:{x:number;z:number;c:number}[]=[];
  for(let x=b.cx-7;x<=b.cx+7;x++)for(let z=Math.ceil(b.cz-9+h/2);z<=b.cz+9-h/2;z++){
   let c=Math.hypot(x-b.cx,z-b.cz)*.22+under(Math.round(x-w/2),Math.round(z-h/2),Math.round(x+w/2),Math.round(z+h/2));
   // The kana of the crossing, its flames and its stroke need their own ground.
   if(Math.abs(x-lx)<w/2+2.6&&Math.abs(z-lz)<h/2+3)c+=14;found.push({x,z,c});
  }
  found.sort((a,b)=>a.c-b.c||a.z-b.z||a.x-b.x);const [best]=found,also:[number,number][]=[];
  for(const f of found){if(also.length>2||f.c>best.c+16)break;if([[best.x,best.z],...also].every(([x,z])=>Math.abs(f.x-x)>=w+1||Math.abs(f.z-z)>=h))also.push([f.x,f.z]);}
  names.push({x:best.x,z:best.z,text:b.name,building:b.index,by:cellIndex(lx,lz),also});if(names.length%6===0)yield;
 }
 return names;
}

/** How well a cell of a garden is seen, 0 to 1. */
export function seen(ink:Ink,i:number):number{
 const s=ink.plan.sketch,k=s?s.gardens[i]:0;if(!s||!k)return 0;const {level}=ink,rim=s.rim[k-1];
 if(!s.long[k-1]){for(const j of rim)if(level[j])return 1;return 0;}
 const x=i%SPAN,z=i/SPAN|0;let near=Infinity;for(const j of rim)if(level[j])near=Math.min(near,Math.hypot(j%SPAN-x,(j/SPAN|0)-z));
 return Math.max(0,Math.min(1,(VIEW.reach+1-near)/(VIEW.fade+1)));
}
export const shown=(ink:Ink,m:Pick<SketchMark,'by'>)=>{for(const i of m.by)if(ink.level[i])return true;return false;};
/** Half the width of a mark in cells: as far as it can reach into its neighbours. */
const WIDE:Readonly<Record<SketchMark['kind'],number>>={torii:.7,column:.2,grove:2.2,moon:.4,gate:0,step:.5,court:1.8};
/** Everything on the sheet that the ink of these cells may bring out beside them. */
export function spread(sketch:MapSketch,cells:readonly number[],add:(i:number)=>void):void{
 for(const i of cells){
  const x=i%SPAN,z=i/SPAN|0;
  // Every cell of a garden is met on the way over its raster: gardens are small, and the raster is what is there.
  for(const k of sketch.looks.get(i)??[]){const r=sketch.long[k]?VIEW.reach+1:12;for(let b=Math.max(0,z-r);b<=Math.min(SPAN-1,z+r);b++)for(let a=Math.max(0,x-r);a<=Math.min(SPAN-1,x+r);a++)if(sketch.gardens[b*SPAN+a]===k+1)add(b*SPAN+a);}
  for(const k of sketch.shows.get(i)??[]){const m=sketch.marks[k],w=WIDE[m.kind];if(w<1)continue;for(let b=Math.round(m.z-w);b<=Math.round(m.z+w);b++)for(let a=Math.round(m.x-w);a<=Math.round(m.x+w);a++){const j=cellIndex(a,b);if(j>=0)add(j);}}
 }
}

type Pen=CanvasRenderingContext2D;
const TAU=Math.PI*2,/** One of `n` for a cell, always the same one. */lot=(i:number,n:number,salt=0)=>{let h=Math.imul(i+1+salt*7919,0x9e3779b1);h=Math.imul(h^h>>>15,0x85ebca77);return ((h^h>>>13)>>>0)%n;};
/** Before the washes of the corridors: `S` pixels to a cell, `area` the cells that are painted anew. Nothing here leaves its own cell but the bank, which lies
 * on the line between two: it is drawn from `round`, the cells and a ring of neighbours, or a cell painted anew would wipe half of the line beside it. */
export function paintWater(ctx:Pen,ink:Ink,area:readonly number[],skin:Readonly<MapSkin>,S:number,round:readonly number[]=area):void{
 const s=ink.plan.sketch;if(!s)return;const strong:number[][]=[[],[],[],[]],bank:number[]=[];
 for(const i of area)if(s.gardens[i]){const a=seen(ink,i);if(a>0){strong[Math.ceil(a*4)-1].push(i);}}
 for(const i of round)if(s.gardens[i]&&seen(ink,i)>.6)bank.push(i);
 ctx.fillStyle=skin.water;
 strong.forEach((list,q)=>{for(const [kind,alpha] of [[1,.2],[2,.085]] as const){ctx.beginPath();for(const i of list)if(s.ground[i]===kind)ctx.rect((i%SPAN)*S,(i/SPAN|0)*S,S,S);ctx.globalAlpha=alpha*(q+1)/4;ctx.fill();}});
 // Water has waves and moss has blades: the two differ without their shade.
 ctx.strokeStyle=skin.water;ctx.lineCap='round';ctx.lineWidth=S*.075;ctx.globalAlpha=.5;ctx.beginPath();
 for(const list of strong.slice(1))for(const i of list){
  const x=(i%SPAN)*S,z=(i/SPAN|0)*S,l=lot(i,6);
  if(s.ground[i]===1){if(l<3){const a=x+S*(.12+l*.07),b=z+S*(.3+lot(i,3,1)*.2),w=S*.3;ctx.moveTo(a,b);ctx.quadraticCurveTo(a+w*.5,b-S*.2,a+w,b);ctx.quadraticCurveTo(a+w*1.5,b+S*.2,a+w*2,b);}}
  else if(s.ground[i]===2&&l<2){const a=x+S*(.35+l*.25),b=z+S*(.65-lot(i,3,1)*.12);for(const q of [-.16,0,.16]){ctx.moveTo(a+S*q*.5,b);ctx.lineTo(a+S*q*1.5,b-S*(.3-Math.abs(q)*.6));}}
 }
 ctx.stroke();
 // The far bank, where nobody walks: a hair of silver closes the picture.
 ctx.globalAlpha=.42;ctx.lineWidth=S*.07;ctx.beginPath();
 for(const i of bank){const x=i%SPAN,z=i/SPAN|0,out=(j:number)=>!s.gardens[j]&&!ink.plan.cell[j];if(out(i-SPAN)){ctx.moveTo(x*S,z*S);ctx.lineTo(x*S+S,z*S);}if(out(i+SPAN)){ctx.moveTo(x*S,z*S+S);ctx.lineTo(x*S+S,z*S+S);}if(out(i-1)){ctx.moveTo(x*S,z*S);ctx.lineTo(x*S,z*S+S);}if(out(i+1)){ctx.moveTo(x*S+S,z*S);ctx.lineTo(x*S+S,z*S+S);}}
 ctx.stroke();ctx.globalAlpha=1;
}
/** After the strokes of the walls. The signs of the bell gates are not among them: they change, and stay upright (`paintGates`). */
export function paintSigns(ctx:Pen,ink:Ink,has:(i:number)=>boolean,skin:Readonly<MapSkin>,S:number):void{
 const s=ink.plan.sketch;if(!s)return;const at=(v:number)=>(v+HALF+.5)*S;
 const meets=(m:SketchMark)=>{const w=WIDE[m.kind];for(let b=Math.round(m.z-w);b<=Math.round(m.z+w);b++)for(let a=Math.round(m.x-w);a<=Math.round(m.x+w);a++){const j=cellIndex(a,b);if(j>=0&&has(j))return true;}return false;};
 const red=new Path2D(),gold=new Path2D(),steps=new Path2D();ctx.lineCap='round';ctx.lineJoin='round';
 for(const m of s.marks){
  if(m.kind==='gate'||!meets(m)||!shown(ink,m))continue;const x=at(m.x),z=at(m.z),line=(p:Path2D,u:number,v1:number,v2:number)=>{if(m.along){p.moveTo(x+v1*S,z+u*S);p.lineTo(x+v2*S,z+u*S);}else{p.moveTo(x+u*S,z+v1*S);p.lineTo(x+u*S,z+v2*S);}};
  if(m.kind==='torii')line(red,0,-.62,.62);
  else if(m.kind==='column'){gold.moveTo(x+1.35,z);gold.arc(x,z,1.35,0,TAU);}
  else if(m.kind==='step')for(let i=0;i<3;i++){const w=.14+i*.1,u=(i-1)*.3*m.n;line(steps,u,-w,w);}
  else if(m.kind==='moon')moon(ctx,x,z,S*.3,m.n,skin);
  else if(m.kind==='grove')grove(ctx,x,z,S,m.n,skin);
  else if(TENT.has(COURTS[m.n]))tent(ctx,m,at(0),S,skin);
  else court(ctx,x,z,S,COURTS[m.n],skin);
 }
 ctx.globalAlpha=.7;ctx.strokeStyle=skin.gold;ctx.lineWidth=S*.09;ctx.stroke(steps);
 ctx.globalAlpha=1;ctx.strokeStyle=skin.ground;ctx.lineWidth=S*.34;ctx.stroke(red);ctx.strokeStyle=skin.hatch;ctx.lineWidth=S*.17;ctx.stroke(red);
 ctx.fillStyle=skin.gold;ctx.fill(gold);
}
/** The moon of a door: the dark disc, and on it as much light as the night has reached. */
function moon(ctx:Pen,x:number,z:number,r:number,n:number,skin:Readonly<MapSkin>){
 ctx.globalAlpha=1;ctx.fillStyle=skin.ground;ctx.beginPath();ctx.arc(x,z,r*1.35,0,TAU);ctx.fill();ctx.strokeStyle=skin.mark;ctx.globalAlpha=.45;ctx.lineWidth=r*.2;ctx.beginPath();ctx.arc(x,z,r,0,TAU);ctx.stroke();
 const k=1-2*(n+1)/12;ctx.globalAlpha=1;ctx.fillStyle=skin.mark;ctx.beginPath();ctx.arc(x,z,r,-Math.PI/2,Math.PI/2);ctx.ellipse(x,z,Math.abs(k)*r,r,0,Math.PI/2,-Math.PI/2,k>0);ctx.fill();
}
/** Cedars where four houses leave a corner to nobody. */
function grove(ctx:Pen,x:number,z:number,S:number,n:number,skin:Readonly<MapSkin>){
 for(const [k,[u,v,h]] of [[-1.15,-.75,1.25],[.2,-1.05,1.05],[1.25,-.55,1.3],[-.5,.45,1.4],[.75,.6,1.15],[-1.35,.95,1]].entries()){
  const a=x+(u+(lot(n,9,k)-4)*.05)*S,b=z+(v+(lot(n,9,k+9)-4)*.05)*S,t=h*S;
  ctx.fillStyle=skin.quiet;ctx.globalAlpha=.2;ctx.beginPath();ctx.moveTo(a,b-t*.62);ctx.quadraticCurveTo(a+t*.1,b,a+t*.34,b+t*.32);ctx.quadraticCurveTo(a,b+t*.42,a-t*.34,b+t*.32);ctx.quadraticCurveTo(a-t*.1,b,a,b-t*.62);ctx.fill();
  ctx.strokeStyle=skin.quiet;ctx.globalAlpha=.55;ctx.lineWidth=S*.08;ctx.beginPath();ctx.moveTo(a,b-t*.6);ctx.lineTo(a,b+t*.5);for(const q of [-.22,.04,.3]){const w=.12+(q+.22)*.36;ctx.moveTo(a-t*w,b+t*(q+.08));ctx.lineTo(a,b+t*(q-.08));ctx.lineTo(a+t*w,b+t*(q+.08));}ctx.stroke();
 }
}
/** 大天幕: a quarter of the ring as an arc about its middle, a wedge of seats as its rows, one behind the other. */
function tent(ctx:Pen,{x,z,n}:SketchMark,o:number,S:number,skin:Readonly<MapSkin>){
 ctx.strokeStyle=skin.mark;ctx.lineCap='round';
 if(COURTS[n]==='arena'){
  const from=Math.atan2(z,x)-Math.PI/4+.26;for(const [r,w,a] of [[2.28,.2,.85],[1.85,.07,.4]] as const){ctx.globalAlpha=a;ctx.lineWidth=w*S;ctx.beginPath();ctx.arc(o,o,r*S,from,from+Math.PI/2-.52);ctx.stroke();}
  return;
 }
 const deep=Math.abs(z)>Math.abs(x);ctx.lineWidth=S*.13;
 for(let r=0;r<5;r++){
  // The first row is the clearest; the stair cuts all of them in two.
  const u=(3.95+r*.78)*Math.sign(deep?z:x)*S,c=(deep?x:z)*S;ctx.globalAlpha=.75-r*.09;ctx.beginPath();
  for(const s of [-1,1])for(const [k,t] of [.16,.8].entries()){const v=o+c+s*t*S;if(k)ctx.lineTo(deep?v:o+u,deep?o+u:v);else ctx.moveTo(deep?v:o+u,deep?o+u:v);}ctx.stroke();
 }
}
/** A great court is one picture of three cells, as on the maps that were sold to pilgrims. */
function court(ctx:Pen,x:number,z:number,S:number,kind:(typeof COURTS)[number],skin:Readonly<MapSkin>){
 const line=(w:number,colour:string,alpha:number,...paths:(readonly (readonly [number,number])[])[])=>{for(const [width,tone,a] of [[w+.2,skin.ground,.8],[w,colour,alpha]] as const){ctx.lineWidth=width*S;ctx.strokeStyle=tone;ctx.globalAlpha=a;ctx.beginPath();for(const p of paths)p.forEach(([u,v],i)=>i?ctx.lineTo(x+u*S,z+v*S):ctx.moveTo(x+u*S,z+v*S));ctx.stroke();}};
 if(kind==='torii'){line(.24,skin.hatch,1,[[-.8,-.45],[-.95,1.1]],[[.8,-.45],[.95,1.1]]);line(.15,skin.hatch,1,[[-1.05,-.05],[1.05,-.05]]);line(.26,skin.hatch,1,[[-1.45,-.85],[-.7,-.68],[.7,-.68],[1.45,-.85]]);}
 else if(kind==='vermilion')for(const [k,u] of [-1.1,-.4,.3,1].entries())line(.12,skin.hatch,1,[[u-.22,.7],[u-.2,-.3]],[[u+.22,.7],[u+.2,-.3]],[[u-.34,-.36-(k&1)*.03],[u+.34,-.36]]);
 else if(kind==='cherry'){line(.2,skin.mark,.85,[[0,1.2],[-.06,.3],[.05,-.25]]);line(.11,skin.mark,.85,[[-.04,.35],[-.55,-.1],[-1.05,-.2]],[[-.5,-.08],[-.7,-.7]],[[.03,-.2],[-.2,-.8],[-.15,-1.2]],[[.05,-.2],[.55,-.55],[.7,-1.05]],[[.5,-.5],[1.1,-.55]],[[0,.5],[.6,.15],[1.05,.2]]);}
 else if(kind==='gravel'){for(const r of [.55,.95,1.35]){ctx.globalAlpha=.5;ctx.strokeStyle=skin.mark;ctx.lineWidth=S*.07;ctx.beginPath();ctx.ellipse(x,z,r*S,r*.62*S,0,0,TAU);ctx.stroke();}ctx.fillStyle=skin.mark;ctx.globalAlpha=.85;ctx.beginPath();ctx.ellipse(x-.08*S,z,.3*S,.2*S,-.3,0,TAU);ctx.fill();}
 else if(kind==='bamboo')for(const [u,v,h] of [[-.9,.9,1.9],[-.45,1.1,2.1],[.05,.8,1.8],[.5,1.1,2],[.95,.9,1.7]])line(.1,skin.mark,.75,[[u,v],[u+.08,v-h]],[[u+.07,v-h*.8],[u+.4,v-h*.62]],[[u+.05,v-h*.55],[u-.25,v-h*.4]]);
 else if(kind==='jizo'){ctx.fillStyle=skin.mark;ctx.globalAlpha=.85;ctx.beginPath();for(const [r,n] of [[-.75,3],[0,4],[.75,3]] as const)for(let i=0;i<n;i++){const a=x+(i-(n-1)/2)*.7*S,b=z+r*S;ctx.moveTo(a+.13*S,b-.18*S);ctx.arc(a,b-.18*S,.13*S,0,TAU);ctx.moveTo(a-.2*S,b+.26*S);ctx.quadraticCurveTo(a-.2*S,b-.08*S,a,b-.08*S);ctx.quadraticCurveTo(a+.2*S,b-.08*S,a+.2*S,b+.26*S);}ctx.fill();}
 else{
  // A hole: square inside square, each fainter, and in the middle nothing.
  const round=kind==='well';ctx.strokeStyle=skin.mark;for(const [r,a] of [[1.15,.8],[.8,.55],[.48,.35]] as const){ctx.globalAlpha=a;ctx.lineWidth=S*.09;ctx.beginPath();if(round)ctx.arc(x,z,r*.7*S,0,TAU);else ctx.rect(x-r*S,z-r*S,r*2*S,r*2*S);ctx.stroke();}
 }
}

export type OpenGates='white'|'black'|'both';
/** 白戸 ○ and 黒戸 ●, like two kinds of stones on a board. An open one is bright inside a ring; a shut one is small, with its bar across the way. Both may be drawn, one fading into the other. */
export function paintGate(ctx:Pen,x:number,y:number,r:number,black:boolean,open:boolean,/** Direction of the leaves on the screen. */across:number,alpha:number,skin:Readonly<MapSkin>):void{
 const q=open?r*.72:r*.6;ctx.globalAlpha=alpha;ctx.fillStyle=skin.ground;ctx.beginPath();ctx.arc(x,y,r*1.3,0,TAU);ctx.fill();
 ctx.fillStyle=black?skin.ground:open?skin.mark:skin.quiet;ctx.strokeStyle=open?skin.mark:skin.quiet;ctx.lineWidth=Math.max(1,r*.26);ctx.beginPath();ctx.arc(x,y,q,0,TAU);ctx.fill();ctx.stroke();
 if(open){ctx.lineWidth=Math.max(.8,r*.16);ctx.beginPath();ctx.arc(x,y,r*1.28,0,TAU);ctx.stroke();}
 else{const a=Math.cos(across)*r*1.75,b=Math.sin(across)*r*1.75;for(const [w,tone] of [[r*.95,skin.ground],[r*.5,skin.mark]] as const){ctx.strokeStyle=tone;ctx.lineWidth=w;ctx.lineCap='butt';ctx.beginPath();ctx.moveTo(x-a,y-b);ctx.lineTo(x+a,y+b);ctx.stroke();}}
 ctx.globalAlpha=1;
}
/** A mark of 12 × 12 dabs as the outline a brush would leave: corners run round, straight edges tremble a little. The words of an SVG path, in dabs. */
export function brushPath(rows:readonly string[]):string{
 const dab=(x:number,y:number)=>rows[y]?.[x]==='#',from=new Map<string,[number,number][]>(),edge=(a:number,b:number,c:number,d:number)=>{const k=a+','+b,l=from.get(k);if(l)l.push([c,d]);else from.set(k,[[c,d]]);};
 rows.forEach((row,y)=>{for(let x=0;x<row.length;x++)if(dab(x,y)){if(!dab(x,y-1))edge(x,y,x+1,y);if(!dab(x+1,y))edge(x+1,y,x+1,y+1);if(!dab(x,y+1))edge(x+1,y+1,x,y+1);if(!dab(x-1,y))edge(x,y+1,x,y);}});
 let out='';const word=(v:number)=>String(Math.round(v*100)/100);
 for(const key of from.keys())while(from.get(key)!.length){
  // Along the outline until it closes; corners only, a straight run is one edge.
  const start=key.split(',').map(Number) as [number,number],loop:[number,number][]=[];let [x,y]=start,dx=0,dy=0,first='';
  do{const list=from.get(x+','+y)!,i=Math.max(0,list.findIndex(([a,b])=>(a-x)*-dy+(b-y)*dx<0)),[[a,b]]=list.splice(i,1);if(a-x!==dx||b-y!==dy)loop.push([x,y]);dx=a-x;dy=b-y;first||=dx+','+dy;x=a;y=b;}while(x!==start[0]||y!==start[1]);
  if(first===dx+','+dy)loop.shift();
  const p=loop.map(([a,b])=>[a+(lot(a*13+b,9)-4)*.03,b+(lot(a*13+b,9,3)-4)*.03]),n=p.length,cut=(i:number,j:number)=>{const [a,b]=p[i],[c,d]=p[j],l=Math.hypot(c-a,d-b),t=Math.min(.5,.5/l);return word(a+(c-a)*t)+' '+word(b+(d-b)*t);};
  for(let i=0;i<n;i++)out+=(i?'L':'M')+cut(i,(i+n-1)%n)+'Q'+word(p[i][0])+' '+word(p[i][1])+' '+cut(i,(i+1)%n);out+='Z';
 }
 return out;
}
