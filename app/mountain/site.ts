import {DIR,type Dir} from '../corridor-plans.ts';
import {underUpperDeck} from '../ground-clearance.ts';
import {mountainArea,mountainOutdoor} from '../mountain-plan.ts';
import {bridgeMouths} from '../house/boards.ts';
import type {Kit} from '../build-kit.ts';

/** How a place is built. A house on a terrace borrows its inside from the works that look like it. */
export type Style='mine'|'dam'|'ore'|'hut';
export type Area=ReturnType<typeof mountainArea>;
const INSIDE:Readonly<Record<Area,Style>>={mine:'mine',reservoir:'dam',ore:'ore',shelter:'hut',ridge:'hut',guide:'ore',summit:'dam'};
/** How far a wall runs on behind the one it meets in a corner. */
export const ALLOWED=.14;
/** What stands in a square: nothing, a way under the sky, a way under a roof, a house on a terrace, or a structure that brings its own walls. */
export const VOID=0,OPEN=1,UNDER=2,HOUSE=3,OTHER=4;
/** What closes a side of a cell. `lone`: nobody can ever stand behind it. */
type Side='wall'|'lone'|'door'|'rail'|undefined;
const SIDES:readonly Side[]=[undefined,'wall','lone','door','rail'],WALL=1,LONE=2,DOOR=3,RAIL=4;
/** The side of a cell that looks along (dx, dz). */
const towards=(dx:number,dz:number)=>dx>0?0:dx<0?1:dz>0?2:3;
/** How a bay of wall ends: the wall turns towards us, goes on in its line, or stops at a door, a mouth or something of another make. */
export type Turn='in'|'on'|'cut';
export type Letter='quiet'|'frame'|'special'|'plain';
const SIZE=128,HALF=64;
const code=(x:number,z:number)=>(x+HALF)*SIZE+z+HALF;
const inside=(x:number,z:number)=>x>-HALF&&x<HALF&&z>-HALF&&z<HALF;
/** One number for every little thing that a bay may decide for itself. */
export const chance=(seed:number,x:number,z:number,k=0)=>{let h=Math.imul(x+911,73856093)^Math.imul(z+577,19349663)^Math.imul(seed+k*7919+31,83492791);h=Math.imul(h^h>>>13,0x5bd1e995);return (h^h>>>15)>>>0;};
/** Everything the builders of the mountain ask about their neighbours, worked out once for a layout. */
function survey(kit:Kit){
  const {layout,seed}=kit,{grid,structures,movers,plan}=layout,square=new Uint8Array(SIZE*SIZE),sides=new Uint8Array(SIZE*SIZE*4),busy=new Set<number>(),taken=new Set<number>();
  const edge=(x:number,z:number,d:number)=>code(x,z)*4+d;
  for(const c of grid.values())square[code(c.x,c.z)]=structures.at(c.x,c.z)>=0||c.section==='structure'?OTHER:!mountainOutdoor(c)?UNDER:c.section==='room'?HOUSE:OPEN;
  for(const w of layout.walls){
    if(w.open)continue;const x=Math.round((w.x+w.insideX*2)/4),z=Math.round((w.z+w.insideZ*2)/4),ox=x-w.insideX,oz=z-w.insideZ,d=towards(-w.insideX,-w.insideZ);
    if(w.twoSided){sides[edge(x,z,d)]=WALL;sides[edge(ox,oz,d^1)]=WALL;}
    else sides[edge(x,z,d)]=square[code(x,z)]===OPEN?RAIL:square[code(ox,oz)]===VOID&&structures.at(ox,oz)<0?LONE:WALL;
  }
  for(const d of layout.doors)for(const s of [-1,1]){const x=Math.round((d.x+(d.alongX?0:s*2))/4),z=Math.round((d.z+(d.alongX?s*2:0))/4);sides[edge(x,z,d.alongX?s>0?3:2:s>0?1:0)]=DOOR;}
  // One door of every house has a lamp over it.
  const porches=new Set<number>(),lit=new Set<number>();
  for(const o of layout.doors){const cells=[-1,1].map(s=>[Math.round((o.x+(o.alongX?0:s*2))/4),Math.round((o.z+(o.alongX?s*2:0))/4),o.alongX?s>0?3:2:s>0?1:0]),out=cells.find(c=>square[code(c[0],c[1])]===OPEN),home=cells.find(c=>square[code(c[0],c[1])]===HOUSE);
    if(!out||!home)continue;const r=layout.rooms.findIndex(q=>home[0]>=q.x1&&home[0]<=q.x2&&home[1]>=q.z1&&home[1]<=q.z2);if(!lit.has(r)){lit.add(r);porches.add(edge(out[0],out[1],out[2]));}}
  // Where somebody else has already put something before the wall, the wall keeps still.
  for(const e of plan.ends)busy.add(edge(e.x,e.z,e.dir));
  const near=(x:number,z:number)=>{taken.add(code(Math.round(x/4),Math.round(z/4)));};
  for(const m of [...movers.gates,...movers.moons,...movers.blinds])for(const s of [-1,1])near(m.x+(m.alongX?0:s*2),m.z+(m.alongX?s*2:0));
  for(const m of bridgeMouths(layout))taken.add(code(m.x,m.z));for(const [x,z] of plan.lanterns)taken.add(code(x,z));
  const lined=new Set(layout.narrows.map(n=>code(Math.round(n.x/4),Math.round(n.z/4))));
  const at=(x:number,z:number)=>inside(x,z)?square[code(x,z)]:VOID,side=(x:number,z:number,d:number)=>SIDES[sides[edge(x,z,d)]],cell=(x:number,z:number)=>grid.get(x+','+z);
  const area=(x:number,z:number)=>mountainArea(cell(x,z)??{kind:'hall',x,z}),style=(x:number,z:number)=>INSIDE[area(x,z)];
  /** Whether one can step from a cell to the next. */
  const joined=(x:number,z:number,d:number)=>at(x+DIR[d][0],z+DIR[d][1])!==VOID&&!side(x,z,d);
  const beside=(x:number,z:number)=>DIR.some(([dx,dz])=>at(x+dx,z+dz)===OTHER);
  /** A drift: one cell wide, rock on both hands, and nothing in it that needs the whole height. Only here the roof is a vault. */
  const drift=(x:number,z:number)=>{
    const c=cell(x,z);if(!c||at(x,z)!==UNDER||c.section==='room'||c.section==='torii'||lined.has(code(x,z))||taken.has(code(x,z))||beside(x,z))return -1;const s=style(x,z);if(s!=='mine'&&s!=='dam')return -1;
    for(const a of [0,2])if([a,a+1].every(d=>side(x,z,d)==='lone'&&!busy.has(edge(x,z,d)))&&[a^2,(a^2)+1].every(d=>joined(x,z,d)))return a;return -1;
  };
  // Worked out where somebody asks: all at once they would hold up a frame.
  const drifts=new Int8Array(SIZE*SIZE).fill(-2),vault=(x:number,z:number)=>{const k=code(x,z);return drifts[k]===-2?drifts[k]=drift(x,z):drifts[k];};
  /** Phase of the rhythm along a line of cells; both walls of a lane count alike. */
  const beat=(x:number,z:number,d:number)=>{const line=d<2?x:z,i=d<2?z:x;return i+400+chance(seed,line,d<2?1:2)%4;};
  const letter=(x:number,z:number,d:number):Letter=>{if(busy.has(edge(x,z,d)))return 'plain';const p=beat(x,z,d)%4;return p===1?'frame':p===(d&1?0:2)?'special':'quiet';};
  /** Runs through the list of a style, so that no two special bays of a row are alike. */
  const pick=(x:number,z:number,d:number)=>Math.floor(beat(x,z,d)/4)*2+(d&1)+chance(seed,d<2?x:z,3)%12;
  const turn=(x:number,z:number,d:number,s:-1|1):Turn=>{
    const [dx,dz]=DIR[d],rx=-dz||0,rz=dx,across=DIR.findIndex(([a,b])=>a===s*rx&&b===s*rz),own=side(x,z,across);if(own==='wall'||own==='lone')return 'in';if(own)return 'cut';
    const nx=x+s*rx,nz=z+s*rz,next=side(nx,nz,d),me=side(x,z,d);
    return next===me&&at(nx,nz)===at(x,z)&&style(nx,nz)===style(x,z)&&lined.has(code(nx,nz))===lined.has(code(x,z))&&(vault(nx,nz)>=0)===(vault(x,z)>=0)?'on':'cut';
  };
  /** Whether somebody under the sky can see into this empty square: the backs of the works that nobody sees stay bare. */
  const views=new Map<number,boolean>();
  const seen=(x:number,z:number)=>{
    const k=code(x,z);let v=views.get(k);if(v!==undefined)return v;v=false;
    for(let i=0;i<16&&!v;i++){const a=i*Math.PI/8,ux=Math.cos(a),uz=Math.sin(a);for(let r=1;r<=9;r++){const q=at(Math.round(x+ux*r),Math.round(z+uz*r));if(q===OPEN){v=true;break;}if(q!==VOID)break;}}
    views.set(k,v);return v;
  };
  return {seed,at,cell,side,area,style,joined,turn,letter,pick,beat,seen,drift:vault,lined:(x:number,z:number)=>lined.has(code(x,z)),taken:(x:number,z:number)=>taken.has(code(x,z)),
    busy:(x:number,z:number,d:number)=>busy.has(edge(x,z,d)),porch:(x:number,z:number,d:number)=>porches.has(edge(x,z,d)),
    /** A bay of wall may be hollowed up to a metre where nothing at all is behind it. */
    hollow:(x:number,z:number,d:Dir)=>side(x,z,d)==='lone',covered:(x:number,z:number)=>underUpperDeck(x*4-2,x*4+2,z*4-2,z*4+2)};
}
export type Site=ReturnType<typeof survey>;
const sites=new WeakMap<object,Map<number,Site>>();
export function siteOf(kit:Kit):Site{let m=sites.get(kit.layout);if(!m)sites.set(kit.layout,m=new Map());let s=m.get(kit.seed);if(!s)m.set(kit.seed,s=survey(kit));return s;}
