import * as THREE from 'three';
import type {Kit} from '../build-kit.ts';
import {DIR,key,type Dir,type PlanCell} from '../corridor-plans.ts';
import {UNDER_DECK,underUpperDeck} from '../ground-clearance.ts';
import {mountainOutdoor} from '../mountain-plan.ts';
import {BLIND,GATE,LEAF,type LeafPair,type MoverRuntime} from '../mover-motion.ts';
import {FRAME,type Movers,type Plane} from '../movers.ts';
import {parallelOpen} from '../parallel-world.ts';
import type {GroundHeight} from '../relief.ts';
import type {StageId} from '../stage-profile.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import type {MaterialKey,WorldMaterials} from '../world-materials.ts';
import {BOAT,boatCeiling,covered,seam} from './cells.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {PLATE,blindShadow,blindSheet,gateLeaf,leafSurface,moonLeaf,platePane} from './mover-leaves.ts';

// ---- What stands still -------------------------------------------------------------------------------------------------
/** Joinery round a mouth, in metres: the lintel keeps its underside at the head of the tallest mask, a post hides the leaf that
 * slides through it, the pocket is the box of the plan and a finger more. */
const LINTEL={under:LEAF.height,high:.20,half:.10} as const,POST=.18,POCKET={from:2,to:FRAME.to+.02,half:.10,high:2.92} as const;
/** Ridge and lip of the little roof over a mouth that stands under the open sky. */
const HOOD={ridge:3.66,lip:3.32,out:.70,half:2.12} as const;
/** The plate of a gate: below this room it is left out; its rim, the shelf that keeps the rain off, and all of it together. */
const SMALLEST_PLATE=.16,RIM=.035,SHELF=.05,CASE=PLATE.h+RIM*2+SHELF;
/** Below the upper storeys nothing may stand higher. */
const DECKS=4.5;
/** Whether a cell shows the night above it instead of a ceiling. */
function roofless(kit:Kit,c:PlanCell){
  if(c.sky)return true;
  if(kit.mountain)return mountainOutdoor(c);if(kit.parallel)return parallelOpen(c.kind);
  return (kit.stage==='shrine'||kit.stage==='outer'||kit.stage==='error')&&(c.kind==='field'||c.kind==='yokocho');
}
/** Underside of what really hangs over a cell beside its walls: canvas sags lower than the plan, and so does the rim of a coffer. */
const ceiling=(kit:Kit,c:PlanCell)=>Math.min(c.h,seam(kit,c));
/** Whether the wall beside a mouth is thick enough to swallow a leaf. Rock and canvas are not, and the shop fronts of an alley have
 * bays through which it would show: there the pocket is seen. */
const swallows=(kit:Kit,kind:string|undefined)=>!kit.circus&&!kit.mountain&&(kit.gothic||kit.hotel||kit.parallel||kind!=='cave'&&kind!=='field'&&kind!=='yokocho');
/** Boards are written past the finish of the kit: here they take the cloth of the place themselves, or two more materials are drawn. */
const planks=(kit:Kit,key:MaterialKey):MaterialKey=>kit.hotel?'hotelOak':kit.parallel||kit.mountain&&key==='dark'?'steel':key;
/** A lath over a joint, its edges planed off: an upright edge of a few millimetres would only glitter in the light of the visitor. */
function batten(high:number){
  const g=new THREE.PlaneGeometry(.10,high,3,1),p=g.getAttribute('position');
  for(let i=0;i<p.count;i++){const x=p.getX(i);p.setX(i,Math.sign(x)*(Math.abs(x)>.03?.05:.024));p.setZ(i,Math.abs(x)>.03?0:.014);}
  g.computeVertexNormals();return g;
}
/** Upright boards beside and above a mouth. On the mountain the ground carries everything that goes through the finish of the kit
 * up its slope, and single boards do not: there it is one sheet with battens over the joints, as sheds are clad outdoors. */
function cladding(f:EdgeFrame,t:number,u:number,width:number,bottom:number,top:number,pitch:number,variation:number,key:MaterialKey,outside=false){
  if(!f.kit.mountain){f.boards(t,u,width,bottom,top,pitch,variation,key,outside);return;}
  // Modelled as seen from the room, where outwards is −z.
  const high=top-bottom,y=(top+bottom)/2,way=outside?-1:1,sheet=new THREE.PlaneGeometry(width,high);if(outside)sheet.rotateY(Math.PI);
  f.put(sheet.translate(t,y,-u),key);if(f.kit.mobile)return;
  const n=Math.max(1,Math.round(width/(pitch*1.4)));for(let i=1;i<n;i++){const g=batten(high);if(outside)g.rotateY(Math.PI);f.put(g.translate(t-width/2+width*i/n,y,-u+way*.001),key);}
}
/** Single boards do not pass the clamp of the kit that ends everything else at the underside of an upper storey. */
const below=(c:PlanCell,top:number)=>underUpperDeck(c.x*4-2,c.x*4+2,c.z*4-2,c.z*4+2)?Math.min(top,UNDER_DECK):top;
type Mouth={near:PlanCell;far:PlanCell;/** Where the leaves stand in a lining, on either side of the plane. */lined:readonly [boolean,boolean];posts:MaterialKey};
/** A small roof of boards over the far side, the near side or both. */
function hood(f:EdgeFrame,far:boolean,near:boolean,skin:MaterialKey){
  const rise=HOOD.ridge-HOOD.lip,long=Math.hypot(rise,HOOD.out),angle=Math.atan2(rise,HOOD.out);
  for(const s of [...far?[-1]:[],...near?[1]:[]]){
    // Modelled as seen from the room: outwards is −z, the edge of the cell at −2.
    f.put(new THREE.BoxGeometry(HOOD.half*2,.045,long).rotateX(s*angle).translate(0,(HOOD.ridge+HOOD.lip)/2,-2+s*HOOD.out/2),skin);
    f.box(0,HOOD.lip-.01,2-s*(HOOD.out-.02),HOOD.half*2+.04,.085,.05,'wood');
    for(const t of f.kit.mobile?[-1.7,1.7]:[-1.7,-.57,.57,1.7])f.put(new THREE.BoxGeometry(.07,.08,long-.06).rotateX(s*angle).translate(t,(HOOD.ridge+HOOD.lip)/2-.062,-2+s*HOOD.out/2),'wood');
  }
  f.box(0,HOOD.ridge+.035,2,HOOD.half*2+.12,.11,.20,'dark');
}
/** Everything round a pair of leaves that stays where it is. */
function mouth(f:EdgeFrame,{near,far,lined,posts}:Mouth){
  const {kit}=f,boards=planks(kit,posts),open=[roofless(kit,near),roofless(kit,far)],shut=[near,far].filter((_,i)=>!open[i]).map(c=>ceiling(kit,c)),top=Math.max(...shut.map(h=>Math.max(h+.04,Math.min(h+.12,DECKS))),open[0]||open[1]?HOOD.ridge-.02:0),ends=f.LEFT|f.RIGHT;
  // Into the joint of the walls and through the ceiling by a finger, or the next room shines through a hair of air.
  const wide=lined[0]&&lined[1]?LEAF.half+.10:2.05;
  // The posts stand a hair in front of the lining, so that the two never share a plane.
  for(const s of [-1,1]){
    const inner=LEAF.half-.008;f.box(s*(inner+POST/2),LINTEL.under/2,2,POST,LINTEL.under,LINTEL.half*2,posts,ALL&~PY&~NY);
    if(wide<2)continue;
    const from=inner+POST,width=wide-from;
    for(const out of [false,true])if(!lined[out?1:0])cladding(f,s*(from+width/2),2+(out?1:-1)*.078,width,0,LINTEL.under,.23,s+(out?5:0),boards,out);
    if(!lined[0])f.box(s*(from+width/2),.09,1.915,width,.18,.05,posts,f.IN|PY);if(!lined[1])f.box(s*(from+width/2),.09,2.085,width,.18,.05,posts,f.OUT|PY);
  }
  const high=Math.min(LINTEL.high,Math.max(.06,top-LINTEL.under));f.box(0,LINTEL.under+high/2,2,wide*2,high,LINTEL.half*2,posts,ALL&~ends);
  // A groove of worn wood for the feet of the leaves, flush enough to walk over.
  f.box(0,.007,2,LEAF.half*2,.014,.13,posts,PY|f.IN|f.OUT);
  const from=LINTEL.under+high;if(top>from+.05){
    cladding(f,0,1.948,wide*2,from,below(near,top),.31,1,boards);cladding(f,0,2.052,wide*2,from,below(far,top),.31,4,boards,true);
    if(top>from+.7)f.box(0,(from+top)/2+.1,2,wide*2,.10,.15,posts,ALL&~ends);
  }
  if(open[0]||open[1])hood(f,open[1],open[0],'dark');
}
/** The box into which a leaf slides where no wall can hide it. */
function pocket(f:EdgeFrame,s:1|-1,posts:MaterialKey){
  const {from,to,half,high}=POCKET,mid=(from+to)/2,wide=to-from,outer=s>0?f.RIGHT:f.LEFT;
  for(const out of [false,true])cladding(f,s*(mid-.03),2+(out?1:-1)*.082,wide-.06,.10,high-.08,.23,s*3+(out?7:0),planks(f.kit,posts),out);
  f.box(s*(to-.045),high/2,2,.09,high,half*2,posts,ALL&~PY&~NY);
  f.box(s*mid,high,2,wide+.06,.07,half*2+.08,posts);f.box(s*mid,.04,2,wide,.12,half*2+.02,posts,f.IN|f.OUT|outer|PY|NY);
}
/** How large a plate is drawn between lintel and ceiling; 0 where there is no room for it. */
const plateScale=(room:number)=>room<SMALLEST_PLATE?0:Math.min(1,room/CASE);
/** How far before the plane of a gate something else already stands at the height of its plate: where a room is higher than the
 * way behind the gate, a wall and the beam under it close the step between the two ceilings, inside the higher room. */
function overhang(kit:Kit,c:PlanCell,behind:PlanCell,upTo:number){
  if(kit.mountain||!covered(kit,behind))return 0;
  const own=covered(kit,c)?seam(kit,c):c.kind==='yokocho'?5.7:8.2,from=seam(kit,behind)+(boatCeiling(kit,behind)?BOAT.plate-.04:0);
  return from>upTo||own-from<.03?0:own-from>.5&&!kit.hotel&&!kit.parallel?.36:.27;
}
type Side={/** Middle of the pane. */x:number;y:number;z:number;yaw:number;scale:number;/** From the plane of the gate to the pane. */off:number};
/** Whoever raised the frames knows the ceilings; the leaves only ask where the plates came to hang. */
const plates=new WeakMap<Movers,readonly (readonly Side[])[]>();
/** Where the plates of a gate hang: one for whoever comes from the building, one for whoever comes over the bridge. */
export function gatePlates(kit:Pick<Kit,'layout'|'stage'|'circus'|'mountain'|'parallel'|'hotel'|'gothic'>,gate:Movers['gates'][number]):Side[]{
  const {near,far}=banks(kit.layout.plan!.grid,gate),[dx,dz]=gate.out,k=kit as Kit;
  return [near,far].flatMap((c,i)=>{
    const free=roofless(k,c),top=free?HOOD.lip-.10:ceiling(k,c)-.03,scale=plateScale(top-LINTEL.under-.005);if(!scale)return [];
    const s=i?-1:1,y=Math.min(LINTEL.under+.24+PLATE.h/2,top-(PLATE.h/2+RIM+SHELF)*scale),off=Math.max(LINTEL.half,overhang(k,c,i?near:far,y+PLATE.h/2*scale))+DEPTH+.002;
    return [{x:gate.x+dx*s*off,y,z:gate.z+dz*s*off,yaw:Math.atan2(dx*s,dz*s),scale,off}];
  });
}
/** Thickness of the case behind a plate. */
const DEPTH=.075;
type Grid={get(key:string):PlanCell|undefined};
/** The two cells a gate stands between: the landing in the building and the first planks of the bridge. */
function banks(grid:Grid,g:Movers['gates'][number]){const [dx,dz]=g.out,x=Math.round((g.x+dx*2)/4),z=Math.round((g.z+dz*2)/4);return {near:grid.get(key(x,z))!,far:grid.get(key(x-dx,z-dz))!};}
const dirOf=(dx:number,dz:number)=>DIR.findIndex(d=>d[0]===dx&&d[1]===dz) as Dir;
/** What stands beside and above the leaves of the bell gates for good: boards, pockets, the plate with the two discs. */
export function* raiseGateFrames(kit:Kit):Generator<void>{
  const {layout}=kit,{plan,movers}=layout;if(!plan)return;
  const hung:Side[][]=[],lining=new Set(layout.narrows.map(n=>Math.round(n.x/4)+','+Math.round(n.z/4))),walls=new Map(layout.walls.filter(w=>!w.open).map(w=>[w.x+','+w.z,w.kind]));
  // On the mountain a lining is two rails: whoever stands between them would look into the box behind the post.
  const lined=(c:PlanCell)=>lining.has(key(c.x,c.z)),hidden=(c:PlanCell)=>lined(c)&&!kit.mountain;
  const pockets=(f:EdgeFrame,posts:MaterialKey)=>{for(const s of [-1,1] as const){
    const [x,z]=f.point(s*4,2),at=Math.round(x)+','+Math.round(z);
    // Behind the corner of two closed walls there is nothing but mass.
    const [ax,az]=f.point(s*2,0),[bx,bz]=f.point(s*2,4),side=walls.get(Math.round(ax)+','+Math.round(az)),mass=side!==undefined&&walls.has(Math.round(bx)+','+Math.round(bz))&&swallows(kit,side);
    if(!(walls.has(at)&&swallows(kit,walls.get(at)))&&!mass)pocket(f,s,posts);
  }};
  for(const g of movers.gates){
    const {near,far}=banks(plan.grid,g),f=edgeFrame(kit,near.x,near.z,dirOf(-g.out[0],-g.out[1])),posts:MaterialKey=g.colour==='white'?'wood':'dark',sides=gatePlates(kit,g);
    kit.stand(near.x,near.z);mouth(f,{near,far,lined:[hidden(near),hidden(far)],posts});hung.push(sides);
    pockets(f,posts);
    for(const p of sides){
      const u=2+(p.x-g.x)*f.dx+(p.z-g.z)*f.dz,out=u>2,deep=p.off-LINTEL.half,mid=u-(out?1:-1)*(deep/2+.002),w=PLATE.w*p.scale,h=PLATE.h*p.scale,rim=RIM*p.scale;
      f.box(0,p.y,mid,w+rim*2,h+rim*2,deep-.004,'dark',ALL&~(out?f.IN:f.OUT));
      f.box(0,p.y+h/2+rim+SHELF*p.scale/2,mid+(out?.02:-.02),w+rim*6,SHELF*p.scale,deep+.05,'wood');
      // The colour that is called always burns, one of the two or the other: so the light in front of it never changes, and one
      // light for both sides is enough.
      if(p===sides[0])f.fixture(0,p.y-.12,u+(out?.34:-.34),'#ffcf98',0,2.4);
    }
    yield;
  }
  plates.set(movers,hung);
  // The hall of moons: slim black joinery every four metres.
  for(const m of movers.moons){
    const x=Math.round(m.x/4),z=Math.round((m.z+2)/4),near=plan.grid.get(key(x,z))!,far=plan.grid.get(key(x,z-1))!,f=edgeFrame(kit,x,z,3),sides=[lined(near),lined(far)] as const;
    kit.stand(x,z);mouth(f,{near,far,lined:[hidden(near),hidden(far)],posts:'dark'});if(!(hidden(near)&&hidden(far)))pockets(f,'dark');
    // Beside a wall the boards reach half a metre into the way; the layout knows only those of the gates.
    if(!(sides[0]&&sides[1]))for(const s of [-1,1])f.block(s*1.68,2,.64,FRAME.half*2,LEAF.height);
    yield;
  }
  // The rail of a blind goes from wall to wall. Under a low ceiling it lies above the boards.
  for(const b of movers.blinds){
    const dir:Dir=b.alongX?2:0,[dx,dz]=DIR[dir],x=Math.round((b.x-dx*2)/4),z=Math.round((b.z-dz*2)/4),near=plan.grid.get(key(x,z))!,far=plan.grid.get(key(x+dx,z+dz))!,room=[near,far].map(c=>roofless(kit,c)?9:ceiling(kit,c));
    if(Math.max(...room)<BLIND.maxY+.02)continue;const f=edgeFrame(kit,x,z,dir),low=lined(near)&&lined(far)?LEAF.half:1.86;kit.stand(x,z);
    f.box(0,BLIND.maxY+.05,2,low*2,.12,.11,'dark',ALL&~f.LEFT&~f.RIGHT);for(const t of [-SPAN,SPAN])f.box(t,BLIND.maxY-.035,2,.05,.11,.14,'gold');
    yield;
  }
}
/** Hooks of a blind, to either side of the middle. */
const SPAN=.86;

// ---- What moves --------------------------------------------------------------------------------------------------------
export type LeafSite={plan:Movers;runtime:MoverRuntime;stage:StageId;mats:WorldMaterials;finish:(material:THREE.MeshStandardMaterial)=>void;mobile:boolean;ground:GroundHeight};
/** `reach` is how far, in metres, wood shows through the fog; `seconds` runs only while the world does; `still` is the wish for less motion. */
export type LeafMoment={eye:{x:number;y:number;z:number};seconds:number;reach:number;sees:(x:number,z:number,floor:number)=>boolean;still:boolean;/** Somebody hunts the visitor: then nothing trembles near him. */chased?:boolean};

/** Height and length of the short knock when a leaf reaches the end of its groove, for the moon doors and for the heavy gates. */
const KNOCK={moon:.006,gate:.003,every:.11,dies:.09,over:.42} as const;
/** The gates that the next bell will open shiver before it: metres, beats a second, how long and how often. */
const SHIVER={by:.006,beats:7,over:.4,every:2} as const;
/** A blind gives way before your face, lies over you while you pass, and falls behind you. Metres along your way. */
const LIFT={angle:62*Math.PI/180,from:1.5,full:.35,past:1.75,down:2.45,/** Metres beside its middle at which it no longer cares. */beside:[1.25,2.0],/** Below this eye it is only brushed aside. */low:[1.0,1.3]} as const;
const SWAY={beats:.9,over:1.4,dies:.45,fallen:.17,rolled:.07} as const;
/** Seconds in which the lit disc of a plate changes over. */
const TURNOVER=.6;
/** Lifted by less than this share, a blind was hardly touched and falls back without much ado. */
const TOUCHED=.12;
const smooth=(a:number,b:number,v:number)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t);};
/** Metres a leaf has slid. The moon doors are quick at first and settle; a gate goes its slow, even way. The picture is never
 * less open than the leaf that a body can bump into. */
export const slide=(p:number,moon:boolean)=>LEAF.travel*(moon?1-(1-p)*(1-p):p);
/** The knock at the end of the groove: always away from the end, twice, then still. */
export const knock=(since:number,by:number)=>since<0||since>KNOCK.over?0:by*Math.exp(-since/KNOCK.dies)*Math.abs(Math.sin(Math.PI*since/KNOCK.every));
/** Share by which a blind is lifted for an eye that has come `along` metres past its plane; before it the number is negative. */
export const lifted=(along:number)=>along<0?1-smooth(LIFT.full,LIFT.from,-along):1-smooth(LIFT.past,LIFT.down,along);
type Hung={mesh:THREE.InstancedMesh;leaf:THREE.InstancedBufferAttribute;/** What each slot shows, and how. */shown:Int32Array;as:Float64Array;count:number};
/** One pair as the picture has it. */
type Pair={pair:LeafPair;moon:boolean;colour:string;x:number;z:number;y:number;turn:number;/** Phase of its moon, or 1 for a black gate. */is:number;/** Opening of the last picture, and when and how hard it struck its end. */p:number;struck:number;by:number;/** Its knock in the last picture, and whether that was another one than before. */end:number;stirred:boolean};
type Curtain={blind:MoverRuntime['blinds'][number];x:number;z:number;y:number;turn:number;/** From which side the visitor came. */side:number;lift:number;/** The highest it was lifted since it last hung. */peak:number;roll:number;from:number;by:number;sway:number;/** Whether it hung otherwise one picture ago. */stirred:boolean};
/** The leaves of the moon doors and the bell gates, and the blinds. Everything about them is decided in mover-motion.ts. */
export function createHouseMovers(scene:THREE.Scene,site:LeafSite){
  const {plan,runtime,stage,mobile,ground}=site,at=new THREE.Matrix4(),size=new THREE.Vector3(),all:Hung[]=[];
  const pairOf=(plane:Plane,pair:LeafPair,moon:boolean,colour:string,is:number):Pair=>({pair,moon,colour,x:plane.x,z:plane.z,y:ground(plane.x,plane.z,0),turn:plane.alongX?0:Math.PI/2,is,p:pair.p,struck:-Infinity,by:0,end:0,stirred:false});
  const last=Math.max(1,plan.moons.length-1),moons=runtime.moons.map(({door,pair})=>pairOf(door,pair,true,'',door.index/last)),gates=runtime.gates.map(({gate,pair})=>pairOf(gate,pair,false,gate.colour,gate.colour==='black'?1:0));
  const curtains=runtime.blinds.map((blind):Curtain=>({blind,x:blind.blind.x,z:blind.blind.z,y:ground(blind.blind.x,blind.blind.z,0)+BLIND.maxY,turn:blind.blind.alongX?0:Math.PI/2,side:0,lift:0,peak:0,roll:blind.roll,from:-Infinity,by:0,sway:0,stirred:false})),numbers=curtains.map((_,i)=>(i*.618034)%1);
  const panes=(plates.get(plan)??[]).flat().map(p=>({...p,y:p.y+ground(p.x,p.z,0)}));
  const hang=(name:string,geometry:()=>THREE.BufferGeometry,look:Parameters<typeof leafSurface>[0],room:number):Hung|null=>{
    if(!room)return null;
    const shape=geometry(),mesh=new THREE.InstancedMesh(shape,leafSurface(look,stage,site.finish),room),leaf=new THREE.InstancedBufferAttribute(new Float32Array(room*4),4);leaf.setUsage(THREE.DynamicDrawUsage);shape.setAttribute('aLeaf',leaf);
    mesh.name=name;mesh.count=0;mesh.visible=false;mesh.castShadow=look!=='plate';mesh.receiveShadow=true;if(look==='blind')mesh.customDepthMaterial=blindShadow();
    // Sight has chosen already, and what is left stands all around the viewer: a box around it would cull nothing.
    mesh.frustumCulled=false;mesh.matrixAutoUpdate=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    // The heights of the ground are in the matrices.
    mesh.userData.mountainLifted=mesh.userData.mountainTerrain=true;scene.add(mesh);
    const h={mesh,leaf,shown:new Int32Array(room).fill(-1),as:new Float64Array(room*2).fill(NaN),count:0};all.push(h);return h;
  };
  const moonRow=hang('moon-doors',()=>moonLeaf(mobile),'moon',moons.length*2),gateRow=hang('bell-gates',()=>gateLeaf(mobile),'gate',gates.length*2),blindRow=hang('blinds',()=>blindSheet(mobile),'blind',curtains.length),plateRow=hang('gate-plates',platePane,'plate',panes.length);
  const rows=[moons,gates] as const;let seconds=NaN,white=0,black=0,rehearsing=false;
  /** Shows everything as the runtime has it, at rest. A new run starts its clock anew: what rang or swayed on the old one would
   * otherwise ring again when the new one gets there. */
  const settle=()=>{
    for(const list of rows)for(const g of list){g.p=g.pair.p;g.struck=-Infinity;g.end=0;g.stirred=false;}
    for(const c of curtains){c.roll=c.blind.roll;c.from=-Infinity;c.lift=c.peak=c.sway=0;}
    white=runtime.open==='black'?0:1;black=runtime.open==='white'?0:1;
  };
  settle();
  /** Writes a slot if it shows something else than it did; `a` and `b` are all that can change about one thing. */
  const fresh=(h:Hung,slot:number,id:number,a:number,b:number)=>{if(h.shown[slot]===id&&h.as[slot*2]===a&&h.as[slot*2+1]===b)return false;h.shown[slot]=id;h.as[slot*2]=a;h.as[slot*2+1]=b;return true;};
  const close=(h:Hung,count:number,changed:boolean)=>{
    if(changed){h.mesh.instanceMatrix.needsUpdate=h.leaf.needsUpdate=true;h.mesh.boundingSphere=null;}
    if(count!==h.count){h.count=h.mesh.count=count;h.mesh.visible=count>0;h.mesh.boundingSphere=null;}
  };
  const near=(o:LeafMoment,x:number,z:number)=>{const dx=x-o.eye.x,dz=z-o.eye.z;return dx*dx+dz*dz<o.reach*o.reach&&o.sees(x,z,0);};
  /** The bell gathers when the gates that stand open lean in. */
  const gathering=()=>{for(const g of gates)if((runtime.open==='both'||g.colour===runtime.open)&&g.pair.p<1&&g.pair.p>=GATE.free)return true;return false;};
  const shiver=(g:Pair,i:number,o:LeafMoment)=>{
    if(o.still||g.pair.p||o.chased&&Math.hypot(g.x-o.eye.x,g.z-o.eye.z)<GATE.calm)return 0;
    const beat=(o.seconds+i*.23)%SHIVER.every;return beat<SHIVER.over?SHIVER.by*Math.abs(Math.sin(Math.PI*SHIVER.beats*beat))*Math.sin(Math.PI*beat/SHIVER.over):0;
  };
  /** How far a pair has slid in this picture. */
  const step=(g:Pair,dt:number,o:LeafMoment)=>{
    const {p}=g.pair;
    if(p!==g.p){if((p===1||p===0)&&!o.still){g.struck=o.seconds;g.by=(g.moon?KNOCK.moon:KNOCK.gate)*(dt>0?Math.min(1,Math.abs(p-g.p)/dt/1.6):0);}g.p=p;}
    const end=p===1||p===0?knock(o.seconds-g.struck,g.by)*(p?-1:1):0;g.stirred=end!==g.end;g.end=end;return slide(p,g.moon)+end;
  };
  const doors=(list:readonly Pair[],h:Hung|null,dt:number,o:LeafMoment)=>{
    if(!h)return;let n=0,changed=false;const bell=list===gates&&!o.still&&gathering();
    for(let i=0;i<list.length;i++){
      const g=list[i];let off=step(g,dt,o);if(!near(o,g.x,g.z))continue;if(bell)off+=shiver(g,i,o);
      for(let s=0;s<2;s++){
        const slot=n++;if(!fresh(h,slot,i*2+s,off,0))continue;changed=true;const sign=s?-1:1,along=off+.001;
        at.makeRotationY(g.turn+(s?Math.PI:0));at.setPosition(g.x+Math.cos(g.turn)*along*sign,g.y,g.z-Math.sin(g.turn)*along*sign);
        h.mesh.setMatrixAt(slot,at);h.leaf.setXYZW(slot,g.is,sign,i,0);
      }
    }
    close(h,n,changed);
  };
  const curtain=(c:Curtain,o:LeafMoment)=>{
    const dx=o.eye.x-c.x,dz=o.eye.z-c.z,cos=Math.cos(c.turn),sin=Math.sin(c.turn),beside=Math.abs(dx*cos-dz*sin),across=dx*sin+dz*cos;
    if(!c.lift||!c.side)c.side=Math.sign(across)||1;
    const reach=beside<LIFT.beside[1]&&o.eye.y<4?lifted(-c.side*across)*(.16+.84*smooth(LIFT.low[0],LIFT.low[1],o.eye.y))*(1-smooth(LIFT.beside[0],LIFT.beside[1],beside)):0,roll=c.blind.roll;
    if(reach)c.peak=Math.max(c.peak,reach);else if(c.lift){c.from=o.seconds;c.by=SWAY.fallen*-c.side*smooth(0,TOUCHED,c.peak);c.peak=0;}
    if(roll>=1&&c.roll<1){c.from=o.seconds;c.by=SWAY.rolled;}
    const since=o.seconds-c.from,lift=c.lift,sway=c.sway;c.stirred=reach!==lift||roll!==c.roll;c.lift=reach;c.roll=roll;
    c.sway=o.still||since<0||since>SWAY.over?0:c.by*Math.exp(-since/SWAY.dies)*Math.sin(2*Math.PI*SWAY.beats*since)*(1-smooth(SWAY.over*.7,SWAY.over,since));if(c.sway!==sway)c.stirred=true;
  };
  const cloths=(h:Hung|null,o:LeafMoment)=>{
    if(!h)return;let n=0,changed=false;
    for(let i=0;i<curtains.length;i++){
      const c=curtains[i];curtain(c,o);if(!near(o,c.x,c.z))continue;
      const slot=n++,roll=smooth(0,1,c.roll),angle=-c.side*c.lift*LIFT.angle*(1-roll);if(!fresh(h,slot,i,angle+c.sway*7,roll))continue;changed=true;
      at.makeRotationY(c.turn).setPosition(c.x,c.y,c.z);h.mesh.setMatrixAt(slot,at);h.leaf.setXYZW(slot,roll,angle+c.sway*.45,numbers[i],c.sway);
    }
    close(h,n,changed);
  };
  const kindle=(v:number,by:number,on:boolean)=>on?Math.min(1,v+by):Math.max(0,v-by);
  const signs=(h:Hung|null,dt:number,o:LeafMoment)=>{
    if(!h)return;const by=o.still?1:dt/TURNOVER;white=kindle(white,by,runtime.open!=='black');black=kindle(black,by,runtime.open!=='white');let n=0,changed=false;
    for(let i=0;i<panes.length;i++){
      const p=panes[i];if(!near(o,p.x,p.z))continue;const slot=n++;if(!fresh(h,slot,i,white,black))continue;changed=true;
      at.makeRotationY(p.yaw).scale(size.set(p.scale,p.scale,1)).setPosition(p.x,p.y,p.z);h.mesh.setMatrixAt(slot,at);h.leaf.setXYZW(slot,white,black,0,0);
    }
    close(h,n,changed);
  };
  return {
    /** Once a frame, after the rules have moved everything. */
    update(o:LeafMoment){
      if(rehearsing)return;if(o.seconds<seconds)settle();const dt=seconds<=o.seconds?o.seconds-seconds:0;seconds=o.seconds;
      doors(moons,moonRow,dt,o);doors(gates,gateRow,dt,o);cloths(blindRow,o);signs(plateRow,dt,o);
    },
    /** Whether a leaf is on its way where `near` says yes: then the shadows of the lamp there are drawn again. */
    moving(near:(x:number,z:number)=>boolean){
      for(const list of rows)for(const g of list)if((g.pair.p!==g.p||g.stirred)&&near(g.x,g.z))return true;
      for(const c of curtains)if((c.stirred||c.blind.roll!==c.roll)&&near(c.x,c.z))return true;
      return false;
    },
    /** Shows every kind of leaf while `draw` runs, so that its shaders exist before play. */
    rehearse(draw:()=>void){
      rehearsing=true;for(const h of all){h.mesh.count=1;h.mesh.visible=true;h.mesh.setMatrixAt(0,at.makeTranslation(0,0,0));h.mesh.instanceMatrix.needsUpdate=true;}
      try{draw();}finally{rehearsing=false;for(const h of all){h.shown.fill(-1);h.as.fill(NaN);h.mesh.count=h.count;h.mesh.visible=h.count>0;}}
    },
    /** Triangles of one leaf of every kind, and how many hang in the last picture. */
    get drawn(){return all.map(h=>({name:h.mesh.name,count:h.count,each:h.mesh.geometry.index!.count/3}));},
    dispose(){for(const h of all){h.mesh.removeFromParent();h.mesh.dispose();h.mesh.geometry.dispose();(h.mesh.material as THREE.Material).dispose();h.mesh.customDepthMaterial?.dispose();}all.length=0;},
  };
}
