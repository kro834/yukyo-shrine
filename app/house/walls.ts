import * as THREE from 'three';
import type {Wall} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import {ALL,NY,PY} from '../static-batch.ts';
import {DIR} from '../corridor-plans.ts';
import {buildYokochoFront} from '../yokocho-front.ts';
import {outdoorTimberBay} from '../outdoor-timber.ts';
import {buildOperaWall} from '../opera/wall.ts';
import {buildMountainWall} from '../mountain-scenery.ts';
import {raiseLintel} from '../mountain/inside.ts';
import {raiseOverDoor} from '../mountain/fronts.ts';
import {dressWall as dressParallelWall} from '../parallel/dress.ts';
import {buildCircusWall} from '../circus-scenery.ts';
import type {createWallPostCollector} from '../wall-posts.ts';
import type {Kit} from '../build-kit.ts';
import {openLane,openSides} from './bridges.ts';
import {PRECINCT,fieldWall,laneCoping} from './facades.ts';
import {edgeFrame} from './frame.ts';
import {BAY,POST,WALL_HALF,dressWall as dressTimber,letterOf,lined,variationOf} from './interior.ts';
import {LIT,dirOf,firstFront,insideOf,litPanels,litWall,plate} from './panels.ts';
export {insideOf};

type Cell=Kit['layout']['cells'][number];
/** The two cells a bay of wall stands between; the outer one may be mass or a garden. */
const cellsAt=({layout}:Kit,w:Pick<Wall,'x'|'z'|'insideX'|'insideZ'>):[Cell|undefined,Cell|undefined]=>{const [x,z]=insideOf(w);return [layout.grid.get(x+','+z),layout.grid.get((x-w.insideX)+','+(z-w.insideZ))];};
/** Height that the inside of a wall is dressed to: a covered bridge across open country brings a ceiling of its own. */
const ceilingOf=({layout}:Kit,c:Cell)=>openSides(layout).covers.get(c.x+','+c.z)?.h??c.h;
/** Lit paper on a wall that its stage builds in a manner of its own. */
function litOver(kit:Kit,w:Wall,rise:number){
  if(!litWall(kit.layout,w)||!w.twoSided)return;const [x,z]=insideOf(w),f=edgeFrame(kit,x-w.insideX,z-w.insideZ,dirOf(w.insideX,w.insideZ));
  litPanels(plate(f,2-rise),{...LIT,frame:kit.circus?'circusDark':'hotelOak'});
}
/** One bay of wall with everything fixed to it. */
export function buildWall(kit:Kit,w:Wall,posts:ReturnType<typeof createWallPostCollector>){
  const {seed,layout,mobile,hotel,mountain,parallel,circus,gothic,add,box,boards,rock,fixture,site}=kit;
  const {cave,landforms}=site;
  // The hotel dresses its walls cell by cell, from its own plan.
  if(hotel)return;
  if(parallel){dressParallelWall(kit,w);return;}
  if(mountain){buildMountainWall(kit,w);return;}
  if(circus){buildCircusWall(w,add,mobile);litOver(kit,w,.12);return;}
  const [inner,outer]=cellsAt(kit,w),bridge=inner?.section==='bridge'&&openSides(layout).covers.has(inner.x+','+inner.z);
  const kind=bridge&&(w.kind==='field'||w.kind==='yokocho')?'passage':w.kind??'hall';
  if(gothic){buildOperaWall(kit,w);return;}
  if(kind==='yokocho'){
    const adjacent=!!inner&&lined(kit,inner.x,inner.z);
    const v=(Math.imul(Math.round(w.x),73856093)^Math.imul(Math.round(w.z),19349663)^seed)>>>0;
    box(w.x,adjacent?2.85:4.6,w.z,w.alongX?4:.3,adjacent?5.7:2.2,w.alongX?.3:4,v%3===0?'plaster':'wood',adjacent?ALL&~NY:ALL);
    if(!adjacent)buildYokochoFront(withinHouse(kit,w),w.x+w.insideX*.18,w.z+w.insideZ*.18,w.alongX,w.insideX,w.insideZ,v);
    // The upper storey of the alley: a papered window in its frame, and a tin sign on every seventh house.
    const face=plate(edgeFrame(kit,...insideOf(w),dirOf(-w.insideX,-w.insideZ)),1.85);
    face.bar(0,4.15,.06,1.65,1.15,'paper');for(const t of [-.82,0,.82])face.bar(t,4.15,.09,.07,1.25,'dark',face.SIDES);
    face.bar(0,4.76,.13,1.86,.1,'dark',NY|face.SIDES);if(v%7===0)face.bar(0,3.72,.14,.66,.32,'steel',NY|face.SIDES);
    return;
  }
  if(kind==='cave'){
    add(w.garden===undefined&&!besideGarden(kit,w)?cave.wall(w):shallow(kit,w,cave.wall(w)),'rock');return;
  }
  if(kind==='field'){
    if(w.h<2){
      const identity=landforms?.regionAt(w.x,w.z)?.identity,metal=identity==='underpass'||identity==='floodgate'||identity==='riverside';
      if(metal||!landforms)box(w.x,.16,w.z,w.alongX?4:.36,.32,w.alongX?.36:4,metal?'concrete':'earth');
      if(w.h>1){
        if(!metal){
          const bay=outdoorTimberBay(seed+w.x*.73+w.z*1.13),yaw=w.alongX?0:Math.PI/2;
          add(bay.wood.rotateY(yaw).translate(w.x,0,w.z),'outdoorTimber');
          add(bay.metal.rotateY(yaw).translate(w.x,0,w.z),'steel');
        }else{
          for(const t of [-1.85,1.85])box(w.x+(w.alongX?t:0),.64,w.z+(w.alongX?0:t),.065,1.25,.065,'steel');
          for(const y of [.55,1.05])box(w.x,y,w.z,w.alongX?4:.08,.085,w.alongX?.08:4,'steel');
        }
      }
    }
    else fieldWall(kit,w);
    return;
  }
  // Behind an inner lining only the bare wall is left: nobody will ever see its face.
  if(!w.twoSided&&inner&&lined(kit,inner.x,inner.z)){box(w.x,w.h/2,w.z,w.alongX?4:.3,w.h,w.alongX?.3:4,'dark',ROUND);return;}
  if(kind==='shop'){
    const h=w.h,top=Math.min(3,h-.14),face=plate(edgeFrame(kit,...insideOf(w),dirOf(-w.insideX,-w.insideZ)),1.85);
    box(w.x,h/2,w.z,w.alongX?4:.3,h,w.alongX?.3:4,'wood',ROUND);
    // Shelves behind paper: three wide panes in a frame, and over them the board that once carried the name.
    face.bar(0,(.6+top)/2,.06,3.6,top-.6,'paper');for(const y of [.6,(.6+top)/2+.25,top])face.bar(0,y,.10,4,.1,'dark',y>1.7?NY:PY);
    for(const t of [-1.8,1.8])face.bar(t,h/2,.12,.13,h,'dark',face.SIDES);for(const t of [-.6,.6])face.bar(t,(.6+top)/2,.09,.07,top-.6,'dark',face.SIDES);
    if(!mobile)for(let i=0;i<6;i++)face.bar(-1.5+i*.6,(.6+top)/2,.072,.02,top-.6,'dark');
    if(h>3.3){face.bar(0,h-.12,.11,4,.18,'dark',NY);if(h>4)for(const y of [3.25,4.4])if(y<h-.4)face.bar(0,y,.09,4,.14,'dark',NY);}
    return;
  }
  if(kind==='factory'||kind==='bath'||kind==='cistern'){
    const bath=kind==='bath',factory=kind==='factory',h=w.h,post=factory?'steel':'concrete',face=plate(edgeFrame(kit,...insideOf(w),dirOf(-w.insideX,-w.insideZ)),1.85);
    box(w.x,h/2,w.z,w.alongX?4:.3,h,w.alongX?.3:4,bath?'tile':'concrete',ROUND);
    face.bar(0,.55,.065,4,1.1,bath?'tile':'steel',PY);
    // The iron of a works rusts where the floor is swept with water, not over its whole face.
    if(factory)for(const [t,l,y] of [[0,4,.05],[-1,.10,.30],[1,.10,.24]] as const)if(!t||!mobile)face.bar(t,t?.1+y/2:y,.075,l,t?y:y*2,'rust',PY);for(const t of [-1.9,1.9])face.bar(t,h/2,.12,.18,h,post,face.SIDES);
    // A high hall gets a second belt where its lower neighbours end.
    if(h>4)face.bar(0,3.3,.09,4,.18,post,PY|NY);
    if(factory){
      const top=Math.min(3,h-.12),y=(top+1.8)/2;face.bar(0,y,.05,2.7,top-1.8,'black');
      for(let j=-3;j<=3;j++)face.bar(j*.35,y,.085,.10,top-1.8,'steel',mobile?0:face.SIDES);for(const v of [1.8,top])face.bar(0,v,.10,2.9,.08,'steel',v<2?PY:NY);
    }
    return;
  }
  // Between two rooms under the open sky there is no ceiling either: a wall of its own height, with a roof of its own.
  if(inner&&outer&&w.twoSided&&openLane(kit.stage,inner)&&openLane(kit.stage,outer)&&inner.kind==='field'){fieldWall(kit,w);return;}
  timberWall(kit,w,inner,outer,kind,posts);
}
/** A wall without posts shows its ends as well: at every corner one walks round, the open end of a hollow box would let the night in. */
const ROUND=ALL&~PY&~NY;
/** The back wall of a shop in the alley is forty centimetres deep and would stand in the garden before the outside of its own house: there it is a board. */
function withinHouse({box}:Kit,w:Wall):Kit['box']{
  return (x,y,z,width,h,depth,m,faces)=>{const deep=w.alongX?depth:width;if(m!=='dark'||deep!==.4||h<3)return box(x,y,z,width,h,depth,m,faces);box(x+w.insideX*.17,y,z+w.insideZ*.17,w.alongX?width:.06,h,w.alongX?.06:depth,m,faces);};
}
const rims=new WeakMap<object,Map<string,Wall>>();
/** The cave walls that have a garden behind them, by their middle. */
function rim({walls}:Kit['layout']){
  let map=rims.get(walls);if(!map)rims.set(walls,map=new Map(walls.filter(w=>w.kind==='cave'&&!w.open&&!w.twoSided&&w.garden!==undefined).map(w=>[w.x+','+w.z,w] as const)));return map;
}
const beside=(kit:Kit,w:Wall,s:number)=>{const n=rim(kit.layout).get((w.x+(w.alongX?s*4:0))+','+(w.z+(w.alongX?0:s*4)));return !!n&&n.insideX===w.insideX&&n.insideZ===w.insideZ;};
const besideGarden=(kit:Kit,w:Wall)=>beside(kit,w,-1)||beside(kit,w,1);
/** The rock of a cave goes up to half a metre into the hill. Where there is no hill but the front of the house, it stays before that front, half of its relief to either side of the line; the bay next to it runs from one manner into the other. */
function shallow(kit:Kit,w:Wall,g:THREE.BufferGeometry){
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),own=w.garden!==undefined,a=own||beside(kit,w,-1)?1:0,b=own||beside(kit,w,1)?1:0;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),deep=(w.x-x)*w.insideX+(w.z-z)*w.insideZ,t=Math.max(0,Math.min(1,((w.alongX?x-w.x:z-w.z)+2)/4)),share=a+(b-a)*t;if(deep<=0||!share)continue;
    const q=Math.min(1,deep/.1),less=deep*.42+.13*q*q*(3-2*q),back=less*share;p.setX(i,x+w.insideX*back);p.setZ(i,z+w.insideZ*back);
    // The normals follow the flatter relief instead of being worked out anew: those would show a seam at every bay.
    const keep=1-share*(.42+7.8*q*(1-q)),lean=less*(b-a)/4,inwards=n.getX(i)*w.insideX+n.getZ(i)*w.insideZ,along=(w.alongX?n.getX(i):n.getZ(i))*keep-lean*inwards,up=n.getY(i)*keep,l=Math.hypot(along,up,inwards)||1;
    n.setXYZ(i,(w.alongX?along:w.insideX*inwards)/l,up/l,(w.alongX?w.insideZ*inwards:along)/l);
  }
  g.computeBoundingBox();g.computeBoundingSphere();return g;
}
/** The faces of a bare wall that anybody sees: its two sides, and not the ends that the posts cover. */
const f0=(kit:Kit,w:Wall)=>{const f=edgeFrame(kit,0,0,dirOf(-w.insideX,-w.insideZ));return f.IN|f.OUT;};
/** Post and beam: the wall of the wooden house, dressed on every side that somebody sees, each to its own ceiling. */
function timberWall(kit:Kit,w:Wall,inner:Cell|undefined,outer:Cell|undefined,kind:string,posts:ReturnType<typeof createWallPostCollector>){
  const {layout,seed}=kit,[cx,cz]=insideOf(w),dir=dirOf(-w.insideX,-w.insideZ),own=inner?ceilingOf(kit,inner):w.h,other=w.twoSided&&outer?ceilingOf(kit,outer):0,open=!!inner&&openLane(kit.stage,inner),variation=variationOf(seed,w);
  // Whichever ceiling is higher, no gap may stay open over the lower one.
  const h=Math.max(own,other,w.twoSided?w.h:0),lit=litWall(layout,w),shine=lit?firstFront(layout,w)?'first':'lit':null;
  kit.box(w.x,h/2,w.z,w.alongX?4:WALL_HALF*2,h,w.alongX?WALL_HALF*2:4,'dark',f0(kit,w));
  posts.add({...w,h},layout.relief.flat?undefined:layout.relief.plane(cx,cz));
  // Whoever is in a lit room sees its paper from behind.
  dressTimber(plate(edgeFrame(kit,cx,cz,dir),2-WALL_HALF),{h:own,letter:lit?'S':letterOf(kit,cx,cz,w.alongX,kind,inner?.section==='room'),stone:kind==='stone',lit:null,variation});
  if(!w.twoSided)return;
  const ox=cx-w.insideX,oz=cz-w.insideZ;
  if(other&&!lined(kit,ox,oz))dressTimber(plate(edgeFrame(kit,ox,oz,dirOf(w.insideX,w.insideZ)),2-WALL_HALF),{h:other,letter:letterOf(kit,ox,oz,w.alongX,outer!.kind,false),stone:outer!.kind==='stone',lit:shine,variation:variation+3});
  if(open&&outer&&openLane(kit.stage,outer))laneCoping(kit,w,h);
}

/** The timber posts shared by neighbouring bays. */
export function buildPosts(kit:Kit,posts:ReturnType<typeof createWallPostCollector>){
  const {box}=kit;
  // A post is as tall over its own foot as it is, whichever terraces it joins: it is judged by that, not by where it stands.
  for(const p of posts.values()){kit.level(p.from);box(p.x,(p.to-p.from)/2,p.z,POST,p.to-p.from,POST,'wood',ALL&~PY&~NY);}
  kit.level(0);
}

/** Upper edge of the frame of a sliding door; the panel over it begins here. */
export const frameTop=(stage:StageId)=>stage==='ultrareal'?3.1:stage==='parallel'||stage==='mountain'?2.93:3.4;
/** Sliding frames end at 3.41 m. Seal the remaining transom to the room ceiling;
 * a taller room must not expose the sky above its closed doorway. */
export function buildTransoms(kit:Kit){
  const {layout,hotel,mountain,parallel,circus,gothic,box}=kit;
  if(!circus)for(const d of layout.doors){
    // Every side is closed up to its own ceiling, the higher of the two counts; open country has none and its walls end at theirs.
    const side=(s:number)=>{const c=layout.grid.get(Math.round((d.x+(d.alongX?0:s*2))/4)+','+Math.round((d.z+(d.alongX?s*2:0))/4));return !c?0:c.kind==='field'&&openLane(kit.stage,c)?PRECINCT:ceilingOf(kit,c);};
    const sides=[side(1),side(-1)],drawn=hotel||parallel||mountain?0:Math.max(...sides),field=sides.some(h=>h===PRECINCT);
    const top=field&&!hotel&&!parallel&&!mountain&&!gothic?drawn:Math.max(drawn,...layout.rooms.filter(r=>(d.rooms??[d.room]).includes(r.id)).map(r=>r.h));
    const foot=frameTop(kit.stage);if(top<=foot+.01)continue;
    kit.level(layout.land(d.x,d.z));const deep=mountain?.06:.30;box(d.x,(top+foot)/2,d.z,d.alongX?4:deep,top-foot,d.alongX?deep:4,parallel?'parallelPaint':gothic?'concrete':'dark');
    if(mountain)for(const s of [1,-1]){const x=Math.round((d.x+(d.alongX?0:s*2))/4),z=Math.round((d.z+(d.alongX?s*2:0))/4),way=dirOf(d.alongX?0:-s,d.alongX?-s:0);raiseLintel(kit,x,z,way,foot);raiseOverDoor(kit,x,z,way,foot);}
    // Over the door of a high hall the plaster of its walls goes on.
    if(!hotel&&!parallel&&!mountain&&!gothic)for(const [i,s] of [1,-1].entries()){const h=sides[i];if(h<4)continue;const f=edgeFrame(kit,Math.round((d.x+(d.alongX?0:s*2))/4),Math.round((d.z+(d.alongX?s*2:0))/4),dirOf(d.alongX?0:-s,d.alongX?-s:0)),p=plate(f,1.85);p.bar(0,(3.52+h-.34)/2,.02,BAY,h-.34-3.52,'plaster');p.bar(0,h-.2,.06,BAY,.28,'dark',NY);if(h>5)p.bar(0,4.2,.06,BAY,.16,'dark',NY);}
    if(field&&!gothic&&kit.stage!=='abyss')laneCoping(kit,{x:d.x,z:d.z,alongX:d.alongX,insideX:d.alongX?0:1,insideZ:d.alongX?1:0,h:top},top);
  }
  kit.level(0);
}

/** A number for a place and a piece, the same in every night: nothing on a shelf is dealt from a stream that others read. */
const pick=(x:number,z:number,i:number,n:number)=>((Math.imul(Math.round(x*4)+i*31,73856093)^Math.imul(Math.round(z*4)-i*17,19349663))>>>7)%n;
/** What was sold in the alley: a counter with its board, and on it jars of dark glass, each filled as high as somebody left it, under wooden lids. */
function counter(kit:Kit,w:Wall,x:number,z:number){
  const {box,add,mobile}=kit,n=mobile?6:9,along=(a:number,d:number)=>[x+(w.alongX?a:w.insideX*d),z+(w.alongX?w.insideZ*d:a)] as const,size=(l:number,d:number)=>w.alongX?[l,d] as const:[d,l] as const;
  const [bw,bd]=size(2.7,.47),[tw,td]=size(2.8,.55),[fw,fd]=size(2.8,.55);box(x,.49,z,bw,.82,bd,'wood');box(x,.06,z,fw,.12,fd,'dark',ALL&~NY);box(x,.97,z,tw,.14,td,'dark');
  const FOOT=1.04,gap=pick(x,z,9,5);
  for(let i=0;i<5;i++){
    // One is missing, and none stands quite in line.
    if(i===gap)continue;const big=pick(x,z,i,3),r=.115+big*.017,h=.30+pick(x,z,i+5,4)*.045,full=h*(.35+pick(x,z,i+11,5)*.12),[px,pz]=along((i-2)*.49+(pick(x,z,i+3,7)-3)*.012,-.02+(pick(x,z,i+7,5)-2)*.022);
    add(new THREE.CylinderGeometry(r-.012,r-.02,full,n).translate(px,FOOT+full/2+.004,pz),'wood');
    add(new THREE.LatheGeometry([[r-.01,0],[r,.03],[r,h*.78],[r*.74,h]].map(([a,y])=>new THREE.Vector2(a,y)),n).translate(px,FOOT+.002,pz),'glass');
    add(new THREE.CylinderGeometry(r*.80,r*.84,.045,n).translate(px,FOOT+h+.022,pz),'wood');if(!mobile)add(new THREE.CylinderGeometry(.018,.026,.035,5,1).translate(px,FOOT+h+.06,pz),'dark');
  }
}
/** A boiler on a foot of its own: sheet iron in three rounds, and a hoop over each seam where the rust came through. */
function boiler(kit:Kit,x:number,z:number,alongX:boolean){
  const {cylinder,box}=kit;cylinder(x,.06,z,.34,.12,'concrete');cylinder(x,1.13,z,.28,2.02,'steel');for(const y of [.2,.78,1.46,2.1])cylinder(x,y,z,.295,.055,'rust');cylinder(x,2.2,z,.2,.14,'steel',.28);
  box(x,1.12,z,alongX?.8:.45,.09,alongX?.45:.8,'steel');
}
/** A trough of the bath house: the water lies a hand below its rim. */
function trough({box}:Kit,x:number,z:number,alongX:boolean){
  const at=(a:number,d:number,y:number,l:number,h:number,t:number,m:'tile'|'water',faces=ALL&~NY)=>box(x+(alongX?a:d),y,z+(alongX?d:a),alongX?l:t,h,alongX?t:l,m,faces);
  at(0,0,.38,1.6,.76,.5,'tile');at(0,0,.815,1.48,.015,.38,'water',PY);for(const s of [-1,1]){at(0,s*.22,.835,1.6,.15,.06,'tile');at(s*.77,0,.835,.06,.15,.38,'tile');}
}
/** Counters, drums and basins that stand against the walls of their wing. */
export function buildWallFittings(kit:Kit){
  const {layout,hotel,mountain,parallel,circus,block}=kit;
  // What closes a long view belongs to somebody else, and in a lining there is no room.
  const ends=new Set(layout.plan.ends.map(e=>(e.x*4+DIR[e.dir][0]*2)+','+(e.z*4+DIR[e.dir][1]*2)));
  for(const w of circus||parallel||mountain||hotel?[]:layout.walls){if(w.open||w.twoSided||Math.abs(Math.round((w.x+w.z)/2))%7!==0||ends.has(w.x+','+w.z)||lined(kit,...insideOf(w)))continue;const x=w.x+w.insideX*.35,z=w.z+w.insideZ*.35,kind=w.kind;
    kit.stand(...insideOf(w));
    if(kind==='shop'){
      counter(kit,w,x,z);block(x,z,w.alongX?2.8:.55,w.alongX?.55:2.8,1.04);
    }else if(kind==='factory'||kind==='cistern'){
      boiler(kit,x,z,w.alongX);block(x,z,.65,.65,2.3);
    }else if(kind==='bath'){
      trough(kit,x,z,w.alongX);block(x,z,w.alongX?1.6:.5,w.alongX?.5:1.6,.93);
    }
  }
  kit.level(0);
}
