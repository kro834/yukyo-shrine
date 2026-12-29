import * as THREE from 'three';
import {DIR,type ViewEnd} from '../corridor-plans.ts';
import {SCROLLS,scrollCard} from './boards.ts';
import {bayOf,boatCeiling,wayOf} from './cells.ts';
import {edgeFrame,type EdgeFrame} from './frame.ts';
import {NY,PY} from '../static-batch.ts';
import {parallelOpen} from '../parallel-world.ts';
import {mountainOutdoor} from '../mountain-plan.ts';
import {gatedCells} from '../movers.ts';
import {seededRandom} from '../seeded-random.ts';
import type {Kit} from '../build-kit.ts';
import type {SectorLayout} from '../sector-layout.ts';
import type {Cell} from '../shrine-layout.ts';
import type {StageId} from '../stage-profile.ts';
import type {MaterialKey} from '../world-materials.ts';

export const END_STREAM=0x7e15,/** Candela of the flame at the end of a view. */END_POWER=4;
export const SORTS=['shoji','alcove','andon','cups','gates'] as const;
export type EndSort=typeof SORTS[number];
/** The harmless brothers of the masks that sleep as things. */
export const TWINS=['bell','kimono','cabinet','stand'] as const;
export type Twin=typeof TWINS[number];
export type End=ViewEnd&{sort:EndSort;twin?:Twin;/** No wall behind it, only a railing or bare rock. */free:boolean;/** Picks the crest, the scroll, the side of the candle. */pick:number};
/** Metres that a twin keeps from the home of every mask, and cells from every lantern crossing. */
export const TWIN_CLEAR={home:24,lantern:3,apart:24} as const;
/** Stages where a thing at the wall is only a thing already, and those without a temple. */
const NO_TWINS:ReadonlySet<StageId>=new Set(['ultrareal','parallel','error']);
/** Where the masks of the ground storey have their homes: the walkable cell nearest to each of these points (`Enemies`). */
const HOMES=[[0,-64],[-44,-44],[44,-80],[132,172],[128,-116],[-144,-100],[-120,100],[100,-36]] as const;
/** The strongest one keeps the gold instead, up to 24 m on foot from an alley that nobody knows before the night is dealt. */
const GUARD_FROM_ALLEY=24;
/** Those homes, from the layout alone. Of two cells equally near the last one counts, as it does there; nobody lives on a bridge that a gate can shut. */
export function maskHomes(layout:SectorLayout){
  const shuts=gatedCells(layout.movers,layout.plan),near:[number,number,number][]=HOMES.map(()=>[Infinity,0,0]);
  for(const c of layout.walked){if(shuts.has(c.x+','+c.z)||layout.structures.reserved(c.x,c.z))continue;HOMES.forEach(([x,z],i)=>{const d=Math.hypot(c.x*4-x,c.z*4-z);if(d<=near[i][0])near[i]=[d,c.x*4,c.z*4];});}
  return near.map(([,x,z])=>({x,z}));
}
/** What a lamp of sections.ts or cells.ts takes of the wall at the end of a view. `foot`: the andon among the feet of the gates
 * stands right before it, and is itself what one walks towards. `head`: on a wall of a low cell its lamp may hang from 1.95 m up. */
export function lampBefore(layout:SectorLayout,stage:StageId,c:Cell,dir:number):'foot'|'head'|null{
  if(!c.lamp||stage==='ultrareal'||stage==='parallel'||stage==='mountain')return null;
  if(c.section==='torii'){
    const kit={layout} as Kit,{open}=wayOf(kit,c),closed=[0,1,2,3].filter(d=>!open[d]),walls=closed.filter(d=>bayOf(kit,c,d)!=='rail'),list=walls.length?walls:closed;
    return list[(Math.floor((c.x+c.z)/3)&1)%list.length]===dir?'foot':null;
  }
  return c.h<3.2&&c.section!=='hall'&&stage!=='orchestra'&&stage!=='circus'?'head':null;
}
/** What stands at the end of every long view of a world, from the seed alone. */
export function planEnds(layout:SectorLayout,seed:number,stage:StageId):End[]{
  const random=seededRandom(seed^END_STREAM),out:End[]=[],walls=new Map(layout.walls.map(w=>[w.x+','+w.z,w])),doors=new Set(layout.doors.map(d=>d.x+','+d.z));let last:EndSort|null=null;
  for(const e of layout.plan.ends){
    // Drawn for every end alike, so that a wall that a structure took does not shift the stream for all others.
    const roll=random(),pick=Math.floor(random()*1024),[dx,dz]=DIR[e.dir],x=e.x*4+dx*2,z=e.z*4+dz*2,c=layout.grid.get(e.x+','+e.z),wall=walls.get(x+','+z);
    if(!c||c.section==='structure'||layout.structures.at(e.x,e.z)>=0||!wall||wall.open||doors.has(x+','+z))continue;
    const lamp=lampBefore(layout,stage,c,e.dir);if(lamp==='foot')continue;
    const open=stage==='parallel'&&parallelOpen(c.kind)||stage==='mountain'&&mountainOutdoor(c),free=open||c.kind==='cave'||c.kind==='field',works=c.kind==='yokocho'||c.kind==='factory'||c.kind==='cistern';
    const may=SORTS.filter(k=>k!==last&&!((free||lamp)&&(k==='shoji'||k==='alcove'))&&!(works&&k==='alcove'));
    // In a hall the views end side by side on one wall: there the neighbours differ too, as far as five sorts go round.
    const beside=new Set(out.filter(o=>o.dir===e.dir&&Math.abs(o.x-e.x)+Math.abs(o.z-e.z)<=2).map(o=>o.sort)),other=may.filter(k=>!beside.has(k)),allowed=other.length?other:may,sort=allowed[Math.floor(roll*allowed.length)];last=sort;
    out.push({...e,sort,pick,free});
  }
  if(!NO_TWINS.has(stage))placeTwins(out,layout,stage,random);
  return out;
}
/** Deals the four twins to ends with a plain wall, far from everybody who might be mistaken for one. */
function placeTwins(ends:End[],layout:SectorLayout,stage:StageId,random:()=>number){
  const homes=maskHomes(layout),alleys=layout.cells.filter(c=>c.kind==='yokocho'),order=ends.map((e,i)=>({e,i,roll:random()})).sort((a,b)=>a.roll-b.roll),far=(e:End)=>{let d=Infinity;for(const c of alleys)d=Math.min(d,Math.hypot(c.x-e.x,c.z-e.z)*4);return d;};
  const fit=order.filter(({e})=>{const c=layout.grid.get(e.x+','+e.z)!;return !e.free&&c.kind!=='yokocho'&&!lampBefore(layout,stage,c,e.dir)&&homes.every(h=>Math.hypot(h.x-e.x*4,h.z-e.z*4)>=TWIN_CLEAR.home)&&layout.plan.lanterns.every(([x,z])=>Math.abs(x-e.x)+Math.abs(z-e.z)>=TWIN_CLEAR.lantern);}).map(o=>({...o,far:Math.min(far(o.e),TWIN_CLEAR.home+GUARD_FROM_ALLEY)})).sort((a,b)=>b.far-a.far||a.roll-b.roll);
  const taken:End[]=[],kinds=TWINS.map(k=>({k,roll:random()})).sort((a,b)=>a.roll-b.roll).map(o=>o.k);
  for(const {e} of fit){if(taken.length===kinds.length)break;if(taken.some(o=>Math.hypot(o.x-e.x,o.z-e.z)*4<TWIN_CLEAR.apart))continue;e.twin=kinds[taken.length];taken.push(e);}
}
type EndLook={frame:MaterialKey;shelf:MaterialKey;back:MaterialKey;lit:MaterialKey;gate:MaterialKey;cup:MaterialKey;color:string};
/** What the wall of a stage lends to these things. The kit changes the ordinary woods by itself. */
function lookOf(kit:Kit):EndLook{
  if(kit.gothic)return {frame:'stone',shelf:'stone',back:'concrete',lit:'washiLit',gate:'gold',cup:'gold',color:'#f4bb78'};
  if(kit.circus)return {frame:'circusDark',shelf:'circusPaint',back:'circusRed',lit:'washiLit',gate:'circusIvoryPaint',cup:'circusBrass',color:'#e8b478'};
  if(kit.hotel)return {frame:'hotelOak',shelf:'hotelOak',back:'hotelShade',lit:'washiLit',gate:'hotelBrass',cup:'hotelBrass',color:'#e0b888'};
  if(kit.parallel)return {frame:'steel',shelf:'steel',back:'parallelPaint',lit:'coolLight',gate:'parallelBlue',cup:'parallelTiles',color:'#c4d2cc'};
  if(kit.mountain)return {frame:'wood',shelf:'wood',back:'black',lit:'washiLit',gate:'rust',cup:'steel',color:'#e6b67c'};
  return {frame:'dark',shelf:'wood',back:'plaster',lit:'washiLit',gate:'vermilion',cup:'pottery',color:'#f4bb78'};
}
/** Nothing of a wall stands out farther than this: rails, lattices and boards end behind it. */
const WALL=1.72;
/** A view's end with the frame it is built in and what is free above it. */
type Wall=EdgeFrame&{top:number;/** Fewer pieces: on small machines, and where the stage draws all six faces of every box. */plain:boolean};
const flat=(g:THREE.BufferGeometry,t:number,y:number,u:number)=>g.translate(t,y,-u);
/** Turned about its middle and lying in the plane of the wall. */
const leaned=(g:THREE.BufferGeometry,angle:number,t:number,y:number,u:number)=>g.rotateZ(angle).translate(t,y,-u);
const round=(top:number,below:number,h:number,sides:number,open=true)=>new THREE.CylinderGeometry(top,below,h,sides,1,open);
/** A candle, and on a floor its dish. */
function candle(f:Wall,look:EndLook,t:number,y:number,u:number,h=.14,dish=true){
  const sides=4;if(dish)f.put(flat(round(.055,.035,.022,sides+1),t,y+.011,u),look.cup);
  f.put(flat(round(.017,.019,h,sides),t,y+h/2,u),'linen');f.put(flat(new THREE.ConeGeometry(.013,.062,sides,1,true),t,y+.031+h,u),'light');
}
/** Four crests: rings with something in them, dark on the lit paper. */
function crest(f:Wall,pick:number,r:number,t:number,y:number,u:number){
  const n=f.plain?14:20,part=(g:THREE.BufferGeometry,dt=0,dy=0)=>f.put(flat(g,t+dt,y+dy,u),'black'),disc=(q:number,s:number,dt=0,dy=0)=>part(new THREE.CircleGeometry(q,s),dt,dy);
  part(new THREE.RingGeometry(r*.84,r,n));
  if(pick===0)for(const a of [90,210,330])disc(r*.27,9,Math.cos(a*Math.PI/180)*r*.38,Math.sin(a*Math.PI/180)*r*.38);
  else if(pick===1)for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0]])disc(r*.26,4,a*r*.33,b*r*.33);
  else if(pick===2)disc(r*.42,f.plain?10:16);
  else for(const a of [-1,1]){part(new THREE.PlaneGeometry(r*.13,r*1.2),a*r*.27);part(new THREE.PlaneGeometry(r*1.2,r*.13),0,a*r*.27);}
}
/** 紋障子: a window of paper with a crest in it and somebody's light behind. */
function shoji(f:Wall,e:End,look:EndLook){
  const {IN,plain,top}=f,w=1.9,sill=.55,h=top-sill-.07,mid=sill+h/2,level=IN|PY|NY,front=1.50,deep=.38,u=front+deep/2;
  for(const a of [-1,1])f.box(a*(w/2+.045),top/2,u,.09,top,deep,look.frame,side(f));
  f.box(0,top-.035,u-.01,w+.26,.07,deep+.02,look.frame,ALL_BUT_BACK(f));f.box(0,sill-.035,front+.06,w,.07,.12,look.frame,level);
  f.boards(0,1.545,w,0,sill-.07,.48,e.pick,look.shelf);if(!plain)f.box(0,.05,1.53,w,.10,.03,look.frame,IN|PY);
  f.box(0,mid,1.62,w,h,.02,look.lit,IN);crest(f,e.pick>>1&3,Math.min(.45,h*.36),0,mid,1.604);
  for(const i of plain?[0]:[-1,0,1])f.box(i*w/4,mid,1.585,i?.024:.055,h,.03,look.frame,side(f));
  const rows=plain?2:4;for(let j=1;j<=rows;j++)f.box(0,sill+h*j/(rows+1),1.588,w,.022,.024,look.frame,IN);
  f.fixture(0,mid,1.32,look.color,0,END_POWER);
}
const side=(f:Wall)=>f.IN|f.LEFT|f.RIGHT;
const ALL_BUT_BACK=(f:Wall)=>f.IN|f.LEFT|f.RIGHT|PY|NY;
/** 床の間: a hollow with a scroll and one candle, kept for somebody who is late. */
function alcove(f:Wall,e:End,look:EndLook){
  const {IN,plain}=f,top=Math.min(2.2,f.top),floor=.35,s=e.pick&1?1:-1,u=1.67,deep=.42;
  f.box(0,(floor+top)/2,WALL+.01,1.8,top-floor,.02,look.back,IN);f.box(0,floor/2,1.605,1.8,floor,.25,look.shelf,IN|PY);f.box(0,floor-.045,1.465,1.8,.09,.03,look.frame,IN|PY|NY);
  // One post is squared, the other is a tree as it grew.
  f.box(-s*.96,(top-.06)/2,u,.12,top-.06,deep,look.frame,side(f));f.put(flat(round(.062,.078,top,plain?6:8),s*.955,top/2,1.53),look.shelf);f.box(s*.98,top/2,1.74,.12,top,.28,look.frame,side(f));
  f.box(0,top+.01,u,2.12,.14,deep,look.frame,ALL_BUT_BACK(f));f.box(0,top-.20,1.60,1.80,.05,.16,look.shelf,IN|NY);
  const y=(floor+top)/2+.06,tall=Math.min(1.5,top-floor-.36);scroll(f,e.pick>>1,-s*.12,y,1.69,.45,tall);
  for(const a of [-1,1])f.box(-s*.12,y+a*tall/2,1.685,.53,.034,.034,look.frame,ALL_BUT_BACK(f));
  candle(f,look,s*.50,floor,1.56,.17);
  if(!plain){f.box(-s*.62,floor+.03,1.58,.34,.05,.20,look.frame,side(f)|PY);f.put(flat(round(.036,.055,.15,6),-s*.62,floor+.13,1.58),look.cup);}
  f.fixture(s*.42,floor+.62,1.36,look.color,0,END_POWER);
}
/** Paper with one of the pictures that boards.ts paints under the names. */
function scroll(f:Wall,pick:number,t:number,y:number,u:number,w:number,h:number){f.put(flat(scrollCard(pick%SCROLLS,w,h),t,y,u),'sign');}
/** A board on the wall, or on two feet where there is none, with a small roof. Returns the height of its upper face. */
function shelf(f:Wall,e:End,look:EndLook,y:number,w:number,roof:number){
  const {IN,LEFT,RIGHT}=f;f.box(0,y-.025,1.665,w,.05,.43,look.shelf,ALL_BUT_BACK(f));
  if(!e.free)f.box(0,y-.09,1.475,w-.08,.08,.03,look.frame,IN);else for(const a of [-1,1])f.box(a*(w/2-.09),(y-.05)/2,1.66,.08,y-.05,.20,look.frame,IN|(a<0?RIGHT:LEFT));
  // Boards behind it: the flame needs something to fall on.
  f.box(0,(y+roof)/2,WALL+.005,w-.06,roof-y,.01,look.shelf,IN);for(const a of [-1,1])f.box(a*(w/2-.045),(y+roof)/2,1.77,.06,roof-y,.20,look.frame,e.free?IN|(a<0?RIGHT:LEFT):side(f));
  f.box(0,roof+.02,1.66,w+.14,.04,.42,look.frame,ALL_BUT_BACK(f));return y;
}
/** 三つ行灯: three lamps for three people. The middle one is out. */
function andon(f:Wall,e:End,look:EndLook){
  const {IN,LEFT,RIGHT}=f,y=shelf(f,e,look,1.0,1.5,Math.min(1.72,f.top)),lit=f.kit.parallel?'coolLight':'light';
  for(const i of [-1,0,1]){
    const t=i*.46,u=1.60;
    f.box(t,y+.22,u,.24,.34,.21,i?lit:'dark',side(f));f.box(t,y+.025,u,.30,.03,.27,look.frame,side(f)|PY);f.box(t,y+.405,u,.30,.03,.27,look.frame,ALL_BUT_BACK(f));
    f.box(t-.128,y+.215,1.483,.022,.35,.022,look.frame,IN|LEFT);f.box(t+.128,y+.215,1.483,.022,.35,.022,look.frame,IN|RIGHT);if(!f.plain)f.box(t,y+.25,1.488,.236,.012,.012,look.frame,IN);
  }
  f.fixture(0,y+.30,1.32,look.color,0,END_POWER);
}
/** 供物棚: five cups and one flame. */
function cups(f:Wall,e:End,look:EndLook){
  const {IN}=f,y=shelf(f,e,look,1.05,1.36,Math.min(1.72,f.top)),n=f.plain?5:6,fallen=e.pick>>1&1?4:-1;
  f.box(0,y-.10,1.448,.86,.24,.006,'linen',IN);
  // A little screen of paper keeps the draught from the flame, and carries it down the whole corridor.
  f.box(0,y+.205,1.68,.40,.33,.02,f.kit.parallel?'coolLight':'light',IN);for(const a of [-1,1])f.box(a*.21,y+.20,1.675,.022,.40,.03,look.frame,IN);
  f.box(0,y+.385,1.672,.44,.022,.03,look.frame,IN);candle(f,look,0,y,1.60,.09);
  for(let i=0;i<5;i++){
    const t=(i-2)*.225,u=i===2?1.49:1.55,g=round(.044,.029,.066,n);
    if(i===fallen)f.put(leaned(g,1.45,t+.02,y+.042,u),look.cup);
    else{f.put(flat(g,t,y+.034,u),look.cup);f.put(flat(new THREE.CircleGeometry(.041,n).rotateX(-Math.PI/2),t,y+.058,u),'black');}
  }
  f.fixture(0,y+.36,1.32,look.color,0,END_POWER);
}
/** 小鳥居: five gates as somebody gives them who has made a wish. The last one did not stand. */
function gates(f:Wall,e:End,look:EndLook){
  const {IN,LEFT,RIGHT}=f,roof=Math.min(1.84,f.top),y=shelf(f,e,look,.95,1.6,roof),s=e.pick&1?1:-1;
  for(let i=0;i<4;i++){
    const t=s*(i-2)*.295,u=1.545+(i&1)*.05;
    for(const a of [-1,1])f.box(t+a*.082,y+.225,u,.026,.45,.026,look.gate,side(f));
    f.box(t,y+.355,u,.21,.022,.018,look.gate,IN);f.box(t,y+.445,u,.272,.028,.034,look.gate,IN);f.box(t,y+.468,u,.29,.018,.042,'black',IN|PY);
  }
  // It lies on its back, its beam away from the others.
  const t=s*.52,end=s>0?RIGHT:LEFT;for(const a of [-1,1])f.box(t,y+.013,1.60+a*.082,.43,.026,.026,look.gate,IN|PY);
  f.box(t+s*.225,y+.016,1.60,.030,.032,.272,look.gate,IN|PY|end);
  candle(f,look,s*-.72,y,1.52,.10,false);
  // Lit paper behind them, but only above their beams: against it they would be black.
  f.box(0,(y+.52+roof)/2,1.71,1.42,roof-y-.52,.01,f.kit.parallel?'coolLight':'washiLit',IN);f.box(0,y+.51,1.70,1.42,.02,.03,look.frame,IN|PY);
  f.fixture(-s*.2,y+.70,1.30,look.color,0,END_POWER);
}
function raiseSort(f:Wall,e:End,look:EndLook){({shoji,alcove,andon,cups,gates})[e.sort](f,e,look);}

/** A temple bell that somebody took down and never fetched: whole, with every knob and its boss, and nobody under it. */
function bell(f:Wall,e:End,look:EndLook){
  const {plain}=f,u=1.37,sides=plain?12:20,profile=(plain?[[.36,0],[.33,.30],[.315,.65],[.28,.90],[.135,1.12],[0,1.15]]:[[.345,.012],[.36,0],[.35,.07],[.332,.30],[.342,.31],[.338,.335],[.324,.345],[.315,.62],[.324,.632],[.318,.66],[.28,.90],[.23,1.04],[.135,1.12],[0,1.15]]) as [number,number][];
  f.put(flat(new THREE.LatheGeometry(profile.map(([r,y])=>new THREE.Vector2(r,y)),sides),0,0,u),BRONZE);
  f.put(flat(new THREE.TorusGeometry(.068,.0175,plain?4:5,plain?8:12).scale(1,1.1,1),0,1.225,u),BRONZE);
  const ring=round(.052,.056,.014,plain?8:12,false).rotateX(Math.PI/2);f.put(flat(ring,0,.42,u-.334),BRONZE);
  if(!plain)for(const a of [-1,1])for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const angle=a*(.42+i*.19),h=.70+j*.075,r=.314-(h-.65)*.14;f.put(new THREE.ConeGeometry(.0185,.013,6,1,true).rotateX(Math.PI/2).translate(0,h,r+.0065).rotateY(angle).translate(0,0,-u),BRONZE);
  }
  f.block(0,u,.70,.70,1.3);candle(f,look,-.62,0,1.60,.20);candle(f,look,.66,0,1.52,.11);
  f.box(0,1.62,1.735,1.5,.62,.01,'washiLit',f.IN);for(const y of [1.29,1.95])f.box(0,y,1.77,1.62,.05,.22,look.frame,ALL_BUT_BACK(f));for(const t of [-.78,-.26,.26,.78])f.box(t,1.62,1.715,.035,.62,.04,look.frame,side(f));
  f.fixture(0,1.62,1.30,look.color,0,END_POWER);
}
const BRONZE:MaterialKey='earth';
/** Half-widths and half-depths of the hanging cloth, from the hem up. */
const CLOTH=[[.03,.335,.085],[.50,.300,.075],[1.18,.268,.060],[1.78,.270,.056],[2.03,.270,.040]] as const;
/** A mourning kimono on its rack: caps on both ends of the pole, sleeves pinned out straight, and the rack has feet. */
function kimono(f:Wall,e:End,look:EndLook){
  const {plain}=f,u=1.575,columns=plain?6:14,p:number[]=[],uv:number[]=[],index:number[]=[];
  CLOTH.forEach(([y,w,d],j)=>{for(let i=0;i<=columns;i++){const a=i/columns*2-1,fold=Math.cos(a*Math.PI*3.5)*.012*(1-j/CLOTH.length);p.push(a*w,y,d*Math.sqrt(Math.max(0,1-a*a*.96))+fold);uv.push(a*w,y);if(i&&j){const q=j*(columns+1)+i,b=q-columns-1;index.push(b-1,b,q,b-1,q,q-1);}}});
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();f.put(flat(g,0,0,u),'black');
  // Daylight between sleeve and body says that these are sleeves.
  for(const a of [-1,1]){f.box(a*.4025,1.60,u,.285,.80,.05,'black',side(f)|NY);f.box(a*.29,1.87,u,.06,.27,.044,'black',f.IN|NY);f.put(flat(new THREE.CircleGeometry(.042,plain?8:12),a*.43,1.70,u-.0265),'linen');}
  f.put(flat(new THREE.CircleGeometry(.045,plain?8:12),0,1.88,u-.066),'linen');f.box(0,2.045,u,.23,.03,.09,'linen',side(f)|PY);f.box(0,1.32,u-.062,.545,.27,.012,'steel',side(f)|PY|NY);f.box(0,1.32,u-.070,.55,.022,.010,'linen',f.IN);
  f.put(flat(round(.013,.013,1.26,6).rotateZ(Math.PI/2),0,1.985,u),look.shelf);for(const a of [-1,1])f.box(a*.645,1.985,u,.035,.045,.045,'gold',ALL_BUT_BACK(f));
  for(const a of [-1,1]){f.box(a*.60,1.0,u+.03,.04,1.99,.04,look.shelf,side(f));f.box(a*.60,.03,1.59,.07,.06,.27,look.shelf,ALL_BUT_BACK(f));}
  f.box(0,.24,u+.03,1.2,.035,.03,look.shelf,f.IN|PY);
  // It hangs before lit paper: from afar one sees only its outline.
  f.box(0,1.16,1.735,1.62,2.08,.01,'washiLit',f.IN);for(const a of [-1,1])f.box(a*.84,1.085,1.75,.07,2.17,.24,look.frame,side(f));f.box(0,2.20,1.75,1.75,.06,.24,look.frame,ALL_BUT_BACK(f));for(const t of [-.42,.42])f.box(t,1.16,1.722,.022,2.08,.016,look.frame,side(f));
  f.fixture(.55,1.35,1.30,look.color,0,END_POWER);
}
/** A small cabinet for an image, its two doors open: nothing is in it. */
function cabinet(f:Wall,e:End,look:EndLook){
  const {IN,LEFT,RIGHT}=f,u=1.60,low=.86,h=.42,mid=low+h/2;
  f.box(0,low-.03,1.65,1.10,.06,.40,look.shelf,ALL_BUT_BACK(f));for(const a of [-1,1])f.box(a*.48,(low-.06)/2,1.59,.07,low-.06,.22,look.frame,side(f));f.box(0,.20,1.60,.90,.05,.12,look.frame,IN|PY);
  f.box(0,mid,u+.10,.24,h,.012,'black',IN);for(const a of [-1,1])f.box(a*.114,mid,u,.012,h,.22,look.frame,LEFT|RIGHT|IN);f.box(0,low+.008,u,.216,.016,.22,look.shelf,IN|PY);f.box(0,low+h-.006,u,.24,.012,.22,look.frame,IN|NY);
  // A low roof with four slopes.
  const roof=new THREE.CylinderGeometry(.10,.226,.06,4,1).rotateY(Math.PI/4).toNonIndexed();roof.computeVertexNormals();f.put(flat(roof,0,low+h+.03,u+.012),look.frame);
  for(const a of [-1,1]){
    const leaf=new THREE.BoxGeometry(.112,.36,.011).translate(a*.056,0,0).rotateY(a*.42);f.put(flat(leaf,a*.12,mid,u-.112),look.shelf);
    f.put(flat(new THREE.BoxGeometry(.014,.05,.010).translate(a*.10,0,.010).rotateY(a*.42),a*.12,mid,u-.112),'gold');
  }
  candle(f,look,-.40,low,1.56,.15);candle(f,look,.40,low,1.56,.10);scroll(f,e.pick>>1,0,1.72,1.72,.30,.70);
  f.fixture(0,1.38,1.30,look.color,0,END_POWER);
}
/** An offering stand on a cloth, and something lies on it. */
function stand(f:Wall,e:End,look:EndLook){
  const {IN,LEFT,RIGHT,plain}=f,u=1.53,low=.67,n=plain?8:12,red:MaterialKey=f.kit.circus?'circusRed':'vermilion';
  f.box(0,low/2,1.56,.84,low,.36,red,side(f)|PY);for(let i=plain?-1:-3;i<=(plain?1:3);i++)f.box(i*(plain?.25:.115),low/2-.02,1.372,.035,low-.04,.022,red,side(f));
  f.box(0,low+.15,u,.32,.30,.32,look.shelf,side(f));f.box(0,low+.325,u,.40,.05,.40,look.shelf,ALL_BUT_BACK(f));
  // The jewel-shaped openings of a real one are cut through on three sides.
  for(const a of [-1,0,1]){const g=new THREE.CircleGeometry(.062,plain?6:10).scale(1,.92,1).translate(0,0,.1615).rotateY(a*Math.PI/2);f.put(flat(g,0,low+.155,u),'black');if(!plain)f.put(flat(new THREE.CircleGeometry(.036,3,Math.PI/2).scale(1,1.2,1).translate(0,.052,.1612).rotateY(a*Math.PI/2),0,low+.155,u),'black');}
  // Two rice cakes and an orange, not yet dry.
  const cake=(r:number,y:number,h:number,key:MaterialKey)=>f.put(flat(new THREE.LatheGeometry([[r*.72,0],[r,h*.45],[r*.66,h*.9],[0,h]].map(([q,v])=>new THREE.Vector2(q,v)),n),0,y,u),key);
  cake(.125,low+.35,.085,'linen');cake(.088,low+.43,.065,'linen');cake(.040,low+.492,.062,'candyYellow');
  f.box(0,low+.353,u-.12,.15,.004,.18,'paper',IN|PY);
  f.block(0,1.56,.84,.40,1.2);candle(f,look,-.60,0,1.58,.62);candle(f,look,.60,0,1.58,.50);
  f.box(0,1.62,1.735,1.3,.72,.01,'washiLit',IN);for(const y of [1.24,2.0])f.box(0,y,1.77,1.42,.05,.22,look.frame,ALL_BUT_BACK(f));for(const a of [-1,1])f.box(a*.68,1.62,1.77,.05,.72,.20,look.frame,LEFT|RIGHT|IN);
  f.fixture(0,1.62,1.30,look.color,0,END_POWER);
}
function raiseTwin(f:Wall,e:End,look:EndLook){({bell,kimono,cabinet,stand})[e.twin!](f,e,look);}

/** 見付: something lit at the end of every long view, and the four harmless twins of the masks that pretend to be things. */
export function* raiseEnds(kit:Kit):Generator<void>{
  const look=lookOf(kit);
  for(const e of planEnds(kit.layout,kit.seed,kit.stage)){
    kit.stand(e.x,e.z);const c=kit.layout.grid.get(e.x+','+e.z)!;
    // Low cells have a boat's bottom: over the wall it is only 2.30 m high.
    const f:Wall={...edgeFrame(kit,e.x,e.z,e.dir),top:Math.min(2.52,boatCeiling(kit,c)?c.h-.58:c.h-.42),plain:kit.mobile||kit.mountain};
    if(e.twin)raiseTwin(f,e,look);else raiseSort(f,e,look);
    yield;
  }
}
