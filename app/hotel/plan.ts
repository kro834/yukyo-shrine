import {DIR,key,type Dir} from '../corridor-plans.ts';
import {hotelArea,hotelRoomHeight,hotelShaftCell,type HotelArea} from '../hotel-layout.ts';
import {dirOf,insideOf,litWall} from '../house/panels.ts';
import type {Kit} from '../build-kit.ts';
import type {Mode} from './pen.ts';

type Layout=Kit['layout'];type Cell=Layout['cells'][number];
/** How a wall ends: in a corner of the room, in the next bay, in the next bay of another wing, or free, where one walks round it. */
export type Turn='in'|'on'|'other'|'out'|'step';
export type Role='quiet'|'frame'|'special'|'door'|'end'|/** A room whose light one sees from the garden side. */'veil';
export type Side={cx:number;cz:number;dir:Dir;area:HotelArea;role:Role;mode:Mode;lined:boolean;room:boolean;/** What the bay is, for a special one. */bay:string;/** Carries the lamp of its cell. */lit:boolean;h:number;/** Up to where the wall goes on over the dressed part. */tall:number;ends:readonly [Turn,Turn];/** Corner posts that this bay brings along: −1 left, 1 right. */posts:readonly (-1|1)[]};
/** The bays worth stopping at, by wing. `wide`: only where the wall can go back by half a metre. */
export const SPECIALS:Record<HotelArea,readonly {name:string;wide?:true}[]>={
  guest:[{name:'doors'},{name:'console'},{name:'curtain'},{name:'settee',wide:true},{name:'linen'}],
  executive:[{name:'suite'},{name:'vitrine'},{name:'upholstery'},{name:'books'}],
  lobby:[{name:'keys'},{name:'mirror'},{name:'clock'}],
  restaurant:[{name:'cellar'},{name:'hatch'},{name:'banquette',wide:true},{name:'sideboard'}],
  spa:[{name:'glassbricks'},{name:'towels'},{name:'basin'}],
  service:[{name:'swing'},{name:'trolley',wide:true},{name:'fuses'}],
  kitchen:[{name:'pans'},{name:'swing'},{name:'sink'}],
  archive:[{name:'ledgers'},{name:'drawers'},{name:'cage'}],
  atrium:[{name:'window'},{name:'trellis'},{name:'planter',wide:true}]};
/** Inside a room nobody expects the doors of other rooms. */
const NOT_INSIDE=new Set(['doors','suite','swing','keys']);
export const HOTEL_BAYS=0x3b91f;
/** The same number for the same place in the same night, whoever asks and in whatever order. */
export function placeHash(seed:number,a:number,b:number,c=0){let h=(seed^HOTEL_BAYS)>>>0;for(const v of [a,b,c]){h=Math.imul(h^(v+1024),0x9e3779b1)>>>0;h^=h>>>15;}h=Math.imul(h^h>>>13,0xc2b2ae35)>>>0;return (h^h>>>16)>>>0;}
/** Where a cell stands in the row special, frame, quiet. The lamps of the plan burn in every third cell on the same diagonals, so the special bay is the one that has light. */
export const beat=(x:number,z:number)=>((x+z)%3+3)%3;
export type HotelPlan={sides:ReadonlyMap<string,Side>;/** Cells whose lamp hangs from no wall. */hanging:ReadonlySet<string>};
const plans=new WeakMap<object,HotelPlan>();
export const sideKey=(x:number,z:number,d:number)=>x+','+z+','+d;
/** Settles, once for the house, what every bay of every wall is. */
export function hotelPlan(kit:Pick<Kit,'layout'|'seed'>):HotelPlan{
  let plan=plans.get(kit.layout);if(!plan)plans.set(kit.layout,plan=settle(kit.layout,kit.seed));return plan;
}
const litCell=(c:Cell)=>c.section?c.lamp===true:(c.x*3+c.z*5)%5===0;
function settle(layout:Layout,seed:number):HotelPlan{
  const grid=layout.grid,sides=new Map<string,Side>(),gardens=new Set(layout.plan.gardens.flatMap(g=>g.cells.map(([x,z])=>key(x,z)))),lined=new Set(layout.narrows.map(n=>key(Math.round(n.x/4),Math.round(n.z/4)))),ends=new Set(layout.plan.ends.map(e=>sideKey(e.x,e.z,e.dir)));
  // The cage of the lift stands behind its walls, and structures reach under the ground of their neighbours.
  const solid=(x:number,z:number)=>!grid.has(key(x,z))&&!gardens.has(key(x,z))&&(layout.structures?.at(x,z)??-1)<0;
  const add=(x:number,z:number,dir:Dir,role:Role,mode:Mode,tall=0)=>{const c=grid.get(key(x,z));if(!c||hotelShaftCell(c)||sides.has(sideKey(x,z,dir)))return;if(c.section==='structure'){role='end';mode='flat';}
    sides.set(sideKey(x,z,dir),{cx:x,cz:z,dir,area:hotelArea(c.kind),role,mode,lined:false,room:c.section==='room',bay:'',lit:false,h:hotelRoomHeight(c.kind),tall,ends:['in','in'],posts:[]});};
  for(const d of layout.doors){if(d.floor)continue;for(const s of [-1,1]){const x=Math.round((d.x+(d.alongX?0:s*2))/4),z=Math.round((d.z+(d.alongX?s*2:0))/4);add(x,z,d.alongX?s>0?3:2:s>0?1:0,'door','flat');}}
  for(const w of layout.walls){
    if(w.open)continue;const [x,z]=insideOf(w),dir=dirOf(-w.insideX,-w.insideZ),[dx,dz]=DIR[dir],end=ends.has(sideKey(x,z,dir)),tall=w.h>=8?9.2:0,lit=litWall(layout,w)&&!!w.twoSided;
    add(x,z,dir,end?'end':'quiet',end?'flat':!w.twoSided&&solid(x+dx,z+dz)?'deep':'thin',tall);
    if(w.twoSided){const last=ends.has(sideKey(x+dx,z+dz,dir^1));add(x+dx,z+dz,(dir^1) as Dir,last?'end':lit?'veil':'quiet',last?'flat':'thin',tall);}
  }
  for(const k of lined){const [x,z]=k.split(',').map(Number);for(const d of [0,1,2,3] as Dir[]){const s=sides.get(sideKey(x,z,d));if(s&&s.role!=='door'){s.lined=true;if(s.role!=='end')s.mode='lined';}}}
  // Along every wall one bay after the other, so that nothing special is seen twice in a row.
  const lines=[...sides.values()].filter(s=>s.role==='quiet').sort((a,b)=>a.dir-b.dir||(DIR[a.dir][0]?a.cx-b.cx||a.cz-b.cz:a.cz-b.cz||a.cx-b.cx));
  let last:Side|undefined;
  for(const s of lines){
    const step=beat(s.cx,s.cz),h=placeHash(seed,s.cx,s.cz,s.dir),across=sides.get(sideKey(s.cx,s.cz,s.dir^1));
    s.role=step===1?'frame':step===0&&!(across?.role==='special'&&h%3===0)?'special':'quiet';if(s.role!=='special')continue;
    const near=last&&last.dir===s.dir&&(DIR[s.dir][0]?last.cx===s.cx&&s.cz-last.cz<=7:last.cz===s.cz&&s.cx-last.cx<=7)?last.bay:'',list=SPECIALS[s.area].filter(b=>(!b.wide||s.mode==='deep'||s.mode==='lined')&&!(s.room&&NOT_INSIDE.has(b.name)));
    // Rather a quiet bay than the same thing twice within one glance.
    const free=list.filter(b=>b.name!==near&&b.name!==across?.bay);if(!free.length){s.role='quiet';continue;}
    s.bay=free[(h>>>4)%free.length].name;last=s;
  }
  // The lamp of a cell belongs to the bay worth seeing; where there is only a door it hangs over that, and without a wall from the ceiling.
  const hanging=new Set<string>();
  for(const c of layout.cells){
    const own=([0,1,2,3] as Dir[]).map(d=>sides.get(sideKey(c.x,c.z,d))).filter(s=>s!==undefined),h=placeHash(seed,c.x,c.z,7);
    if(c.section==='room'){const s=own.filter(o=>o.role==='special');if(s.length&&h%5<3)s[(h>>>3)%s.length].lit=true;continue;}
    if(!litCell(c))continue;const s=own.filter(o=>o.role==='special'),pick=s.length?s[h%s.length]:c.section!=='hall'?own.find(o=>o.role==='door'):undefined;if(pick)pick.lit=true;else hanging.add(key(c.x,c.z));
  }
  finish(layout,sides);return {sides,hanging};
}
/** Where bays end, and who brings the post that two of them share. */
function finish({grid}:Layout,sides:Map<string,Side>){
  const taken=new Set<string>();
  for(const s of sides.values()){
    const [dx,dz]=DIR[s.dir],posts:(-1|1)[]=[];
    s.ends=([-1,1] as const).map((e):Turn=>{
      const sx=(-dz||0)*e,sz=dx*e,side=DIR.findIndex(([a,b])=>a===sx&&b===sz),x=s.cx+sx,z=s.cz+sz;if(!grid.has(key(x,z))||sides.has(sideKey(s.cx,s.cz,side)))return s.lined?'step':'in';
      const next=sides.get(sideKey(x,z,s.dir));if(next)return next.lined!==s.lined?s.lined?'step':'on':next.area===s.area?'on':'other';
      const post=(s.cx*4+dx*2+sx*2)+','+(s.cz*4+dz*2+sz*2);if(!taken.has(post)){taken.add(post);posts.push(e);}return s.lined?'step':'out';
    }) as unknown as readonly [Turn,Turn];s.posts=posts;
  }
}
/** Everything about a cell that makes its picture: what stands on its four sides. Two cells with the same line look alike. */
export const signature=(plan:HotelPlan,c:{x:number;z:number;kind:string})=>hotelArea(c.kind)+beat(c.x,c.z)+[0,1,2,3].map(d=>{const s=plan.sides.get(sideKey(c.x,c.z,d));return s?s.role[0]+s.bay+(s.lit?'*':''):'-';}).join('|');
/** Walls of the upper storeys know neither gardens nor lamps of a plan: the same choice, from their place alone. */
export function upperBay(seed:number,x:number,z:number,dir:Dir,area:HotelArea,storey:number):Pick<Side,'role'|'bay'|'lit'>{
  const p=(((DIR[dir][0]?z:x)%3)+3)%3,h=placeHash(seed,x,z,dir+storey*8),list=SPECIALS[area].filter(b=>!b.wide),run=Math.floor((DIR[dir][0]?z:x)/3);
  return p===1?{role:'frame',bay:'',lit:false}:p===2?{role:'quiet',bay:'',lit:false}:{role:'special',bay:list[(((run+(DIR[dir][0]?x:z))%list.length)+list.length)%list.length].name,lit:h%4!==0};
}
