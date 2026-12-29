import type {Room} from '../shrine-layout.ts';
import type {Kit} from '../build-kit.ts';
import type {CellKind as Kind} from '../shrine-layout.ts';
import {errorCeiling} from '../error-stage.ts';
import type {MaterialKey} from '../world-materials.ts';
import {matOf} from '../room-mats.ts';
import {seededRandom} from '../seeded-random.ts';
import {ALL,NY,craft,type Craft} from './craft.ts';
import {WALL,groundsOf,type Card,type Deal,type Spot} from './plan.ts';

/** One sentence of a room: what it is called, where it may stand, and the hands that build it. */
export type Scene=Card&{name:string;floor:'planks'|'tatami'|'stone';build:(r:Setting)=>void};
/** A corner between two walls: both lie at 0, the room towards −x and −z. `deep`: how far something may stand out from a wall. */
export type Nook=Craft&{deep:number;/** Whether the wall along x (that at z 0) and the one along z have room for something. */x:boolean;z:boolean};
/** Metres of a wall, from the corner on, that belong to no door. */
export const STRETCH=3.7;
/** Rock stands out from the line of the wall, and never evenly. */
const ROCK=.42;
/** What the beams and pipes of a wing take from the height under its ceiling. */
const BEAMS:Partial<Record<Kind,number>>={factory:.74,cistern:.74,bath:.33,shop:.24,hall:.36,stone:.26,passage:.26};
/** Broadest thing that leaves the slanting view between two crossings free. */
const SLANT=3.12;
/** Without a ceiling nothing should rise much above the walls. */
const OPEN=3.5;

export function setting(kit:Kit,room:Room,deal:Deal,roofed:boolean){
  const cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2,{kind,taken,free,hw,hd}=groundsOf(room,kit.stage),random=seededRandom(deal.seed),floor=matOf(room),made:Craft[]=[];
  const cell=kit.layout.grid.get(room.x1+','+room.z1),cave=cell?.kind==='cave'&&kit.stage!=='error',rim=WALL+(cave?ROCK:0);
  const keep=<C extends Craft>(c:C)=>{made.push(c);return c;},at=(s:Spot)=>{const c=keep(craft(kit,cx+s.x,cz+s.z,s.turn,floor)),{block}=c;return Object.assign(c,{
    /** Between two crossings that lie across from each other one looks past the piece: in the largest rooms by a hand's breadth. */
    block(x:number,z:number,w:number,d:number,high:number){block(x,z,Math.min(w,SLANT),Math.min(d,SLANT),high);},half:s.half,/** Error rooms: both pieces stand at one wall. Turned by this, +z leads to it. */toWall:s.turn&1?Math.PI/2:0,/** …and this way along x lies the outer corner. */out:s.turn&1?-1:1});};
  /** Counters and basins that the walls of some wings bring along. */
  const fittings=fittedWalls(kit,room);
  const nook=(s:Spot,deep:number):Nook=>{
    const sx=Math.sign(s.x),sz=Math.sign(s.z),x=cx+sx*(hw-rim),z=cz+sz*(hd-rim),c=keep(craft(kit,x,z,s.turn,floor)),alongX=fittings.some(f=>f.alongX&&Math.abs(f.z-cz-sz*hd)<.3&&(f.x-cx)*sx>0),alongZ=fittings.some(f=>!f.alongX&&Math.abs(f.x-cx-sx*hw)<.3&&(f.z-cz)*sz>0);
    // Every quarter turn exchanges the two walls.
    return Object.assign(c,{deep:deep-(cave?ROCK:0),x:!(s.turn&1?alongZ:alongX),z:!(s.turn&1?alongX:alongZ)});
  };
  const {top,high}=heights(kit,room,taken,roofed);let lamps=0;const paper:MaterialKey='washiLit';
  const lit=(c:Craft,p:readonly [number,number,number],power:number,drop=0)=>{lamps++;const [x,y,z]=c.world(p);kit.fixture(x,y,z,undefined,kit.floor,drop,power);};
  return {kit,room,random,roofed,cave,fine:!kit.mobile,kind,
    /** How high a thing may reach without touching a beam, and where the ceiling itself is: ropes and chains go on up to it. */
    high,top,
    /** The large piece and its answer in the corner across: both stand in the middle of a square `half` metres each way, the walls behind them towards +x and +z. */
    main:at(taken[deal.main]),second:at(taken[1-deal.main]),
    /** The two corners without furniture, and the two behind it. */
    corners:()=>free.map(s=>nook(s,.93)) as [Nook,Nook],
    behind:()=>[taken[deal.main],taken[1-deal.main]].map(s=>nook(s,kind==='pillar'?1.34:.93)) as [Nook,Nook],
    /** The middle of the room, for what hangs over everything. */
    middle:()=>keep(craft(kit,cx,cz,0,floor)),hw,hd,
    chance:(share:number)=>random()<share,between:(a:number,b:number)=>a+(b-a)*random(),
    /** Asked by the test and by nobody else. */lamps:()=>lamps,
    /** An andon on the floor: paper round a dish of oil. */
    andon(c:Craft,x:number,z:number,{y=0,ry=0,tall=.62,wide=.3,power=7}:{y?:number;ry?:number;tall?:number;wide?:number;power?:number}={}){
      const a=wide/2;
      c.pose({x,y,z,ry},()=>{for(const sx of [-1,1])for(const sz of [-1,1])c.box(sx*a,tall/2+.03,sz*a,.024,tall+.06,.024,'dark',ALL&~NY);for(const h of [.09,tall])for(const s of [-1,1]){c.box(0,h,s*a,wide,.022,.022,'dark');c.box(s*a,h,0,.022,.022,wide,'dark');}
        for(const s of [-1,1]){c.box(0,tall/2+.045,s*(a-.008),wide-.03,tall-.09,.004,paper);c.box(s*(a-.008),tall/2+.045,0,.004,tall-.09,wide-.03,paper);}c.box(0,.045,0,wide+.06,.03,wide+.06,'black');});
      lit(c,[x,y+tall*.62,z],power);
    },
    /** A paper lantern: on its cord where there is a ceiling, on a post with an arm where there is none. */
    lantern(c:Craft,x:number,z:number,{y=2.5,large=false,power=7}:{y?:number;large?:boolean;power?:number}={}){
      lamps++;const h=large?.95:.6,end=roofed?top:y+h/2+.32,[wx,,wz]=c.world([x,0,z]);kit.lantern(wx,y,wz,large,power);
      if(end>y+h/2)c.box(x,(y+h/2+end)/2,z,.016,end-y-h/2,.016,'dark');
      if(!roofed){const px=x+(large?.62:.42);c.box(px,end/2+.05,z,.09,end+.1,.09,'wood');c.box(px-.24,end,z,large?.86:.66,.07,.06,'wood');c.bar([px,end-.42,z],[px-.34,end-.03,z],.045,.05,'wood');c.box(px,.05,z,.34,.1,.34,'stone');}
    },
    /** A dish with one flame. */
    flame(c:Craft,x:number,y:number,z:number,power=6){c.lathe([[.02,0],[.055,.012],[.06,.03],[.045,.022],[.01,.02]],c.fine?10:6,'dark',{x,y,z});c.lathe([[0,.02],[.013,.045],[.009,.075],[0,.11]],6,'light',{x,y,z});lit(c,[x,y+.1,z],power);},
    /** Any other thing that shines. */
    shine(c:Craft,x:number,y:number,z:number,power=6){lit(c,[x,y,z],power);},
    done(){for(const c of made)c.done();},
    triangles:()=>made.reduce((n,c)=>n+c.triangles,0),
  };
}
export type Setting=ReturnType<typeof setting>;
/** Clear height over the large pieces and the height of the ceiling itself. A cave has a different one over every step. */
function heights(kit:Kit,room:Room,spots:readonly Spot[],roofed:boolean){
  if(kit.stage==='error'){const ceiling=errorCeiling(room);return {top:ceiling-.05,high:ceiling-.19};}
  if(!roofed)return {top:OPEN,high:OPEN};
  const cx=(room.x1+room.x2)*2,cz=(room.z1+room.z2)*2,cells=spots.map(s=>kit.layout.grid.get(Math.round((cx+s.x)/4)+','+Math.round((cz+s.z)/4))),h=Math.min(room.h,...cells.map(c=>c?.h??room.h)),kind=cells[0]?.kind,cave=kit.site.cave;
  if(kind==='cave'&&cave){const all=spots.flatMap(s=>[-1,0,1].flatMap(u=>[-1,0,1].map(v=>cave.heightAt(cx+s.x+u*s.half*.8,cz+s.z+v*s.half*.8)))).filter(Number.isFinite);if(all.length)return {top:Math.max(...all)+.05,high:Math.min(...all)-.04};}
  return {top:h,high:h-(kind&&BEAMS[kind]||.2)};
}

/** Walls to which `buildWallFittings` will add a counter, a drum or a basin after the rooms are furnished. */
export function fittedWalls(kit:Kit,room:Pick<Room,'x1'|'x2'|'z1'|'z2'>){
  const x1=room.x1*4-2.1,x2=room.x2*4+2.1,z1=room.z1*4-2.1,z2=room.z2*4+2.1;
  return kit.layout.walls.filter(w=>!w.open&&!w.twoSided&&Math.abs(Math.round((w.x+w.z)/2))%7===0&&w.x>=x1&&w.x<=x2&&w.z>=z1&&w.z<=z2&&(w.kind==='shop'||w.kind==='factory'||w.kind==='cistern'||w.kind==='bath'));
}
