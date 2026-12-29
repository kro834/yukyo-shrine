import * as THREE from 'three';
import {DIR,UNDER_CANVAS,band,key as cellKey,type Dir} from '../corridor-plans.ts';
import {leafCard} from '../garden-materials.ts';
import {seededRandom} from '../seeded-random.ts';
import type {Wall} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import type {Kit} from '../build-kit.ts';
import {cellUnderDeck,crest,openLane,openSides,roofedStage,sheets,type Point} from './bridges.ts';
import {bayOf,buildEnd,buildFoot,buildFront,buildPrecinctFront,facadeSkin,FACE,PRECINCT,type End,type Front} from './facades.ts';
import {circusCentral} from '../circus-scenery.ts';
import {edgeFrame} from './frame.ts';
import type {Yard} from './yards.ts';
import {SEEN,YOUNG,eyeTo} from './roofs-eyes.ts';
import {dirOf,firstFront,insideOf,litWall} from './panels.ts';
export {litWall} from './panels.ts';

const STREAM=0xea5e5;
/** Roofs over the courts of the stages without a sky, above the ground of the garden. */
const LID:Partial<Record<StageId,number>>={abyss:8,orchestra:9,ultrareal:6},UNDER_DECK=4.55;
/** Height of a wall that belongs to no roof: earthen walls round open country, house fronts of a lane, canvas. */
const LANE=5.7,CANVAS=4.25,/** The far sides of the gardens, over the eaves of the garden. */BACK=3;
/** Lower than this the wall has no room for a hood. A cave has none either: its rock lies further back than the wall, and the rafters would come through. */
const HOODED=3.4;
/** `wall`: a bay of the house. `back`: closed mass. `rail`: an open side, built by gardens.ts. */
type Side={x:number;z:number;dir:Dir;garden:number;what:'wall'|'back'|'rail'|'grove'|'cliff'|'fence';level:number;top:number;roof:Front['roof'];lid:number|null;wall?:Wall};
const sideKey=(x:number,z:number,dir:Dir)=>cellKey(x,z)+'|'+dir;

/** The house from outside: walls that border on a garden, the backs of what nobody can enter, and the groves. */
export function* raiseEaves(kit:Kit):Generator<void>{
  const {layout}=kit;if(!layout.plan.gardens.length)return;
  const sides=yield* survey(kit);yield;
  let made=0;
  for(const s of sides.values()){
    if(s.what==='rail')continue;
    if(s.what==='grove')grove(kit,sides,s);else if(s.what==='cliff')cliff(kit,sides,s);else if(s.what==='fence')fence(kit,sides,s);else front(kit,sides,s);
    kit.level(0);if(++made%2===0)yield;
  }
  yield;hiddenLamps(kit);
}
/** Every side that looks into a garden, by the cell behind it. */
function* survey(kit:Kit):Generator<void,Map<string,Side>>{
  const {layout,stage}=kit,{plan,relief,structures}=layout,sides=new Map<string,Side>(),{covers}=openSides(layout),circus=stage==='circus';
  const taken=(x:number,z:number)=>(structures?.at(x,z)??-1)>=0;
  // A deck over either side of the wall ends it: over the garden it would stand in the deck, over the house there is no roof to build.
  const lidOver=(garden:number,gx:number,gz:number,x=gx,z=gz)=>{const g=plan.gardens[garden];return cellUnderDeck(x,z)||cellUnderDeck(gx,gz)?UNDER_DECK:g.sky?null:((g as Yard).lid??relief.gardens[garden].ground+(LID[stage]??4.5))+.05;};
  let seen=0;
  // Behind the canvas of the seats there is no house front.
  const canvas=(garden:number)=>garden>=0&&UNDER_CANVAS.has(plan.gardens[garden].motif);
  for(const e of plan.edges){
    if(canvas(e.garden))continue;if(++seen%200===0)yield;const c=layout.grid.get(cellKey(e.x,e.z));if(!c)continue;const cover=covers.get(cellKey(e.x,e.z));
    sides.set(sideKey(e.x,e.z,e.dir),{x:e.x,z:e.z,dir:e.dir,garden:e.garden,what:'rail',level:cover?.level??crest(layout,e.x,e.z),top:cover?.h??(c.sky?0:c.h),roof:cover?'full':null,lid:null});
  }
  yield;seen=0;
  for(const w of layout.walls){
    if(w.garden===undefined||w.open||canvas(w.garden))continue;if(++seen%120===0)yield;const [x,z]=insideOf(w),dir=dirOf(-w.insideX,-w.insideZ),c=layout.grid.get(cellKey(x,z));if(!c||taken(x+DIR[dir][0],z+DIR[dir][1]))continue;
    const lane=openLane(stage,c),lid=lidOver(w.garden,x+DIR[dir][0],z+DIR[dir][1],x,z),level=crest(layout,x,z),
      // One bay of rock among roofs is a slab on edge: caves have a cliff only where the garden itself lies under rock or a deck.
      rock=w.kind==='cave'&&c.section!=='room'&&lid!==null&&!circus&&!kit.gothic&&!kit.hotel;
    // A gallery is a hand lower than a closed passage: one line of eaves serves both.
    const cover=covers.get(cellKey(x,z)),top=cover?Math.max(cover.h,3.45):lane?circus?CANVAS:w.kind==='yokocho'?LANE:PRECINCT:Math.max(c.h,3.45),limit=lid===null?Infinity:lid-level;
    sides.set(sideKey(x,z,dir),{x,z,dir,garden:w.garden,what:w.h<2?'fence':rock?'cliff':'wall',level,top:Math.min(top,limit),lid,wall:w,
      // Over the big top hangs its canopy: the gable ends of any other roof stood through the cloth, pale corners over the seats.
      roof:lid!==null||circus&&circusCentral(x*4,z*4)?null:cover?'eave':lane?'coping':'full'});
  }
  for(const w of layout.backs){
    if(++seen%120===0)yield;
    // A dyke is no house: garden-ground.ts lays it. Garden −1 is the open country itself, with cedars at its corners.
    if(w.open)continue;
    const gx=Math.round((w.x+w.insideX*2)/4),gz=Math.round((w.z+w.insideZ*2)/4),x=gx-w.insideX,z=gz-w.insideZ,dir=dirOf(w.insideX,w.insideZ);if(taken(gx,gz)||taken(x,z))continue;
    const wild=w.garden!<0,level=wild?0:relief.gardens[w.garden!].eaves,lid=wild?null:lidOver(w.garden!,gx,gz);
    sides.set(sideKey(x,z,dir),{x,z,dir,garden:w.garden!,what:lid===null&&band(x)&&band(z)?'grove':stage==='abyss'?'cliff':'back',level,top:lid===null?BACK:Math.min(BACK,lid-level),lid,roof:lid===null?'full':null});
  }
  return sides;
}
type Sides=ReadonlyMap<string,Side>;
/** A wall of the big top: no roof of its own, and no ceiling over the garden either. */
const clothed=(s:Side)=>s.what==='wall'&&!s.roof&&s.lid===null;
function endAt({layout:{grid}}:Kit,sides:Sides,o:Side,s:-1|1):End{
  const [dx,dz]=DIR[o.dir],rx=(-dz||0)*s,rz=dx*s,height=o.level+o.top;
  const end=(turn:End['turn'],n:Side|undefined):End|null=>n&&{turn,rail:n.what==='rail',same:n.what!=='grove'&&n.what!=='cliff'&&n.what!=='fence'&&Math.abs(n.level+n.top-height)<.12&&(n.roof==='coping')===(o.roof==='coping')&&clothed(n)===clothed(o),under:n.level+n.top>height+.12}||null;
  const corner=end('out',sides.get(sideKey(o.x,o.z,dirOf(rx,rz))));if(corner)return {...corner,way:grid.has(cellKey(o.x+dx+rx,o.z+dz+rz))};
  return end('in',sides.get(sideKey(o.x+dx+rx,o.z+dz+rz,dirOf(-rx,-rz))))??end('on',sides.get(sideKey(o.x+rx,o.z+rz,o.dir)))??{turn:'end',same:false,under:false,rail:false};
}
/** A number for a place, the same in every night of this seed. */
const dealer=(kit:Kit)=>(a:number,b:number)=>Math.floor(seededRandom((kit.seed^STREAM)+Math.imul(a+977,73856093)+Math.imul(b+331,19349663))()*4096);
/** How far the lowest edge of the floor lies under the level that the wall is built on. */
const fall=(kit:Kit,o:Side)=>{const [dx,dz]=DIR[o.dir],floor=kit.layout.relief.plane(o.x,o.z),x=o.x*4+dx*1.9,z=o.z*4+dz*1.9;return o.what==='back'?0:Math.max(0,o.level-Math.min(floor(x-dz*2,z+dx*2),floor(x+dz*2,z-dx*2)));};
/** The ground a side stands on; open country lies at the level of the storey. */
const groundOf=(kit:Kit,o:Side)=>o.garden<0?0:kit.layout.relief.gardens[o.garden].ground;
const nearDeck=(o:Side)=>{for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(cellUnderDeck(o.x+i,o.z+j))return true;return false;};

function front(kit:Kit,sides:Sides,o:Side){
  const {layout,stage}=kit,{wall}=o,skin=facadeSkin(stage,wall?layout.grid.get(cellKey(o.x,o.z))?.kind:undefined),deal=dealer(kit),lit=!!wall&&litWall(layout,wall);
  // The sill stone reaches five centimetres into the house. A timber wall stands on them; beside rock they would lie bare in the plane of the floor.
  const made:Front={f:edgeFrame(kit,o.x,o.z,o.dir),level:o.level,drop:o.level-groundOf(kit,o),low:Math.max(wall?.kind==='cave'?.019:0,fall(kit,o)),top:o.top,lid:o.lid===null?null:o.lid-o.level,ends:[endAt(kit,sides,o,-1),endAt(kit,sides,o,1)],skin,
    roof:o.roof,tight:nearDeck(o),hood:!!skin.hood&&o.what==='wall'&&o.top>=HOODED&&wall?.kind!=='cave',lit:lit?firstFront(layout,wall)?'first':'lit':null,bay:bayOf(kit,skin,o.x,o.z,o.dir,deal),house:!!wall};
  const kind=wall?.kind;if(wall&&kind==='field'&&!kit.circus&&!kit.gothic&&!kit.hotel)buildPrecinctFront(kit,made,roofedStage(stage));else buildFront(kit,made);
  if(o.what==='back')for(const s of [-1,1] as const)if(made.ends[s<0?0:1].turn==='end')buildEnd(kit,made,s);
}
/** Open country ends at a low fence; what is left to do is the bank under it. */
function fence(kit:Kit,sides:Sides,o:Side){
  buildFoot(kit,{f:edgeFrame(kit,o.x,o.z,o.dir),level:o.level,drop:o.level-groundOf(kit,o),low:fall(kit,o),ends:[endAt(kit,sides,o,-1),endAt(kit,sides,o,1)],skin:facadeSkin(kit.stage,'field')});
}
/** Rock from the ground of the garden up to the roof of the cave behind it, or in 深淵 up to the rock overhead. One noise for the whole world: neighbours meet without a seam, and so do two sides at a corner. */
function cliff(kit:Kit,sides:Sides,o:Side){
  const {layout,mobile}=kit,f=edgeFrame(kit,o.x,o.z,o.dir),ground=groundOf(kit,o),roofed=openSides(layout).covers.has(cellKey(o.x,o.z));
  const crown=o.lid!==null?o.lid:o.level+(roofed?o.top+.05:o.top+.55),high=crown-ground+.3,cols=mobile?2:4,rows=Math.max(2,Math.round(high/(mobile?2.2:1.5)));
  const ends=[endAt(kit,sides,o,-1),endAt(kit,sides,o,1)],rough=(e:End,s:-1|1)=>{const [dx,dz]=DIR[o.dir],rx=(-dz||0)*s,rz=dx*s,n=sides.get(e.turn==='out'?sideKey(o.x,o.z,dirOf(rx,rz)):e.turn==='on'?sideKey(o.x+rx,o.z+rz,o.dir):'');return n?.what==='cliff'&&!e.way;},joined=ends.map((e,i)=>rough(e,i?1:-1));
  const position:number[]=[],index:number[]=[],open=o.lid===null&&!roofed;
  for(let j=0;j<=rows+(open?1:0);j++)for(let i=0;i<=cols;i++){
    const s=i===0?-1:i===cols?1:0,e=s?ends[s<0?0:1]:null,share=Math.min(1,j/rows),y=-.3+high*share,[ex,ez]=f.point(-2+4*i/cols,2),a=ground+y;
    const bulge=.16+.34*Math.pow(1-share,1.6)+.17*(Math.sin(ex*1.31+a*1.73)+Math.sin(ez*1.17-a*1.21+2.1)+Math.sin((ex+ez)*2.3+a*2.9)*.5+1.4)*.5;
    // At an outer corner both sides end in one point; against anything that is no rock, and where a gallery touches the corner, the face comes back to the wall.
    const own=j?bulge:Math.min(bulge,.22),/** At its foot the rock stays behind the kerb, which is half a metre deep. */out=e&&!joined[s<0?0:1]&&e.turn!=='in'?Math.min(own,.12):own,t=-2+4*i/cols+(e?.turn==='out'&&joined[s<0?0:1]?s*out:0),top=j>rows;
    const ragged=open&&share===1?.34*Math.sin(ex*.9+ez*1.3)+.2*Math.sin(ex*2.7-ez*2.1):0,[x,z]=f.point(t,top?.6:2+out);position.push(x,y+ragged+(top?.35:0),z);
  }
  for(let j=0;j<rows+(open?1:0);j++)for(let i=0;i<cols;i++){const a=j*(cols+1)+i,b=a+cols+1;index.push(a,a+1,b,a+1,b+1,b);}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(position,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(position.length/3*2),2));g.setIndex(index);
  g.computeVertexNormals();
  // The frame runs to the right as one looks out, so the grid is wound away from the garden.
  if(facing(g,f.dx,f.dz)<0){for(let i=0;i<index.length;i+=3)[index[i+1],index[i+2]]=[index[i+2],index[i+1]];g.setIndex(index);g.computeVertexNormals();}
  kit.level(ground);kit.add(g,'rock');
}
const facing=(g:THREE.BufferGeometry,dx:number,dz:number)=>{const n=g.getAttribute('normal');let sum=0;for(let i=0;i<n.count;i++)sum+=n.getX(i)*dx+n.getZ(i)*dz;return sum;};
/** Where the moat ends in the dark between four houses: two cedars a side on a bank, and behind them the wood as one black shape against the night. */
function grove(kit:Kit,sides:Sides,o:Side){
  const {layout,mobile}=kit,f=edgeFrame(kit,o.x,o.z,o.dir),deal=dealer(kit),roll=(n:number)=>deal(o.x*31+o.dir*7+n,o.z*17+n*5)/4096,ground=groundOf(kit,o);
  const out=sheets(kit),P=(t:number,y:number,u:number):Point=>{const [x,z]=f.point(t,u);return [x,y,z];},look:Point=[f.dx,0,f.dz],HILL=.5,DEEP=-1.9,/** Low before a tower, but never lower than the eaves on the other side of the water. */young=eyeTo(layout,o.x,o.z)<YOUNG?Math.min(1,Math.max(.51,((o.garden<0?0:layout.relief.gardens[o.garden].eaves)-ground+3.1)/6.2)):1;
  kit.level(ground);
  out.face('earth',[P(-2,-.3,2.05),P(2,-.3,2.05),P(2,HILL,1.35),P(-2,HILL,1.35)],look);out.face('earth',[P(-2,HILL,1.35),P(2,HILL,1.35),P(2,HILL+.3,DEEP),P(-2,HILL+.3,DEEP)],[0,1,0]);
  // Tree tops of the wood: their heights belong to the points between the bays, so the line never breaks.
  const line=(t:number)=>{const [x,z]=f.point(t,DEEP);return (6.6+Math.sin(x*.83+z*.57)*.55+Math.sin(x*.31-z*.71)*.5)*young;},teeth=mobile?2:4;
  for(let i=0;i<teeth;i++){const a=-2+4*i/teeth,b=a+4/teeth,m=(a+b)/2;out.face('black',[P(a,.3,DEEP),P(b,.3,DEEP),P(b,line(b)-.5,DEEP),P(m,line(m)+.75*young,DEEP),P(a,line(a)-.5,DEEP)],look);}
  // From a tower one looks at the wood from its other side as well.
  if(eyeTo(layout,o.x,o.z)<SEEN)out.face('black',[P(-2,.3,DEEP-.02),P(2,.3,DEEP-.02),P(2,line(2)-.5,DEEP-.02),P(-2,line(-2)-.5,DEEP-.02)],[-f.dx||0,0,-f.dz||0]);
  for(const s of [-1,1] as const){
    const e=endAt(kit,sides,o,s),[dx,dz]=DIR[o.dir],n=e.turn==='on'?sides.get(sideKey(o.x+(-dz||0)*s,o.z+dx*s,o.dir)):undefined;if(e.turn==='out'||n?.what==='grove')continue;
    // A finger inside the line of the bay, in which the gable of the house next door may stand.
    const t=s*1.97;out.face('black',[P(t,-.3,2.05),P(t,-.3,DEEP),P(t,line(s*2)-.5,DEEP),P(t,5.4*young,2.05)],[(dz||0)*s,0,-dx*s]);
  }
  out.done();kit.air='garden';
  for(const [i,side] of [-1,1].entries()){
    // Beside a gallery the boughs are shorter and the tree stands further in: no leaf hangs into the way.
    const [ox,oz]=DIR[o.dir],nx=o.x+(-oz||0)*side,nz=o.z+ox*side,way=layout.grid.has(cellKey(nx,nz))||layout.grid.has(cellKey(nx+ox,nz+oz)),slim=way?.7:1;
    const [x,z]=f.point(side*(way?.35+roll(i)*.25:.75+roll(i)*.6),.8-roll(i+2)*.8),lean=roll(i+4),tiers=mobile?3:5;
    // A trunk is a pillar of seven metres whose lowest boughs begin over a man's head.
    kit.add(new THREE.CylinderGeometry(.1,.19,6.9*young,mobile?5:6,1,true).translate(x,3.45*young+.2,z),'wood');
    for(let k=0;k<tiers;k++){
      const share=k/(tiers-1),width=(3.3-2.1*share+roll(i*8+k)*.4)*slim*(young<1?.7:1),height=(mobile?2.4:1.75)*(young<1?.62:1),y=(2.85+share*4.05)*young;
      for(const turn of [0,Math.PI/2])kit.add(leafCard('cedar',width,height).rotateY(turn+k*.9+lean*3).translate(x,y,z),'foliage');
    }
  }
  kit.air=null;
}
/** One lamp for every run of lit paper, on the side of whoever looks at it: the light that seems to come from the room. */
function hiddenLamps(kit:Kit){
  const {layout}=kit,runs=new Map<string,number[]>();
  for(const w of layout.walls){
    if(!litWall(layout,w))continue;const along=w.alongX?w.x:w.z,line=[w.alongX?'x':'z',w.alongX?w.z:w.x,w.insideX,w.insideZ].join('|');const list=runs.get(line);if(list)list.push(along);else runs.set(line,[along]);
  }
  for(const [line,at] of runs){
    const [axis,across,ix,iz]=line.split('|'),out=FACE-2+.35;at.sort((a,b)=>a-b);
    for(let i=0;i<at.length;i++){
      const from=i;while(at[i+1]-at[i]===4)i++;const t=(at[from]+at[i])/2,x=axis==='x'?t:+across-(+ix)*out,z=axis==='x'?+across-(+iz)*out:t;
      kit.level(crestAt(kit,x,z,+ix,+iz));kit.fixture(x,1.4,z,undefined,0,0,2.5);
    }
  }
  kit.level(0);
}
/** The floor of the room behind a lit wall. */
const crestAt=({layout}:Kit,x:number,z:number,ix:number,iz:number)=>layout.land(Math.round((x+ix*2)/4)*4,Math.round((z+iz*2)/4)*4);
