import * as THREE from 'three';
import {DIR,UNDER_CANVAS,type Dir} from '../corridor-plans.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import type {Cell} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import type {Kit} from '../build-kit.ts';
import type {MaterialKey} from '../world-materials.ts';
import {EAVE,buildDeck,buildHood,buildRoof,cellUnderDeck,crest,free,openLane,openSides,roofedCells,roofedStage,sheets,vacant,type HoodEnd,type HoodSkin,type Layout,type OpenEdge,type Point,type RoofSkin} from './bridges.ts';
import {circusCentral} from '../circus-scenery.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
export {roofedCells};

/** What the open sides of a stage are made of. In every one of them the rail is closed to the floor: it hides a crouching body. */
type Skin=RoofSkin&HoodSkin&{/** Boards of the rail, in turns. */boards:readonly MaterialKey[];pitch:number;post:MaterialKey;/** Radius of the posts and how many sides they have. */girth:number;sides:number;cap:MaterialKey;knob:MaterialKey;outside:MaterialKey;lintel:MaterialKey;fill:MaterialKey;foot:MaterialKey;stilt:MaterialKey;/** Closes the side of a house up to the roof over a garden. */upper:MaterialKey;/** A wooden hood with rafters, or only a ledge. */hood:boolean;/** Iron that holds the boards, and what the water has made of it at the foot and at the joints. */iron?:{band:MaterialKey;rust:MaterialKey}};
const TIMBER:Skin={boards:['wood'],pitch:.364,post:'wood',girth:.08,sides:6,cap:'wood',knob:'gold',outside:'dark',lintel:'dark',fill:'plaster',foot:'stone',stilt:'dark',upper:'plaster',hood:true,roof:'stone',rows:true,gable:'plaster',soffit:'dark',top:'wood',under:'wood',rafter:'dark'};
const SKINS:Partial<Record<StageId,Skin>>={
  abyss:{...TIMBER,boards:['steel'],pitch:1,iron:{band:'steel',rust:'rust'},post:'steel',girth:.06,cap:'steel',knob:'steel',outside:'steel',fill:'stone',foot:'rock',stilt:'steel',upper:'rock',roof:'rock',rows:false,gable:'dark'},
  orchestra:{...TIMBER,boards:['dark'],pitch:.5,post:'stone',girth:.11,cap:'stone',lintel:'stone',fill:'concrete',foot:'concrete',stilt:'stone',upper:'parallelVelvet',hood:false,roof:'roofMetal',rows:false,gable:'concrete'},
  circus:{...TIMBER,boards:['circusPaint','circusIvoryPaint'],post:'circusPaint',cap:'circusBrass',knob:'circusBrass',outside:'circusDark',lintel:'circusDark',fill:'circusIvoryPaint',foot:'circusDark',stilt:'circusDark',upper:'circusIvoryPaint',roof:'circusRed',rows:false,gable:'circusIvoryPaint',soffit:'circusDark',top:'circusRed',under:'circusIvoryPaint',rafter:'circusDark'},
  ultrareal:{...TIMBER,pitch:.8,cap:'hotelBrass',knob:'hotelBrass',fill:'parallelPaint',foot:'parallelTiles',upper:'parallelTiles',hood:false,roof:'concrete',rows:false,gable:'parallelPaint'}};
const SKIN=(stage:StageId)=>SKINS[stage]??TIMBER;
/** Bridges without a roof stand under the moon like the ones in a shrine's picture book: lacquered, with bronze knobs. */
const LACQUERED:ReadonlySet<StageId>=new Set(['shrine','outer','error']);

/** Metres from the floor to the top of the rail, to the roots of the boards, and how low a hood hangs. */
const RAIL=1.1,SILL=.34,KNOBBED=1.25,LINTEL=.18;
/** Garden roofs of the stages without a sky, above the ground of the garden. */
const CEILING:Partial<Record<StageId,number>>={abyss:8,orchestra:9,ultrareal:6};
/** How an open side goes on at one of its ends. `out`: round an outer corner of the same cell; `in`: into a corner of the garden, where the next side looks across; `on`: straight; `gap`: a way leads through; `end`: against a wall. */
type Turn='out'|'in'|'on'|'gap'|'end';
type Bay={edge:OpenEdge;frame:EdgeFrame;cell:Cell;/** Left and right as one looks out. */ends:readonly [Turn,Turn];/** The side that goes on there, if there is one. */beside:readonly [OpenEdge|undefined,OpenEdge|undefined];skin:Skin};

/** The open side of the house: rails, lattices, eaves and roofs of the galleries, and the bridges between the houses. */
export function* raiseRails(kit:Kit):Generator<void>{
  const {layout,stage}=kit;if(!layout.plan.edges.length)return;
  const {edges,covers}=openSides(layout),skin=SKIN(stage),taken=(x:number,z:number)=>(layout.structures?.at(x,z)??-1)>=0;
  for(const cell of layout.cells){
    const k=cell.x+','+cell.z,own=edges.get(k),cover=covers.get(k),bridge=cell.section==='bridge';
    // The ring has a fence of its own (big-top.ts) and the canopy for a roof.
    if(!own&&!bridge||taken(cell.x,cell.z)||own?.some(e=>UNDER_CANVAS.has(layout.plan.gardens[e.garden].motif)))continue;
    if(bridge)buildDeck(kit,cell);
    for(const edge of own??[]){
      const l=turnAt(layout,edge,-1),r=turnAt(layout,edge,1),bay:Bay={edge,frame:edgeFrame(kit,cell.x,cell.z,edge.dir),cell,ends:[l[0],r[0]],beside:[l[1],r[1]],skin};
      if(beamsAt(kit,edge))buildBay(kit,bay);else if(edge.bay!=='mouth')buildParapet(kit,bay);
      if(edge.bay!=='mouth'||cell.section!=='bridge')buildFoot(kit,bay);
    }
    if(cell.sky&&cell.lamp&&own)buildAndon(kit,edgeFrame(kit,cell.x,cell.z,own[0].dir),own[0].bay==='rail');
    // Under the big top the canopy is the roof: the ends of another one stood through the cloth as pale corners.
    if(cover&&!(stage==='circus'&&circusCentral(cell.x*4,cell.z*4)))buildRoof(kit,cover,skin);
    kit.level(0);yield;
  }
}
const facing=(layout:Layout,x:number,z:number,dx:number,dz:number)=>openSides(layout).edges.get(x+','+z)?.find(e=>DIR[e.dir][0]===dx&&DIR[e.dir][1]===dz);
function turnAt(layout:Layout,{x,z,dir}:OpenEdge,s:-1|1):readonly [Turn,OpenEdge?]{
  const [dx,dz]=DIR[dir],rx=(-dz||0)*s,rz=dx*s;
  const out=facing(layout,x,z,rx,rz);if(out)return ['out',out];const across=facing(layout,x+dx+rx,z+dz+rz,-rx||0,-rz||0);if(across)return ['in',across];
  const next=facing(layout,x+rx,z+rz,dx,dz);if(next)return [next.bay==='mouth'?'gap':'on',next];
  return [layout.grid.has((x+rx)+','+(z+rz))&&layout.grid.has((x+rx+dx)+','+(z+rz+dz))?'gap':'end'];
}
const span=(a:number,b:number)=>({t:(a+b)/2,w:b-a}),turns=(t:Turn)=>t==='out'||t==='in';
/** A beam over the edge, `inner` metres to the room and `outer` to the garden. Where two meet at a corner the one with its right end there covers it, the other one stops at its side, unless it is `alone` up there. */
const beamOf=({ends:[l,r]}:Bay,inner:number,outer=inner,alone=false)=>span(l==='out'?-2+(alone?-outer:inner):l==='in'?-2+(alone?-inner:outer):-2,r==='out'?2+outer:r==='in'?2+inner:2);
/** The ends of such a beam that show. */
const stops=(t:Turn)=>t==='gap'||t==='end',tipsOf=({ends:[l,r],frame}:Bay)=>(turns(r)||stops(r)?frame.RIGHT:0)|(stops(l)?frame.LEFT:0);
/** Longer by this much at each end, a face `off` metres outside the edge (inside, if negative) meets the next one exactly in the line of the corner. */
const mitre=(t:Turn,off:number)=>t==='out'?off:t==='in'?-off:0;
const faceOf=({ends:[l,r]}:Bay,off:number)=>span(-2-mitre(l,off),2+mitre(r,off));
/** Corners and gaps need a post of their own; a corner gets it from the side whose right end it is. */
const postsOf=([l,r]:Bay['ends'])=>l==='gap'&&r==='gap'?[-1.92,0,1.92]:[l==='gap'?-1.92:-1,r==='gap'?1.92:1,...turns(r)?[2]:[]];

function post(kit:Kit,frame:EdgeFrame,t:number,u:number,bottom:number,top:number,skin:Skin,key=skin.post,girth=skin.girth,sides=skin.sides){
  const [x,z]=frame.point(t,u);kit.add(new THREE.CylinderGeometry(girth,girth,top-bottom,kit.mobile?5:sides,1,true).translate(x,(top+bottom)/2,z),key);
}
/** The closed part up to the hand: boards towards the walk, one dark face towards the garden, the cap over both. */
function buildRail(kit:Kit,bay:Bay,lacquer:boolean){
  const {frame:f,skin}=bay,{IN,OUT}=f,cap=beamOf(bay,.08),face=faceOf(bay,.03),plank=faceOf(bay,-.03),pitch=kit.mobile?skin.pitch*2:skin.pitch,key=lacquer?'vermilion':skin.cap;
  if(skin.boards.length>1){const n=Math.round(4/pitch),w=plank.w/n;for(let i=0;i<n;i++)f.boards(plank.t-plank.w/2+(i+.5)*w,1.97,w,0,1.02,w,i+f.cx*3+f.cz,skin.boards[i%skin.boards.length]);}
  else f.boards(plank.t,1.97,plank.w,0,1.02,pitch,f.cx*3+f.cz*5+f.dir,skin.boards[0]);
  if(skin.iron)irons(kit,bay,skin.iron);
  f.box(face.t,(1.02-SILL)/2,2.01,face.w,1.02+SILL,.04,skin.outside,OUT|(stops(bay.ends[0])?f.LEFT:0)|(stops(bay.ends[1])?f.RIGHT:0));
  // It stands out over the boards: whoever crouches at the rail, or looks up from a lower terrace, sees it from below.
  f.box(cap.t,RAIL-.045,2,cap.w,.09,.16,key,IN|OUT|PY|NY|tipsOf(bay));
}
/** 深淵: plates of iron with a flat bar over their joints and an angle along the floor. The rust sits where the water stands: along the floor, and up each bar as far as it has climbed there. */
function irons(kit:Kit,bay:Bay,{band,rust}:NonNullable<Skin['iron']>){
  const {frame:f}=bay,{IN,LEFT,RIGHT}=f,foot=faceOf(bay,-.055);
  f.box(foot.t,.035,1.957,foot.w,.07,.025,rust,IN|PY);
  for(const [i,t] of (kit.mobile?[-1,1]:[-1,0,1]).entries()){
    const eaten=.13+.07*(((f.cx*5+f.cz*11+f.dir*3+i*7)%6+6)%6);
    f.box(t,(eaten+1.02)/2,1.956,.075,1.02-eaten,.026,band,kit.mobile?IN:IN|LEFT|RIGHT);f.box(t,(eaten+.07)/2,1.953,.095,eaten-.07,.032,rust,kit.mobile?IN:IN|LEFT|RIGHT|PY);
  }
}
/** A side under the open sky: the rail alone, and every four metres and at each turn a short post with its knob. */
function buildParapet(kit:Kit,bay:Bay){
  const {frame:f,skin,edge}=bay,lacquer=LACQUERED.has(kit.stage),key:MaterialKey=lacquer?'vermilion':skin.post;
  kit.stand(f.cx,f.cz);if(edge.bay==='lattice'){buildLattice(kit,bay,2.75);return;}
  buildRail(kit,bay,lacquer);
  // At a corner with a side that has a roof stands a post of that one.
  for(const t of postsOf(bay.ends)){if(t===-1||t===0||t===2&&bay.beside[1]&&beamsAt(kit,bay.beside[1]))continue;const [x,z]=f.point(t,2);post(kit,f,t,2,RAIL-.02,KNOBBED,skin,key,.085,5);kit.add(knob(kit.mobile).translate(x,KNOBBED,z),skin.knob);}
}
/** 擬宝珠, the onion of bronze on the posts of a bridge. */
function knob(plain:boolean){
  return new THREE.LatheGeometry((plain?[[.085,.02],[.075,.09],[.006,.19]]:[[.095,0],[.05,.03],[.08,.075],[.062,.135],[.006,.2]]).map(([r,y])=>new THREE.Vector2(r,y)),plain?4:5);
}
/** Underside of the lintel. Halls look out higher than galleries, so that the moon stands free under their eaves. */
const lintelOf=(kit:Kit,cell:Cell,edge:OpenEdge)=>Math.min(cell.section==='hall'&&edge.bay!=='lattice'?4.2:SKIN(kit.stage).hood?3.27:9,(openSides(kit.layout).covers.get(cell.x+','+cell.z)?.h??cell.h)-LINTEL);
/** What a side carries above the hand: from its lintel up to the top of the wall under the roof. Nothing where the night or an alley's sky begins at the rail. */
function beamsAt(kit:Kit,edge:OpenEdge){
  const {layout,stage}=kit,cell=layout.grid.get(edge.x+','+edge.z)!,cover=openSides(layout).covers.get(edge.x+','+edge.z);if(!cover&&(cell.sky||openLane(stage,cell)))return null;
  const under=lintelOf(kit,cell,edge);return {under,crown:Math.max((cover?.h??cell.h)+(cover?EAVE+.03:.04),under+LINTEL)};
}
/** The hood over one open side, its root in metres of the world. None hangs into a structure that fills the garden, except round the first court, which is water up to the rail, and it stays above the heads of those who walk out there. */
function hoodOf(kit:Kit,edge:OpenEdge){
  const {layout,stage}=kit,cell=layout.grid.get(edge.x+','+edge.z)!;if(cell.sky||openLane(stage,cell)&&!openSides(layout).covers.has(edge.x+','+edge.z))return null;
  if(!free(layout,edge))return null;
  const root=crest(layout,edge.x,edge.z)+lintelOf(kit,cell,edge)+LINTEL-.02;
  return cell.section==='hall'&&edge.bay!=='lattice'?{root,reach:.35,drop:.06}:edge.bay==='mouth'?{root,reach:.5,drop:.39}:{root,reach:.9,drop:.68};
}
/** One bay between the floor and the roof: posts, rail or lattice, lintel, plaster, hood. */
function buildBay(kit:Kit,bay:Bay){
  const {layout}=kit,{frame:f,skin,cell,edge,ends,beside}=bay,{IN,OUT}=f,h=openSides(layout).covers.get(cell.x+','+cell.z)?.h??cell.h,lattice=edge.bay==='lattice',deck=cellUnderDeck(cell.x,cell.z);
  const {under,crown}=beamsAt(kit,edge)!;
  // Where the next side has no beams, or higher or lower ones, one looks at the ends of these: they are closed, and a post of their own carries them.
  const next=beside.map(e=>e&&beamsAt(kit,e)),shown=(i:0|1)=>!!beside[i]&&!(next[i]&&next[i].under<=under+.02&&next[i].crown>=crown-.02),alone=turns(ends[0])&&shown(0),bar=beamOf(bay,.075,.075,alone),wall=beamOf(bay,.053,.009,alone),tips=tipsOf(bay)|(shown(0)?f.LEFT:0)|(shown(1)?f.RIGHT:0);
  const posts=postsOf([ends[0]==='on'&&!next[0]?'gap':ends[0],ends[1]==='on'&&!next[1]?'gap':ends[1]]);if(alone&&!next[0])posts.push(-2);
  kit.stand(f.cx,f.cz);
  if(lattice)buildLattice(kit,bay,Math.min(2.75,under));else if(edge.bay==='rail')buildRail(kit,bay,false);
  if(edge.bay!=='mouth')for(const t of posts)post(kit,f,t,2,lattice?0:RAIL-.02,under,skin);
  // Six millimetres before the flats of a post that runs past it to a higher one at a corner.
  f.box(bar.t,under+LINTEL/2,2,bar.w,LINTEL,.15,skin.lintel,IN|OUT|NY|tips);
  // Below the hood's root lies the lintel, above it the wall that carries the roof.
  const foot=lattice?Math.min(2.75,under):under+LINTEL;
  if(lattice&&under-foot>.02)f.box(wall.t,(foot+under)/2,1.98,wall.w,under-foot,.06,skin.fill,IN|OUT|NY|tips);
  const above=crown-under-LINTEL;if(above>.02)f.box(wall.t,crown-above/2,1.978,wall.w,above,.062,skin.fill,OUT|(h-under-LINTEL>.03?IN|tips:0));
  const floor=layout.relief.plane(cell.x,cell.z),level=crest(layout,cell.x,cell.z),low=level-Math.min(floor(...f.point(-2,1.9)),floor(...f.point(2,1.9)),floor(cell.x*4,cell.z*4));
  kit.level(level);
  if(low>.02){
    // The roof of a climbing cell stands level: what opens between it and the sloping wall is closed with plaster.
    const out=sheets(kit),P=(t:number,y:number):Point=>{const [x,z]=f.point(t,2.004);return [x,y,z];},drop=(t:number)=>level-floor(...f.point(t,1.9));
    out.face(skin.fill,[P(-2,crown),P(2,crown),P(2,crown-drop(2)-.02),P(-2,crown-drop(-2)-.02)],[f.dx,0,f.dz]);out.done();
  }
  if(!skin.hood){if(!deck&&free(layout,edge))ledge(bay,crown);}
  else{
    const own=hoodOf(kit,edge);if(own){
      const like=(e:OpenEdge|undefined)=>{const o=e&&hoodOf(kit,e);return !!o&&(['root','reach','drop'] as const).every(k=>Math.abs(o[k]-own[k])<.02);};
      const end=(i:0|1):HoodEnd=>{
        const s=i?1:-1,rx=(-f.dz||0)*s,rz=f.dx*s,turn=ends[i];
        if(turn==='out')return vacant(layout,cell.x+f.dx+rx,cell.z+f.dz+rz)&&{lip:like(facing(layout,cell.x,cell.z,rx,rz))?own.reach:0,closed:false}||{lip:0,closed:true};
        if(turn==='in')return {lip:like(facing(layout,cell.x+f.dx+rx,cell.z+f.dz+rz,-rx||0,-rz||0))?-own.reach:0,closed:false};
        return {lip:0,closed:!like(facing(layout,cell.x+rx,cell.z+rz,f.dx,f.dz))};
      };
      buildHood(kit,f,own.root-level,own.reach,own.drop,end(0),end(1),skin);
    }
  }
  buildUpper(kit,bay,level,crown);
}
/** A cornice instead of a hood, where no rain ever falls. */
function ledge(bay:Bay,y:number){const {frame:f,skin}=bay,a=faceOf(bay,.16);f.box(a.t,y-.06,2.08,a.w,.12,.16,skin.lintel,f.OUT|PY|NY|(stops(bay.ends[0])?f.LEFT:0)|(stops(bay.ends[1])?f.RIGHT:0));}
/** In a stage without a sky the side of the house goes up to the roof over the garden, under a deck up to the deck. */
function buildUpper(kit:Kit,bay:Bay,level:number,crown:number){
  const {layout,stage}=kit,{frame:f,edge,cell,skin}=bay,deck=cellUnderDeck(cell.x,cell.z);if(cell.section==='bridge'||!deck&&!roofedStage(stage))return;
  const top=deck?4.55-level:layout.relief.gardens[edge.garden].ground+(CEILING[stage]??4.5)+.05-level;if(top-crown<.03)return;
  const {t,w}=faceOf(bay,.009),out=sheets(kit),P=(s:number,y:number):Point=>{const [x,z]=f.point(s,2.009);return [x,y,z];};
  out.face(skin.upper,[P(t-w/2,crown),P(t+w/2,crown),P(t+w/2,top),P(t-w/2,top)],[f.dx,0,f.dz]);out.done();
}
/** 格子: closed to the eye, but one hears the garden through it. */
function buildLattice(kit:Kit,bay:Bay,top:number){
  const {frame:f,skin,ends,beside}=bay,{IN,OUT,LEFT,RIGHT}=f,n=kit.mobile?5:9,a=faceOf(bay,.06),low=-SILL,air=kit.air,/** Up behind the plaster or the lintel, so that no slit stays between them. */head=top+.05;
  f.box(a.t,(head+low)/2,2.075,a.w,head-low,.03,'black',IN);f.box(a.t,(head+low)/2,2.045,a.w,head-low,.03,skin.outside,OUT);
  kit.air='garden';
  for(let i=0;i<n;i++)f.box(-2+(i+.5)*4/n,top/2,1.985,.045,top,.045,skin.cap,IN|LEFT|RIGHT);
  for(const y of kit.mobile?[.9]:[.5,1.4,2.3])f.box(0,y,1.955,4,.05,.03,skin.cap,IN|(y>1.6?NY:PY));
  if(!kit.mobile)for(const y of [.8,2])f.box(a.t,y,2.075,a.w,.07,.03,skin.lintel,OUT);
  kit.air=air;
  // Beside a rail, round a corner as well, or a way through one sees the lattice from its end: a jamb closes it there.
  for(const [i,s] of [-1,1].entries()){
    if(ends[i]==='end'||beside[i]?.bay==='lattice')continue;
    // At a corner it stands behind the flats of the post there, elsewhere before those of the last one.
    const [near,far]=[turns(ends[i])?1.95:1.922,2.09];f.box(s*1.97,(top+low)/2,(near+far)/2,.06,top-low,far-near,skin.lintel,ALL&~(PY|NY));
  }
  // Without a roof above it the lattice ends in a cap of its own.
  if(bay.cell.sky||openLane(kit.stage,bay.cell)&&!openSides(kit.layout).covers.has(f.cx+','+f.cz))f.box(a.t,top+.05,2,a.w,.1,.2,skin.lintel,ALL&~((ends[0]==='on'?LEFT:0)|(ends[1]==='on'?RIGHT:0)));
}
/** What the floor stands on, seen from the garden: a stone foot under the house, stilts in the water under a bridge. */
function buildFoot(kit:Kit,bay:Bay){
  const {layout,mobile}=kit,{frame:f,edge,cell,skin}=bay,{ground}=layout.relief.gardens[edge.garden],floor=layout.relief.plane(cell.x,cell.z),height=(t:number)=>floor(...f.point(t,1.9))-ground,least=Math.min(height(-2),height(2));
  kit.level(ground);
  if(cell.section==='bridge'){
    for(const t of mobile?[0]:[-1,1])post(kit,f,t,1.8,-.3,height(t)-.05,skin,skin.stilt,.09,5);
    if(!mobile&&least>1.1)f.box(0,least*.55,1.8,4,.12,.07,skin.stilt,f.IN|f.OUT);
    return;
  }
  // A high foot leans out like the wall of a castle, on both sides of a corner alike.
  const out=sheets(kit),lean=.02+Math.min(.22,Math.max(0,least-.6)*.09),edgeAt=(i:0|1,off:number)=>(i?1:-1)*(2+mitre(bay.ends[i],off)),P=(s:number,y:number,u:number):Point=>{const [x,z]=f.point(s,u);return [x,y,z];};
  out.face(skin.foot,[P(edgeAt(0,lean),-.3,2+lean),P(edgeAt(1,lean),-.3,2+lean),P(edgeAt(1,.02),height(2)-.3,2.02),P(edgeAt(0,.02),height(-2)-.3,2.02)],[f.dx,0,f.dz]);out.done();
}
/** A paper lamp on the post of the rail, at both ends of a bridge under the open sky. */
function buildAndon(kit:Kit,f:EdgeFrame,rail:boolean){
  if(!rail)return;const {IN,OUT,LEFT,RIGHT}=f,y=KNOBBED+.02,u=1.98;kit.stand(f.cx,f.cz);
  f.box(0,RAIL+.02,u,.3,.04,.3,'dark',ALL);f.box(0,y+.09,u,.2,.34,.2,'light',IN|OUT|LEFT|RIGHT);
  for(const s of [-1,1])for(const v of [-1,1])f.box(s*.105,y+.09,u+v*.105,.025,.36,.025,'dark',s>0?RIGHT|(v>0?OUT:IN):LEFT|(v>0?OUT:IN));
  f.box(0,y+.29,u,.3,.05,.3,'dark',ALL);f.fixture(0,y+.09,u,undefined,.36,5);
}
